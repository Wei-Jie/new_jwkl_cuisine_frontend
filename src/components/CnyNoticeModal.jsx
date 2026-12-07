import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import './CnyNoticeModal.css';

// 彈跳公告截止時間：2026/12/31 23:59:59（台灣時間 UTC+8）
const NOTICE_END_MS = new Date('2026-12-31T23:59:59+08:00').getTime();
const SESSION_DISMISS_KEY = 'jwkl_cny_notice_2026_dismissed';

export default function CnyNoticeModal() {
    const location = useLocation();
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        // 後台與單張收據頁不彈出公告
        const path = location.pathname || '/';
        if (path.startsWith('/admin-portal-xyz') || path.startsWith('/receipt')) {
            setVisible(false);
            return;
        }

        // 超過 2026/12/31 自動停止顯示
        if (Date.now() > NOTICE_END_MS) {
            setVisible(false);
            return;
        }

        // 同一分頁已按過關閉則不再重複跳出
        try {
            if (sessionStorage.getItem(SESSION_DISMISS_KEY) === '1') {
                return;
            }
        } catch {
            // 忽略隱私模式 storage 例外
        }

        setVisible(true);
    }, [location.pathname]);

    const handleClose = () => {
        setVisible(false);
        try {
            sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
        } catch {
            // 忽略隱私模式 storage 例外
        }
    };

    useEffect(() => {
        if (!visible) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') handleClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [visible]);

    if (!visible) return null;

    return (
        <div
            className="cny-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cny-modal-title"
            onClick={handleClose}
        >
            <div className="cny-modal-card" onClick={(e) => e.stopPropagation()}>
                <button
                    type="button"
                    className="cny-modal-close"
                    onClick={handleClose}
                    aria-label="關閉公告"
                    title="關閉"
                >
                    ✕
                </button>

                <div className="cny-modal-header">
                    <span className="cny-modal-badge">🏮 小灶私廚・年菜預購小叮嚀</span>
                    <div className="cny-deadline-banner">⏰ 預購截止：12/28（一）</div>
                    <h2 id="cny-modal-title" className="cny-modal-title">
                        下單前有幾件事情要拜託大家留意一下~~
                    </h2>
                </div>

                <div className="cny-modal-body">
                    <div className="cny-notice-item">
                        <div className="cny-notice-heading">📌 請至「🏮 年菜預購」分類選購</div>
                        <p>請直接點選菜單中的「年菜預購」專區下單，系統會自動幫您標註年菜檔期，不會跟一般訂單搞混喔！（若同時購買常態品項，也歡迎於備註說明是否要過年前一起出貨）</p>
                    </div>

                    <div className="cny-notice-item">
                        <div className="cny-notice-heading">📌 一月暫停料理包接單</div>
                        <p>因為全品項都是我一個人純手工製作，一月要全心全意閉關做年菜，常態料理包就先休息一個月囉～</p>
                    </div>

                    <div className="cny-notice-item">
                        <div className="cny-notice-heading">📌 出貨與面交時間</div>
                        <ul>
                            <li><strong>宅配：</strong>會提前在過年前兩週寄出，不用擔心農曆年前物流塞車！</li>
                            <li><strong>面交：</strong>統一約在除夕當週，讓你熱騰騰、新鮮迎接圍爐夜。</li>
                        </ul>
                    </div>

                    <div className="cny-notice-item">
                        <div className="cny-notice-heading">📌 水餃、餛飩持續接單中</div>
                        <p>過年天天大魚大肉，年後一定會想念清爽簡單的味道！冰箱隨時囤幾包水餃跟餛飩，年後不想開火的時候，10 分鐘就能上桌，好好放過自己一下吧~</p>
                    </div>
                </div>

                <div className="cny-modal-footer">
                    <button type="button" className="cny-modal-confirm-btn" onClick={handleClose}>
                        我知道了，開始逛小灶
                    </button>
                </div>
            </div>
        </div>
    );
}
