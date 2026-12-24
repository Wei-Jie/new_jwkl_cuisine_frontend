/**
 * 純前端高畫質底片色彩後製與質感 EXIF 相框渲染引擎
 * 支援：
 * - 26 款 GR/富士/徠卡/柯達/電影底片模擬（4x5 ColorMatrix + S-Curve LUT + 分離色調）
 * - 12 項 IG 級暗房微調（亮度、對比、結構、色溫、色調、飽和度、自然飽和度、亮部、陰影、淡化、銳化、暈影）
 * - 銀鹽底片顆粒與 3 款質感 EXIF 參數相框
 */

import { getBrandAccent } from './filmStyles.js';

export const DEFAULT_TUNE = {
  brightness: 0,    // -100..100
  contrast: 0,      // -100..100
  structure: 0,     // 0..100（局部中頻立體細節）
  warmth: 0,        // -100..100（冷藍 ↔ 暖橘）
  tint: 0,          // -100..100（偏綠 ↔ 偏洋紅）
  saturation: 0,    // -100..100
  vibrance: 0,      // -100..100（保護膚色之自然飽和）
  highlights: 0,    // -100..100（高光拉回 / 提亮）
  shadows: 0,       // -100..100（陰影壓暗 / 提亮）
  fade: 0,          // 0..100（IG 招牌膠片黑階霧感）
  sharpen: 0,       // 0..100（邊緣銳化）
  vignette: 0       // 0..100（額外暗角強度）
};

export function buildColorMatrix(style, intensity = 1.0, exposureBias = 0, warmthBias = 0, tintBias = 0, extraContrast = 0) {
  const alpha = clamp(intensity, 0, 1);
  const id = [
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 1, 0
  ];

  let m = id.slice();
  if (alpha > 0.001 && style.id !== 'natural') {
    const base = style.isMonochrome
      ? [
          style.monoR, style.monoG, style.monoB, 0, 0,
          style.monoR, style.monoG, style.monoB, 0, 0,
          style.monoR, style.monoG, style.monoB, 0, 0,
          0, 0, 0, 1, 0
        ]
      : saturationMatrix(style.saturation);

    const c = style.contrast;
    const contrastOffset = 128 * (1 - c) + style.brightness + style.blackLift * 0.65;
    const tintR = style.shadowTintR * 0.45 + style.highlightTintR * 0.55;
    const tintG = style.shadowTintG * 0.45 + style.highlightTintG * 0.55;
    const tintB = style.shadowTintB * 0.45 + style.highlightTintB * 0.55;

    const scaleR = c * style.redGain;
    const scaleG = c * style.greenGain;
    const scaleB = c * style.blueGain;

    const target = [
      base[0] * scaleR, base[1] * scaleR, base[2] * scaleR, 0, contrastOffset + tintR,
      base[5] * scaleG, base[6] * scaleG, base[7] * scaleG, 0, contrastOffset + tintG,
      base[10] * scaleB, base[11] * scaleB, base[12] * scaleB, 0, contrastOffset + tintB,
      0, 0, 0, 1, 0
    ];

    for (let i = 0; i < 20; i++) {
      m[i] = id[i] * (1 - alpha) + target[i] * alpha;
    }
  }

  // 套用暗房亮度、對比、色溫與色調（Tint）
  const expGain = Math.pow(2, exposureBias * 0.85);
  const contrastFactor = extraContrast >= 0 ? 1 + extraContrast * 0.65 : 1 + extraContrast * 0.48;
  const cOff = 128 * (1 - contrastFactor);

  const rGain = expGain * contrastFactor * (1 + warmthBias * 0.14 + tintBias * 0.08);
  const gGain = expGain * contrastFactor * (1 - tintBias * 0.12);
  const bGain = expGain * contrastFactor * (1 - warmthBias * 0.14 + tintBias * 0.08);

  m[0] *= rGain; m[1] *= rGain; m[2] *= rGain; m[4] = m[4] * rGain + cOff + warmthBias * 9 + tintBias * 5;
  m[5] *= gGain; m[6] *= gGain; m[7] *= gGain; m[9] = m[9] * gGain + cOff - tintBias * 8;
  m[10] *= bGain; m[11] *= bGain; m[12] *= bGain; m[14] = m[14] * bGain + cOff - warmthBias * 9 + tintBias * 5;

  return m;
}

function saturationMatrix(sat) {
  const inv = 1 - sat;
  const r = 0.213 * inv;
  const g = 0.715 * inv;
  const b = 0.072 * inv;
  return [
    r + sat, g, b, 0, 0,
    r, g + sat, b, 0, 0,
    r, g, b + sat, 0, 0,
    0, 0, 0, 1, 0
  ];
}

export function buildToneLuts(style, intensity = 1.0, tune = DEFAULT_TUNE) {
  const alpha = clamp(intensity, 0, 1);
  const lutR = new Uint8ClampedArray(256);
  const lutG = new Uint8ClampedArray(256);
  const lutB = new Uint8ClampedArray(256);

  const applyFilm = alpha > 0.001 && style.id !== 'natural';
  const curveK = applyFilm ? style.sCurveStrength * alpha : 0;
  const filmLift = applyFilm ? style.blackLift * 0.45 * alpha : 0;

  const shadowsAmt = (tune.shadows || 0) / 100;       // -1..1
  const highlightsAmt = (tune.highlights || 0) / 100; // -1..1
  const fadeAmt = Math.max(0, (tune.fade || 0) / 100); // 0..1

  for (let v = 0; v < 256; v++) {
    const norm = v / 255;

    // 1. 底片 S-Curve 與暗部提亮
    let baseVal = v;
    if (applyFilm) {
      const sDelta = -Math.sin(2 * Math.PI * norm) * (curveK * 18);
      baseVal += sDelta + filmLift * (1 - norm) * (1 - norm);
    }

    // 2. IG 風格陰影 (Shadows) 與亮部 (Highlights) 曲線微調
    const shadowMask = (1 - norm) * (1 - norm) * (1 - norm * 0.35);
    const highMask = norm * norm * (0.65 + norm * 0.35);
    baseVal += shadowsAmt * 56 * shadowMask;
    baseVal += highlightsAmt * 56 * highMask;

    // 3. IG 招牌淡化 / 膠片霧感 (Fade)：平滑拉高暗部黑階並略降極端高光
    if (fadeAmt > 0.001) {
      const liftFloor = fadeAmt * 46;
      const topCeil = 255 - fadeAmt * 12;
      baseVal = liftFloor + (clamp(baseVal, 0, 255) / 255) * (topCeil - liftFloor);
    }

    // 4. 底片分離色調（暗部與高光偏色）
    let rOut = baseVal;
    let gOut = baseVal;
    let bOut = baseVal;
    if (applyFilm) {
      const shadowW = (1 - norm) * (1 - norm) * alpha * 0.65;
      const highW = norm * norm * alpha * 0.65;
      rOut += style.shadowTintR * shadowW + style.highlightTintR * highW;
      gOut += style.shadowTintG * shadowW + style.highlightTintG * highW;
      bOut += style.shadowTintB * shadowW + style.highlightTintB * highW;
    }

    lutR[v] = clamp(Math.round(rOut), 0, 255);
    lutG[v] = clamp(Math.round(gOut), 0, 255);
    lutB[v] = clamp(Math.round(bOut), 0, 255);
  }
  return { lutR, lutG, lutB };
}

/**
 * 輕量 5 點鄰域高通濾波：同時支援 IG「結構 (Structure)」中間調立體感與「銳化 (Sharpen)」邊緣增強
 */
export function applyStructureAndSharpen(data, width, height, structureAmt, sharpenAmt) {
  if (structureAmt <= 0.001 && sharpenAmt <= 0.001) return;

  const src = new Uint8ClampedArray(data);
  const strK = structureAmt * 1.15;
  const shpK = sharpenAmt * 0.95;

  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = (rowOff + x) * 4;
      const up = idx - width * 4;
      const down = idx + width * 4;
      const left = idx - 4;
      const right = idx + 4;

      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];

      const avgR = (src[up] + src[down] + src[left] + src[right]) * 0.25;
      const avgG = (src[up + 1] + src[down + 1] + src[left + 1] + src[right + 1]) * 0.25;
      const avgB = (src[up + 2] + src[down + 2] + src[left + 2] + src[right + 2]) * 0.25;

      const lumaNorm = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // 結構強化以中間調權重最高（4 * L * (1 - L)），避免高光死白與暗部雜訊放大
      const midWeight = 4 * lumaNorm * (1 - lumaNorm);
      const totalGain = shpK + strK * midWeight;

      data[idx] = clamp(Math.round(r + (r - avgR) * totalGain), 0, 255);
      data[idx + 1] = clamp(Math.round(g + (g - avgG) * totalGain), 0, 255);
      data[idx + 2] = clamp(Math.round(b + (b - avgB) * totalGain), 0, 255);
    }
  }
}

/**
 * 將圖片繪製並套用完整底片模擬、12 項 IG 暗房微調與可選相框到指定 Canvas
 */
export function renderStyledPhoto(sourceImg, targetCanvas, opts) {
  const {
    style,
    intensity = 1.0,
    grainStrength = 0,
    tune = DEFAULT_TUNE,
    frameStyle = 'CLASSIC_WHITE',
    exifMeta = {},
    signature = '',
    maxDimension = 2048,
    bypassFilter = false
  } = opts;

  const t = { ...DEFAULT_TUNE, ...tune };

  const srcW = sourceImg.naturalWidth || sourceImg.width;
  const srcH = sourceImg.naturalHeight || sourceImg.height;
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const photoW = Math.max(1, Math.round(srcW * scale));
  const photoH = Math.max(1, Math.round(srcH * scale));

  const photoCanvas = document.createElement('canvas');
  photoCanvas.width = photoW;
  photoCanvas.height = photoH;
  const pCtx = photoCanvas.getContext('2d', { willReadFrequently: true });
  pCtx.drawImage(sourceImg, 0, 0, photoW, photoH);

  if (!bypassFilter) {
    const imgData = pCtx.getImageData(0, 0, photoW, photoH);
    const data = imgData.data;

    const m = buildColorMatrix(
      style,
      intensity,
      t.brightness / 100,
      t.warmth / 100,
      t.tint / 100,
      t.contrast / 100
    );
    const { lutR, lutG, lutB } = buildToneLuts(style, intensity, t);

    const extraSat = t.saturation / 100; // -1..1
    const vibrance = t.vibrance / 100;   // -1..1
    const needSatAdjust = Math.abs(extraSat) > 0.005 || Math.abs(vibrance) > 0.005;
    const grainAmp = Math.round(clamp(grainStrength, 0, 1) * 26);

    let seed = 1337;
    const len = data.length;
    for (let i = 0; i < len; i += 4) {
      const r0 = data[i];
      const g0 = data[i + 1];
      const b0 = data[i + 2];

      let r = clamp(Math.round(m[0] * r0 + m[1] * g0 + m[2] * b0 + m[4]), 0, 255);
      let g = clamp(Math.round(m[5] * r0 + m[6] * g0 + m[7] * b0 + m[9]), 0, 255);
      let b = clamp(Math.round(m[10] * r0 + m[11] * g0 + m[12] * b0 + m[14]), 0, 255);

      r = lutR[r];
      g = lutG[g];
      b = lutB[b];

      // 飽和度與自然飽和度（保護高飽和膚色不過度鮮豔）
      if (needSatAdjust) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const pixelSat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const vibBoost = vibrance * (1 - pixelSat) * 0.85;
        const satFactor = Math.max(0, 1 + extraSat + vibBoost);
        r = clamp(Math.round(luma + (r - luma) * satFactor), 0, 255);
        g = clamp(Math.round(luma + (g - luma) * satFactor), 0, 255);
        b = clamp(Math.round(luma + (b - luma) * satFactor), 0, 255);
      }

      if (grainAmp > 0) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const noise = (((seed >>> 16) & 0xFF) / 127.5 - 1.0) * grainAmp;
        r = clamp(r + noise, 0, 255);
        g = clamp(g + noise, 0, 255);
        b = clamp(b + noise, 0, 255);
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }

    // 結構（清晰度）與銳化細節處理
    if (t.structure > 0 || t.sharpen > 0) {
      applyStructureAndSharpen(data, photoW, photoH, t.structure / 100, t.sharpen / 100);
    }

    pCtx.putImageData(imgData, 0, 0);

    // 鏡頭光學暗角（底片內建暗角 + 使用者暈影疊加）
    const baseVig = style.vignetteStrength * intensity;
    const extraVig = (t.vignette / 100) * 0.58;
    const totalVig = clamp(baseVig + extraVig, 0, 0.78);
    if (totalVig > 0.01) {
      const cx = photoW / 2;
      const cy = photoH / 2;
      const radius = Math.hypot(cx, cy) * 1.05;
      const grad = pCtx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.64, `rgba(0,0,0,${(totalVig * 0.36).toFixed(3)})`);
      grad.addColorStop(1, `rgba(0,0,0,${totalVig.toFixed(3)})`);
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, photoW, photoH);
    }
  }

  if (frameStyle === 'NONE' || bypassFilter) {
    targetCanvas.width = photoW;
    targetCanvas.height = photoH;
    const tCtx = targetCanvas.getContext('2d');
    tCtx.drawImage(photoCanvas, 0, 0);
    return;
  }

  drawFramedOutput(photoCanvas, targetCanvas, frameStyle, style, exifMeta, signature);
}

function drawFramedOutput(photoCanvas, targetCanvas, frameStyle, style, exifMeta, signature) {
  const photoW = photoCanvas.width;
  const photoH = photoCanvas.height;
  const shortEdge = Math.min(photoW, photoH);

  const isPolaroid = frameStyle === 'POLAROID';
  const isDark = frameStyle === 'DARK_FILM';

  const sidePad = Math.round(shortEdge * (isPolaroid ? 0.055 : 0.034));
  const topPad = sidePad;
  const bottomBar = Math.round(shortEdge * (isPolaroid ? 0.21 : 0.14));

  const outW = photoW + sidePad * 2;
  const outH = photoH + topPad + bottomBar;
  targetCanvas.width = outW;
  targetCanvas.height = outH;

  const ctx = targetCanvas.getContext('2d');
  ctx.fillStyle = isDark ? '#111215' : '#FAFAFA';
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(photoCanvas, sidePad, topPad);

  const primaryColor = isDark ? '#F5F5F5' : '#18181B';
  const secondaryColor = isDark ? '#9CA3AF' : '#64748B';
  const dividerColor = isDark ? '#2B2F36' : '#E2E8F0';
  const accentColor = getBrandAccent(style.brand);

  const deviceText = (exifMeta.model || 'SMARTPHONE').trim();
  const sigText = (signature || '').trim();
  const exifParts = [
    exifMeta.focalLength,
    exifMeta.aperture,
    exifMeta.shutter,
    exifMeta.iso
  ].filter(Boolean);
  const exifLine = exifParts.length > 0 ? exifParts.join('  ') : 'FILM SIMULATION';
  const dateLine = exifMeta.dateText || formatNowDate();

  const barTop = topPad + photoH;
  const centerY = barTop + bottomBar * 0.5;

  if (isPolaroid) {
    const titleSize = Math.round(shortEdge * 0.036);
    const subSize = Math.round(shortEdge * 0.022);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = primaryColor;
    ctx.font = `600 ${titleSize}px -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif`;
    ctx.fillText(sigText || `${deviceText} · ${style.displayName}`, outW / 2, centerY - shortEdge * 0.024);

    ctx.fillStyle = secondaryColor;
    ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`${style.englishTag}  |  ${exifLine}`, outW / 2, centerY + shortEdge * 0.026);
    return;
  }

  const leftX = sidePad + shortEdge * 0.012;
  const rightX = outW - sidePad - shortEdge * 0.012;
  const mainSize = Math.round(shortEdge * 0.030);
  const subSize = Math.round(shortEdge * 0.020);
  const dotR = shortEdge * 0.0085;

  const topLineY = centerY - shortEdge * 0.012;
  const bottomLineY = centerY + shortEdge * 0.022;

  ctx.textBaseline = 'middle';

  ctx.beginPath();
  ctx.arc(leftX + dotR, topLineY, dotR, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = primaryColor;
  ctx.font = `700 ${mainSize}px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif`;
  const leftTitle = sigText ? `${deviceText} · ${sigText}` : deviceText;
  ctx.fillText(leftTitle, leftX + dotR * 3.0, topLineY);

  ctx.fillStyle = secondaryColor;
  ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(style.englishTag, leftX + dotR * 3.0, bottomLineY);

  ctx.textAlign = 'right';
  ctx.fillStyle = primaryColor;
  ctx.font = `700 ${Math.round(mainSize * 0.88)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(exifLine, rightX, topLineY);
  const exifWidth = ctx.measureText(exifLine).width;

  ctx.fillStyle = secondaryColor;
  ctx.font = `400 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(dateLine, rightX, bottomLineY);

  const dividerX = rightX - exifWidth - shortEdge * 0.03;
  ctx.font = `700 ${mainSize}px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif`;
  const leftEndX = leftX + dotR * 3.0 + ctx.measureText(leftTitle).width;
  if (dividerX > leftEndX + shortEdge * 0.025) {
    ctx.strokeStyle = dividerColor;
    ctx.lineWidth = Math.max(1.5, shortEdge * 0.0025);
    ctx.beginPath();
    ctx.moveTo(dividerX, centerY - shortEdge * 0.032);
    ctx.lineTo(dividerX, centerY + shortEdge * 0.032);
    ctx.stroke();
  }
}

export function createDemoSampleCanvas(width = 1200, height = 900) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.68);
  sky.addColorStop(0, '#1B4965');
  sky.addColorStop(0.45, '#5FA8D3');
  sky.addColorStop(0.78, '#F4A261');
  sky.addColorStop(1, '#E76F51');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.68);

  const sun = ctx.createRadialGradient(width * 0.68, height * 0.56, 10, width * 0.68, height * 0.56, 170);
  sun.addColorStop(0, 'rgba(255,248,220,0.98)');
  sun.addColorStop(0.3, 'rgba(255,200,120,0.65)');
  sun.addColorStop(1, 'rgba(231,111,81,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, width, height * 0.72);

  const sea = ctx.createLinearGradient(0, height * 0.68, 0, height);
  sea.addColorStop(0, '#2B4C65');
  sea.addColorStop(0.5, '#1D3557');
  sea.addColorStop(1, '#0F172A');
  ctx.fillStyle = sea;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  ctx.fillStyle = 'rgba(255, 209, 138, 0.38)';
  for (let i = 0; i < 16; i++) {
    const y = height * 0.70 + i * 16;
    const w = 220 - i * 8;
    ctx.fillRect(width * 0.68 - w / 2 + Math.sin(i * 1.4) * 18, y, w, 5);
  }

  const buildings = [
    [40, 390, 95, 240],
    [145, 310, 110, 320],
    [265, 420, 80, 210],
    [355, 355, 120, 275],
    [485, 455, 85, 175],
    [940, 415, 115, 215],
    [1065, 340, 105, 290]
  ];
  buildings.forEach(([x, y, w, h]) => {
    ctx.fillStyle = '#182230';
    ctx.fillRect(x, y, w, h);
    for (let wy = y + 20; wy < y + h - 30; wy += 28) {
      for (let wx = x + 14; wx < x + w - 18; wx += 22) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillStyle = (wx * wy) % 5 === 0 ? '#7DD3FC' : '#FDE68A';
          ctx.fillRect(wx, wy, 10, 14);
        }
      }
    }
  });

  ctx.fillStyle = '#2D6A4F';
  ctx.beginPath();
  ctx.arc(110, height * 0.72, 90, 0, Math.PI * 2);
  ctx.arc(210, height * 0.74, 72, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function formatNowDate() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}  ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
