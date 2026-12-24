import { FILM_BRANDS, FILM_STYLES, findFilmStyle, getBrandAccent } from './filmStyles.js';
import { parseJpegExif } from './exifParser.js';
import { createDemoSampleCanvas, renderStyledPhoto } from './imageProcessor.js';

const STORAGE_SIG_KEY = 'cinetone_signature_v1';

const state = {
  sourceImage: null,
  isDemoPhoto: true,
  selectedBrand: 'RICOH_GR',
  selectedStyleId: 'gr_positive',
  intensity: 1.0,
  grainStrength: 0.12,
  vignetteScale: 1.0,
  exposureBias: 0,
  warmthBias: 0,
  frameStyle: 'CLASSIC_WHITE',
  exifMeta: {
    model: 'iPhone / Pixel',
    focalLength: '24mm',
    aperture: 'f/1.8',
    shutter: '1/250s',
    iso: 'ISO 100',
    dateText: ''
  },
  signature: localStorage.getItem(STORAGE_SIG_KEY) || '',
  bypassFilter: false,
  lastExportBlob: null,
  lastExportFileName: '',
  lastExportUrl: null
};

const els = {
  previewCanvas: document.getElementById('previewCanvas'),
  canvasContainer: document.getElementById('canvasContainer'),
  dropZone: document.getElementById('dropZone'),
  demoBar: document.getElementById('demoBar'),
  headerBrandDot: document.getElementById('headerBrandDot'),
  stageBadgeDot: document.getElementById('stageBadgeDot'),
  stageStyleText: document.getElementById('stageStyleText'),
  compareHint: document.getElementById('compareHint'),
  brandStrip: document.getElementById('brandStrip'),
  styleStrip: document.getElementById('styleStrip'),
  fileInputGallery: document.getElementById('fileInputGallery'),
  fileInputCamera: document.getElementById('fileInputCamera'),
  btnPickPhoto: document.getElementById('btnPickPhoto'),
  btnCapturePhoto: document.getElementById('btnCapturePhoto'),
  btnExportPhoto: document.getElementById('btnExportPhoto'),
  rangeIntensity: document.getElementById('rangeIntensity'),
  valIntensity: document.getElementById('valIntensity'),
  rangeGrain: document.getElementById('rangeGrain'),
  valGrain: document.getElementById('valGrain'),
  rangeExposure: document.getElementById('rangeExposure'),
  valExposure: document.getElementById('valExposure'),
  rangeWarmth: document.getElementById('rangeWarmth'),
  valWarmth: document.getElementById('valWarmth'),
  rangeVignette: document.getElementById('rangeVignette'),
  valVignette: document.getElementById('valVignette'),
  btnResetTune: document.getElementById('btnResetTune'),
  frameChips: document.getElementById('frameChips'),
  exifModel: document.getElementById('exifModel'),
  exifSignature: document.getElementById('exifSignature'),
  exifFocal: document.getElementById('exifFocal'),
  exifAperture: document.getElementById('exifAperture'),
  exifShutter: document.getElementById('exifShutter'),
  exifIso: document.getElementById('exifIso'),
  iosInstallBanner: document.getElementById('iosInstallBanner'),
  btnCloseIosBanner: document.getElementById('btnCloseIosBanner'),
  exportModal: document.getElementById('exportModal'),
  exportPreviewImg: document.getElementById('exportPreviewImg'),
  btnCloseExportModal: document.getElementById('btnCloseExportModal'),
  btnNativeShare: document.getElementById('btnNativeShare'),
  btnDownloadFile: document.getElementById('btnDownloadFile'),
  toast: document.getElementById('toast')
};

let renderTimer = null;
let toastTimer = null;

function init() {
  // 註冊 PWA Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // 載入初始示範照片（免選圖馬上體驗 26 款底片）
  state.sourceImage = createDemoSampleCanvas();
  syncExifInputs();
  renderBrandStrip();
  renderStyleStrip();
  bindEvents();
  checkIosInstallHint();
  scheduleRender(true);
}

function bindEvents() {
  // 選照片 & 直接拍照
  els.btnPickPhoto.addEventListener('click', () => els.fileInputGallery.click());
  els.btnCapturePhoto.addEventListener('click', () => els.fileInputCamera.click());
  els.fileInputGallery.addEventListener('change', (e) => handleFileSelected(e.target.files?.[0]));
  els.fileInputCamera.addEventListener('change', (e) => handleFileSelected(e.target.files?.[0]));

  // 電腦端拖曳圖片進舞台
  els.dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.dropZone.classList.add('drag-over');
  });
  els.dropZone.addEventListener('dragleave', () => els.dropZone.classList.remove('drag-over'));
  els.dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    els.dropZone.classList.remove('drag-over');
    handleFileSelected(e.dataTransfer?.files?.[0]);
  });

  // 長按預覽照片對比原圖（支援觸控與滑鼠）
  const startCompare = (e) => {
    if (e.cancelable) e.preventDefault();
    state.bypassFilter = true;
    els.compareHint.textContent = '顯示原圖中';
    scheduleRender(true);
  };
  const stopCompare = () => {
    if (!state.bypassFilter) return;
    state.bypassFilter = false;
    els.compareHint.textContent = '按住照片對比原圖';
    scheduleRender(true);
  };
  els.canvasContainer.addEventListener('pointerdown', startCompare);
  window.addEventListener('pointerup', stopCompare);
  window.addEventListener('pointercancel', stopCompare);

  // 底部三分頁切換
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.panel-body').forEach((p) => {
        p.classList.toggle('active', p.id === `panel-${target}`);
      });
    });
  });

  // 濾鏡強度 & 顆粒滑桿
  els.rangeIntensity.addEventListener('input', (e) => {
    state.intensity = Number(e.target.value) / 100;
    els.valIntensity.textContent = `${e.target.value}%`;
    scheduleRender();
  });
  els.rangeGrain.addEventListener('input', (e) => {
    state.grainStrength = Number(e.target.value) / 100;
    els.valGrain.textContent = `${e.target.value}%`;
    scheduleRender();
  });

  // 暗房微調滑桿
  els.rangeExposure.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    state.exposureBias = val;
    els.valExposure.textContent = val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1);
    scheduleRender();
  });
  els.rangeWarmth.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    state.warmthBias = val;
    els.valWarmth.textContent = val === 0 ? '標準' : val > 0 ? `暖 +${Math.round(val * 100)}` : `冷 ${Math.round(val * 100)}`;
    scheduleRender();
  });
  els.rangeVignette.addEventListener('input', (e) => {
    state.vignetteScale = Number(e.target.value) / 100;
    els.valVignette.textContent = `${e.target.value}%`;
    scheduleRender();
  });
  els.btnResetTune.addEventListener('click', () => {
    const style = findFilmStyle(state.selectedStyleId);
    state.intensity = 1.0;
    state.grainStrength = style.defaultGrain;
    state.exposureBias = 0;
    state.warmthBias = 0;
    state.vignetteScale = 1.0;
    syncTuningSliders();
    scheduleRender(true);
    showToast('已重設所有暗房微調');
  });

  // 相框選擇
  els.frameChips.querySelectorAll('.chip-btn').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.frameStyle = chip.dataset.frame;
      els.frameChips.querySelectorAll('.chip-btn').forEach((c) => c.classList.toggle('active', c === chip));
      scheduleRender(true);
    });
  });

  // EXIF 與簽名即時更新
  const bindExifInput = (el, field) => {
    el.addEventListener('input', (e) => {
      if (field === 'signature') {
        state.signature = e.target.value;
        localStorage.setItem(STORAGE_SIG_KEY, state.signature);
      } else {
        state.exifMeta[field] = e.target.value;
      }
      scheduleRender();
    });
  };
  bindExifInput(els.exifModel, 'model');
  bindExifInput(els.exifSignature, 'signature');
  bindExifInput(els.exifFocal, 'focalLength');
  bindExifInput(els.exifAperture, 'aperture');
  bindExifInput(els.exifShutter, 'shutter');
  bindExifInput(els.exifIso, 'iso');

  // 匯出與分享
  els.btnExportPhoto.addEventListener('click', handleExportPhoto);
  els.btnCloseExportModal.addEventListener('click', closeExportModal);
  els.exportModal.addEventListener('click', (e) => {
    if (e.target === els.exportModal) closeExportModal();
  });
  els.btnNativeShare.addEventListener('click', triggerNativeShare);
  els.btnDownloadFile.addEventListener('click', triggerDownloadFile);

  els.btnCloseIosBanner.addEventListener('click', () => {
    els.iosInstallBanner.hidden = true;
    localStorage.setItem('cinetone_ios_banner_dismissed', '1');
  });
}

async function handleFileSelected(file) {
  if (!file || !file.type.startsWith('image/')) return;
  showToast('正在讀取照片與 EXIF…');

  try {
    // 1. 解析原圖 EXIF（支援 JPEG）
    const buf = await file.arrayBuffer();
    const exif = parseJpegExif(buf);
    const hasExif = Boolean(exif.model || exif.aperture || exif.shutter || exif.iso);
    state.exifMeta = {
      model: exif.model || (isIosDevice() ? 'iPhone' : 'SMARTPHONE'),
      focalLength: exif.focalLength || '',
      aperture: exif.aperture || '',
      shutter: exif.shutter || '',
      iso: exif.iso || '',
      dateText: exif.dateText || ''
    };
    syncExifInputs();

    // 2. 載入圖片本體
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      state.sourceImage = img;
      state.isDemoPhoto = false;
      els.demoBar.hidden = true;
      scheduleRender(true);
      showToast(hasExif ? `已自動讀取 EXIF：${state.exifMeta.model}` : '照片已載入（可於相框頁自訂參數）');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('無法讀取此圖片格式，建議選擇 JPG 或 PNG');
    };
    img.src = url;
  } catch {
    showToast('照片讀取失敗');
  }
}

function renderBrandStrip() {
  els.brandStrip.innerHTML = '';
  FILM_BRANDS.forEach((brand) => {
    const count = FILM_STYLES.filter((s) => s.brand === brand.id).length;
    const active = brand.id === state.selectedBrand;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `brand-pill${active ? ' active' : ''}`;
    if (active) {
      btn.style.background = `${brand.accent}33`;
      btn.style.borderColor = brand.accent;
    }
    btn.innerHTML = `<span class="dot" style="background:${brand.accent}"></span>${
      brand.id === 'ORIGINAL' ? brand.label : `${brand.label} (${count})`
    }`;
    btn.addEventListener('click', () => {
      state.selectedBrand = brand.id;
      const styles = FILM_STYLES.filter((s) => s.brand === brand.id);
      if (!styles.some((s) => s.id === state.selectedStyleId) && styles.length > 0) {
        selectStyle(styles[0].id);
      } else {
        renderBrandStrip();
        renderStyleStrip();
      }
    });
    els.brandStrip.appendChild(btn);
  });
}

function renderStyleStrip() {
  els.styleStrip.innerHTML = '';
  const styles = FILM_STYLES.filter((s) => s.brand === state.selectedBrand);
  styles.forEach((style) => {
    const active = style.id === state.selectedStyleId;
    const accent = getBrandAccent(style.brand);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'style-card';
    if (active) {
      card.style.background = `${accent}26`;
      card.style.borderColor = accent;
    }
    card.innerHTML = `<span class="name">${style.displayName}</span><span class="desc">${style.shortDesc}</span>`;
    card.addEventListener('click', () => selectStyle(style.id));
    els.styleStrip.appendChild(card);
  });
}

function selectStyle(styleId) {
  const style = findFilmStyle(styleId);
  state.selectedStyleId = style.id;
  state.selectedBrand = style.brand;
  state.grainStrength = style.defaultGrain;
  syncTuningSliders();
  renderBrandStrip();
  renderStyleStrip();
  scheduleRender(true);
}

function syncTuningSliders() {
  els.rangeIntensity.value = Math.round(state.intensity * 100);
  els.valIntensity.textContent = `${els.rangeIntensity.value}%`;
  els.rangeGrain.value = Math.round(state.grainStrength * 100);
  els.valGrain.textContent = `${els.rangeGrain.value}%`;
  els.rangeExposure.value = Math.round(state.exposureBias * 100);
  els.valExposure.textContent = state.exposureBias.toFixed(1);
  els.rangeWarmth.value = Math.round(state.warmthBias * 100);
  els.valWarmth.textContent = state.warmthBias === 0 ? '標準' : `${els.rangeWarmth.value}`;
  els.rangeVignette.value = Math.round(state.vignetteScale * 100);
  els.valVignette.textContent = `${els.rangeVignette.value}%`;
}

function syncExifInputs() {
  els.exifModel.value = state.exifMeta.model;
  els.exifSignature.value = state.signature;
  els.exifFocal.value = state.exifMeta.focalLength;
  els.exifAperture.value = state.exifMeta.aperture;
  els.exifShutter.value = state.exifMeta.shutter;
  els.exifIso.value = state.exifMeta.iso;
}

function scheduleRender(immediate = false) {
  if (renderTimer) clearTimeout(renderTimer);
  const run = () => {
    if (!state.sourceImage) return;
    const style = findFilmStyle(state.selectedStyleId);
    const accent = getBrandAccent(style.brand);

    els.headerBrandDot.style.background = accent;
    els.headerBrandDot.style.boxShadow = `0 0 10px ${accent}`;
    els.stageBadgeDot.style.background = accent;
    els.stageStyleText.textContent = state.bypassFilter ? 'ORIGINAL (對比中)' : style.englishTag;

    renderStyledPhoto(state.sourceImage, els.previewCanvas, {
      style,
      intensity: state.intensity,
      grainStrength: state.grainStrength,
      vignetteScale: state.vignetteScale,
      exposureBias: state.exposureBias,
      warmthBias: state.warmthBias,
      frameStyle: state.frameStyle,
      exifMeta: state.exifMeta,
      signature: state.signature,
      maxDimension: 1200,
      bypassFilter: state.bypassFilter
    });
  };

  if (immediate) {
    run();
  } else {
    renderTimer = setTimeout(run, 36);
  }
}

async function handleExportPhoto() {
  if (!state.sourceImage) return;
  showToast('正在產生高畫質成片…');

  const style = findFilmStyle(state.selectedStyleId);
  const exportCanvas = document.createElement('canvas');

  // 以高解析度（最高 3600px）完整輸出濾鏡、暗角、銀鹽顆粒與 EXIF 相框
  renderStyledPhoto(state.sourceImage, exportCanvas, {
    style,
    intensity: state.intensity,
    grainStrength: state.grainStrength,
    vignetteScale: state.vignetteScale,
    exposureBias: state.exposureBias,
    warmthBias: state.warmthBias,
    frameStyle: state.frameStyle,
    exifMeta: state.exifMeta,
    signature: state.signature,
    maxDimension: 3600,
    bypassFilter: false
  });

  exportCanvas.toBlob(
    (blob) => {
      if (!blob) {
        showToast('匯出失敗，請重試');
        return;
      }
      if (state.lastExportUrl) URL.revokeObjectURL(state.lastExportUrl);
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;

      state.lastExportBlob = blob;
      state.lastExportFileName = `CineTone_${style.id}_${stamp}.jpg`;
      state.lastExportUrl = URL.createObjectURL(blob);
      els.exportPreviewImg.src = state.lastExportUrl;

      // 依瀏覽器支援度顯示或隱藏原生分享按鈕
      const testFile = new File([blob], state.lastExportFileName, { type: 'image/jpeg' });
      const canShareFiles = Boolean(navigator.canShare && navigator.canShare({ files: [testFile] }));
      els.btnNativeShare.hidden = !canShareFiles;

      els.exportModal.hidden = false;
    },
    'image/jpeg',
    0.94
  );
}

async function triggerNativeShare() {
  if (!state.lastExportBlob) return;
  const file = new File([state.lastExportBlob], state.lastExportFileName, { type: 'image/jpeg' });
  try {
    await navigator.share({
      files: [file],
      title: '光影暗房 Pro 作品'
    });
  } catch (err) {
    if (err?.name !== 'AbortError') {
      showToast('可改用下方「直接下載 JPG」或長按圖片儲存');
    }
  }
}

function triggerDownloadFile() {
  if (!state.lastExportUrl) return;
  const a = document.createElement('a');
  a.href = state.lastExportUrl;
  a.download = state.lastExportFileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast('已開始下載高畫質 JPG');
}

function closeExportModal() {
  els.exportModal.hidden = true;
}

function isIosDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function checkIosInstallHint() {
  if (localStorage.getItem('cinetone_ios_banner_dismissed') === '1') return;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if (isIosDevice() && !isStandalone) {
    els.iosInstallBanner.hidden = false;
  }
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

init();
