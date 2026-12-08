import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { customFetch, getProductName } from '../utils/helpers';

export default function ReceiptView() {
    const { orderId } = useParams();
    const [searchParams] = useSearchParams();
    const sig = searchParams.get('sig') || '';

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [data, setData] = useState(null);
    const [menuList, setMenuList] = useState([]);
    const [lineLink, setLineLink] = useState('https://line.me/ti/p/~@072qcqvn'); // 預設使用官方帳號

    // B 方案備援：舊對帳單連結未帶簽章時，以訂購手機後 3 碼解鎖
    const [needsPhoneVerify, setNeedsPhoneVerify] = useState(false);
    const [phoneLast3, setPhoneLast3] = useState('');
    const [verifyError, setVerifyError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);

    // 取得資料
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            setError(null);
            setNeedsPhoneVerify(false);
            setVerifyError('');

            try {
                // 1. 獲取完整品名對照字典 (含下架品項，確保歷史對帳單永遠正確顯示中文品名)
                let menuRes = await customFetch('/api/v1/menus/lookup');
                if (!menuRes.ok) {
                    menuRes = await customFetch('/api/v1/menus');
                }
                if (menuRes.ok) {
                    const menus = await menuRes.json();
                    const normalized = menus.map(m => ({
                        ...m,
                        productId: m.productId || m.product_id,
                        product_id: m.productId || m.product_id
                    }));
                    setMenuList(normalized);
                }

                // 1.5 獲取 LINE 官方帳號設定
                try {
                    const lineRes = await customFetch('/api/v1/system-configs');
                    if (lineRes.ok) {
                        const configs = await lineRes.json();
                        const line = configs.find(c => c.configKey === 'LINE_LINK');
                        if (line && line.configValue) {
                            setLineLink(line.configValue);
                        }
                    }
                } catch (e) {
                    console.error("無法獲取 LINE 連結設定", e);
                }

                // 2. 獲取去識別化後的公開安全對帳單資料（A 方案：帶簽章 sig 自動直開；未帶簽章則進入 B 方案後 3 碼解鎖）
                const query = sig ? `?sig=${encodeURIComponent(sig)}` : '';
                const res = await customFetch(`/api/v1/orders/receipt/${encodeURIComponent(orderId)}${query}`);
                if (res.status === 401) {
                    setNeedsPhoneVerify(true);
                    return;
                }
                if (!res.ok) {
                    throw new Error('查無此預約對帳單，請確認網址是否正確！');
                }
                const resData = await res.json();
                setData(resData);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (orderId) {
            loadData();
        }
    }, [orderId, sig]);

    // B 方案提交訂購手機後 3 碼解鎖舊對帳單連結
    const handleVerifyPhone = async (e) => {
        e.preventDefault();
        const digits = phoneLast3.replace(/\D/g, '');
        if (digits.length !== 3) {
            setVerifyError('請輸入 3 位數字的訂購手機後 3 碼！');
            return;
        }
        setIsVerifying(true);
        setVerifyError('');
        try {
            const res = await customFetch(
                `/api/v1/orders/receipt/${encodeURIComponent(orderId)}?phoneLast3=${encodeURIComponent(digits)}`
            );
            if (res.status === 429) {
                setVerifyError('嘗試次數過於頻繁，請一分鐘後再試！');
                return;
            }
            if (!res.ok) {
                const errBody = await res.json().catch(() => ({}));
                setVerifyError(errBody.message || '手機後 3 碼驗證不符，請重新確認！');
                return;
            }
            const resData = await res.json();
            setData(resData);
            setNeedsPhoneVerify(false);
        } catch (err) {
            setVerifyError('網路連線異常，請稍後再試！');
        } finally {
            setIsVerifying(false);
        }
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#faf8f5', color: '#b45309' }}>
                <div style={{ border: '4px solid #f3f3f3', borderTop: '4px solid #b45309', borderRadius: '50%', width: '40px', height: '40px', animation: 'spin 1s linear infinite', marginBottom: '16px' }} />
                <div style={{ fontSize: '15px', fontWeight: 'bold' }}>對帳單安全載入中...</div>
                <style>{`
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `}</style>
            </div>
        );
    }

    if (needsPhoneVerify && !data) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#f6f4f0', padding: '20px', fontFamily: '"Helvetica Neue", Helvetica, Arial, "Microsoft JhengHei", sans-serif' }}>
                <div style={{ maxWidth: '420px', width: '100%', backgroundColor: '#ffffff', borderRadius: '16px', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.06)', border: '1px solid #ece6dc', overflow: 'hidden' }}>
                    <div style={{ background: 'linear-gradient(135deg, #b45309, #d97706)', padding: '24px 20px', textAlign: 'center', color: '#ffffff' }}>
                        <div style={{ fontSize: '32px', marginBottom: '6px' }}>🔒</div>
                        <h2 style={{ margin: 0, fontSize: '20px', letterSpacing: '1px' }}>小灶私廚 · 對帳單隱私保護</h2>
                        <div style={{ fontSize: '13px', opacity: 0.9, marginTop: '6px' }}>訂單編號：{orderId}</div>
                    </div>
                    <form onSubmit={handleVerifyPhone} style={{ padding: '26px 24px', textAlign: 'center' }}>
                        <p style={{ margin: '0 0 18px 0', color: '#4b5563', fontSize: '14px', lineHeight: 1.6 }}>
                            為保護顧客個人訂購隱私，請輸入您下單時留存的<strong>手機號碼後 3 碼</strong>解鎖查閱。
                        </p>
                        <input
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={3}
                            placeholder="例如：678"
                            value={phoneLast3}
                            onChange={(e) => {
                                setPhoneLast3(e.target.value.replace(/\D/g, '').slice(0, 3));
                                setVerifyError('');
                            }}
                            autoFocus
                            style={{
                                width: '180px',
                                padding: '12px 16px',
                                fontSize: '24px',
                                fontWeight: 'bold',
                                letterSpacing: '8px',
                                textAlign: 'center',
                                borderRadius: '10px',
                                border: '2px solid #e5e7eb',
                                outline: 'none',
                                color: '#1f2937',
                                marginBottom: '12px'
                            }}
                        />
                        {verifyError && (
                            <div style={{ color: '#dc2626', fontSize: '13px', fontWeight: 'bold', marginBottom: '12px' }}>
                                ⚠️ {verifyError}
                            </div>
                        )}
                        <div>
                            <button
                                type="submit"
                                disabled={isVerifying || phoneLast3.length !== 3}
                                style={{
                                    width: '100%',
                                    padding: '12px 20px',
                                    backgroundColor: phoneLast3.length === 3 ? '#b45309' : '#d1d5db',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '10px',
                                    fontSize: '15px',
                                    fontWeight: 'bold',
                                    cursor: phoneLast3.length === 3 && !isVerifying ? 'pointer' : 'not-allowed',
                                    transition: 'background-color 0.2s'
                                }}
                            >
                                {isVerifying ? '驗證中...' : '確認解鎖對帳單'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#faf8f5', padding: '20px' }}>
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
                <h3 style={{ margin: '0 0 10px 0', color: '#1f2937' }}>讀取失敗</h3>
                <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center', maxWidth: '400px', margin: '0 0 20px 0' }}>
                    {error || '無法讀取訂單資訊，可能單號有誤。'}
                </p>
                <a href="/" style={{ color: '#b45309', fontWeight: 'bold', textDecoration: 'none', fontSize: '14px', border: '1px solid #b45309', padding: '8px 16px', borderRadius: '20px' }}>
                    返回小灶私廚首頁
                </a>
            </div>
        );
    }

    const { order, details } = data;

    return (
        <div style={{ 
            backgroundColor: '#f6f4f0', 
            minHeight: '100vh', 
            padding: '40px 20px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center',
            fontFamily: '"Helvetica Neue", Helvetica, Arial, "Microsoft JhengHei", sans-serif'
        }}>
            {/* 對帳單卡片 */}
            <div style={{ 
                maxWidth: '600px', 
                width: '100%', 
                backgroundColor: '#ffffff', 
                borderRadius: '16px', 
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.03)',
                border: '1px solid #ece6dc',
                overflow: 'hidden',
                marginBottom: '24px'
            }}>
                {/* 橘色漸層 Header */}
                <div style={{ 
                    background: 'linear-gradient(135deg, #b45309, #d97706)', 
                    padding: '36px 20px', 
                    textAlign: 'center', 
                    color: '#ffffff' 
                }}>
                    <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 'bold', letterSpacing: '2px' }}>🥘 小灶私廚</h1>
                    <p style={{ margin: '10px 0 0 0', fontSize: '14px', opacity: 0.9 }}>預約訂購對帳單 (線上即時版)</p>
                </div>

                {/* 對帳單內容區 */}
                <div style={{ padding: '30px 24px', color: '#4b5563', lineHeight: '1.6' }}>
                    <p style={{ fontSize: '15px', marginTop: 0, color: '#1f2937' }}>
                        親愛的 <strong>{order.customerName}</strong> 您好：
                    </p>
                    <p style={{ fontSize: '14px', color: '#6b7280', margin: '0 0 24px 0' }}>
                        以下為您在小灶私廚的預約明細。此連結隨時提供最新製作進度查詢。
                    </p>

                    {/* 基本資訊 */}
                    <h3 style={{ color: '#b45309', borderBottom: '2px solid #ece6dc', paddingBottom: '8px', margin: '24px 0 12px 0', fontSize: '15px' }}>📋 訂單基本資訊</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', fontSize: '14px', marginBottom: '24px' }}>
                        <div>
                            <span style={{ color: '#8c857b' }}>訂單編號：</span>
                            <strong style={{ color: '#1f2937' }}>{order.orderId}</strong>
                        </div>
                        <div>
                            <span style={{ color: '#8c857b' }}>下單日期：</span>
                            <span style={{ color: '#1f2937' }}>{order.orderDate}</span>
                        </div>
                        <div>
                            <span style={{ color: '#8c857b' }}>聯絡電話：</span>
                            <span style={{ color: '#1f2937' }}>{order.phone}</span>
                        </div>
                        <div>
                            <span style={{ color: '#8c857b' }}>訂單狀態：</span>
                            <span style={{ 
                                backgroundColor: order.status === '已結單' ? '#dcfce7' : '#fef3c7', 
                                color: order.status === '已結單' ? '#15803d' : '#b45309', 
                                padding: '2px 8px', 
                                borderRadius: '4px', 
                                fontSize: '12px', 
                                fontWeight: 'bold' 
                            }}>
                                {order.status === '已接單' ? '已接單 (製作中)' : order.status}
                            </span>
                        </div>
                    </div>

                    {/* 商品明細表格 */}
                    <h3 style={{ color: '#b45309', borderBottom: '2px solid #ece6dc', paddingBottom: '8px', margin: '24px 0 12px 0', fontSize: '15px' }}>🍳 訂購商品明細</h3>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginBottom: '20px' }}>
                        <thead>
                            <tr style={{ background: '#fdfaf6', borderBottom: '2px solid #ece6dc', color: '#6b7280', textAlign: 'left', fontWeight: 'bold' }}>
                                <th style={{ padding: '10px 8px' }}>品項</th>
                                <th style={{ padding: '10px 8px', textAlign: 'right', width: '100px' }}>單價/克數</th>
                                <th style={{ padding: '10px 8px', textAlign: 'center', width: '50px' }}>數量</th>
                                <th style={{ padding: '10px 8px', textAlign: 'right', width: '90px' }}>小計</th>
                            </tr>
                        </thead>
                        <tbody>
                             {details.map((item, idx) => {
                                 const menu = menuList.find(m => {
                                     const mId = m.productId || m.product_id || '';
                                     const iId = item.productId || item.product_id || '';
                                     return mId && iId && mId.toString().trim().toLowerCase() === iId.toString().trim().toLowerCase();
                                 });
                                 const pName = item.productName || item.product_name || getProductName(item.productId || item.product_id, menuList);
                                 const isDiscount = item.productId === 'PROD_DISCOUNT' || item.product_id === 'PROD_DISCOUNT';
                                 const isWeight = menu ? (String(menu.price).includes('*') || String(menu.price).includes('重量') || ['P3001', 'P3002'].includes(item.productId || item.product_id)) : false;

                                 return (
                                     <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                         <td style={{ padding: '12px 8px', color: isDiscount ? '#16a34a' : '#1f2937', fontWeight: isDiscount ? 'bold' : 'normal' }}>
                                             {pName}
                                        </td>
                                        <td style={{ padding: '12px 8px', textAlign: 'right', color: '#6b7280' }}>
                                            {isDiscount ? '-' : (isWeight ? `${item.productAmt} g` : `$${item.productAmt}`)}
                                        </td>
                                        <td style={{ padding: '12px 8px', textAlign: 'center', color: '#6b7280' }}>
                                            {item.qty}
                                        </td>
                                        <td style={{ padding: '12px 8px', textAlign: 'right', color: isDiscount ? '#16a34a' : '#b45309', fontWeight: 'bold' }}>
                                            ${parseInt(item.productTotalAmt)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {/* 總額 */}
                    <div style={{ textAlign: 'right', padding: '10px 0', fontSize: '16px', fontWeight: 'bold', color: '#1f2937', borderTop: '2px solid #ece6dc' }}>
                        總計金額：<span style={{ color: '#b45309', fontSize: '22px' }}>${parseInt(order.amount)}</span> 元
                    </div>

                    {/* 備註 */}
                    {order.notes && (
                        <div style={{ backgroundColor: '#fafaf9', borderLeft: '4px solid #d97706', padding: '12px 14px', marginTop: '20px', fontSize: '13px', borderRadius: '0 6px 6px 0', lineHeight: '1.5' }}>
                            <strong style={{ color: '#78350f' }}>備註說明：</strong>{order.notes}
                        </div>
                    )}
                </div>

                {/* 底部去識別說明 */}
                <div style={{ backgroundColor: '#faf8f5', borderTop: '1px solid #ece6dc', padding: '20px', textAlign: 'center', fontSize: '12px', color: '#9ca3af' }}>
                    🔒 為保護您的個資安全，此頁面已自動將您的手機與聯絡管道去識別化遮蔽。<br/>
                    如有任何問題，請直接與小灶私廚聯絡。
                </div>
            </div>

            {/* LINE 導引對帳提示 */}
            <div style={{ 
                maxWidth: '600px', 
                width: '100%', 
                backgroundColor: '#ffffff', 
                borderRadius: '16px', 
                padding: '16px 20px', 
                border: '1px solid #ece6dc',
                textAlign: 'center',
                marginBottom: '16px',
                boxSizing: 'border-box'
            }}>
                <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#166534', fontWeight: 'bold' }}>
                    💡 貼心提醒
                </p>
                <p style={{ margin: 0, fontSize: '12px', color: '#4b5563', lineHeight: '1.6' }}>
                    對帳單如有品項調整需求，或想即時詢問出餐進度，請點擊下方 <strong>「聯絡 LINE 客服」</strong> 並主動提供您的訂單編號 <strong style={{ color: '#b45309' }}>{order.orderId}</strong>，我們將有專人立即為您處理！
                </p>
            </div>

            {/* 快速聯絡按鈕群 */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '600px', width: '100%' }}>
                <a href={lineLink} target="_blank" rel="noreferrer" style={{ 
                    display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#06c755', color: '#ffffff', 
                    padding: '10px 24px', borderRadius: '24px', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.08)',
                    transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.02)';
                    e.currentTarget.style.backgroundColor = '#05b04b';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.backgroundColor = '#06c755';
                }}>
                    💬 聯絡 LINE 客服
                </a>
                <a href="https://www.instagram.com/jwkl_cuisine/" target="_blank" rel="noreferrer" style={{ 
                    display: 'flex', alignItems: 'center', gap: '6px', background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)', color: '#ffffff', 
                    padding: '10px 20px', borderRadius: '24px', textDecoration: 'none', fontSize: '14px', fontWeight: 'bold',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.08)'
                }}>
                    📸 瀏覽 IG 粉絲團
                </a>
            </div>
        </div>
    );
}
