import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * 產生柔和 4 階水彩明暗漸層貼圖（供切換「水彩手繪」風格時使用）
 */
function createWatercolorGradientMap() {
    const colors = new Uint8Array([
        125, 125, 125, 255,
        182, 182, 182, 255,
        226, 226, 226, 255,
        255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
}

/**
 * 產生高解析手繪青花開片釉瓷紋理（含顏色貼圖＋微冰裂凹凸貼圖）
 */
function createPorcelainMaps(baseColor = '#f6f0e4', inkColor = '#324d6e', rimColor = '#7d5b3b') {
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = 1024;
    colorCanvas.height = 512;
    const ctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 512;
    bumpCanvas.height = 256;
    const bctx = bumpCanvas.getContext('2d');

    // 暖瓷底色與微妙手拉坯明暗層
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
    baseGrad.addColorStop(0, baseColor);
    baseGrad.addColorStop(0.7, '#efe6d5');
    baseGrad.addColorStop(1, '#e1d4be');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1024, 512);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 256);

    // 碗口焦茶鐵鏽釉邊
    ctx.fillStyle = rimColor;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, 0, 1024, 14);
    ctx.globalAlpha = 1;

    // 細緻釉面開片冰裂紋
    ctx.strokeStyle = 'rgba(130, 110, 86, 0.14)';
    ctx.lineWidth = 1;
    bctx.strokeStyle = 'rgba(55, 55, 55, 0.45)';
    bctx.lineWidth = 1;
    for (let i = 0; i < 65; i++) {
        let x = Math.random() * 1024;
        let y = Math.random() * 512;
        ctx.beginPath();
        bctx.beginPath();
        ctx.moveTo(x, y);
        bctx.moveTo(x * 0.5, y * 0.5);
        for (let s = 0; s < 4; s++) {
            x += (Math.random() - 0.5) * 90;
            y += (Math.random() - 0.5) * 90;
            ctx.lineTo(x, y);
            bctx.lineTo(x * 0.5, y * 0.5);
        }
        ctx.stroke();
        bctx.stroke();
    }

    // 青花水墨雙線與纏枝花葉紋
    ctx.strokeStyle = inkColor;
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(1024, 44);
    ctx.lineWidth = 2.5;
    ctx.moveTo(0, 58);
    ctx.lineTo(1024, 58);
    ctx.stroke();

    ctx.globalAlpha = 0.68;
    for (let x = 28; x < 1024; x += 86) {
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 24, 145);
        ctx.quadraticCurveTo(x + 12, 95, x + 52, 145);
        ctx.stroke();

        ctx.fillStyle = inkColor;
        ctx.beginPath();
        ctx.ellipse(x + 6, 120, 14, 5.5, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + 32, 134, 12, 4.5, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + 18, 152, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    // 手拉坯細微水平旋紋（凹凸感）
    for (let y = 0; y < 256; y += 3) {
        bctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
        bctx.fillRect(0, y, 512, 1.5);
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.colorSpace = THREE.SRGBColorSpace;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.ClampToEdgeWrapping;

    return { map, bumpMap };
}

/**
 * 產生高解析手拉坯窯變粗陶貼圖（供鮮肉大餛飩湯碗使用）
 */
function createClayBowlMaps() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#4f3522');
    grad.addColorStop(0.25, '#8c6645');
    grad.addColorStop(0.7, '#d8c5a8');
    grad.addColorStop(1, '#5e4028');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // 細密窯變鐵斑與陶砂顆粒
    for (let i = 0; i < 4500; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const r = 0.7 + Math.random() * 1.9;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(42, 24, 12, 0.24)' : 'rgba(250, 238, 215, 0.14)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        bctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.35)' : 'rgba(35,35,35,0.35)';
        bctx.fillRect(x, y, r * 1.3, r * 1.3);
    }

    // 水平手拉坯旋痕
    for (let y = 0; y < 512; y += 5) {
        bctx.fillStyle = 'rgba(255,255,255,0.08)';
        bctx.fillRect(0, y, 512, 2);
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = THREE.RepeatWrapping;
    return { map, bumpMap };
}

/**
 * 產生胡桃原木紋理＋凹凸貼圖（餐桌、滷味盤、雞翅木筷）
 */
function createWoodMaps(base = '#7c4d2b', grain = '#3d200e') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 3) {
        const alpha = 0.08 + Math.random() * 0.18;
        ctx.strokeStyle = grain;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1 + Math.random() * 2.4;

        bctx.strokeStyle = y % 2 === 0 ? 'rgba(40,40,40,0.3)' : 'rgba(210,210,210,0.2)';
        bctx.lineWidth = 1.5;

        ctx.beginPath();
        bctx.beginPath();
        ctx.moveTo(0, y);
        bctx.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) {
            const wave = Math.sin((x + y * 1.4) * 0.018) * 5 + Math.cos(x * 0.04) * 2;
            ctx.lineTo(x, y + wave);
            bctx.lineTo(x, y + wave);
        }
        ctx.stroke();
        bctx.stroke();
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;

    const bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
}

/**
 * 產生油潑辣子紅油醬汁高解析寫實貼圖（辣椒碎＋花椒油光＋白芝麻＋凹凸油花）
 */
function createChiliOilMaps() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    const bg = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
    bg.addColorStop(0, '#c4230c');
    bg.addColorStop(0.55, '#8f1608');
    bg.addColorStop(1, '#3d0a04');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    bctx.fillStyle = '#7c7c7c';
    bctx.fillRect(0, 0, 512, 512);

    // 亮紅浮油光暈圈
    for (let i = 0; i < 65; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const r = 6 + Math.random() * 22;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, 'rgba(255, 115, 45, 0.45)');
        g.addColorStop(0.7, 'rgba(214, 42, 16, 0.16)');
        g.addColorStop(1, 'rgba(214, 42, 16, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        bctx.fillStyle = 'rgba(215, 215, 215, 0.25)';
        bctx.beginPath();
        bctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
        bctx.fill();
    }

    // 數百片紅辣椒碎與深紅辣椒籽
    for (let i = 0; i < 420; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.random() * Math.PI);
        if (i % 6 === 0) {
            // 白芝麻
            ctx.fillStyle = '#fae8b8';
            ctx.beginPath();
            ctx.ellipse(0, 0, 3.8, 1.9, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (i % 4 === 0) {
            // 焦香辣椒片
            ctx.fillStyle = '#470904';
            ctx.fillRect(-3.5, -2.5, 7, 5);
        } else {
            // 鮮紅二荊條碎
            ctx.fillStyle = '#e03516';
            ctx.fillRect(-4, -2, 8, 4.5);
        }
        ctx.restore();

        bctx.fillStyle = '#d8d8d8';
        bctx.fillRect(x - 2, y - 2, 4, 4);
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
}

/**
 * 產生裹油手打麵條紋理（微黃小麥麵條沾染紅油、微粒辣椒與芝麻）
 */
function createCoatedNoodleTexture(spicyLevel = 0.65) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = spicyLevel > 0.5 ? '#ebba6a' : '#f4d996';
    ctx.fillRect(0, 0, 256, 256);

    // 紅油不均勻裹覆光斑
    for (let i = 0; i < Math.round(90 * spicyLevel); i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        const r = 8 + Math.random() * 26;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(206, 48, 16, 0.72)');
        g.addColorStop(1, 'rgba(206, 48, 16, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // 沾附在麵條上的細碎辣椒與芝麻
    for (let i = 0; i < Math.round(130 * spicyLevel); i++) {
        ctx.fillStyle = i % 4 === 0 ? '#fff2cc' : '#a8190b';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 3.5, 2.5);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * 產生半透手工水餃皮寫實貼圖（中央微透翠綠高麗菜與溫潤粉肉餡，邊緣厚白麵粉）
 */
function createDumplingSkinMaps() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    ctx.fillStyle = '#fbf2dc';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // 肚腹微透高麗菜翠綠與肉餡暖粉的次表面暈影
    const g1 = ctx.createRadialGradient(256, 315, 22, 256, 315, 170);
    g1.addColorStop(0, 'rgba(132, 168, 98, 0.34)');
    g1.addColorStop(0.55, 'rgba(218, 152, 120, 0.18)');
    g1.addColorStop(1, 'rgba(251, 242, 220, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 512, 512);

    // 細小麵皮筋絡與微濕反光紋
    for (let i = 0; i < 1200; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,244,0.22)' : 'rgba(214,195,160,0.14)';
        ctx.fillRect(x, y, 4, 2);
        bctx.fillStyle = i % 2 === 0 ? 'rgba(165,165,165,0.35)' : 'rgba(95,95,95,0.35)';
        bctx.fillRect(x, y, 5, 2.5);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(b);
    return { map, bumpMap };
}

/**
 * 產生琥珀老滷豆干蜂窩氣孔與醬汁光澤貼圖
 */
function createBraisedTofuMaps() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#9c541f');
    grad.addColorStop(0.5, '#7c3c14');
    grad.addColorStop(1, '#59280b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, 512, 512);

    // 老滷豆干真實細微蜂窩氣孔與切面紋
    for (let i = 0; i < 850; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const rx = 1.5 + Math.random() * 4.5;
        const ry = 1.0 + Math.random() * 2.5;
        ctx.fillStyle = i % 4 === 0 ? 'rgba(214, 148, 82, 0.25)' : 'rgba(42, 16, 4, 0.36)';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();

        bctx.fillStyle = '#262626';
        bctx.beginPath();
        bctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        bctx.fill();
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(b);
    return { map, bumpMap };
}

/**
 * 產生大理石筋絡老滷牛腱切片寫實貼圖
 */
function createBeefShankMaps() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    ctx.fillStyle = '#5c2c16';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#7e7e7e';
    bctx.fillRect(0, 0, 512, 512);

    // 牛肉纖維肌理
    for (let i = 0; i < 500; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(122, 62, 34, 0.35)' : 'rgba(48, 18, 8, 0.4)';
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 18 + Math.random() * 28, 3);
    }

    // 晶亮半透明琥珀牛筋大理石脈絡
    ctx.strokeStyle = 'rgba(235, 186, 128, 0.78)';
    bctx.strokeStyle = 'rgba(235, 235, 235, 0.7)';
    for (let j = 0; j < 22; j++) {
        ctx.lineWidth = 2.5 + Math.random() * 4.5;
        bctx.lineWidth = ctx.lineWidth;
        let x = Math.random() * 512;
        let y = Math.random() * 512;
        ctx.beginPath();
        bctx.beginPath();
        ctx.moveTo(x, y);
        bctx.moveTo(x, y);
        for (let s = 0; s < 5; s++) {
            x += (Math.random() - 0.5) * 140;
            y += (Math.random() - 0.5) * 140;
            ctx.lineTo(x, y);
            bctx.lineTo(x, y);
        }
        ctx.stroke();
        bctx.stroke();
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(b);
    return { map, bumpMap };
}

/**
 * 產生晶亮流心糖心蛋切面貼圖（焦糖蛋白外緣＋橘紅亮澤半流心蛋黃）
 */
function createSoftEggCutTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    const outer = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
    outer.addColorStop(0, '#fcf3df');
    outer.addColorStop(0.75, '#f4e3c1');
    outer.addColorStop(0.92, '#b87132');
    outer.addColorStop(1, '#7a4014');
    ctx.fillStyle = outer;
    ctx.fillRect(0, 0, 256, 256);

    const yolk = ctx.createRadialGradient(128, 134, 8, 128, 134, 62);
    yolk.addColorStop(0, '#ff6a00');
    yolk.addColorStop(0.55, '#f59212');
    yolk.addColorStop(0.88, '#f7b933');
    yolk.addColorStop(1, 'rgba(247, 185, 51, 0)');
    ctx.fillStyle = yolk;
    ctx.beginPath();
    ctx.arc(128, 134, 64, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * 產生清澈金黃高湯＋漂浮油花圓圈＋水波凹凸貼圖
 */
function createGoldenBrothMaps() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = 512;
    b.height = 512;
    const bctx = b.getContext('2d');

    const bg = ctx.createRadialGradient(256, 256, 18, 256, 256, 256);
    bg.addColorStop(0, '#e8b654');
    bg.addColorStop(0.6, '#c98e2e');
    bg.addColorStop(1, '#7a4c14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // 數十個閃亮金黃雞油花光圈
    for (let i = 0; i < 85; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const r = 3 + Math.random() * 14;
        ctx.strokeStyle = 'rgba(255, 240, 175, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 224, 130, 0.22)';
        ctx.fill();

        bctx.strokeStyle = 'rgba(220,220,220,0.45)';
        bctx.lineWidth = 2;
        bctx.beginPath();
        bctx.arc(x, y, r, 0, Math.PI * 2);
        bctx.stroke();
    }

    // 微細同心水波紋
    for (let rad = 30; rad < 245; rad += 28) {
        bctx.strokeStyle = 'rgba(180,180,180,0.22)';
        bctx.lineWidth = 5;
        bctx.beginPath();
        bctx.arc(256, 256, rad, 0, Math.PI * 2);
        bctx.stroke();
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
}

/**
 * 產生柔和白煙與暖塵粒子精靈貼圖
 */
function createSoftCircleTexture(innerColor, outerColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, outerColor);
    grad.addColorStop(1, 'rgba(255, 248, 232, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * 產生柔和桌面接觸陰影貼圖
 */
function createShadowBlobTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
    grad.addColorStop(0, 'rgba(16, 7, 2, 0.65)');
    grad.addColorStop(0.52, 'rgba(28, 12, 4, 0.28)');
    grad.addColorStop(1, 'rgba(28, 12, 4, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
}

/**
 * 頂點雕塑：打造真正手工捏褶、彎月弧度、圓潤肚腹的元寶水餃幾何體
 */
function createSculptedDumplingGeometry() {
    const geo = new THREE.SphereGeometry(0.24, 36, 26);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // 橫向拉長成元寶身形，縱向略扁平貼盤底
        let x = v.x * 1.62;
        let y = v.y * 0.88;
        let z = v.z * 0.96;

        // 底部平壓貼合盤面
        if (y < -0.08) {
            y = -0.08 + (y + 0.08) * 0.22;
        }

        // 彎月弧線：兩端微微向後彎折上翹
        const nx = x / 0.39;
        z -= nx * nx * 0.11;
        y += nx * nx * 0.055;

        // 頂脊收薄並捏出 7 道清晰波浪手工摺紋！
        if (y > 0.05) {
            const ridgeFactor = Math.min(1, (y - 0.05) / 0.16);
            z *= 1 - ridgeFactor * 0.72;
            const pleatWave = Math.sin(nx * Math.PI * 7.0) * 0.026 * ridgeFactor * Math.max(0, 1 - nx * nx * 0.85);
            z += pleatWave;
            y += Math.abs(Math.sin(nx * Math.PI * 7.0)) * 0.015 * ridgeFactor;
        }

        pos.setXYZ(i, x, y + 0.1, z);
    }
    geo.computeVertexNormals();
    return geo;
}

/**
 * 頂點雕塑：打造鮮肉大餛飩飄逸皺摺薄紗尾裙
 */
function createSculptedWontonSkirtGeometry() {
    const geo = new THREE.ConeGeometry(0.32, 0.34, 28, 10, true);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const ang = Math.atan2(v.z, v.x);
        const skirtRatio = Math.max(0, (0.17 - v.y) / 0.34);
        const ripple = Math.sin(ang * 5.0 + skirtRatio * 4.0) * 0.065 * skirtRatio;
        const ripple2 = Math.cos(ang * 8.0) * 0.028 * skirtRatio;
        const r = Math.hypot(v.x, v.z) + ripple + ripple2;
        pos.setXYZ(i, Math.cos(ang) * r, v.y + Math.sin(ang * 3.0) * 0.03 * skirtRatio, Math.sin(ang) * r);
    }
    geo.computeVertexNormals();
    return geo;
}

/**
 * 建立一雙高質感雞翅木筷子（開陰影與溫潤木蠟反光）
 */
function createChopsticks(woodMat) {
    const pair = new THREE.Group();
    const stickGeo = new THREE.CylinderGeometry(0.016, 0.031, 2.38, 14);
    stickGeo.rotateZ(Math.PI / 2);

    const s1 = new THREE.Mesh(stickGeo, woodMat);
    s1.position.set(0, 0, 0.058);
    s1.rotation.y = 0.035;
    s1.castShadow = true;

    const s2 = new THREE.Mesh(stickGeo, woodMat);
    s2.position.set(0, 0, -0.058);
    s2.rotation.y = -0.035;
    s2.castShadow = true;

    pair.add(s1, s2);
    return pair;
}

/**
 * 根據 renderMode ('realistic' | 'watercolor') 建構高精細 3D 料理模型
 */
function buildDishGroup(dishId, renderMode, shared) {
    const { gradientMap } = shared;
    const isReal = renderMode !== 'watercolor';
    const root = new THREE.Group();
    const animatedRefs = {
        floaters: [],
        chopsticks: null,
        soupMesh: null,
        soupBump: null,
        chiliGlow: null,
        oilStreamTex: null,
    };

    const porcelainMaps = createPorcelainMaps();
    const woodMaps = createWoodMaps('#82502c', '#3c1e0c');
    const darkWoodMaps = createWoodMaps('#4b2914', '#1d0d05');
    const chiliMaps = createChiliOilMaps();

    const makePorcelainMat = (maps = porcelainMaps) =>
        isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: maps.map,
                  bumpMap: maps.bumpMap,
                  bumpScale: 0.008,
                  roughness: 0.22,
                  metalness: 0.02,
                  clearcoat: 0.95,
                  clearcoatRoughness: 0.08,
                  side: THREE.DoubleSide,
              })
            : new THREE.MeshToonMaterial({ map: maps.map, gradientMap, side: THREE.DoubleSide });

    const porcelainMat = makePorcelainMat();
    const darkWoodMat = isReal
        ? new THREE.MeshPhysicalMaterial({
              map: darkWoodMaps.map,
              bumpMap: darkWoodMaps.bumpMap,
              bumpScale: 0.012,
              roughness: 0.42,
              clearcoat: 0.35,
              clearcoatRoughness: 0.28,
          })
        : new THREE.MeshToonMaterial({ map: darkWoodMaps.map, gradientMap });

    const warmWoodMat = isReal
        ? new THREE.MeshPhysicalMaterial({
              map: woodMaps.map,
              bumpMap: woodMaps.bumpMap,
              bumpScale: 0.016,
              roughness: 0.48,
              clearcoat: 0.28,
              clearcoatRoughness: 0.35,
          })
        : new THREE.MeshToonMaterial({ map: woodMaps.map, gradientMap });

    const chiliOilMat = isReal
        ? new THREE.MeshPhysicalMaterial({
              map: chiliMaps.map,
              bumpMap: chiliMaps.bumpMap,
              bumpScale: 0.02,
              color: '#ffded6',
              emissive: '#6e1005',
              emissiveIntensity: 0.32,
              roughness: 0.14,
              metalness: 0.04,
              clearcoat: 1.0,
              clearcoatRoughness: 0.04,
          })
        : new THREE.MeshStandardMaterial({
              map: chiliMaps.map,
              emissive: '#5a0c04',
              emissiveIntensity: 0.38,
              roughness: 0.2,
          });

    const scallionMat = isReal
        ? new THREE.MeshPhysicalMaterial({
              color: '#3f8f32',
              roughness: 0.32,
              clearcoat: 0.65,
              clearcoatRoughness: 0.18,
          })
        : new THREE.MeshToonMaterial({ color: '#4d9a3e', gradientMap });

    const sesameMat = new THREE.MeshStandardMaterial({ color: '#f9ebbf', roughness: 0.38 });

    if (dishId === 'chili-noodle') {
        // 1. 青花開片釉大麵碗
        const bowlPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.68, 0.0),
            new THREE.Vector2(0.75, 0.12),
            new THREE.Vector2(1.22, 0.54),
            new THREE.Vector2(1.4, 0.96),
            new THREE.Vector2(1.34, 0.98),
            new THREE.Vector2(1.15, 0.56),
            new THREE.Vector2(0.66, 0.14),
            new THREE.Vector2(0.0, 0.12),
        ];
        const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 64), porcelainMat);
        bowl.castShadow = true;
        bowl.receiveShadow = true;
        root.add(bowl);

        // 2. 閃亮油潑辣子紅油底湯
        const sauceDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.08, 0.06, 48), chiliOilMat);
        sauceDisc.position.y = 0.66;
        sauceDisc.receiveShadow = true;
        root.add(sauceDisc);
        animatedRefs.chiliGlow = chiliOilMat;

        // 3. 55 條裹著亮紅辣油的手打細拉麵（層次交錯堆疊）
        const noodleTexRich = createCoatedNoodleTexture(0.85);
        const noodleTexLight = createCoatedNoodleTexture(0.4);
        const makeNoodleMat = (tex) =>
            isReal
                ? new THREE.MeshPhysicalMaterial({
                      map: tex,
                      roughness: 0.26,
                      clearcoat: 0.88,
                      clearcoatRoughness: 0.12,
                  })
                : new THREE.MeshToonMaterial({ map: tex, gradientMap });

        const richNoodleMat = makeNoodleMat(noodleTexRich);
        const lightNoodleMat = makeNoodleMat(noodleTexLight);

        for (let i = 0; i < 52; i++) {
            const pts = [];
            const layer = Math.floor(i / 18);
            const baseR = 0.1 + ((i * 0.618) % 1) * 0.92;
            const startAng = i * 1.15;
            const span = Math.PI * (0.85 + (i % 4) * 0.25);
            for (let s = 0; s <= 10; s++) {
                const t = s / 10;
                const ang = startAng + t * span;
                const r = Math.min(1.06, Math.max(0.06, baseR + Math.sin(t * Math.PI * 3 + i) * 0.1));
                const dome = Math.max(0, 1 - (r / 1.12) ** 2) * 0.18;
                const y = 0.67 + layer * 0.04 + dome + Math.sin(t * Math.PI * 2 + i) * 0.032;
                pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
            }
            const curve = new THREE.CatmullRomCurve3(pts);
            const tube = new THREE.Mesh(
                new THREE.TubeGeometry(curve, 22, 0.022 + (i % 3) * 0.003, 8, false),
                i % 2 === 0 ? richNoodleMat : lightNoodleMat
            );
            tube.castShadow = true;
            tube.receiveShadow = true;
            root.add(tube);
        }

        // 4. 雞翅木筷高高挑起一束油亮垂墜拉麵
        const liftGroup = new THREE.Group();
        for (let j = -4; j <= 4; j++) {
            const jOff = j * 0.036;
            const zOff = (j % 3) * 0.025;
            const liftCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(0.18 + jOff * 1.2, 0.72, 0.12 + zOff),
                new THREE.Vector3(0.26 + jOff, 1.16, 0.05 + zOff),
                new THREE.Vector3(0.35 + jOff * 0.85, 1.48, -0.01 + zOff * 0.6),
                new THREE.Vector3(0.45 + jOff * 1.05, 1.12, -0.13 + zOff),
                new THREE.Vector3(0.52 + jOff * 1.1, 0.76, -0.2 + zOff),
            ]);
            const strand = new THREE.Mesh(
                new THREE.TubeGeometry(liftCurve, 24, 0.024, 8, false),
                j % 2 === 0 ? richNoodleMat : lightNoodleMat
            );
            strand.castShadow = true;
            liftGroup.add(strand);
        }
        const chopsticks = createChopsticks(darkWoodMat);
        chopsticks.position.set(1.08, 1.48, 0.02);
        chopsticks.rotation.set(0.09, -0.14, 0.16);
        liftGroup.add(chopsticks);
        root.add(liftGroup);
        animatedRefs.chopsticks = liftGroup;

        // 5. 上方瓷湯匙傾瀉「動態流動亮紅油潑辣子柱」（呼應第 3 話神級封面！）
        const spoonGroup = new THREE.Group();
        const spoonBowl = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 24, 16, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
            porcelainMat
        );
        spoonBowl.scale.set(1.22, 0.65, 0.92);
        spoonGroup.add(spoonBowl);

        const spoonOil = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.04, 24), chiliOilMat);
        spoonOil.position.set(0.02, -0.03, 0);
        spoonGroup.add(spoonOil);

        const spoonHandle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.11), porcelainMat);
        spoonHandle.position.set(-0.52, 0.12, 0);
        spoonHandle.rotation.z = -0.34;
        spoonGroup.add(spoonHandle);

        spoonGroup.position.set(-0.32, 1.88, 0.06);
        spoonGroup.rotation.z = -0.32;
        root.add(spoonGroup);

        // 動態垂流紅油柱（UV 持續向下流動）
        const streamTex = createChiliOilMaps().map;
        streamTex.repeat.set(1, 2.5);
        const oilStreamMat = new THREE.MeshPhysicalMaterial({
            map: streamTex,
            color: '#ff4b2b',
            emissive: '#941404',
            emissiveIntensity: 0.4,
            transparent: true,
            opacity: 0.9,
            roughness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
        });
        const streamPts = [
            new THREE.Vector2(0.062, 0.0),
            new THREE.Vector2(0.034, 0.35),
            new THREE.Vector2(0.028, 0.72),
            new THREE.Vector2(0.046, 1.08),
        ];
        const oilStream = new THREE.Mesh(new THREE.LatheGeometry(streamPts, 18), oilStreamMat);
        oilStream.position.set(-0.08, 0.75, 0.06);
        root.add(oilStream);
        animatedRefs.oilStreamTex = streamTex;

        // 6. 翠綠蔥花圈、白芝麻、鮮紅辣椒片
        const chiliBitMat = new THREE.MeshPhysicalMaterial({ color: '#c41c0c', roughness: 0.22, clearcoat: 0.9 });
        for (let i = 0; i < 64; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 0.95;
            const kind = i % 3;
            const bit = new THREE.Mesh(
                kind === 0
                    ? new THREE.TorusGeometry(0.032, 0.012, 6, 12)
                    : kind === 1
                    ? new THREE.SphereGeometry(0.015, 6, 6)
                    : new THREE.BoxGeometry(0.042, 0.012, 0.028),
                kind === 0 ? scallionMat : kind === 1 ? sesameMat : chiliBitMat
            );
            const dome = Math.max(0, 1 - (r / 1.1) ** 2) * 0.16;
            bit.position.set(Math.cos(a) * r, 0.8 + dome + Math.random() * 0.05, Math.sin(a) * r);
            bit.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
            root.add(bit);
        }

        // 7. 右前側紅油沾鮮肉大餛飩小碟
        const saucerPts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.32, 0),
            new THREE.Vector2(0.47, 0.16),
            new THREE.Vector2(0.43, 0.17),
            new THREE.Vector2(0.29, 0.04),
            new THREE.Vector2(0, 0.04),
        ];
        const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 36), porcelainMat);
        saucer.position.set(1.22, 0, 0.9);
        saucer.castShadow = true;
        saucer.receiveShadow = true;
        root.add(saucer);

        const saucerOil = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.03, 28), chiliOilMat);
        saucerOil.position.set(1.22, 0.072, 0.9);
        root.add(saucerOil);

        const dumpMaps = createDumplingSkinMaps();
        const miniDump = new THREE.Mesh(
            createSculptedDumplingGeometry(),
            new THREE.MeshPhysicalMaterial({
                map: dumpMaps.map,
                bumpMap: dumpMaps.bumpMap,
                bumpScale: 0.008,
                roughness: 0.3,
                clearcoat: 0.85,
            })
        );
        miniDump.scale.setScalar(0.84);
        miniDump.position.set(1.22, 0.08, 0.9);
        miniDump.rotation.y = 0.65;
        miniDump.castShadow = true;
        root.add(miniDump);
    } else if (dishId === 'dumpling') {
        // 1. 手繪青花寬沿白瓷大盤
        const platePts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.96, 0),
            new THREE.Vector2(1.52, 0.2),
            new THREE.Vector2(1.56, 0.25),
            new THREE.Vector2(1.46, 0.27),
            new THREE.Vector2(0.93, 0.08),
            new THREE.Vector2(0, 0.07),
        ];
        const plate = new THREE.Mesh(new THREE.LatheGeometry(platePts, 64), porcelainMat);
        plate.castShadow = true;
        plate.receiveShadow = true;
        root.add(plate);

        // 2. 9 顆頂點精雕「九褶薄皮元寶水餃」（帶微濕水光與透出高麗菜餡色）
        const dumpMaps = createDumplingSkinMaps();
        const dumpGeo = createSculptedDumplingGeometry();
        const dumpMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: dumpMaps.map,
                  bumpMap: dumpMaps.bumpMap,
                  bumpScale: 0.012,
                  roughness: 0.34,
                  metalness: 0.0,
                  clearcoat: 0.78,
                  clearcoatRoughness: 0.16,
                  sheen: 0.45,
                  sheenColor: new THREE.Color('#fff7e0'),
              })
            : new THREE.MeshToonMaterial({ map: dumpMaps.map, gradientMap });

        for (let i = 0; i < 7; i++) {
            const ang = (i / 7) * Math.PI * 2;
            const d = new THREE.Mesh(dumpGeo, dumpMat);
            d.position.set(Math.cos(ang) * 0.82, 0.085, Math.sin(ang) * 0.82);
            d.rotation.set(0.08, -ang + Math.PI * 0.48, 0.06);
            d.castShadow = true;
            d.receiveShadow = true;
            root.add(d);
            animatedRefs.floaters.push({ mesh: d, baseY: d.position.y, phase: i * 0.8 });
        }
        for (let i = 0; i < 2; i++) {
            const d = new THREE.Mesh(dumpGeo, dumpMat);
            d.position.set(i === 0 ? -0.24 : 0.24, 0.12, i === 0 ? -0.14 : 0.16);
            d.rotation.set(0.05, i === 0 ? 0.52 : -0.95, -0.06);
            d.castShadow = true;
            d.receiveShadow = true;
            root.add(d);
            animatedRefs.floaters.push({ mesh: d, baseY: d.position.y, phase: i * 1.9 + 1.0 });
        }

        // 3. 雞翅木筷夾起一顆焦點元寶水餃（底緣沾著油亮紅油點！）
        const heroGroup = new THREE.Group();
        const heroDump = new THREE.Mesh(dumpGeo, dumpMat);
        heroDump.position.set(0, 0.94, 0);
        heroDump.rotation.set(0.16, 0.38, -0.14);
        heroDump.scale.setScalar(1.06);
        heroDump.castShadow = true;
        heroGroup.add(heroDump);

        // 水餃下緣將滴未滴的亮紅辣油珠
        const oilDrop = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), chiliOilMat);
        oilDrop.scale.set(0.82, 1.35, 0.82);
        oilDrop.position.set(-0.04, 0.78, 0.06);
        heroGroup.add(oilDrop);

        const chopsticks = createChopsticks(darkWoodMat);
        chopsticks.position.set(0.92, 1.05, 0);
        chopsticks.rotation.set(0.04, -0.1, 0.14);
        heroGroup.add(chopsticks);
        root.add(heroGroup);
        animatedRefs.chopsticks = heroGroup;

        // 4. 青花沾醬小碟（深琥珀烏醋紅油＋細蔥花＋白芝麻）
        const dipPts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.33, 0),
            new THREE.Vector2(0.47, 0.15),
            new THREE.Vector2(0.42, 0.16),
            new THREE.Vector2(0.29, 0.04),
            new THREE.Vector2(0, 0.04),
        ];
        const dipDish = new THREE.Mesh(new THREE.LatheGeometry(dipPts, 36), porcelainMat);
        dipDish.position.set(-1.3, 0, 0.94);
        dipDish.castShadow = true;
        dipDish.receiveShadow = true;
        root.add(dipDish);

        const dipLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.29, 0.03, 28), chiliOilMat);
        dipLiquid.position.set(-1.3, 0.075, 0.94);
        root.add(dipLiquid);

        for (let k = 0; k < 12; k++) {
            const c = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.011, 6, 10), scallionMat);
            c.position.set(-1.3 + (Math.random() - 0.5) * 0.36, 0.098, 0.94 + (Math.random() - 0.5) * 0.36);
            c.rotation.x = Math.PI / 2;
            root.add(c);
        }
    } else if (dishId === 'braised') {
        // 1. 溫潤胡桃木長橢圓凹盤
        const trayGeo = new THREE.CylinderGeometry(1.48, 1.3, 0.17, 56);
        trayGeo.scale(1.14, 1.0, 0.84);
        const tray = new THREE.Mesh(trayGeo, warmWoodMat);
        tray.position.y = 0.085;
        tray.castShadow = true;
        tray.receiveShadow = true;
        root.add(tray);

        const trayInnerGeo = new THREE.CylinderGeometry(1.34, 1.2, 0.04, 56);
        trayInnerGeo.scale(1.12, 1.0, 0.82);
        const trayInner = new THREE.Mesh(trayInnerGeo, darkWoodMat);
        trayInner.position.y = 0.155;
        trayInner.receiveShadow = true;
        root.add(trayInner);

        // 2. 蜂窩氣孔琥珀老滷豆干（微油亮切塊斜排 7 塊）
        const tofuMaps = createBraisedTofuMaps();
        const tofuMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: tofuMaps.map,
                  bumpMap: tofuMaps.bumpMap,
                  bumpScale: 0.022,
                  roughness: 0.32,
                  clearcoat: 0.72,
                  clearcoatRoughness: 0.18,
              })
            : new THREE.MeshToonMaterial({ map: tofuMaps.map, gradientMap });

        for (let i = 0; i < 7; i++) {
            const tofu = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.15, 0.3), tofuMat);
            tofu.position.set(
                -0.9 + (i % 3) * 0.25,
                0.24 + Math.floor(i / 3) * 0.13,
                -0.28 + (i % 2) * 0.28
            );
            tofu.rotation.set(0.08, 0.28 + i * 0.16, (i % 2 === 0 ? 1 : -1) * 0.12);
            tofu.castShadow = true;
            tofu.receiveShadow = true;
            root.add(tofu);
        }

        // 3. 大理石筋絡老滷牛腱切片（6 片扇形油亮鋪陳）
        const beefMaps = createBeefShankMaps();
        const beefMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: beefMaps.map,
                  bumpMap: beefMaps.bumpMap,
                  bumpScale: 0.018,
                  roughness: 0.28,
                  clearcoat: 0.88,
                  clearcoatRoughness: 0.12,
              })
            : new THREE.MeshToonMaterial({ map: beefMaps.map, gradientMap });

        for (let s = 0; s < 6; s++) {
            const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.055, 24), beefMat);
            slice.scale.set(1.38, 1.0, 0.76);
            slice.position.set(-0.14 + s * 0.17, 0.23 + s * 0.022, -0.44 + s * 0.05);
            slice.rotation.set(0.36, 0.18 * s - 0.3, -0.26);
            slice.castShadow = true;
            slice.receiveShadow = true;
            root.add(slice);
        }

        // 4. 切半晶亮流心糖心老滷蛋（2 半，外滷焦糖、內濕亮橘紅流心！）
        const eggShellMat = isReal
            ? new THREE.MeshPhysicalMaterial({ color: '#9c5a27', roughness: 0.28, clearcoat: 0.82 })
            : new THREE.MeshToonMaterial({ color: '#b5743c', gradientMap });
        const eggCutTex = createSoftEggCutTexture();
        const eggCutMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: eggCutTex,
                  roughness: 0.18,
                  clearcoat: 0.95,
                  clearcoatRoughness: 0.06,
              })
            : new THREE.MeshToonMaterial({ map: eggCutTex, gradientMap });
        const yolkDomeMat = new THREE.MeshPhysicalMaterial({
            color: '#f7780f',
            emissive: '#6e2800',
            emissiveIntensity: 0.18,
            roughness: 0.12,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
        });

        for (let e = 0; e < 2; e++) {
            const eggGroup = new THREE.Group();
            const halfWhite = new THREE.Mesh(
                new THREE.SphereGeometry(0.29, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
                eggShellMat
            );
            halfWhite.scale.set(1.0, 0.82, 1.26);
            halfWhite.rotation.x = Math.PI;
            halfWhite.castShadow = true;
            eggGroup.add(halfWhite);

            const cutFace = new THREE.Mesh(new THREE.CircleGeometry(0.285, 28), eggCutMat);
            cutFace.rotation.x = -Math.PI / 2;
            cutFace.scale.set(1.0, 1.25, 1.0);
            cutFace.position.y = 0.005;
            eggGroup.add(cutFace);

            const yolkDome = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), yolkDomeMat);
            yolkDome.scale.set(1.0, 0.36, 1.08);
            yolkDome.position.set(0, 0.025, 0.02);
            eggGroup.add(yolkDome);

            eggGroup.position.set(0.76 + e * 0.35, 0.33, -0.14 + e * 0.36);
            eggGroup.rotation.set(0.25, -0.45 + e * 0.72, -0.18);
            root.add(eggGroup);
        }

        // 5. 濕亮墨綠滷海帶結（3 捲寬帶層疊）
        const kelpMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  color: '#244023',
                  roughness: 0.25,
                  clearcoat: 0.85,
                  clearcoatRoughness: 0.14,
              })
            : new THREE.MeshToonMaterial({ color: '#2f4e2e', gradientMap });

        for (let k = 0; k < 3; k++) {
            const kelp = new THREE.Mesh(new THREE.TorusKnotGeometry(0.15, 0.044, 48, 10, 2, 3), kelpMat);
            kelp.scale.set(1.15, 0.52, 1.05);
            kelp.position.set(-0.08 + k * 0.3, 0.26 + (k % 2) * 0.05, 0.44 - k * 0.14);
            kelp.rotation.set(Math.PI / 2.2, k * 0.9, 0.18);
            kelp.castShadow = true;
            root.add(kelp);
        }

        // 6. 灑落翠綠蔥花圈、細紅辣椒絲與白芝麻
        const chiliSliceMat = new THREE.MeshPhysicalMaterial({ color: '#d62414', roughness: 0.22, clearcoat: 0.85 });
        for (let i = 0; i < 55; i++) {
            const rx = (Math.random() - 0.5) * 2.05;
            const rz = (Math.random() - 0.5) * 1.28;
            const kind = i % 4;
            const mesh = new THREE.Mesh(
                kind === 0
                    ? new THREE.TorusGeometry(0.036, 0.013, 6, 12)
                    : kind === 1
                    ? new THREE.CylinderGeometry(0.009, 0.009, 0.18, 6)
                    : new THREE.SphereGeometry(0.016, 6, 6),
                kind === 0 ? scallionMat : kind === 1 ? chiliSliceMat : sesameMat
            );
            mesh.position.set(rx, 0.45 + Math.random() * 0.12, rz);
            mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
            root.add(mesh);
        }

        const chopsticks = createChopsticks(darkWoodMat);
        chopsticks.position.set(0.32, 0.22, 1.24);
        chopsticks.rotation.y = 0.06;
        root.add(chopsticks);
        animatedRefs.chopsticks = chopsticks;
    } else {
        // 深夜鮮肉大餛飩湯（手拉坯窯變粗陶碗＋油花波紋清湯＋薄紗皺摺大餛飩）
        const clayMaps = createClayBowlMaps();
        const clayMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: clayMaps.map,
                  bumpMap: clayMaps.bumpMap,
                  bumpScale: 0.024,
                  roughness: 0.62,
                  clearcoat: 0.35,
                  clearcoatRoughness: 0.38,
                  side: THREE.DoubleSide,
              })
            : new THREE.MeshToonMaterial({ map: clayMaps.map, gradientMap, side: THREE.DoubleSide });

        const soupBowlPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.65, 0.0),
            new THREE.Vector2(0.73, 0.14),
            new THREE.Vector2(1.2, 0.6),
            new THREE.Vector2(1.36, 0.98),
            new THREE.Vector2(1.29, 1.0),
            new THREE.Vector2(1.12, 0.6),
            new THREE.Vector2(0.65, 0.16),
            new THREE.Vector2(0.0, 0.14),
        ];
        const bowl = new THREE.Mesh(new THREE.LatheGeometry(soupBowlPts, 64), clayMat);
        bowl.castShadow = true;
        bowl.receiveShadow = true;
        root.add(bowl);

        // 動態油花波紋澄澈金黃高湯
        const brothMaps = createGoldenBrothMaps();
        const soupMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  map: brothMaps.map,
                  bumpMap: brothMaps.bumpMap,
                  bumpScale: 0.018,
                  color: '#ffe5a3',
                  emissive: '#6e4308',
                  emissiveIntensity: 0.24,
                  transparent: true,
                  opacity: 0.86,
                  roughness: 0.08,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.03,
              })
            : new THREE.MeshStandardMaterial({
                  map: brothMaps.map,
                  transparent: true,
                  opacity: 0.85,
                  roughness: 0.15,
              });

        const soupMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.08, 0.08, 56), soupMat);
        soupMesh.position.y = 0.74;
        soupMesh.receiveShadow = true;
        root.add(soupMesh);
        animatedRefs.soupMesh = soupMesh;
        animatedRefs.soupBump = brothMaps.bumpMap;

        // 6 顆飽滿鮮肉大餛飩（薄皮微透粉紅肉餡＋有機波浪皺摺薄紗尾裙）
        const coreMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  color: '#f2c8ab',
                  roughness: 0.32,
                  clearcoat: 0.8,
                  clearcoatRoughness: 0.15,
                  sheen: 0.5,
                  sheenColor: new THREE.Color('#fff5e0'),
              })
            : new THREE.MeshToonMaterial({ color: '#f5d4bc', gradientMap });

        const skirtMat = isReal
            ? new THREE.MeshPhysicalMaterial({
                  color: '#fff9ed',
                  roughness: 0.24,
                  clearcoat: 0.85,
                  transparent: true,
                  opacity: 0.88,
                  side: THREE.DoubleSide,
              })
            : new THREE.MeshToonMaterial({
                  color: '#fff8ea',
                  gradientMap,
                  transparent: true,
                  opacity: 0.9,
                  side: THREE.DoubleSide,
              });

        const skirtGeo = createSculptedWontonSkirtGeometry();
        for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + 0.35;
            const r = i === 0 ? 0.08 : 0.56 + (i % 2) * 0.15;
            const wGroup = new THREE.Group();

            const meatCore = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), coreMat);
            meatCore.scale.set(1.18, 0.76, 1.06);
            meatCore.castShadow = true;
            wGroup.add(meatCore);

            const skirt = new THREE.Mesh(skirtGeo, skirtMat);
            skirt.position.set(-0.16, -0.02, 0.03);
            skirt.rotation.z = Math.PI * 0.44;
            wGroup.add(skirt);

            wGroup.position.set(Math.cos(ang) * r, 0.78 + (i % 2) * 0.025, Math.sin(ang) * r);
            wGroup.rotation.y = ang + 0.9;
            root.add(wGroup);
            animatedRefs.floaters.push({ mesh: wGroup, baseY: wGroup.position.y, phase: i * 1.1 });
        }

        // 寫實弧形青江菜（彎曲脆白菜梗＋深綠油亮波浪葉片）
        const leafMat = new THREE.MeshPhysicalMaterial({
            color: '#347d2a',
            roughness: 0.28,
            clearcoat: 0.75,
            side: THREE.DoubleSide,
        });
        const stemMat = new THREE.MeshPhysicalMaterial({
            color: '#d4e8bc',
            roughness: 0.25,
            clearcoat: 0.8,
        });
        for (let v = 0; v < 3; v++) {
            const veg = new THREE.Group();
            const leafGeo = new THREE.SphereGeometry(0.24, 16, 12);
            leafGeo.scale(1.38, 0.12, 0.82);
            const leaf = new THREE.Mesh(leafGeo, leafMat);
            leaf.position.x = 0.08;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.34, 12), stemMat);
            stem.rotation.z = Math.PI / 2;
            stem.scale.set(1, 1, 0.45);
            stem.position.x = -0.22;
            veg.add(leaf, stem);

            const ang = -0.65 + v * 0.56;
            veg.position.set(Math.cos(ang) * 0.7, 0.79, Math.sin(ang) * 0.7);
            veg.rotation.set(0.08, -ang, 0.14);
            root.add(veg);
        }

        // 焦香油蔥酥與翠綠芹菜珠
        const shallotMat = new THREE.MeshPhysicalMaterial({ color: '#783e10', roughness: 0.32, clearcoat: 0.6 });
        for (let c = 0; c < 42; c++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 1.0;
            const bit = new THREE.Mesh(
                c % 2 === 0 ? new THREE.TorusGeometry(0.026, 0.01, 6, 10) : new THREE.BoxGeometry(0.045, 0.012, 0.025),
                c % 2 === 0 ? scallionMat : shallotMat
            );
            bit.position.set(Math.cos(a) * r, 0.785, Math.sin(a) * r);
            bit.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
            root.add(bit);
        }

        // 手繪白瓷湯匙倚靠碗沿
        const spoonGroup = new THREE.Group();
        const spoonHead = new THREE.Mesh(
            new THREE.SphereGeometry(0.25, 22, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
            porcelainMat
        );
        spoonHead.scale.set(1.26, 0.55, 0.88);
        spoonHead.position.set(-0.44, 0.04, 0);
        const spoonHandle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.048, 0.13), porcelainMat);
        spoonHandle.position.set(0.18, 0.19, 0);
        spoonHandle.rotation.z = 0.36;
        spoonGroup.add(spoonHead, spoonHandle);
        spoonGroup.position.set(0.7, 0.94, -0.35);
        spoonGroup.rotation.set(0.18, 0.6, 0.25);
        root.add(spoonGroup);
        animatedRefs.chopsticks = spoonGroup;
    }

    return { root, animatedRefs };
}

/**
 * 建立 3D 懸浮水彩故事繪卷小立牌
 */
function buildStoryCard(imageUrl, dishTitle) {
    const group = new THREE.Group();

    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 1.06, 0.05),
        new THREE.MeshPhysicalMaterial({ color: '#6e4222', roughness: 0.45, clearcoat: 0.3 })
    );
    frame.castShadow = true;
    group.add(frame);

    const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(1.36, 0.94),
        new THREE.MeshBasicMaterial({ color: '#fbf3e2' })
    );
    paper.position.z = 0.028;
    group.add(paper);

    const loader = new THREE.TextureLoader();
    const imgTex = loader.load(imageUrl);
    imgTex.colorSpace = THREE.SRGBColorSpace;
    const artMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.26, 0.78),
        new THREE.MeshBasicMaterial({ map: imgTex })
    );
    artMesh.position.set(0, 0.04, 0.032);
    group.add(artMesh);

    const captionCanvas = document.createElement('canvas');
    captionCanvas.width = 512;
    captionCanvas.height = 64;
    const ctx = captionCanvas.getContext('2d');
    ctx.fillStyle = '#fbf3e2';
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#5c3416';
    ctx.font = 'bold 26px "Noto Serif TC", "Microsoft JhengHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`小灶水彩手記 · ${dishTitle}`, 256, 34);

    const captionTex = new THREE.CanvasTexture(captionCanvas);
    captionTex.colorSpace = THREE.SRGBColorSpace;
    const captionMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.26, 0.14),
        new THREE.MeshBasicMaterial({ map: captionTex })
    );
    captionMesh.position.set(0, -0.4, 0.033);
    group.add(captionMesh);

    const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 14, 14),
        new THREE.MeshStandardMaterial({ color: '#f5b942', emissive: '#d97706', emissiveIntensity: 0.65, metalness: 0.4, roughness: 0.2 })
    );
    pin.position.set(0, 0.54, 0.02);
    group.add(pin);

    group.position.set(1.58, 1.5, -0.9);
    group.rotation.y = -0.36;
    return group;
}

/**
 * 小灶私廚 3D 寫實 PBR / 水彩雙風格桌邊 AR 畫布
 */
const WatercolorArCanvas = forwardRef(function WatercolorArCanvas(
    { dish, renderMode = 'realistic', isArCameraOn, showStoryCard, isPositionLocked, actionCounter, videoRef },
    ref
) {
    const containerRef = useRef(null);
    const rendererRef = useRef(null);
    const dishHolderRef = useRef(null);
    const cardHolderRef = useRef(null);
    const tableMeshRef = useRef(null);
    const arShadowReceiverRef = useRef(null);
    const animatedDishRef = useRef(null);
    const burstParticlesRef = useRef({ group: null, items: [] });
    const stateRef = useRef({
        rotY: 0.36,
        rotX: 0.26,
        scale: 1.12,
        gyroX: 0,
        gyroY: 0,
        steamBoost: 0,
        autoSpin: true,
        isLocked: false,
    });

    useEffect(() => {
        stateRef.current.isLocked = isPositionLocked;
    }, [isPositionLocked]);

    useImperativeHandle(ref, () => ({
        resetView() {
            stateRef.current.rotY = 0.36;
            stateRef.current.rotX = 0.26;
            stateRef.current.scale = 1.12;
            stateRef.current.autoSpin = true;
        },
        captureSnapshot(dishName) {
            const renderer = rendererRef.current;
            if (!renderer) return null;
            const glCanvas = renderer.domElement;
            const out = document.createElement('canvas');
            const w = glCanvas.width;
            const h = glCanvas.height;
            out.width = w;
            out.height = h;
            const ctx = out.getContext('2d');

            const video = videoRef?.current;
            if (isArCameraOn && video && video.readyState >= 2) {
                const vw = video.videoWidth || w;
                const vh = video.videoHeight || h;
                const videoRatio = vw / vh;
                const canvasRatio = w / h;
                let sx = 0, sy = 0, sw = vw, sh = vh;
                if (videoRatio > canvasRatio) {
                    sw = vh * canvasRatio;
                    sx = (vw - sw) / 2;
                } else {
                    sh = vw / canvasRatio;
                    sy = (vh - sh) / 2;
                }
                ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
            } else {
                const bg = ctx.createRadialGradient(w * 0.5, h * 0.32, w * 0.05, w * 0.5, h * 0.55, Math.max(w, h) * 0.85);
                bg.addColorStop(0, '#4a2e16');
                bg.addColorStop(0.55, '#251509');
                bg.addColorStop(1, '#120904');
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, w, h);
            }

            ctx.drawImage(glCanvas, 0, 0, w, h);

            const pad = Math.round(w * 0.045);
            const fontSize = Math.max(20, Math.round(w * 0.032));
            ctx.save();
            ctx.fillStyle = 'rgba(20, 10, 4, 0.56)';
            ctx.fillRect(pad - 12, h - pad - fontSize * 2.4, Math.min(w - pad * 2 + 24, fontSize * 16), fontSize * 2.2);
            ctx.fillStyle = '#fde68a';
            ctx.font = `700 ${fontSize}px "Noto Serif TC", "Microsoft JhengHei", serif`;
            ctx.fillText(`🏮 小灶私廚 · ${dishName}`, pad + 4, h - pad - fontSize * 1.15);
            ctx.fillStyle = '#fef3c7';
            ctx.font = `400 ${Math.round(fontSize * 0.58)}px "Microsoft JhengHei", sans-serif`;
            ctx.fillText('永平街巷弄裡的暖黃燈火 · 桌邊 3D AR 紀念', pad + 6, h - pad - fontSize * 0.32);
            ctx.restore();

            return out.toDataURL('image/png');
        },
    }));

    // 主場景初始化（ACESFilmic 電影色調 + PMREM 真實環境反射 + PCF 軟陰影）
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || window.innerHeight;

        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
        camera.position.set(0, 2.35, 4.75);
        camera.lookAt(0, 0.48, 0);

        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: true,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.16;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setClearColor(0x000000, 0);
        container.innerHTML = '';
        container.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // 建立真實室內暖光反射環境（讓紅油、高湯、瓷釉與糖心蛋閃出自然高光！）
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.72;

        // 深夜食堂三點電影級打光（主吊燈投影光＋暖橘輪廓光＋柔和反光補光）
        const hemiLight = new THREE.HemisphereLight('#fff3d9', '#4a260e', 0.9);
        scene.add(hemiLight);

        const lanternLight = new THREE.DirectionalLight('#ffd38c', 2.25);
        lanternLight.position.set(2.4, 5.4, 3.0);
        lanternLight.castShadow = true;
        lanternLight.shadow.mapSize.set(1024, 1024);
        lanternLight.shadow.camera.near = 0.5;
        lanternLight.shadow.camera.far = 14;
        lanternLight.shadow.camera.left = -3.2;
        lanternLight.shadow.camera.right = 3.2;
        lanternLight.shadow.camera.top = 3.2;
        lanternLight.shadow.camera.bottom = -3.2;
        lanternLight.shadow.bias = -0.0008;
        scene.add(lanternLight);

        const rimLight = new THREE.PointLight('#ff8f2e', 2.8, 12);
        rimLight.position.set(-2.6, 2.7, -2.2);
        scene.add(rimLight);

        const fillLight = new THREE.PointLight('#ffe0a8', 1.2, 10);
        fillLight.position.set(1.6, 1.8, 2.6);
        scene.add(fillLight);

        // 主旋轉舞台
        const stage = new THREE.Group();
        stage.position.set(0, -0.14, 0);
        scene.add(stage);

        // 實景 AR 透明接影平面（開啟手機鏡頭時仍能在真實餐桌上投下真實軟陰影！）
        const arShadowReceiver = new THREE.Mesh(
            new THREE.PlaneGeometry(7.5, 7.5),
            new THREE.ShadowMaterial({ opacity: 0.42 })
        );
        arShadowReceiver.rotation.x = -Math.PI / 2;
        arShadowReceiver.position.y = -0.005;
        arShadowReceiver.receiveShadow = true;
        stage.add(arShadowReceiver);
        arShadowReceiverRef.current = arShadowReceiver;

        // 接觸底影光暈
        const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(3.8, 3.8),
            new THREE.MeshBasicMaterial({
                map: createShadowBlobTexture(),
                transparent: true,
                depthWrite: false,
            })
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = -0.012;
        stage.add(shadowPlane);

        // 暖金細微投影陣光環
        const haloRing = new THREE.Mesh(
            new THREE.RingGeometry(1.64, 1.71, 64),
            new THREE.MeshBasicMaterial({
                color: '#f5b953',
                transparent: true,
                opacity: 0.28,
                side: THREE.DoubleSide,
                depthWrite: false,
            })
        );
        haloRing.rotation.x = -Math.PI / 2;
        haloRing.position.y = -0.008;
        stage.add(haloRing);

        // 深夜原木桌台（非鏡頭模式顯示，開啟真實接影）
        const tableWoodMaps = createWoodMaps('#59351b', '#2b1507');
        const tableMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(2.75, 2.9, 0.16, 64),
            new THREE.MeshPhysicalMaterial({
                map: tableWoodMaps.map,
                bumpMap: tableWoodMaps.bumpMap,
                bumpScale: 0.02,
                roughness: 0.62,
                clearcoat: 0.22,
                clearcoatRoughness: 0.35,
            })
        );
        tableMesh.position.y = -0.095;
        tableMesh.receiveShadow = true;
        stage.add(tableMesh);
        tableMeshRef.current = tableMesh;

        const dishHolder = new THREE.Group();
        stage.add(dishHolder);
        dishHolderRef.current = dishHolder;

        const cardHolder = new THREE.Group();
        stage.add(cardHolder);
        cardHolderRef.current = cardHolder;

        // 細膩嫋嫋白煙熱氣粒子（22 團柔和雲霧）
        const steamTex = createSoftCircleTexture('rgba(255, 250, 240, 0.34)', 'rgba(255, 238, 212, 0.11)');
        const steamSprites = [];
        for (let i = 0; i < 22; i++) {
            const spMat = new THREE.SpriteMaterial({
                map: steamTex,
                transparent: true,
                opacity: 0,
                depthWrite: false,
            });
            const sp = new THREE.Sprite(spMat);
            stage.add(sp);
            steamSprites.push({
                sprite: sp,
                age: Math.random(),
                speed: 0.17 + Math.random() * 0.13,
                radius: 0.1 + Math.random() * 0.56,
                angle: Math.random() * Math.PI * 2,
                sway: 0.8 + Math.random() * 1.1,
            });
        }

        // 深夜暖燈微光浮塵粒子
        const dustTex = createSoftCircleTexture('rgba(255, 224, 130, 0.92)', 'rgba(255, 178, 70, 0.32)');
        const dustSprites = [];
        for (let i = 0; i < 18; i++) {
            const mat = new THREE.SpriteMaterial({
                map: dustTex,
                transparent: true,
                opacity: 0.4,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            });
            const sp = new THREE.Sprite(mat);
            const r = 1.25 + Math.random() * 1.25;
            const a = Math.random() * Math.PI * 2;
            const y = 0.25 + Math.random() * 2.0;
            sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
            const s = 0.065 + Math.random() * 0.08;
            sp.scale.set(s, s, 1);
            stage.add(sp);
            dustSprites.push({ sprite: sp, baseY: y, angle: a, radius: r, phase: Math.random() * Math.PI * 2 });
        }

        const burstGroup = new THREE.Group();
        stage.add(burstGroup);
        burstParticlesRef.current = { group: burstGroup, items: [] };

        // 觸控與滑鼠互動（單指 360° 旋轉、雙指縮放）
        let isDragging = false;
        let lastX = 0;
        let lastY = 0;
        let pinchStartDist = 0;
        let pinchStartScale = 1.12;

        const dom = renderer.domElement;
        const onPointerDown = (e) => {
            if (e.pointerType === 'touch' && !e.isPrimary) return;
            isDragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            stateRef.current.autoSpin = false;
        };
        const onPointerMove = (e) => {
            if (!isDragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            stateRef.current.rotY += dx * 0.0085;
            stateRef.current.rotX = Math.max(-0.22, Math.min(0.72, stateRef.current.rotX + dy * 0.005));
        };
        const onPointerUp = () => {
            isDragging = false;
        };
        const onWheel = (e) => {
            e.preventDefault();
            stateRef.current.scale = Math.max(0.65, Math.min(1.75, stateRef.current.scale - e.deltaY * 0.0008));
        };
        const onTouchStart = (e) => {
            if (e.touches.length === 2) {
                isDragging = false;
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                pinchStartDist = Math.hypot(dx, dy);
                pinchStartScale = stateRef.current.scale;
            }
        };
        const onTouchMove = (e) => {
            if (e.touches.length === 2 && pinchStartDist > 0) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const dist = Math.hypot(dx, dy);
                stateRef.current.scale = Math.max(0.65, Math.min(1.85, pinchStartScale * (dist / pinchStartDist)));
            }
        };

        dom.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        dom.addEventListener('wheel', onWheel, { passive: false });
        dom.addEventListener('touchstart', onTouchStart, { passive: true });
        dom.addEventListener('touchmove', onTouchMove, { passive: true });

        const onDeviceOrientation = (e) => {
            if (stateRef.current.isLocked) return;
            if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
                stateRef.current.gyroX = THREE.MathUtils.clamp((e.gamma || 0) * 0.006, -0.26, 0.26);
                stateRef.current.gyroY = THREE.MathUtils.clamp(((e.beta || 45) - 45) * 0.004, -0.18, 0.18);
            }
        };
        window.addEventListener('deviceorientation', onDeviceOrientation);

        const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || window.innerWidth;
            const h = container.clientHeight || window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        const clock = new THREE.Clock();
        let rafId = 0;

        const animate = () => {
            rafId = requestAnimationFrame(animate);
            const dt = Math.min(clock.getDelta(), 0.05);
            const elapsed = clock.getElapsedTime();
            const st = stateRef.current;

            if (st.autoSpin) {
                st.rotY += dt * 0.22;
            }
            st.steamBoost = Math.max(0, st.steamBoost - dt * 1.05);

            stage.rotation.y += (st.rotY + st.gyroX - stage.rotation.y) * 0.12;
            stage.rotation.x += (st.rotX + st.gyroY - stage.rotation.x) * 0.12;
            stage.scale.lerp(new THREE.Vector3(st.scale, st.scale, st.scale), 0.12);

            haloRing.material.opacity = 0.2 + Math.sin(elapsed * 2.1) * 0.08;

            const anim = animatedDishRef.current;
            if (anim) {
                if (anim.chopsticks) {
                    anim.chopsticks.position.y = Math.sin(elapsed * 2.0) * 0.04 + (st.steamBoost > 0.2 ? 0.075 : 0);
                }
                if (anim.soupMesh) {
                    anim.soupMesh.position.y = 0.74 + Math.sin(elapsed * 2.4) * 0.012;
                }
                if (anim.soupBump) {
                    anim.soupBump.offset.x = elapsed * 0.035;
                    anim.soupBump.offset.y = elapsed * 0.025;
                }
                if (anim.oilStreamTex) {
                    anim.oilStreamTex.offset.y = elapsed * (1.2 + st.steamBoost * 1.4);
                }
                if (anim.floaters?.length) {
                    for (const f of anim.floaters) {
                        f.mesh.position.y = f.baseY + Math.sin(elapsed * 2.0 + f.phase) * 0.014;
                    }
                }
                if (anim.chiliGlow) {
                    anim.chiliGlow.emissiveIntensity = 0.3 + st.steamBoost * 0.75 + Math.sin(elapsed * 2.8) * 0.06;
                }
            }

            if (cardHolder.children.length > 0) {
                cardHolder.children[0].position.y = 1.48 + Math.sin(elapsed * 1.55) * 0.06;
            }

            const boostMult = 1 + st.steamBoost * 1.65;
            for (const p of steamSprites) {
                p.age += dt * p.speed * boostMult;
                if (p.age >= 1) {
                    p.age = 0;
                    p.angle = Math.random() * Math.PI * 2;
                    p.radius = 0.08 + Math.random() * 0.56;
                }
                const t = p.age;
                const y = 0.78 + t * 2.0;
                const x = Math.cos(p.angle + elapsed * 0.38) * p.radius * (1 + t * 0.65) + Math.sin(elapsed * p.sway + p.angle) * 0.12;
                const z = Math.sin(p.angle + elapsed * 0.38) * p.radius * (1 + t * 0.65);
                p.sprite.position.set(x, y, z);
                const size = 0.44 + t * 0.98;
                p.sprite.scale.set(size, size, 1);
                p.sprite.material.opacity = Math.sin(t * Math.PI) * (0.3 + st.steamBoost * 0.24);
            }

            for (const d of dustSprites) {
                const a = d.angle + elapsed * 0.13;
                d.sprite.position.set(
                    Math.cos(a) * d.radius,
                    d.baseY + Math.sin(elapsed * 1.2 + d.phase) * 0.14,
                    Math.sin(a) * d.radius
                );
                d.sprite.material.opacity = 0.24 + Math.sin(elapsed * 2.3 + d.phase) * 0.2;
            }

            const burst = burstParticlesRef.current;
            if (burst && burst.items.length > 0) {
                for (let i = burst.items.length - 1; i >= 0; i--) {
                    const item = burst.items[i];
                    item.life += dt;
                    if (item.kind === 'ripple') {
                        const s = 1 + item.life * 2.6;
                        item.mesh.scale.set(s, s, 1);
                        item.mesh.material.opacity = Math.max(0, 0.85 * (1 - item.life / item.maxLife));
                    } else {
                        item.vel.y -= 2.4 * dt;
                        item.mesh.position.addScaledVector(item.vel, dt);
                        item.mesh.rotation.x += dt * 4;
                        item.mesh.rotation.y += dt * 5;
                        if (item.mesh.position.y < 0.7) {
                            item.mesh.position.y = 0.7;
                            item.vel.multiplyScalar(0.28);
                        }
                    }
                    if (item.life >= item.maxLife) {
                        burst.group.remove(item.mesh);
                        item.mesh.geometry?.dispose();
                        item.mesh.material?.dispose();
                        burst.items.splice(i, 1);
                    }
                }
            }

            renderer.render(scene, camera);
        };
        animate();

        return () => {
            cancelAnimationFrame(rafId);
            dom.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            dom.removeEventListener('wheel', onWheel);
            dom.removeEventListener('touchstart', onTouchStart);
            dom.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('deviceorientation', onDeviceOrientation);
            window.removeEventListener('resize', onResize);
            envRT.dispose();
            pmrem.dispose();
            renderer.dispose();
        };
    }, []);

    useEffect(() => {
        if (tableMeshRef.current) {
            tableMeshRef.current.visible = !isArCameraOn;
        }
        if (arShadowReceiverRef.current) {
            arShadowReceiverRef.current.visible = isArCameraOn;
        }
    }, [isArCameraOn]);

    // 切換菜品或切換「寫實 PBR / 水彩插畫」質感時重建模型
    useEffect(() => {
        const dishHolder = dishHolderRef.current;
        const cardHolder = cardHolderRef.current;
        if (!dishHolder || !cardHolder || !dish) return;

        while (dishHolder.children.length > 0) {
            dishHolder.remove(dishHolder.children[0]);
        }
        while (cardHolder.children.length > 0) {
            cardHolder.remove(cardHolder.children[0]);
        }

        const gradientMap = createWatercolorGradientMap();
        const { root, animatedRefs } = buildDishGroup(dish.id, renderMode, { gradientMap });
        dishHolder.add(root);
        animatedDishRef.current = animatedRefs;

        const card = buildStoryCard(dish.storyCardImage, dish.shortName);
        card.visible = showStoryCard;
        cardHolder.add(card);

        stateRef.current.steamBoost = 0.9;
    }, [dish, renderMode]);

    useEffect(() => {
        const cardHolder = cardHolderRef.current;
        if (cardHolder && cardHolder.children[0]) {
            cardHolder.children[0].visible = showStoryCard;
        }
    }, [showStoryCard]);

    useEffect(() => {
        if (!actionCounter || !dish) return;
        const burst = burstParticlesRef.current;
        if (!burst || !burst.group) return;

        stateRef.current.steamBoost = 1.4;

        if (dish.id === 'wonton-soup') {
            for (let r = 0; r < 2; r++) {
                const ring = new THREE.Mesh(
                    new THREE.RingGeometry(0.24 + r * 0.14, 0.3 + r * 0.14, 40),
                    new THREE.MeshBasicMaterial({
                        color: '#ffe4a3',
                        transparent: true,
                        opacity: 0.85,
                        side: THREE.DoubleSide,
                    })
                );
                ring.rotation.x = -Math.PI / 2;
                ring.position.set(0, 0.8, 0);
                burst.group.add(ring);
                burst.items.push({ kind: 'ripple', mesh: ring, life: 0, maxLife: 1.25 + r * 0.25 });
            }
            return;
        }

        const count = 28;
        for (let i = 0; i < count; i++) {
            let color = '#d62818';
            let geo = new THREE.SphereGeometry(0.032, 8, 8);
            if (dish.id === 'braised') {
                color = i % 3 === 0 ? '#f8ecc2' : '#4fa63d';
                geo = i % 3 === 0 ? new THREE.SphereGeometry(0.02, 6, 6) : new THREE.TorusGeometry(0.034, 0.013, 6, 10);
            } else if (dish.id === 'dumpling') {
                color = i % 2 === 0 ? '#d9381e' : '#f5b942';
            } else {
                color = i % 4 === 0 ? '#f8ecc2' : i % 4 === 1 ? '#ff7b29' : '#c91d0e';
            }
            const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, clearcoat: 1.0 });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set((Math.random() - 0.5) * 0.5, 1.58 + Math.random() * 0.45, (Math.random() - 0.5) * 0.5);
            const vel = new THREE.Vector3(
                (Math.random() - 0.5) * 1.15,
                0.35 + Math.random() * 0.65,
                (Math.random() - 0.5) * 1.15
            );
            burst.group.add(mesh);
            burst.items.push({ kind: 'drop', mesh, vel, life: 0, maxLife: 1.45 });
        }
    }, [actionCounter, dish]);

    return (
        <div
            ref={containerRef}
            style={{
                position: 'absolute',
                inset: 0,
                touchAction: 'none',
                cursor: 'grab',
                zIndex: 2,
            }}
        />
    );
});

export default WatercolorArCanvas;
