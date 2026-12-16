import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
    ArrowLeft,
    Camera,
    QrCode,
    Sparkles,
    Flame,
    Leaf,
    Wind,
    RotateCcw,
    BookOpen,
    Image as ImageIcon,
    Lock,
    Unlock,
    Download,
    X,
    ScanLine,
} from 'lucide-react';
import { AR_DISHES } from '../data/arDishes';
import WatercolorArCanvas from '../components/ar/WatercolorArCanvas';
import './ArMenuView.css';

const AR_PUBLIC_URL = 'https://new-jwkl-cuisine-frontend.vercel.app/#/ar-menu';

/**
 * 小灶私廚 深夜食堂 3D 暖黃水彩菜單與動態桌邊 AR 投影體驗頁
 * 支援：
 * 1. 深夜木桌 3D 水彩即時預覽（零門檻全裝置秒開）
 * 2. 桌邊實景鏡頭 AR 投影（iOS Safari / Android Chrome 全機型相容＋陀螺儀視差＋WebXR 偵測）
 * 3. 一鍵拍攝 AR 紀念照（含暖黃水彩浮水印）
 * 4. 店內印刷級立式桌卡 QR Code 預覽與下載
 */
export default function ArMenuView() {
    const [selectedDishId, setSelectedDishId] = useState(AR_DISHES[0].id);
    const [renderMode, setRenderMode] = useState('realistic'); // 'realistic' 寫實 PBR | 'watercolor' 水彩手繪
    const [isArCameraOn, setIsArCameraOn] = useState(false);
    const [showStoryCard, setShowStoryCard] = useState(true);
    const [isPositionLocked, setIsPositionLocked] = useState(false);
    const [actionCounter, setActionCounter] = useState(0);
    const [floatingMsg, setFloatingMsg] = useState('');
    const [webXrSupported, setWebXrSupported] = useState(false);
    const [showQrModal, setShowQrModal] = useState(false);
    const [qrDataUrl, setQrDataUrl] = useState('');

    const canvasRef = useRef(null);
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const toastTimerRef = useRef(null);

    const currentDish = AR_DISHES.find((d) => d.id === selectedDishId) || AR_DISHES[0];

    const showBanner = (text) => {
        setFloatingMsg(text);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setFloatingMsg(''), 2800);
    };

    // 偵測原生 WebXR immersive-ar 支援能力
    useEffect(() => {
        let mounted = true;
        if (typeof navigator !== 'undefined' && navigator.xr && navigator.xr.isSessionSupported) {
            navigator.xr
                .isSessionSupported('immersive-ar')
                .then((ok) => {
                    if (mounted) setWebXrSupported(Boolean(ok));
                })
                .catch(() => {});
        }
        return () => {
            mounted = false;
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
        };
    }, []);

    // 開啟桌卡彈窗時離線生成高容錯 QR Code
    useEffect(() => {
        if (!showQrModal || qrDataUrl) return;
        QRCode.toDataURL(AR_PUBLIC_URL, {
            width: 320,
            margin: 2,
            color: {
                dark: '#4a250d',
                light: '#fdf6e7',
            },
            errorCorrectionLevel: 'H',
        })
            .then((url) => setQrDataUrl(url))
            .catch(() => {});
    }, [showQrModal, qrDataUrl]);

    // 開關實景鏡頭桌邊 AR 模式（全機型相容，含 iOS 陀螺儀權限請求）
    const toggleArCamera = async () => {
        if (isArCameraOn) {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
            if (videoRef.current) {
                videoRef.current.srcObject = null;
            }
            setIsArCameraOn(false);
            showBanner('已切回深夜原木桌預覽模式');
            return;
        }

        // iOS 13+ 陀螺儀授權（需在使用者點擊手勢中請求）
        try {
            if (
                typeof window !== 'undefined' &&
                window.DeviceOrientationEvent &&
                typeof window.DeviceOrientationEvent.requestPermission === 'function'
            ) {
                await window.DeviceOrientationEvent.requestPermission();
            }
        } catch {
            // 未授權陀螺儀時仍可透過手指滑動順暢操作
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showBanner('此裝置不支援網頁鏡頭，將維持深夜原木桌 3D 模式');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: 'environment' },
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                },
                audio: false,
            });
            streamRef.current = stream;
            setIsArCameraOn(true);
            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play().catch(() => {});
                }
            }, 60);
            showBanner('📸 桌邊實景 AR 已啟動！對準餐桌，單指旋轉、雙指縮放');
        } catch {
            showBanner('未取得相機權限，已為您保留深夜食堂原木桌 3D 模式');
        }
    };

    // 觸發當前菜品專屬互動特效
    const handleDishAction = () => {
        setActionCounter((c) => c + 1);
        showBanner(currentDish.actionToast);
    };

    // 一鍵拍張 AR 紀念照（含小灶暖黃印章浮水印）
    const handleSnapshot = () => {
        const dataUrl = canvasRef.current?.captureSnapshot(currentDish.name);
        if (!dataUrl) return;
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `小灶私廚_AR_${currentDish.shortName}.png`;
        a.click();
        showBanner('📷 已保存《小灶私廚》AR 水彩紀念照！');
    };

    // 一鍵匯出印刷級立式桌卡 PNG（1080×1520）
    const handleDownloadTableCard = () => {
        if (!qrDataUrl) return;
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 1520;
            const ctx = canvas.getContext('2d');

            // 暖黃和紙漸層底
            const bg = ctx.createLinearGradient(0, 0, 0, 1520);
            bg.addColorStop(0, '#fdf6e7');
            bg.addColorStop(1, '#f3dfb9');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 1080, 1520);

            // 古典雙層邊框
            ctx.strokeStyle = '#92400e';
            ctx.lineWidth = 8;
            ctx.strokeRect(48, 48, 984, 1424);
            ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
            ctx.lineWidth = 3;
            ctx.setLineDash([14, 10]);
            ctx.strokeRect(72, 72, 936, 1376);
            ctx.setLineDash([]);

            // 頂部店名與副標
            ctx.fillStyle = '#9a3412';
            ctx.font = 'bold 40px "Noto Serif TC", "Microsoft JhengHei", serif';
            ctx.textAlign = 'center';
            ctx.fillText('小 灶 私 廚', 540, 180);

            ctx.fillStyle = '#451a03';
            ctx.font = 'bold 62px "Noto Serif TC", "Microsoft JhengHei", serif';
            ctx.fillText('桌邊 3D 水彩菜單', 540, 275);

            ctx.fillStyle = '#78350f';
            ctx.font = '32px "Microsoft JhengHei", sans-serif';
            ctx.fillText('手機掃描，在餐桌上喚醒熱騰騰的深夜食堂', 540, 345);

            // 居中 QR 框
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(250, 420, 580, 580);
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 5;
            ctx.strokeRect(250, 420, 580, 580);
            ctx.drawImage(img, 280, 450, 520, 520);

            // 使用步驟與品牌溫度句
            ctx.fillStyle = '#451a03';
            ctx.font = 'bold 34px "Microsoft JhengHei", sans-serif';
            ctx.fillText('① 掃描開啟   ② 點擊「實景 AR」   ③ 360° 旋轉賞菜', 540, 1110);

            ctx.fillStyle = '#92400e';
            ctx.font = 'italic 30px "Noto Serif TC", "Microsoft JhengHei", serif';
            ctx.fillText('「在冷漠忙碌的城市裡，為你留著一盞暖黃燈火。」', 540, 1235);

            ctx.fillStyle = '#78350f';
            ctx.font = '26px "Microsoft JhengHei", sans-serif';
            ctx.fillText('新北市新店安坑・永平街巷弄裡的小灶私廚', 540, 1345);
            ctx.fillText('new-jwkl-cuisine-frontend.vercel.app/#/ar-menu', 540, 1395);

            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = '小灶私廚_桌邊AR立式桌卡_可列印.png';
            a.click();
            showBanner('🖨️ 已下載印刷級立式桌卡 PNG！');
        };
        img.src = qrDataUrl;
    };

    const renderActionIcon = (iconName) => {
        if (iconName === 'flame') return <Flame size={17} />;
        if (iconName === 'leaf') return <Leaf size={17} />;
        if (iconName === 'wind') return <Wind size={17} />;
        return <Sparkles size={17} />;
    };

    return (
        <div className="ar-menu-root">
            {/* 底層實景相機畫面 */}
            {isArCameraOn && (
                <video
                    ref={videoRef}
                    className="ar-camera-video"
                    playsInline
                    muted
                    autoPlay
                />
            )}

            {/* 深夜暖黃氛圍光暈（非鏡頭模式） */}
            {!isArCameraOn && <div className="ar-menu-paper-grain" />}

            {/* Three.js 3D 寫實 PBR / 水彩雙風格料理與熱氣舞台 */}
            <WatercolorArCanvas
                ref={canvasRef}
                dish={currentDish}
                renderMode={renderMode}
                isArCameraOn={isArCameraOn}
                showStoryCard={showStoryCard}
                isPositionLocked={isPositionLocked}
                actionCounter={actionCounter}
                videoRef={videoRef}
            />

            {/* 頂部導覽浮層 */}
            <header className="ar-topbar">
                <Link to="/" className="ar-glass-btn">
                    <ArrowLeft size={16} />
                    <span className="ar-btn-text">返回小灶</span>
                </Link>

                <div className="ar-brand-pill">
                    <span className="ar-brand-title">🏮 小灶私廚 · 水彩 AR</span>
                    <span className="ar-brand-sub">永平街深夜食堂 3D 桌邊投影</span>
                </div>

                <div className="ar-topbar-actions">
                    <button type="button" className="ar-glass-btn" onClick={handleSnapshot} title="拍攝 AR 紀念照">
                        <Camera size={16} />
                        <span className="ar-btn-text">拍照</span>
                    </button>
                    <button type="button" className="ar-glass-btn" onClick={() => setShowQrModal(true)} title="查看店內桌卡 QR">
                        <QrCode size={16} />
                        <span className="ar-btn-text">桌卡</span>
                    </button>
                </div>
            </header>

            {/* 左上角模式狀態徽章 */}
            <div className="ar-hint-badge">
                <span className={isArCameraOn ? 'ar-dot-live' : 'ar-dot-warm'} />
                <span>
                    {isArCameraOn
                        ? webXrSupported
                            ? 'WebXR / 實景桌邊 AR 運作中'
                            : '實景桌邊 AR 投影中'
                        : '深夜木桌 3D 賞菜 · 滑動旋轉'}
                </span>
            </div>

            {/* 互動彩蛋浮動氣泡 */}
            {floatingMsg && <div className="ar-floating-toast">{floatingMsg}</div>}

            {/* 右側精簡懸浮工具列 */}
            <aside className="ar-side-controls">
                <button
                    type="button"
                    className={`ar-icon-pill ${isArCameraOn ? 'ar-live' : ''}`}
                    onClick={toggleArCamera}
                    title="開啟或關閉桌邊實景 AR 鏡頭"
                >
                    <ScanLine size={20} />
                    <span>{isArCameraOn ? '關閉AR' : '實景AR'}</span>
                </button>

                <button
                    type="button"
                    className={`ar-icon-pill ${renderMode === 'realistic' ? 'on' : ''}`}
                    onClick={() => {
                        const next = renderMode === 'realistic' ? 'watercolor' : 'realistic';
                        setRenderMode(next);
                        showBanner(next === 'realistic' ? '✨ 已切換為「寫實 PBR 油亮美食」光影' : '🎨 已切換為「深夜水彩手繪」風格');
                    }}
                    title="切換寫實光影或水彩手繪風格"
                >
                    <Sparkles size={18} />
                    <span>{renderMode === 'realistic' ? '寫實光' : '水彩風'}</span>
                </button>

                <button
                    type="button"
                    className={`ar-icon-pill ${showStoryCard ? 'on' : ''}`}
                    onClick={() => setShowStoryCard((v) => !v)}
                    title="顯示或隱藏 3D 水彩故事立牌"
                >
                    <ImageIcon size={18} />
                    <span>故事牌</span>
                </button>

                {isArCameraOn && (
                    <button
                        type="button"
                        className={`ar-icon-pill ${isPositionLocked ? 'on' : ''}`}
                        onClick={() => {
                            setIsPositionLocked((v) => !v);
                            showBanner(!isPositionLocked ? '🔒 已鎖定陀螺儀視角' : '🔓 已解除視角鎖定');
                        }}
                        title="鎖定陀螺儀視角"
                    >
                        {isPositionLocked ? <Lock size={18} /> : <Unlock size={18} />}
                        <span>{isPositionLocked ? '已鎖定' : '鎖視角'}</span>
                    </button>
                )}

                <button
                    type="button"
                    className="ar-icon-pill"
                    onClick={() => {
                        canvasRef.current?.resetView();
                        showBanner('↺ 已重置最佳賞菜角度');
                    }}
                    title="重置視角與縮放"
                >
                    <RotateCcw size={18} />
                    <span>重置</span>
                </button>
            </aside>

            {/* 底部深夜食堂菜色切換與故事卡片 */}
            <section className="ar-bottom-panel">
                <div className="ar-bottom-inner">
                    <div className="ar-dish-tabs" role="tablist" aria-label="招牌菜色切換">
                        {AR_DISHES.map((dish) => (
                            <button
                                key={dish.id}
                                type="button"
                                role="tab"
                                aria-selected={dish.id === currentDish.id}
                                className={`ar-dish-tab ${dish.id === currentDish.id ? 'active' : ''}`}
                                onClick={() => setSelectedDishId(dish.id)}
                            >
                                {dish.shortName}
                            </button>
                        ))}
                    </div>

                    <div className="ar-dish-card">
                        <div className="ar-dish-header">
                            <h1 className="ar-dish-name">{currentDish.name}</h1>
                            <span className="ar-dish-badge">{currentDish.badge}</span>
                        </div>
                        <p className="ar-dish-quote">{currentDish.quote}</p>
                        <div className="ar-card-actions">
                            <button type="button" className="ar-action-primary" onClick={handleDishAction}>
                                {renderActionIcon(currentDish.actionIcon)}
                                <span>{currentDish.actionLabel}</span>
                            </button>
                            <Link to={currentDish.storyLink} className="ar-action-secondary">
                                <BookOpen size={15} />
                                <span>{currentDish.storyLinkLabel}</span>
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* 店內立式桌卡 QR Code 預覽與印刷級 PNG 下載彈窗 */}
            {showQrModal && (
                <div className="ar-modal-backdrop" onClick={() => setShowQrModal(false)}>
                    <div className="ar-qr-card" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            className="ar-qr-close"
                            onClick={() => setShowQrModal(false)}
                            aria-label="關閉桌卡預覽"
                        >
                            <X size={18} />
                        </button>
                        <div className="ar-qr-inner-border">
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#9a3412', letterSpacing: '0.18em' }}>
                                🏮 小灶私廚 · 店內立式桌卡
                            </div>
                            <h2 style={{ margin: '6px 0 4px', fontSize: 21, fontWeight: 800, color: '#451a03' }}>
                                掃描喚醒 3D 水彩菜單
                            </h2>
                            <p style={{ margin: '0 0 14px', fontSize: 12, color: '#78350f', lineHeight: 1.5 }}>
                                放上餐桌即可讓顧客用手機投影深夜食堂 3D 菜品與故事
                            </p>

                            <div
                                style={{
                                    display: 'inline-block',
                                    padding: 10,
                                    borderRadius: 14,
                                    background: '#ffffff',
                                    border: '2px solid #d4a359',
                                    marginBottom: 14,
                                }}
                            >
                                {qrDataUrl ? (
                                    <img src={qrDataUrl} alt="小灶私廚桌邊 AR 菜單 QR Code" style={{ width: 184, height: 184, display: 'block' }} />
                                ) : (
                                    <div style={{ width: 184, height: 184, display: 'grid', placeItems: 'center', fontSize: 12 }}>
                                        產生桌卡 QR 中…
                                    </div>
                                )}
                            </div>

                            <div style={{ fontSize: 11, color: '#78350f', marginBottom: 14 }}>
                                免裝 App · iPhone / Android 皆可即掃即玩
                            </div>

                            <button
                                type="button"
                                onClick={handleDownloadTableCard}
                                style={{
                                    width: '100%',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    padding: '11px 16px',
                                    borderRadius: 12,
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #b45309 0%, #92400e 100%)',
                                    color: '#fffbeb',
                                    fontSize: 14,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    boxShadow: '0 6px 16px rgba(146, 64, 14, 0.3)',
                                }}
                            >
                                <Download size={16} />
                                <span>下載印刷級立式桌卡 PNG</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
