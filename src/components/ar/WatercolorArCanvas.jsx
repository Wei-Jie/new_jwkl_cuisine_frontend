import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';

/**
 * 產生柔和 4 階水彩明暗漸層貼圖（供 MeshToonMaterial 呈現手繪插畫感）
 */
function createWatercolorGradientMap() {
    const colors = new Uint8Array([
        118, 118, 118, 255,
        175, 175, 175, 255,
        222, 222, 222, 255,
        255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
}

/**
 * 產生手繪青花瓷水彩紋理（碗盤外壁與邊緣裝飾）
 */
function createPorcelainTexture(baseColor = '#f7f1e3', inkColor = '#4a6482') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 256);

    // 細微和紙／手捏陶粒質感
    for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 108, 72, 0.045)' : 'rgba(255, 252, 240, 0.07)';
        ctx.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 3, 2);
    }

    // 青花水彩筆觸雙線
    ctx.strokeStyle = inkColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(512, 34);
    ctx.moveTo(0, 48);
    ctx.lineTo(512, 48);
    ctx.stroke();

    // 手繪雲紋與小葉紋
    ctx.globalAlpha = 0.55;
    for (let x = 20; x < 512; x += 64) {
        ctx.beginPath();
        ctx.arc(x, 96, 16, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x + 24, 92, 10, 4, -0.4, 0, Math.PI * 2);
        ctx.fillStyle = inkColor;
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + 38, 102, 8, 3.5, 0.45, 0, Math.PI * 2);
        ctx.fill();
    }

    // 底部淡青暈染
    const grad = ctx.createLinearGradient(0, 175, 0, 256);
    grad.addColorStop(0, 'rgba(74, 100, 130, 0)');
    grad.addColorStop(1, 'rgba(74, 100, 130, 0.18)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 175, 512, 81);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * 產生原木水彩筆觸貼圖（用於滷味木盤與深夜餐桌）
 */
function createWoodTexture(base = '#9d6b43', grain = '#6f4526') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 6) {
        ctx.strokeStyle = grain;
        ctx.globalAlpha = 0.12 + Math.random() * 0.14;
        ctx.lineWidth = 1.5 + Math.random() * 2.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 512; x += 64) {
            ctx.lineTo(x, y + Math.sin((x + y) * 0.015) * 4);
        }
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * 產生柔和白煙熱氣精靈貼圖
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
 * 產生柔和桌面陰影光暈貼圖
 */
function createShadowBlobTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 120);
    grad.addColorStop(0, 'rgba(28, 14, 4, 0.56)');
    grad.addColorStop(0.58, 'rgba(42, 22, 8, 0.22)');
    grad.addColorStop(1, 'rgba(42, 22, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
}

/**
 * 產生單顆手捏元寶水餃幾何群組
 */
function createDumplingMesh(toonMat, pleatMat) {
    const group = new THREE.Group();

    // 飽滿肚身
    const bellyGeo = new THREE.SphereGeometry(0.24, 18, 14);
    bellyGeo.scale(1.42, 0.72, 0.88);
    const belly = new THREE.Mesh(bellyGeo, toonMat);
    belly.position.y = 0.08;
    group.add(belly);

    // 月牙褶皺邊脊
    const rimGeo = new THREE.TorusGeometry(0.22, 0.048, 10, 20, Math.PI * 1.05);
    const rim = new THREE.Mesh(rimGeo, pleatMat);
    rim.rotation.z = -0.08;
    rim.position.set(0, 0.14, 0);
    group.add(rim);

    // 5 個手工捏褶點
    for (let i = 0; i < 5; i++) {
        const angle = (Math.PI * 0.18) + (i / 4) * (Math.PI * 0.64);
        const pleat = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), pleatMat);
        pleat.scale.set(0.7, 1.35, 0.9);
        pleat.position.set(Math.cos(angle) * 0.23, 0.14 + Math.sin(angle) * 0.18, 0.015);
        group.add(pleat);
    }

    return group;
}

/**
 * 建立一雙溫潤原木筷子
 */
function createChopsticks(woodMat) {
    const pair = new THREE.Group();
    const stickGeo = new THREE.CylinderGeometry(0.018, 0.032, 2.25, 10);
    stickGeo.rotateZ(Math.PI / 2);

    const s1 = new THREE.Mesh(stickGeo, woodMat);
    s1.position.set(0, 0, 0.065);
    s1.rotation.y = 0.04;

    const s2 = new THREE.Mesh(stickGeo, woodMat);
    s2.position.set(0, 0, -0.065);
    s2.rotation.y = -0.04;

    pair.add(s1, s2);
    return pair;
}

/**
 * 依據菜品 ID 建構精細 3D 水彩料理模型
 */
function buildDishGroup(dishId, shared) {
    const { gradientMap, porcelainTex, woodTex } = shared;
    const root = new THREE.Group();
    const animatedRefs = { floaters: [], chopsticks: null, soupMesh: null, chiliGlow: null };

    const porcelainMat = new THREE.MeshToonMaterial({
        map: porcelainTex,
        gradientMap,
        side: THREE.DoubleSide,
    });
    const darkWoodMat = new THREE.MeshToonMaterial({
        color: '#6b4426',
        map: woodTex,
        gradientMap,
    });
    const warmWoodMat = new THREE.MeshToonMaterial({
        color: '#a97448',
        map: woodTex,
        gradientMap,
    });
    const chiliOilMat = new THREE.MeshStandardMaterial({
        color: '#c42712',
        emissive: '#5a0c04',
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.08,
    });
    const scallionMat = new THREE.MeshToonMaterial({ color: '#4d9a3e', gradientMap });
    const sesameMat = new THREE.MeshToonMaterial({ color: '#f8ecc2', gradientMap });

    if (dishId === 'chili-noodle') {
        // 1. 手繪青花大麵碗（Lathe 精準弧線）
        const bowlPoints = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.68, 0.0),
            new THREE.Vector2(0.75, 0.12),
            new THREE.Vector2(1.18, 0.52),
            new THREE.Vector2(1.36, 0.92),
            new THREE.Vector2(1.31, 0.94),
            new THREE.Vector2(1.12, 0.54),
            new THREE.Vector2(0.66, 0.14),
            new THREE.Vector2(0.0, 0.12),
        ];
        const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPoints, 48), porcelainMat);
        root.add(bowl);

        // 2. 碗內紅油醬汁底層
        const sauceDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.05, 0.06, 40), chiliOilMat);
        sauceDisc.position.y = 0.64;
        root.add(sauceDisc);
        animatedRefs.chiliGlow = chiliOilMat;

        // 3. 盤繞立體拉麵條（多層螺旋與弧形線條）
        const noodleMat = new THREE.MeshToonMaterial({ color: '#f4d38c', gradientMap });
        const coatedNoodleMat = new THREE.MeshToonMaterial({ color: '#e6783c', gradientMap });
        for (let i = 0; i < 16; i++) {
            const pts = [];
            const baseR = 0.18 + (i % 5) * 0.19;
            const startAng = i * 0.72;
            for (let s = 0; s <= 12; s++) {
                const t = s / 12;
                const ang = startAng + t * Math.PI * 1.45;
                const r = baseR + Math.sin(t * Math.PI * 3) * 0.09;
                const y = 0.67 + Math.sin(t * Math.PI) * 0.16 + (i % 3) * 0.035;
                pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
            }
            const curve = new THREE.CatmullRomCurve3(pts);
            const tube = new THREE.Mesh(
                new THREE.TubeGeometry(curve, 24, 0.034, 8, false),
                i % 3 === 0 ? coatedNoodleMat : noodleMat
            );
            root.add(tube);
        }

        // 4. 被筷子微微挑起的一束紅油亮澤麵條（呼應第 3 話封面！）
        const liftGroup = new THREE.Group();
        for (let j = -2; j <= 2; j++) {
            const liftCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(0.22 + j * 0.055, 0.72, 0.1 + j * 0.03),
                new THREE.Vector3(0.28 + j * 0.05, 1.18, 0.04 + j * 0.03),
                new THREE.Vector3(0.36 + j * 0.04, 1.44, -0.02 + j * 0.02),
                new THREE.Vector3(0.45 + j * 0.045, 1.02, -0.14 + j * 0.02),
            ]);
            const strand = new THREE.Mesh(
                new THREE.TubeGeometry(liftCurve, 20, 0.032, 8, false),
                j % 2 === 0 ? coatedNoodleMat : noodleMat
            );
            liftGroup.add(strand);
        }
        const chopsticks = createChopsticks(darkWoodMat);
        chopsticks.position.set(1.05, 1.46, 0.02);
        chopsticks.rotation.set(0.1, -0.15, 0.16);
        liftGroup.add(chopsticks);
        root.add(liftGroup);
        animatedRefs.chopsticks = liftGroup;

        // 5. 紅油光點、白芝麻與翠綠蔥花點綴
        const chiliBitMat = new THREE.MeshToonMaterial({ color: '#b51d0e', gradientMap });
        for (let i = 0; i < 36; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 0.92;
            const isScallion = i % 3 === 0;
            const isSesame = i % 3 === 1;
            const bit = new THREE.Mesh(
                isScallion
                    ? new THREE.TorusGeometry(0.035, 0.014, 6, 10)
                    : new THREE.SphereGeometry(isSesame ? 0.018 : 0.028, 6, 6),
                isScallion ? scallionMat : isSesame ? sesameMat : chiliBitMat
            );
            bit.position.set(Math.cos(a) * r, 0.84 + Math.random() * 0.08, Math.sin(a) * r);
            bit.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
            root.add(bit);
        }

        // 6. 右前側紅油沾餛飩小碟
        const saucerPts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.32, 0),
            new THREE.Vector2(0.46, 0.16),
            new THREE.Vector2(0.43, 0.17),
            new THREE.Vector2(0.3, 0.04),
            new THREE.Vector2(0, 0.04),
        ];
        const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 28), porcelainMat);
        saucer.position.set(1.18, 0.0, 0.88);
        root.add(saucer);

        const saucerOil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.03, 24), chiliOilMat);
        saucerOil.position.set(1.18, 0.07, 0.88);
        root.add(saucerOil);

        const miniWonton = createDumplingMesh(
            new THREE.MeshToonMaterial({ color: '#fff3da', gradientMap }),
            new THREE.MeshToonMaterial({ color: '#f2dcb4', gradientMap })
        );
        miniWonton.scale.setScalar(0.85);
        miniWonton.position.set(1.18, 0.08, 0.88);
        miniWonton.rotation.y = 0.6;
        root.add(miniWonton);
    } else if (dishId === 'dumpling') {
        // 1. 寬口青花大圓盤
        const platePts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.95, 0),
            new THREE.Vector2(1.48, 0.2),
            new THREE.Vector2(1.52, 0.24),
            new THREE.Vector2(1.42, 0.26),
            new THREE.Vector2(0.92, 0.08),
            new THREE.Vector2(0, 0.07),
        ];
        const plate = new THREE.Mesh(new THREE.LatheGeometry(platePts, 48), porcelainMat);
        root.add(plate);

        // 2. 9 顆元寶手工高麗菜水餃（外圈 7 顆 + 內圈 2 顆微透翠綠餡光）
        const doughMat = new THREE.MeshToonMaterial({ color: '#fdf5e2', gradientMap });
        const pleatMat = new THREE.MeshToonMaterial({ color: '#efe0be', gradientMap });

        for (let i = 0; i < 7; i++) {
            const ang = (i / 7) * Math.PI * 2;
            const d = createDumplingMesh(doughMat, pleatMat);
            d.position.set(Math.cos(ang) * 0.78, 0.09, Math.sin(ang) * 0.78);
            d.rotation.y = -ang + Math.PI * 0.5;
            d.rotation.z = 0.1;
            root.add(d);
            animatedRefs.floaters.push({ mesh: d, baseY: d.position.y, phase: i * 0.8 });
        }
        for (let i = 0; i < 2; i++) {
            const d = createDumplingMesh(doughMat, pleatMat);
            d.position.set((i === 0 ? -0.22 : 0.22), 0.14, (i === 0 ? -0.1 : 0.14));
            d.rotation.y = i === 0 ? 0.5 : -0.9;
            root.add(d);
            animatedRefs.floaters.push({ mesh: d, baseY: d.position.y, phase: i * 1.9 + 1.0 });
        }

        // 3. 一顆被筷子夾起沾紅油的水餃焦點
        const heroGroup = new THREE.Group();
        const heroDump = createDumplingMesh(doughMat, pleatMat);
        heroDump.position.set(0.0, 0.92, 0.0);
        heroDump.rotation.set(0.18, 0.4, -0.12);
        heroGroup.add(heroDump);

        const chopsticks = createChopsticks(darkWoodMat);
        chopsticks.position.set(0.88, 1.05, 0.0);
        chopsticks.rotation.set(0.05, -0.1, 0.14);
        heroGroup.add(chopsticks);
        root.add(heroGroup);
        animatedRefs.chopsticks = heroGroup;

        // 4. 旁側青花沾醬碟（醬油紅油＋蔥花）
        const dipPts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.32, 0),
            new THREE.Vector2(0.45, 0.15),
            new THREE.Vector2(0.41, 0.16),
            new THREE.Vector2(0.28, 0.04),
            new THREE.Vector2(0, 0.04),
        ];
        const dipDish = new THREE.Mesh(new THREE.LatheGeometry(dipPts, 28), porcelainMat);
        dipDish.position.set(-1.26, 0, 0.92);
        root.add(dipDish);

        const dipLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.28, 0.03, 24), chiliOilMat);
        dipLiquid.position.set(-1.26, 0.075, 0.92);
        root.add(dipLiquid);

        for (let k = 0; k < 7; k++) {
            const c = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 6, 8), scallionMat);
            c.position.set(-1.26 + (Math.random() - 0.5) * 0.34, 0.1, 0.92 + (Math.random() - 0.5) * 0.34);
            c.rotation.x = Math.PI / 2;
            root.add(c);
        }
    } else if (dishId === 'braised') {
        // 1. 溫潤原木橢圓滷味深盤
        const trayGeo = new THREE.CylinderGeometry(1.42, 1.24, 0.16, 40);
        trayGeo.scale(1.12, 1.0, 0.84);
        const tray = new THREE.Mesh(trayGeo, warmWoodMat);
        tray.position.y = 0.08;
        root.add(tray);

        const trayInnerGeo = new THREE.CylinderGeometry(1.28, 1.15, 0.05, 40);
        trayInnerGeo.scale(1.1, 1.0, 0.82);
        const trayInner = new THREE.Mesh(
            trayInnerGeo,
            new THREE.MeshToonMaterial({ color: '#7d502d', map: woodTex, gradientMap })
        );
        trayInner.position.y = 0.145;
        root.add(trayInner);

        // 2. 琥珀焦糖老滷豆干方塊（斜疊 6 塊）
        const tofuMat = new THREE.MeshStandardMaterial({
            color: '#9c5624',
            roughness: 0.32,
            metalness: 0.05,
        });
        for (let i = 0; i < 6; i++) {
            const tofu = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.32), tofuMat);
            tofu.position.set(-0.78 + (i % 3) * 0.24, 0.24 + Math.floor(i / 3) * 0.16, -0.25 + (i % 2) * 0.26);
            tofu.rotation.set(0.06, 0.25 + i * 0.14, (i % 2 === 0 ? 1 : -1) * 0.08);
            root.add(tofu);
        }

        // 3. 切半糖心老滷蛋（兩半，含亮橙溏心蛋黃！）
        const eggWhiteMat = new THREE.MeshToonMaterial({ color: '#c9884c', gradientMap });
        const yolkMat = new THREE.MeshStandardMaterial({ color: '#f58c1f', roughness: 0.22 });
        for (let e = 0; e < 2; e++) {
            const eggGroup = new THREE.Group();
            const halfWhite = new THREE.Mesh(
                new THREE.SphereGeometry(0.28, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
                eggWhiteMat
            );
            halfWhite.scale.set(1.0, 0.78, 1.24);
            halfWhite.rotation.x = Math.PI;
            eggGroup.add(halfWhite);

            const cutFace = new THREE.Mesh(
                new THREE.CylinderGeometry(0.27, 0.27, 0.02, 20),
                new THREE.MeshToonMaterial({ color: '#f7e7c6', gradientMap })
            );
            cutFace.scale.set(1.0, 1.0, 1.22);
            eggGroup.add(cutFace);

            const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), yolkMat);
            yolk.scale.set(1.0, 0.45, 1.08);
            yolk.position.y = 0.025;
            eggGroup.add(yolk);

            eggGroup.position.set(0.68 + e * 0.36, 0.33, -0.15 + e * 0.34);
            eggGroup.rotation.set(0.24, -0.4 + e * 0.7, -0.18);
            root.add(eggGroup);
        }

        // 4. 翠墨滷海帶結（3 捲）
        const kelpMat = new THREE.MeshToonMaterial({ color: '#2f4e2e', gradientMap });
        for (let k = 0; k < 3; k++) {
            const kelp = new THREE.Mesh(new THREE.TorusKnotGeometry(0.14, 0.048, 36, 8, 2, 3), kelpMat);
            kelp.scale.set(1.1, 0.58, 1.0);
            kelp.position.set(-0.08 + k * 0.28, 0.27 + (k % 2) * 0.06, 0.42 - k * 0.14);
            kelp.rotation.set(Math.PI / 2.2, k * 0.8, 0.2);
            root.add(kelp);
        }

        // 5. 切片滷百頁／牛腱（扇形排開）
        const sliceMat = new THREE.MeshToonMaterial({ color: '#7a3d1d', gradientMap });
        for (let s = 0; s < 5; s++) {
            const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), sliceMat);
            slice.scale.set(1.3, 1.0, 0.78);
            slice.position.set(-0.05 + s * 0.16, 0.24 + s * 0.02, -0.42 + s * 0.04);
            slice.rotation.set(0.32, 0.15 * s, -0.24);
            root.add(slice);
        }

        // 6. 灑落蔥花、辣椒圈與白芝麻
        const chiliRingMat = new THREE.MeshToonMaterial({ color: '#d62818', gradientMap });
        for (let i = 0; i < 34; i++) {
            const rx = (Math.random() - 0.5) * 1.9;
            const rz = (Math.random() - 0.5) * 1.25;
            const kind = i % 4;
            const mesh = new THREE.Mesh(
                kind === 0
                    ? new THREE.TorusGeometry(0.038, 0.014, 6, 10)
                    : kind === 1
                    ? new THREE.TorusGeometry(0.032, 0.012, 6, 8)
                    : new THREE.SphereGeometry(0.018, 6, 6),
                kind === 0 ? scallionMat : kind === 1 ? chiliRingMat : sesameMat
            );
            mesh.position.set(rx, 0.46 + Math.random() * 0.1, rz);
            mesh.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
            root.add(mesh);
        }

        const chopsticks = createChopsticks(darkWoodMat);
        chopsticks.position.set(0.35, 0.24, 1.18);
        chopsticks.rotation.y = 0.08;
        root.add(chopsticks);
        animatedRefs.chopsticks = chopsticks;
    } else {
        // 深夜鮮肉大餛飩湯（wonton-soup）
        // 1. 柴燒暖陶深湯碗
        const clayTex = createPorcelainTexture('#eadcc5', '#87603a');
        const clayMat = new THREE.MeshToonMaterial({
            map: clayTex,
            gradientMap,
            side: THREE.DoubleSide,
        });
        const soupBowlPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.65, 0.0),
            new THREE.Vector2(0.72, 0.14),
            new THREE.Vector2(1.16, 0.58),
            new THREE.Vector2(1.32, 0.96),
            new THREE.Vector2(1.26, 0.98),
            new THREE.Vector2(1.08, 0.58),
            new THREE.Vector2(0.64, 0.16),
            new THREE.Vector2(0.0, 0.14),
        ];
        const bowl = new THREE.Mesh(new THREE.LatheGeometry(soupBowlPts, 48), clayMat);
        root.add(bowl);

        // 2. 金黃澄澈清湯液面（微透暖光）
        const soupMat = new THREE.MeshStandardMaterial({
            color: '#e6b85c',
            emissive: '#6e450c',
            emissiveIntensity: 0.26,
            transparent: true,
            opacity: 0.86,
            roughness: 0.14,
            metalness: 0.06,
        });
        const soupMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.05, 0.08, 40), soupMat);
        soupMesh.position.y = 0.72;
        root.add(soupMesh);
        animatedRefs.soupMesh = soupMesh;

        // 3. 6 顆飽滿飄逸尾裙鮮肉大餛飩（微浮沉）
        const wontonCoreMat = new THREE.MeshToonMaterial({ color: '#f7dec2', gradientMap });
        const wontonSkirtMat = new THREE.MeshToonMaterial({
            color: '#fff8ea',
            gradientMap,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
        });
        for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + 0.3;
            const r = i === 0 ? 0.06 : 0.56 + (i % 2) * 0.14;
            const wGroup = new THREE.Group();

            const meatCore = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), wontonCoreMat);
            meatCore.scale.set(1.15, 0.78, 1.05);
            wGroup.add(meatCore);

            // 飄逸雲吞薄皮褶裙
            const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.22, 9, 1, true), wontonSkirtMat);
            skirt.position.set(-0.14, -0.02, 0.04);
            skirt.rotation.z = Math.PI * 0.42;
            wGroup.add(skirt);

            wGroup.position.set(Math.cos(ang) * r, 0.76 + (i % 2) * 0.03, Math.sin(ang) * r);
            wGroup.rotation.y = ang + 0.9;
            root.add(wGroup);
            animatedRefs.floaters.push({ mesh: wGroup, baseY: wGroup.position.y, phase: i * 1.1 });
        }

        // 4. 翠綠青江菜葉（3 片）
        const vegMat = new THREE.MeshToonMaterial({ color: '#458f38', gradientMap, side: THREE.DoubleSide });
        const stemMat = new THREE.MeshToonMaterial({ color: '#d8eac4', gradientMap });
        for (let v = 0; v < 3; v++) {
            const veg = new THREE.Group();
            const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), vegMat);
            leaf.scale.set(1.3, 0.14, 0.8);
            const stem = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.12), stemMat);
            stem.position.x = -0.24;
            veg.add(leaf, stem);
            const ang = -0.6 + v * 0.55;
            veg.position.set(Math.cos(ang) * 0.68, 0.78, Math.sin(ang) * 0.68);
            veg.rotation.y = -ang;
            veg.rotation.z = 0.15;
            root.add(veg);
        }

        // 5. 油蔥酥與芹菜珠
        const shallotMat = new THREE.MeshToonMaterial({ color: '#8f4f1c', gradientMap });
        for (let c = 0; c < 26; c++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 0.95;
            const bit = new THREE.Mesh(
                new THREE.SphereGeometry(0.024, 6, 6),
                c % 2 === 0 ? scallionMat : shallotMat
            );
            bit.scale.set(1.2, 0.4, 1.0);
            bit.position.set(Math.cos(a) * r, 0.77, Math.sin(a) * r);
            root.add(bit);
        }

        // 6. 復古白瓷湯匙倚靠碗緣
        const spoonGroup = new THREE.Group();
        const spoonMat = new THREE.MeshToonMaterial({ color: '#fbf5e8', gradientMap });
        const spoonHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), spoonMat);
        spoonHead.scale.set(1.25, 0.42, 0.86);
        spoonHead.position.set(-0.45, 0.0, 0);
        const spoonHandle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.055, 0.14), spoonMat);
        spoonHandle.position.set(0.18, 0.18, 0);
        spoonHandle.rotation.z = 0.36;
        spoonGroup.add(spoonHead, spoonHandle);
        spoonGroup.position.set(0.68, 0.92, -0.35);
        spoonGroup.rotation.set(0.18, 0.6, 0.25);
        root.add(spoonGroup);
        animatedRefs.chopsticks = spoonGroup;
    }

    return { root, animatedRefs };
}

/**
 * 建立 3D 懸浮水彩故事繪卷小立牌（搭配真實漫畫／故事水彩插畫）
 */
function buildStoryCard(imageUrl, dishTitle, gradientMap) {
    const group = new THREE.Group();

    // 暖木畫框底座
    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 1.06, 0.05),
        new THREE.MeshToonMaterial({ color: '#7c4f2b', gradientMap })
    );
    group.add(frame);

    // 和紙內襯
    const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(1.36, 0.94),
        new THREE.MeshBasicMaterial({ color: '#fbf3e2' })
    );
    paper.position.z = 0.028;
    group.add(paper);

    // 載入水彩封面插畫
    const loader = new THREE.TextureLoader();
    const imgTex = loader.load(imageUrl);
    imgTex.colorSpace = THREE.SRGBColorSpace;
    const artMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.26, 0.78),
        new THREE.MeshBasicMaterial({ map: imgTex })
    );
    artMesh.position.set(0, 0.04, 0.032);
    group.add(artMesh);

    // 下方手寫印章標題條（Canvas 動態繪製繁中字）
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

    // 頂部暖黃細掛繩光點
    const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 12, 12),
        new THREE.MeshStandardMaterial({ color: '#f5b942', emissive: '#d97706', emissiveIntensity: 0.6 })
    );
    pin.position.set(0, 0.54, 0.02);
    group.add(pin);

    group.position.set(1.52, 1.48, -0.88);
    group.rotation.y = -0.36;
    return group;
}

/**
 * 小灶私廚 3D 暖黃水彩 AR 舞台畫布（支援跨平台實景鏡頭疊加 + 陀螺儀視差 + 觸控旋轉縮放 + 拍照合成）
 */
const WatercolorArCanvas = forwardRef(function WatercolorArCanvas(
    { dish, isArCameraOn, showStoryCard, isPositionLocked, actionCounter, videoRef },
    ref
) {
    const containerRef = useRef(null);
    const rendererRef = useRef(null);
    const sceneRef = useRef(null);
    const stageRef = useRef(null);
    const dishHolderRef = useRef(null);
    const cardHolderRef = useRef(null);
    const tableMeshRef = useRef(null);
    const animatedDishRef = useRef(null);
    const burstParticlesRef = useRef([]);
    const stateRef = useRef({
        rotY: 0.35,
        rotX: 0.22,
        scale: 1.0,
        offsetX: 0,
        offsetY: -0.15,
        gyroX: 0,
        gyroY: 0,
        steamBoost: 0,
        autoSpin: true,
        isLocked: false,
    });

    useEffect(() => {
        stateRef.current.isLocked = isPositionLocked;
    }, [isPositionLocked]);

    // 暴露給父層的重置視角與一鍵 AR 拍照合成功能
    useImperativeHandle(ref, () => ({
        resetView() {
            stateRef.current.rotY = 0.35;
            stateRef.current.rotX = 0.22;
            stateRef.current.scale = 1.0;
            stateRef.current.offsetX = 0;
            stateRef.current.offsetY = -0.15;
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

            // 1. 若實景鏡頭開啟則繪製鏡頭畫面（等比滿版裁切），否則繪製深夜食堂暖黃背景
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

            // 2. 疊加 Three.js 3D 水彩菜品畫布
            ctx.drawImage(glCanvas, 0, 0, w, h);

            // 3. 印上小灶私廚暖黃水彩浮水印與紅印章
            const pad = Math.round(w * 0.045);
            const fontSize = Math.max(20, Math.round(w * 0.032));
            ctx.save();
            ctx.fillStyle = 'rgba(20, 10, 4, 0.52)';
            ctx.fillRect(pad - 12, h - pad - fontSize * 2.4, Math.min(w - pad * 2 + 24, fontSize * 16), fontSize * 2.2);
            ctx.fillStyle = '#fde68a';
            ctx.font = `700 ${fontSize}px "Noto Serif TC", "Microsoft JhengHei", serif`;
            ctx.fillText(`🏮 小灶私廚 · ${dishName}`, pad + 4, h - pad - fontSize * 1.15);
            ctx.fillStyle = '#fef3c7';
            ctx.font = `400 ${Math.round(fontSize * 0.58)}px "Microsoft JhengHei", sans-serif`;
            ctx.fillText('永平街巷弄裡的暖黃燈火 · 桌邊水彩 AR 紀念', pad + 6, h - pad - fontSize * 0.32);
            ctx.restore();

            return out.toDataURL('image/png');
        },
    }));

    // 主場景初始化（建立一次 Three.js Renderer、暖黃燈光、熱氣與浮塵粒子系統）
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || window.innerHeight;

        const scene = new THREE.Scene();
        sceneRef.current = scene;

        const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
        camera.position.set(0, 2.35, 5.1);
        camera.lookAt(0, 0.45, 0);

        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: true, // 允許一鍵拍照合成
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        container.innerHTML = '';
        container.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // 深夜食堂暖黃三點打光
        const hemiLight = new THREE.HemisphereLight('#fff2d6', '#5e3518', 1.15);
        scene.add(hemiLight);

        const lanternLight = new THREE.DirectionalLight('#ffd08a', 1.75);
        lanternLight.position.set(2.4, 5.5, 3.2);
        scene.add(lanternLight);

        const rimLight = new THREE.PointLight('#ff9436', 2.4, 14);
        rimLight.position.set(-2.8, 2.6, -2.5);
        scene.add(rimLight);

        const warmGlow = new THREE.PointLight('#ffca72', 1.35, 10);
        warmGlow.position.set(0, 2.5, 1.5);
        scene.add(warmGlow);

        // 主旋轉互動舞台
        const stage = new THREE.Group();
        stage.position.set(0, -0.15, 0);
        scene.add(stage);
        stageRef.current = stage;

        // 柔和桌底陰影光暈（在 AR 鏡頭上也能自然貼合真實餐桌！）
        const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(3.9, 3.9),
            new THREE.MeshBasicMaterial({
                map: createShadowBlobTexture(),
                transparent: true,
                depthWrite: false,
            })
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = -0.02;
        stage.add(shadowPlane);

        // 暖黃水彩光環底座（微弱呼吸感，營造桌邊 AR 投影陣感）
        const haloRing = new THREE.Mesh(
            new THREE.RingGeometry(1.56, 1.66, 64),
            new THREE.MeshBasicMaterial({
                color: '#f5b953',
                transparent: true,
                opacity: 0.34,
                side: THREE.DoubleSide,
                depthWrite: false,
            })
        );
        haloRing.rotation.x = -Math.PI / 2;
        haloRing.position.y = -0.01;
        stage.add(haloRing);

        // 深夜食堂原木圓桌面（僅在非 AR 實景模式顯示）
        const tableWoodTex = createWoodTexture('#5c381f', '#351c0c');
        const tableMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(2.65, 2.8, 0.14, 48),
            new THREE.MeshStandardMaterial({
                map: tableWoodTex,
                roughness: 0.72,
                metalness: 0.05,
                transparent: true,
                opacity: 0.94,
            })
        );
        tableMesh.position.y = -0.1;
        stage.add(tableMesh);
        tableMeshRef.current = tableMesh;

        // 菜品容器與水彩故事立牌容器
        const dishHolder = new THREE.Group();
        stage.add(dishHolder);
        dishHolderRef.current = dishHolder;

        const cardHolder = new THREE.Group();
        stage.add(cardHolder);
        cardHolderRef.current = cardHolder;

        // 嫋嫋白煙熱氣粒子（18 團柔和雲霧精靈）
        const steamTex = createSoftCircleTexture('rgba(255, 250, 238, 0.42)', 'rgba(255, 240, 214, 0.14)');
        const steamSprites = [];
        for (let i = 0; i < 18; i++) {
            const spMat = new THREE.SpriteMaterial({
                map: steamTex,
                transparent: true,
                opacity: 0,
                depthWrite: false,
            });
            const sp = new THREE.Sprite(spMat);
            const p = {
                sprite: sp,
                age: Math.random(),
                speed: 0.18 + Math.random() * 0.14,
                radius: 0.12 + Math.random() * 0.56,
                angle: Math.random() * Math.PI * 2,
                sway: 0.8 + Math.random() * 1.2,
            };
            stage.add(sp);
            steamSprites.push(p);
        }

        // 暖黃浮塵微光（深夜暖燈浮塵粒子）
        const dustTex = createSoftCircleTexture('rgba(255, 224, 130, 0.95)', 'rgba(255, 178, 70, 0.35)');
        const dustSprites = [];
        for (let i = 0; i < 20; i++) {
            const mat = new THREE.SpriteMaterial({
                map: dustTex,
                transparent: true,
                opacity: 0.45,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            });
            const sp = new THREE.Sprite(mat);
            const r = 1.2 + Math.random() * 1.3;
            const a = Math.random() * Math.PI * 2;
            const y = 0.25 + Math.random() * 2.1;
            sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
            const s = 0.07 + Math.random() * 0.09;
            sp.scale.set(s, s, 1);
            stage.add(sp);
            dustSprites.push({ sprite: sp, baseY: y, angle: a, radius: r, phase: Math.random() * Math.PI * 2 });
        }

        // 互動彩蛋粒子容器
        const burstGroup = new THREE.Group();
        stage.add(burstGroup);
        burstParticlesRef.current = { group: burstGroup, items: [] };

        // 觸控與滑鼠互動（單指旋轉 / AR 拖曳、雙指縮放）
        let isDragging = false;
        let lastX = 0;
        let lastY = 0;
        let pinchStartDist = 0;
        let pinchStartScale = 1;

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
            stateRef.current.rotX = Math.max(-0.25, Math.min(0.68, stateRef.current.rotX + dy * 0.005));
        };
        const onPointerUp = () => {
            isDragging = false;
        };
        const onWheel = (e) => {
            e.preventDefault();
            stateRef.current.scale = Math.max(0.62, Math.min(1.65, stateRef.current.scale - e.deltaY * 0.0008));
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
                stateRef.current.scale = Math.max(0.6, Math.min(1.75, pinchStartScale * (dist / pinchStartDist)));
            }
        };

        dom.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        dom.addEventListener('wheel', onWheel, { passive: false });
        dom.addEventListener('touchstart', onTouchStart, { passive: true });
        dom.addEventListener('touchmove', onTouchMove, { passive: true });

        // 手機陀螺儀微幅空間視差（讓桌邊 AR 有真實浮空深度感）
        const onDeviceOrientation = (e) => {
            if (stateRef.current.isLocked) return;
            if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
                stateRef.current.gyroX = THREE.MathUtils.clamp((e.gamma || 0) * 0.006, -0.25, 0.25);
                stateRef.current.gyroY = THREE.MathUtils.clamp(((e.beta || 45) - 45) * 0.004, -0.18, 0.18);
            }
        };
        window.addEventListener('deviceorientation', onDeviceOrientation);

        // 視窗尺寸自適應
        const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || window.innerWidth;
            const h = container.clientHeight || window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        // 主渲染迴圈
        const clock = new THREE.Clock();
        let rafId = 0;

        const animate = () => {
            rafId = requestAnimationFrame(animate);
            const dt = Math.min(clock.getDelta(), 0.05);
            const elapsed = clock.getElapsedTime();
            const st = stateRef.current;

            if (st.autoSpin) {
                st.rotY += dt * 0.26;
            }
            st.steamBoost = Math.max(0, st.steamBoost - dt * 1.1);

            // 平滑套用旋轉、縮放與陀螺儀視差
            stage.rotation.y += (st.rotY + st.gyroX - stage.rotation.y) * 0.12;
            stage.rotation.x += (st.rotX + st.gyroY - stage.rotation.x) * 0.12;
            const targetScale = st.scale;
            stage.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);

            // 底座呼吸光環
            haloRing.material.opacity = 0.24 + Math.sin(elapsed * 2.2) * 0.1;

            // 料理內部微動（水餃微浮、筷子輕晃、湯面呼吸）
            const anim = animatedDishRef.current;
            if (anim) {
                if (anim.chopsticks) {
                    anim.chopsticks.position.y = Math.sin(elapsed * 2.1) * 0.045 + (st.steamBoost > 0.2 ? 0.08 : 0);
                }
                if (anim.soupMesh) {
                    anim.soupMesh.position.y = 0.72 + Math.sin(elapsed * 2.6) * 0.014;
                }
                if (anim.floaters?.length) {
                    for (const f of anim.floaters) {
                        f.mesh.position.y = f.baseY + Math.sin(elapsed * 2.0 + f.phase) * 0.015;
                    }
                }
                if (anim.chiliGlow) {
                    anim.chiliGlow.emissiveIntensity = 0.42 + st.steamBoost * 0.85 + Math.sin(elapsed * 3.0) * 0.08;
                }
            }

            // 懸浮故事立牌輕盈上下漂浮
            if (cardHolder.children.length > 0) {
                const card = cardHolder.children[0];
                card.position.y = 1.46 + Math.sin(elapsed * 1.6) * 0.07;
            }

            // 更新嫋嫋熱氣粒子
            const boostMult = 1 + st.steamBoost * 1.6;
            for (const p of steamSprites) {
                p.age += dt * p.speed * boostMult;
                if (p.age >= 1) {
                    p.age = 0;
                    p.angle = Math.random() * Math.PI * 2;
                    p.radius = 0.08 + Math.random() * 0.55;
                }
                const t = p.age;
                const y = 0.75 + t * 1.95;
                const x = Math.cos(p.angle + elapsed * 0.4) * p.radius * (1 + t * 0.65) + Math.sin(elapsed * p.sway + p.angle) * 0.12;
                const z = Math.sin(p.angle + elapsed * 0.4) * p.radius * (1 + t * 0.65);
                p.sprite.position.set(x, y, z);
                const size = 0.42 + t * 0.95;
                p.sprite.scale.set(size, size, 1);
                const fade = Math.sin(t * Math.PI);
                p.sprite.material.opacity = fade * (0.34 + st.steamBoost * 0.22);
            }

            // 更新暖燈浮塵粒子
            for (const d of dustSprites) {
                const a = d.angle + elapsed * 0.14;
                d.sprite.position.set(
                    Math.cos(a) * d.radius,
                    d.baseY + Math.sin(elapsed * 1.2 + d.phase) * 0.16,
                    Math.sin(a) * d.radius
                );
                d.sprite.material.opacity = 0.28 + Math.sin(elapsed * 2.4 + d.phase) * 0.22;
            }

            // 更新互動彩蛋粒子（潑紅油／撒蔥花／湯面光圈）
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
                        if (item.mesh.position.y < 0.68) {
                            item.mesh.position.y = 0.68;
                            item.vel.multiplyScalar(0.3);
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
            renderer.dispose();
        };
    }, []);

    // 切換實景鏡頭時隱藏／顯示虛擬原木餐桌
    useEffect(() => {
        if (tableMeshRef.current) {
            tableMeshRef.current.visible = !isArCameraOn;
        }
    }, [isArCameraOn]);

    // 切換菜品時重建 3D 料理模型與水彩故事立牌
    useEffect(() => {
        const dishHolder = dishHolderRef.current;
        const cardHolder = cardHolderRef.current;
        if (!dishHolder || !cardHolder || !dish) return;

        // 清理舊模型
        while (dishHolder.children.length > 0) {
            dishHolder.remove(dishHolder.children[0]);
        }
        while (cardHolder.children.length > 0) {
            cardHolder.remove(cardHolder.children[0]);
        }

        const gradientMap = createWatercolorGradientMap();
        const porcelainTex = createPorcelainTexture();
        const woodTex = createWoodTexture();

        const { root, animatedRefs } = buildDishGroup(dish.id, {
            gradientMap,
            porcelainTex,
            woodTex,
        });
        dishHolder.add(root);
        animatedDishRef.current = animatedRefs;

        const card = buildStoryCard(dish.storyCardImage, dish.shortName, gradientMap);
        card.visible = showStoryCard;
        cardHolder.add(card);

        // 切換菜色時略微湧出新鮮熱氣
        stateRef.current.steamBoost = 0.85;
    }, [dish]);

    // 切換是否顯示懸浮水彩故事牌
    useEffect(() => {
        const cardHolder = cardHolderRef.current;
        if (cardHolder && cardHolder.children[0]) {
            cardHolder.children[0].visible = showStoryCard;
        }
    }, [showStoryCard]);

    // 觸發菜品專屬互動特效（淋滾油 / 撒蔥花 / 沾紅油 / 吹散熱氣漣漪）
    useEffect(() => {
        if (!actionCounter || !dish) return;
        const burst = burstParticlesRef.current;
        if (!burst || !burst.group) return;

        stateRef.current.steamBoost = 1.35;

        if (dish.id === 'wonton-soup') {
            // 湯面金光漣漪擴散
            for (let r = 0; r < 2; r++) {
                const ring = new THREE.Mesh(
                    new THREE.RingGeometry(0.24 + r * 0.14, 0.3 + r * 0.14, 36),
                    new THREE.MeshBasicMaterial({
                        color: '#ffe4a3',
                        transparent: true,
                        opacity: 0.85,
                        side: THREE.DoubleSide,
                    })
                );
                ring.rotation.x = -Math.PI / 2;
                ring.position.set(0, 0.79, 0);
                burst.group.add(ring);
                burst.items.push({ kind: 'ripple', mesh: ring, life: 0, maxLife: 1.25 + r * 0.25 });
            }
            return;
        }

        // 紅油滴 / 翠綠蔥花 / 暖金芝麻噴灑
        const count = 26;
        for (let i = 0; i < count; i++) {
            let color = '#d62818';
            let geo = new THREE.SphereGeometry(0.036, 8, 8);
            if (dish.id === 'braised') {
                color = i % 3 === 0 ? '#f8ecc2' : '#4fa63d';
                geo = i % 3 === 0 ? new THREE.SphereGeometry(0.022, 6, 6) : new THREE.TorusGeometry(0.036, 0.014, 6, 8);
            } else if (dish.id === 'dumpling') {
                color = i % 2 === 0 ? '#d9381e' : '#f5b942';
            } else {
                color = i % 4 === 0 ? '#f8ecc2' : i % 4 === 1 ? '#ff7b29' : '#c91d0e';
            }
            const mat = new THREE.MeshBasicMaterial({ color });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set((Math.random() - 0.5) * 0.5, 1.55 + Math.random() * 0.45, (Math.random() - 0.5) * 0.5);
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
