/**
 * 六大經典品牌共 26 款底片模擬參數表（與 Android 版光影相機 Pro 100% 色彩同步）
 */

export const FILM_BRANDS = [
  { id: 'ORIGINAL', label: '原圖', accent: '#94A3B8' },
  { id: 'RICOH_GR', label: 'RICOH GR', accent: '#FF6B35' },
  { id: 'FUJIFILM', label: 'FUJIFILM', accent: '#10B981' },
  { id: 'LEICA', label: 'LEICA', accent: '#E53935' },
  { id: 'KODAK', label: 'KODAK', accent: '#F59E0B' },
  { id: 'CINEMA', label: '電影膠片', accent: '#38BDF8' }
];

const DEFAULT_STYLE = {
  contrast: 1.0,
  saturation: 1.0,
  brightness: 0,
  redGain: 1.0,
  greenGain: 1.0,
  blueGain: 1.0,
  shadowTintR: 0,
  shadowTintG: 0,
  shadowTintB: 0,
  highlightTintR: 0,
  highlightTintG: 0,
  highlightTintB: 0,
  blackLift: 0,
  sCurveStrength: 0,
  isMonochrome: false,
  monoR: 0.299,
  monoG: 0.587,
  monoB: 0.114,
  vignetteStrength: 0,
  defaultGrain: 0
};

function defineStyle(cfg) {
  return { ...DEFAULT_STYLE, ...cfg };
}

export const FILM_STYLES = [
  // ========== 原圖直出 ==========
  defineStyle({
    id: 'natural',
    brand: 'ORIGINAL',
    displayName: '原圖直出',
    englishTag: 'NATURAL ORIGINAL',
    shortDesc: '保留照片最純淨原始色彩'
  }),

  // ========== RICOH GR 系列（5 款） ==========
  defineStyle({
    id: 'gr_positive',
    brand: 'RICOH_GR',
    displayName: 'GR 正片',
    englishTag: 'GR POSITIVE FILM',
    shortDesc: '高反差深藍濃紅，經典街拍毒德味',
    contrast: 1.24, saturation: 1.20, brightness: -5,
    redGain: 1.05, greenGain: 0.99, blueGain: 1.06,
    shadowTintR: -6, shadowTintG: 2, shadowTintB: 10,
    highlightTintR: 6, highlightTintG: 3, highlightTintB: -4,
    blackLift: 0, sCurveStrength: 0.24, vignetteStrength: 0.34, defaultGrain: 0.12
  }),
  defineStyle({
    id: 'gr_negative',
    brand: 'RICOH_GR',
    displayName: 'GR 負片',
    englishTag: 'GR NEGATIVE FILM',
    shortDesc: '柔和高光與青綠空氣感，日常文青必拍',
    contrast: 0.94, saturation: 0.88, brightness: 5,
    redGain: 1.02, greenGain: 1.03, blueGain: 0.97,
    shadowTintR: -4, shadowTintG: 9, shadowTintB: 7,
    highlightTintR: 11, highlightTintG: 7, highlightTintB: -6,
    blackLift: 12, sCurveStrength: 0.08, vignetteStrength: 0.18, defaultGrain: 0.15
  }),
  defineStyle({
    id: 'gr_hi_bw',
    brand: 'RICOH_GR',
    displayName: 'GR 高對比黑白',
    englishTag: 'GR HI-CONTRAST B&W',
    shortDesc: '森山大道街拍風格，極致深黑與顆粒',
    contrast: 1.52, saturation: 0, brightness: -10,
    blackLift: 0, sCurveStrength: 0.36, isMonochrome: true,
    monoR: 0.42, monoG: 0.46, monoB: 0.12, vignetteStrength: 0.40, defaultGrain: 0.36
  }),
  defineStyle({
    id: 'gr_bleach',
    brand: 'RICOH_GR',
    displayName: 'GR 漂白旁路',
    englishTag: 'GR BLEACH BYPASS',
    shortDesc: '極低飽和冷硬金屬反差，冷峻電影街拍',
    contrast: 1.34, saturation: 0.36, brightness: -6,
    redGain: 0.97, greenGain: 1.01, blueGain: 1.05,
    shadowTintR: -8, shadowTintG: -1, shadowTintB: 9,
    highlightTintR: 4, highlightTintG: 4, highlightTintB: 2,
    blackLift: 2, sCurveStrength: 0.30, vignetteStrength: 0.32, defaultGrain: 0.22
  }),
  defineStyle({
    id: 'gr_cross',
    brand: 'RICOH_GR',
    displayName: 'GR 交叉沖印',
    englishTag: 'GR CROSS PROCESS',
    shortDesc: '招牌黃綠高光與冷紫藍暗部，實驗街頭味',
    contrast: 1.22, saturation: 1.16, brightness: 0,
    redGain: 0.96, greenGain: 1.08, blueGain: 0.95,
    shadowTintR: 4, shadowTintG: -6, shadowTintB: 15,
    highlightTintR: 12, highlightTintG: 14, highlightTintB: -12,
    blackLift: 5, sCurveStrength: 0.20, vignetteStrength: 0.28, defaultGrain: 0.20
  }),

  // ========== FUJIFILM 富士系列（8 款） ==========
  defineStyle({
    id: 'fuji_classic_chrome',
    brand: 'FUJIFILM',
    displayName: 'Classic Chrome',
    englishTag: 'CLASSIC CHROME',
    shortDesc: '富士人氣首選，低飽和紀實藍青與厚實陰影',
    contrast: 1.12, saturation: 0.74, brightness: -2,
    redGain: 0.98, greenGain: 1.01, blueGain: 1.03,
    shadowTintR: -5, shadowTintG: 4, shadowTintB: 9,
    highlightTintR: 8, highlightTintG: 5, highlightTintB: -5,
    blackLift: 6, sCurveStrength: 0.16, vignetteStrength: 0.16, defaultGrain: 0.14
  }),
  defineStyle({
    id: 'fuji_classic_neg',
    brand: 'FUJIFILM',
    displayName: 'Classic Neg',
    englishTag: 'CLASSIC NEG.',
    shortDesc: '復古日系負片，暗部青綠、暖橘高光與磚紅',
    contrast: 1.18, saturation: 0.90, brightness: 0,
    redGain: 1.06, greenGain: 1.00, blueGain: 0.95,
    shadowTintR: -10, shadowTintG: 11, shadowTintB: 8,
    highlightTintR: 14, highlightTintG: 6, highlightTintB: -10,
    blackLift: 10, sCurveStrength: 0.22, vignetteStrength: 0.22, defaultGrain: 0.18
  }),
  defineStyle({
    id: 'fuji_reala_ace',
    brand: 'FUJIFILM',
    displayName: 'REALA ACE',
    englishTag: 'FUJI REALA ACE',
    shortDesc: '新世代旗艦模擬，自然通透膚色與立體反差',
    contrast: 1.10, saturation: 0.96, brightness: 2,
    redGain: 1.01, greenGain: 1.02, blueGain: 1.00,
    shadowTintR: -3, shadowTintG: 3, shadowTintB: 4,
    highlightTintR: 6, highlightTintG: 4, highlightTintB: -2,
    blackLift: 3, sCurveStrength: 0.14, vignetteStrength: 0.12, defaultGrain: 0.08
  }),
  defineStyle({
    id: 'fuji_nostalgic_neg',
    brand: 'FUJIFILM',
    displayName: '懷舊負片',
    englishTag: 'NOSTALGIC NEG.',
    shortDesc: '琥珀金黃高光與濃郁陰影，70年代畫冊感',
    contrast: 1.08, saturation: 1.04, brightness: 3,
    redGain: 1.08, greenGain: 1.01, blueGain: 0.88,
    shadowTintR: 5, shadowTintG: 2, shadowTintB: -6,
    highlightTintR: 16, highlightTintG: 10, highlightTintB: -12,
    blackLift: 9, sCurveStrength: 0.12, vignetteStrength: 0.20, defaultGrain: 0.16
  }),
  defineStyle({
    id: 'fuji_eterna',
    brand: 'FUJIFILM',
    displayName: 'ETERNA 電影',
    englishTag: 'ETERNA / CINEMA',
    shortDesc: '極柔和低反差與淡雅色彩，日劇電影質感',
    contrast: 0.88, saturation: 0.68, brightness: 4,
    redGain: 0.98, greenGain: 1.02, blueGain: 1.02,
    shadowTintR: -6, shadowTintG: 5, shadowTintB: 9,
    highlightTintR: 6, highlightTintG: 5, highlightTintB: -2,
    blackLift: 15, sCurveStrength: -0.06, vignetteStrength: 0.14, defaultGrain: 0.14
  }),
  defineStyle({
    id: 'fuji_pro400h',
    brand: 'FUJIFILM',
    displayName: 'PRO 400H',
    englishTag: 'FUJICOLOR PRO 400H',
    shortDesc: '絕版日系空氣感神片，微亮青藍與粉嫩膚色',
    contrast: 0.96, saturation: 0.92, brightness: 9,
    redGain: 0.99, greenGain: 1.04, blueGain: 1.05,
    shadowTintR: -5, shadowTintG: 8, shadowTintB: 10,
    highlightTintR: 5, highlightTintG: 6, highlightTintB: 2,
    blackLift: 13, sCurveStrength: 0.04, vignetteStrength: 0.08, defaultGrain: 0.12
  }),
  defineStyle({
    id: 'fuji_velvia',
    brand: 'FUJIFILM',
    displayName: 'Velvia 鮮豔',
    englishTag: 'VELVIA / VIVID',
    shortDesc: '風景神級反轉片，濃郁翠綠與深邃藍天',
    contrast: 1.20, saturation: 1.38, brightness: -3,
    redGain: 1.04, greenGain: 1.04, blueGain: 1.05,
    shadowTintR: -3, shadowTintG: 0, shadowTintB: 6,
    highlightTintR: 4, highlightTintG: 2, highlightTintB: 0,
    blackLift: 0, sCurveStrength: 0.18, vignetteStrength: 0.14, defaultGrain: 0.05
  }),
  defineStyle({
    id: 'fuji_acros',
    brand: 'FUJIFILM',
    displayName: 'ACROS 黑白',
    englishTag: 'FUJIFILM ACROS',
    shortDesc: '極細膩銀鹽灰階，保留豐富亮暗部細節',
    contrast: 1.22, saturation: 0, brightness: 2,
    blackLift: 4, sCurveStrength: 0.18, isMonochrome: true,
    monoR: 0.34, monoG: 0.54, monoB: 0.12, vignetteStrength: 0.18, defaultGrain: 0.20
  }),

  // ========== LEICA 徠卡系列（5 款） ==========
  defineStyle({
    id: 'leica_authentic',
    brand: 'LEICA',
    displayName: '徠卡經典',
    englishTag: 'LEICA AUTHENTIC',
    shortDesc: '招牌微暗角與油潤深暗部，立體感十足',
    contrast: 1.18, saturation: 0.94, brightness: -6,
    redGain: 1.05, greenGain: 1.00, blueGain: 0.96,
    shadowTintR: -3, shadowTintG: -2, shadowTintB: 5,
    highlightTintR: 9, highlightTintG: 5, highlightTintB: -4,
    blackLift: 0, sCurveStrength: 0.25, vignetteStrength: 0.38, defaultGrain: 0.10
  }),
  defineStyle({
    id: 'leica_vivid',
    brand: 'LEICA',
    displayName: '徠卡生動',
    englishTag: 'LEICA VIVID',
    shortDesc: '現代清透德味，明快立體且不刺眼',
    contrast: 1.14, saturation: 1.18, brightness: 3,
    redGain: 1.03, greenGain: 1.01, blueGain: 1.02,
    shadowTintR: -2, shadowTintG: 0, shadowTintB: 4,
    highlightTintR: 5, highlightTintG: 3, highlightTintB: -2,
    blackLift: 2, sCurveStrength: 0.14, vignetteStrength: 0.18, defaultGrain: 0.06
  }),
  defineStyle({
    id: 'leica_natural',
    brand: 'LEICA',
    displayName: '徠卡自然',
    englishTag: 'LEICA NATURAL',
    shortDesc: '克制沉穩的現場光影還原，耐看紀實風格',
    contrast: 1.06, saturation: 0.86, brightness: -2,
    redGain: 1.01, greenGain: 1.00, blueGain: 0.98,
    shadowTintR: -2, shadowTintG: 0, shadowTintB: 3,
    highlightTintR: 4, highlightTintG: 3, highlightTintB: -2,
    blackLift: 3, sCurveStrength: 0.12, vignetteStrength: 0.22, defaultGrain: 0.08
  }),
  defineStyle({
    id: 'leica_brass',
    brand: 'LEICA',
    displayName: '徠卡復古棕',
    englishTag: 'LEICA SEPIA BRASS',
    shortDesc: '溫潤古銅棕調典藏質感，宛如老鏡頭韻味',
    contrast: 1.16, saturation: 0.32, brightness: -2,
    redGain: 1.12, greenGain: 1.02, blueGain: 0.82,
    shadowTintR: 8, shadowTintG: 3, shadowTintB: -8,
    highlightTintR: 14, highlightTintG: 9, highlightTintB: -10,
    blackLift: 5, sCurveStrength: 0.18, vignetteStrength: 0.34, defaultGrain: 0.20
  }),
  defineStyle({
    id: 'leica_monochrom',
    brand: 'LEICA',
    displayName: '徠卡黑白',
    englishTag: 'LEICA MONOCHROM',
    shortDesc: '厚實純淨銀鹽黑白，重視高光過渡層次',
    contrast: 1.32, saturation: 0, brightness: -3,
    blackLift: 2, sCurveStrength: 0.26, isMonochrome: true,
    monoR: 0.30, monoG: 0.58, monoB: 0.12, vignetteStrength: 0.32, defaultGrain: 0.16
  }),

  // ========== KODAK 柯達底片（4 款） ==========
  defineStyle({
    id: 'kodak_portra400',
    brand: 'KODAK',
    displayName: 'Portra 400',
    englishTag: 'KODAK PORTRA 400',
    shortDesc: '人像底片之王，奶油般溫潤膚色與柔和高光',
    contrast: 1.02, saturation: 0.94, brightness: 5,
    redGain: 1.05, greenGain: 1.02, blueGain: 0.93,
    shadowTintR: 3, shadowTintG: 4, shadowTintB: 2,
    highlightTintR: 12, highlightTintG: 8, highlightTintB: -8,
    blackLift: 10, sCurveStrength: 0.08, vignetteStrength: 0.14, defaultGrain: 0.14
  }),
  defineStyle({
    id: 'kodak_gold200',
    brand: 'KODAK',
    displayName: 'Gold 200',
    englishTag: 'KODAK GOLD 200',
    shortDesc: '暖陽蜂蜜金黃色調，晴天與夕陽回憶感滿點',
    contrast: 1.12, saturation: 1.14, brightness: 3,
    redGain: 1.09, greenGain: 1.03, blueGain: 0.87,
    shadowTintR: 4, shadowTintG: 2, shadowTintB: -6,
    highlightTintR: 16, highlightTintG: 11, highlightTintB: -14,
    blackLift: 6, sCurveStrength: 0.14, vignetteStrength: 0.18, defaultGrain: 0.18
  }),
  defineStyle({
    id: 'kodak_ektar100',
    brand: 'KODAK',
    displayName: 'Ektar 100',
    englishTag: 'KODAK EKTAR 100',
    shortDesc: '超細膩極致彩度，艷麗暖紅與寶石藍天旅拍',
    contrast: 1.20, saturation: 1.30, brightness: -1,
    redGain: 1.08, greenGain: 1.00, blueGain: 1.04,
    shadowTintR: -4, shadowTintG: 0, shadowTintB: 8,
    highlightTintR: 10, highlightTintG: 4, highlightTintB: -5,
    blackLift: 0, sCurveStrength: 0.20, vignetteStrength: 0.16, defaultGrain: 0.06
  }),
  defineStyle({
    id: 'kodak_trix400',
    brand: 'KODAK',
    displayName: 'Tri-X 400',
    englishTag: 'KODAK TRI-X 400',
    shortDesc: '傳奇百年紀實黑白，硬朗反差與經典粗顆粒',
    contrast: 1.40, saturation: 0, brightness: -4,
    blackLift: 4, sCurveStrength: 0.30, isMonochrome: true,
    monoR: 0.36, monoG: 0.50, monoB: 0.14, vignetteStrength: 0.28, defaultGrain: 0.34
  }),

  // ========== CINEMA 電影膠片（3 款） ==========
  defineStyle({
    id: 'cine_800t',
    brand: 'CINEMA',
    displayName: 'CineStill 800T',
    englishTag: 'CINESTILL 800T',
    shortDesc: '夜市霓虹街拍神片，冷藍夜色配溫暖鎢絲燈',
    contrast: 1.16, saturation: 1.08, brightness: -2,
    redGain: 0.96, greenGain: 1.02, blueGain: 1.12,
    shadowTintR: -12, shadowTintG: 5, shadowTintB: 16,
    highlightTintR: 15, highlightTintG: 4, highlightTintB: -10,
    blackLift: 8, sCurveStrength: 0.20, vignetteStrength: 0.26, defaultGrain: 0.22
  }),
  defineStyle({
    id: 'cine_teal_orange',
    brand: 'CINEMA',
    displayName: '院線青橘',
    englishTag: 'TEAL & ORANGE',
    shortDesc: '好萊塢電影院線調色，冷青暗部襯托暖橘光影',
    contrast: 1.22, saturation: 1.12, brightness: -2,
    redGain: 1.06, greenGain: 1.01, blueGain: 0.96,
    shadowTintR: -14, shadowTintG: 8, shadowTintB: 14,
    highlightTintR: 16, highlightTintG: 7, highlightTintB: -12,
    blackLift: 4, sCurveStrength: 0.22, vignetteStrength: 0.24, defaultGrain: 0.12
  }),
  defineStyle({
    id: 'cine_wongkarwai',
    brand: 'CINEMA',
    displayName: '港風90年代',
    englishTag: '90S HK CINEMA',
    shortDesc: '王家衛迷離霓虹，復古翡翠暗部與暖琥珀夜色',
    contrast: 1.18, saturation: 1.04, brightness: -4,
    redGain: 1.02, greenGain: 1.07, blueGain: 0.90,
    shadowTintR: -10, shadowTintG: 14, shadowTintB: 4,
    highlightTintR: 15, highlightTintG: 9, highlightTintB: -14,
    blackLift: 9, sCurveStrength: 0.22, vignetteStrength: 0.34, defaultGrain: 0.24
  })
];

export function getBrandAccent(brandId) {
  return FILM_BRANDS.find((b) => b.id === brandId)?.accent ?? '#FF6B35';
}

export function findFilmStyle(id) {
  return FILM_STYLES.find((s) => s.id === id) ?? FILM_STYLES[0];
}
