/**
 * 純前端高畫質底片色彩後製與質感 EXIF 相框渲染引擎
 * 支援：4x5 ColorMatrix + S-Curve 電影反差 + 分離色調（暗部/高光）+ 曝光/色溫微調 + 鏡頭暗角 + 銀鹽顆粒 + 3 款質感相框
 */

import { getBrandAccent } from './filmStyles.js';

export function buildColorMatrix(style, intensity = 1.0, exposureBias = 0, warmthBias = 0) {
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

  // 套用使用者微調：曝光（-1..+1）與色溫暖冷（-1..+1）
  const expGain = Math.pow(2, exposureBias * 0.85);
  const rWarm = 1 + warmthBias * 0.14;
  const bWarm = 1 - warmthBias * 0.14;

  m[0] *= expGain * rWarm; m[1] *= expGain * rWarm; m[2] *= expGain * rWarm; m[4] = m[4] * expGain + warmthBias * 8;
  m[5] *= expGain;         m[6] *= expGain;         m[7] *= expGain;         m[9] *= expGain;
  m[10] *= expGain * bWarm; m[11] *= expGain * bWarm; m[12] *= expGain * bWarm; m[14] = m[14] * expGain - warmthBias * 8;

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

export function buildToneLuts(style, intensity = 1.0) {
  const alpha = clamp(intensity, 0, 1);
  const lutR = new Uint8ClampedArray(256);
  const lutG = new Uint8ClampedArray(256);
  const lutB = new Uint8ClampedArray(256);

  if (alpha <= 0.001 || style.id === 'natural') {
    for (let v = 0; v < 256; v++) {
      lutR[v] = v; lutG[v] = v; lutB[v] = v;
    }
    return { lutR, lutG, lutB };
  }

  const curveK = style.sCurveStrength * alpha;
  const lift = style.blackLift * 0.45 * alpha;

  for (let v = 0; v < 256; v++) {
    const norm = v / 255;
    const sDelta = -Math.sin(2 * Math.PI * norm) * (curveK * 18);
    const curved = v + sDelta + lift * (1 - norm) * (1 - norm);

    const shadowW = (1 - norm) * (1 - norm) * alpha * 0.65;
    const highW = norm * norm * alpha * 0.65;

    lutR[v] = clamp(Math.round(curved + style.shadowTintR * shadowW + style.highlightTintR * highW), 0, 255);
    lutG[v] = clamp(Math.round(curved + style.shadowTintG * shadowW + style.highlightTintG * highW), 0, 255);
    lutB[v] = clamp(Math.round(curved + style.shadowTintB * shadowW + style.highlightTintB * highW), 0, 255);
  }
  return { lutR, lutG, lutB };
}

/**
 * 將圖片繪製並套用完整底片模擬與可選相框到指定 Canvas
 * @param {HTMLImageElement|HTMLCanvasElement} sourceImg
 * @param {HTMLCanvasElement} targetCanvas
 * @param {Object} opts
 */
export function renderStyledPhoto(sourceImg, targetCanvas, opts) {
  const {
    style,
    intensity = 1.0,
    grainStrength = 0,
    vignetteScale = 1.0,
    exposureBias = 0,
    warmthBias = 0,
    frameStyle = 'CLASSIC_WHITE',
    exifMeta = {},
    signature = '',
    maxDimension = 2048,
    bypassFilter = false
  } = opts;

  const srcW = sourceImg.naturalWidth || sourceImg.width;
  const srcH = sourceImg.naturalHeight || sourceImg.height;
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const photoW = Math.max(1, Math.round(srcW * scale));
  const photoH = Math.max(1, Math.round(srcH * scale));

  // 先在離屏畫布完成照片像素級濾鏡處理
  const photoCanvas = document.createElement('canvas');
  photoCanvas.width = photoW;
  photoCanvas.height = photoH;
  const pCtx = photoCanvas.getContext('2d', { willReadFrequently: true });
  pCtx.drawImage(sourceImg, 0, 0, photoW, photoH);

  if (!bypassFilter) {
    const imgData = pCtx.getImageData(0, 0, photoW, photoH);
    const data = imgData.data;

    const m = buildColorMatrix(style, intensity, exposureBias, warmthBias);
    const { lutR, lutG, lutB } = buildToneLuts(style, intensity);
    const grainAmp = Math.round(clamp(grainStrength, 0, 1) * 26);

    // 簡易快速偽隨機數（比 Math.random 快，且確保預覽與成片顆粒自然一致）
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
    pCtx.putImageData(imgData, 0, 0);

    // 鏡頭光學暗角（Vignette）
    const vig = clamp(style.vignetteStrength * intensity * vignetteScale, 0, 0.7);
    if (vig > 0.01) {
      const cx = photoW / 2;
      const cy = photoH / 2;
      const radius = Math.hypot(cx, cy) * 1.05;
      const grad = pCtx.createRadialGradient(cx, cy, radius * 0.45, cx, cy, radius);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.65, `rgba(0,0,0,${(vig * 0.35).toFixed(3)})`);
      grad.addColorStop(1, `rgba(0,0,0,${vig.toFixed(3)})`);
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, photoW, photoH);
    }
  }

  // 若為無相框或正在比對原圖，直接輸出
  if (frameStyle === 'NONE' || bypassFilter) {
    targetCanvas.width = photoW;
    targetCanvas.height = photoH;
    const tCtx = targetCanvas.getContext('2d');
    tCtx.drawImage(photoCanvas, 0, 0);
    return;
  }

  // 繪製質感 EXIF 參數相框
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
    // 拍立得置中文青版型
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

  // 經典白框 / 暗黑膠片框（徠卡雙欄排版）
  const leftX = sidePad + shortEdge * 0.012;
  const rightX = outW - sidePad - shortEdge * 0.012;
  const mainSize = Math.round(shortEdge * 0.030);
  const subSize = Math.round(shortEdge * 0.020);
  const dotR = shortEdge * 0.0085;

  const topLineY = centerY - shortEdge * 0.012;
  const bottomLineY = centerY + shortEdge * 0.022;

  ctx.textBaseline = 'middle';

  // 左側：品牌代表色點 + 機型/簽名 + 底片英文名稱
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

  // 右側：EXIF 拍攝參數 + 拍攝日期
  ctx.textAlign = 'right';
  ctx.fillStyle = primaryColor;
  ctx.font = `700 ${Math.round(mainSize * 0.88)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(exifLine, rightX, topLineY);
  const exifWidth = ctx.measureText(exifLine).width;

  ctx.fillStyle = secondaryColor;
  ctx.font = `400 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(dateLine, rightX, bottomLineY);

  // 垂直極細裝飾分隔線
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

/**
 * 產生一張精緻的夕陽海濱城市剪影示範照片（免選圖一打開就能先試玩 26 款濾鏡！）
 */
export function createDemoSampleCanvas(width = 1200, height = 900) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // 夕陽暖橘漸層天空（最適合呈現藍天、夕陽暖橘與建築暗部對比）
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.68);
  sky.addColorStop(0, '#1B4965');
  sky.addColorStop(0.45, '#5FA8D3');
  sky.addColorStop(0.78, '#F4A261');
  sky.addColorStop(1, '#E76F51');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.68);

  // 夕陽柔光圓盤
  const sun = ctx.createRadialGradient(width * 0.68, height * 0.56, 10, width * 0.68, height * 0.56, 170);
  sun.addColorStop(0, 'rgba(255,248,220,0.98)');
  sun.addColorStop(0.3, 'rgba(255,200,120,0.65)');
  sun.addColorStop(1, 'rgba(231,111,81,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, width, height * 0.72);

  // 遠方海面與反光
  const sea = ctx.createLinearGradient(0, height * 0.68, 0, height);
  sea.addColorStop(0, '#2B4C65');
  sea.addColorStop(0.5, '#1D3557');
  sea.addColorStop(1, '#0F172A');
  ctx.fillStyle = sea;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  // 海面夕陽波光
  ctx.fillStyle = 'rgba(255, 209, 138, 0.38)';
  for (let i = 0; i < 16; i++) {
    const y = height * 0.70 + i * 16;
    const w = 220 - i * 8;
    ctx.fillRect(width * 0.68 - w / 2 + Math.sin(i * 1.4) * 18, y, w, 5);
  }

  // 左側城市天際線剪影與暖燈窗戶（測試暗部層次與霓虹高光）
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
    // 窗戶暖燈
    for (let wy = y + 20; wy < y + h - 30; wy += 28) {
      for (let wx = x + 14; wx < x + w - 18; wx += 22) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillStyle = (wx * wy) % 5 === 0 ? '#7DD3FC' : '#FDE68A';
          ctx.fillRect(wx, wy, 10, 14);
        }
      }
    }
  });

  // 前景翠綠樹冠（測試富士綠色發色）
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
