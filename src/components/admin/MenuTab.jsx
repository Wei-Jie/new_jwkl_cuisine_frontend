import React, { useState } from 'react';
import { AddMenuModal, EditMenuModal } from './EditMenuModal';
import { generateNextProductId, isEmptyValue, parseNoteCost } from '../../utils/helpers';

export default function MenuTab({
    menuList,
    isMenuLoading,
    showAddMenuModal,
    setShowAddMenuModal,
    showEditMenuModal,
    setShowEditMenuModal,
    newMenuForm,
    setNewMenuForm,
    editingProduct,
    setEditingProduct,
    startEditMenu,
    handleAddMenuSubmit,
    saveEditMenu
}) {
    const [adminCatFilter, setAdminCatFilter] = useState('全部');

    const visibleMenus = menuList.filter(m => m.product_id !== 'PROD_DISCOUNT');
    const rawCats = [...new Set(visibleMenus.map(m => m.category).filter(Boolean))];
    const sortedCats = rawCats.sort((a, b) => {
        if (a === '年菜預購') return -1;
        if (b === '年菜預購') return 1;
        return 0;
    });
    const adminCategories = ['全部', ...sortedCats];

    const filteredMenus = visibleMenus
        .filter(m => adminCatFilter === '全部' || m.category === adminCatFilter)
        .sort((a, b) => {
            const aCny = a.category === '年菜預購' ? 0 : 1;
            const bCny = b.category === '年菜預購' ? 0 : 1;
            if (aCny !== bCny) return aCny - bCny;
            return a.product_id.localeCompare(b.product_id);
        });

    return (
        <>
            <div className="card-header-row" style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h3 className="section-title" style={{ margin: 0, borderLeft: 'none', paddingLeft: 0 }}>🥦 菜單品項維護</h3>
                <button 
                    className="btn btn-primary btn-sm" 
                    onClick={() => {
                        const defaultCat = newMenuForm.category || '麵食';
                        const autoId = generateNextProductId(defaultCat, menuList);
                        setNewMenuForm(prev => ({
                            ...prev,
                            category: defaultCat,
                            product_id: autoId
                        }));
                        setShowAddMenuModal(true);
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '36px', width: 'auto' }}
                >
                    ➕ 新增菜單商品
                </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
                {adminCategories.map(cat => {
                    const isCny = cat === '年菜預購';
                    const isActive = adminCatFilter === cat;
                    return (
                        <button
                            key={cat}
                            type="button"
                            className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => setAdminCatFilter(cat)}
                            style={{
                                borderRadius: '20px',
                                padding: '4px 12px',
                                fontSize: '12px',
                                ...(isCny && !isActive ? { borderColor: '#b91c1c', color: '#b91c1c', background: '#fef2f2' } : {}),
                                ...(isCny && isActive ? { background: 'linear-gradient(135deg, #b91c1c, #dc2626)', borderColor: '#b91c1c', color: '#fef08a' } : {})
                            }}
                        >
                            {isCny ? '🏮 年菜預購' : cat}
                        </button>
                    );
                })}
            </div>
            {isMenuLoading ? (
                <div style={{ textAlign: 'center', padding: '40px' }}>載入菜單商品中...</div>
            ) : (
                <div className="responsive-table-wrap">
                    <table className="admin-table menu-table">
                        <thead>
                            <tr>
                                <th style={{ width: '80px' }}>品項料號</th>
                                <th style={{ width: '90px' }}>商品分類</th>
                                <th style={{ width: '180px' }}>商品名稱</th>
                                <th style={{ width: '90px' }}>售價/單價</th>
                                <th style={{ width: '95px' }}>成本 (元)</th>
                                <th style={{ width: '100px' }}>備註</th>
                                <th>商品描述</th>
                                <th style={{ textAlign: 'center', width: '90px' }}>狀態</th>
                                <th style={{ width: '80px' }}>操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredMenus.map(m => {
                                const { cost, pureNote } = parseNoteCost(m.note);
                                const isCny = m.category === '年菜預購';
                                return (
                                    <tr key={m.product_id} style={isCny ? { backgroundColor: '#fffbeb' } : undefined}>
                                        <td data-label="品項料號"><strong>{m.product_id}</strong></td>
                                        <td data-label="商品分類">
                                            {isCny ? (
                                                <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '700', background: '#b91c1c', color: '#fef08a' }}>
                                                    🏮 年菜預購
                                                </span>
                                            ) : m.category}
                                        </td>
                                        <td data-label="商品名稱"><strong>{m.name}</strong></td>
                                        <td data-label="售價/單價">{m.price}</td>
                                        <td data-label="成本">{(cost || '-')}</td>
                                        <td data-label="備註" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>
                                            {!isEmptyValue(pureNote) ? pureNote : <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>無</span>}
                                        </td>
                                        <td data-label="商品描述" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>
                                            {!isEmptyValue(m.description) ? m.description : <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>無</span>}
                                        </td>
                                        <td data-label="狀態" style={{ textAlign: 'center' }}>
                                            <span className={`badge ${m.status === '上架' ? 'badge-done' : 'badge-pending'}`}>
                                                {m.status}
                                            </span>
                                        </td>
                                        <td data-label="操作">
                                            <button className="btn btn-sm btn-outline" onClick={() => startEditMenu(m)}>編輯</button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* 新增菜單商品 Modal */}
            <AddMenuModal
                show={showAddMenuModal}
                onClose={() => setShowAddMenuModal(false)}
                newMenuForm={newMenuForm}
                setNewMenuForm={setNewMenuForm}
                menuList={menuList}
                onSubmit={handleAddMenuSubmit}
            />

            {/* 編輯菜單商品 Modal */}
            <EditMenuModal
                show={showEditMenuModal}
                onClose={() => setShowEditMenuModal(false)}
                editingProduct={editingProduct}
                setEditingProduct={setEditingProduct}
                onSubmit={(e) => { e.preventDefault(); saveEditMenu(); }}
            />
        </>
    );
}
