import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight, MessageSquare, Send, Calendar, Tag, Edit3, Trash2, BookOpen } from 'lucide-react';
import { customFetch } from '../utils/helpers';
import { COMIC_EPISODES, findComicByPostId } from '../data/comics';
import './CommunityView.css';

export default function CommunityView() {
    const navigate = useNavigate();
    const location = useLocation();
    
    // 狀態定義
    const [activeCategory, setActiveCategory] = useState('STORY'); // STORY, ANNOUNCEMENT, EVENT, SERIAL, COMIC
    const [posts, setPosts] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [configs, setConfigs] = useState({
        ENABLE_COMMUNITY_ZONE: true,
        ENABLE_COMMUNITY_COMMENTS: true
    });
    
    // 燈箱 (Lightbox) 狀態
    const [selectedPost, setSelectedPost] = useState(null);
    const [selectedComic, setSelectedComic] = useState(null);
    const [comicViewsMap, setComicViewsMap] = useState({});
    const [comicCopied, setComicCopied] = useState(false);
    const comicBodyRef = useRef(null);
    const [comments, setComments] = useState([]);
    const [isCommentsLoading, setIsCommentsLoading] = useState(false);
    const [commentsError, setCommentsError] = useState('');
    const [commentsReloadKey, setCommentsReloadKey] = useState(0);
    const [currentImgIndex, setCurrentImgIndex] = useState(0); // 隨筆多圖輪播 Index
    
    // 防刷與分享狀態
    const [viewedPostIds, setViewedPostIds] = useState(new Set());
    const [copied, setCopied] = useState(false);
    
    // 計算選中文章的圖片清單
    const imageUrls = selectedPost?.coverImageUrl ? selectedPost.coverImageUrl.split(',') : [];
    
    // 留言表單狀態
    const [newComment, setNewComment] = useState({ author: '', content: '' });
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);

    // 登入身分與編輯隨筆狀態
    const isAdmin = !!sessionStorage.getItem('admin_api_key');
    const [isEditingPost, setIsEditingPost] = useState(false);
    const [editTitle, setEditTitle] = useState('');
    const [editContent, setEditContent] = useState('');
    const [editCategory, setEditCategory] = useState('STORY');
    const [editChapterNum, setEditChapterNum] = useState('');
    const [isSavingPost, setIsSavingPost] = useState(false);

    // 1. 初始化時加載系統參數 (做危機卡控)
    useEffect(() => {
        const fetchSystemConfigs = async () => {
            try {
                const res = await customFetch('/api/v1/system-configs');
                if (res.ok) {
                    const data = await res.json();
                    
                    const zoneConfig = data.find(c => c.configKey === 'ENABLE_COMMUNITY_ZONE');
                    const commentsConfig = data.find(c => c.configKey === 'ENABLE_COMMUNITY_COMMENTS');
                    
                    const isZoneEnabled = zoneConfig ? zoneConfig.configValue.trim().toLowerCase() === 'true' : true;
                    const isCommentsEnabled = commentsConfig ? commentsConfig.configValue.trim().toLowerCase() === 'true' : true;
                    
                    setConfigs({
                        ENABLE_COMMUNITY_ZONE: isZoneEnabled,
                        ENABLE_COMMUNITY_COMMENTS: isCommentsEnabled
                    });

                    // 🔒 第一重防線：如果動態專區被關閉，立刻退回首頁
                    if (!isZoneEnabled) {
                        navigate('/');
                    }
                }
            } catch (err) {
                console.error("無法載入系統參數", err);
            }
        };

        fetchSystemConfigs();
    }, [navigate]);

    // 2. 當切換分類時加載文章（COMIC 頻道畫面秒開，背景非同步拉取真實瀏覽數）
    useEffect(() => {
        if (!configs.ENABLE_COMMUNITY_ZONE) return;
        if (activeCategory === 'COMIC') {
            setIsLoading(false);
            const fetchComicViews = async () => {
                try {
                    const res = await customFetch('/api/v1/posts?category=COMIC');
                    if (res.ok) {
                        const data = await res.json();
                        const nextMap = {};
                        (Array.isArray(data) ? data : []).forEach(p => {
                            if (p && p.id !== undefined) {
                                nextMap[p.id] = p.views || 0;
                            }
                        });
                        setComicViewsMap(prev => ({ ...prev, ...nextMap }));
                    }
                } catch (err) {
                    console.error("載入漫畫瀏覽數失敗", err);
                }
            };
            fetchComicViews();
            return;
        }

        const fetchPosts = async () => {
            setIsLoading(true);
            try {
                // 根據命名規約，我們拉取指定 category 的 posts
                const res = await customFetch(`/api/v1/posts?category=${activeCategory}`);
                if (res.ok) {
                    const data = await res.json();
                    
                    // 為了雙向命名相容，我們對欄位做一層 normalize 處理
                    const normalized = data.map(p => ({
                        ...p,
                        coverImageUrl: p.coverImageUrl || p.cover_image_url || '',
                        cover_image_url: p.coverImageUrl || p.cover_image_url || '',
                        chapterNum: p.chapterNum !== undefined ? p.chapterNum : p.chapter_num,
                        chapter_num: p.chapterNum !== undefined ? p.chapterNum : p.chapter_num,
                        createdAt: p.createdAt || p.created_at,
                        created_at: p.createdAt || p.created_at
                    }));

                    setPosts(normalized);
                } else {
                    setPosts([]);
                }
            } catch (err) {
                console.error("載入文章失敗", err);
                setPosts([]);
            } finally {
                setIsLoading(false);
            }
        };

        fetchPosts();
    }, [activeCategory, configs.ENABLE_COMMUNITY_ZONE]);

    // 3. 當選中文章 ID 變更時載入其留言列表（避免瀏覽次數更新觸發重複重載，並加入逾時保護）
    const selectedPostId = selectedPost?.id ?? null;
    useEffect(() => {
        if (!selectedPostId) {
            setComments([]);
            setCommentsError('');
            setIsCommentsLoading(false);
            return;
        }
        setCurrentImgIndex(0); // 每次切換文章時，重設圖片輪播 Index 到第一張
        setIsEditingPost(false);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);
        let isActive = true;

        const fetchComments = async () => {
            setIsCommentsLoading(true);
            setCommentsError('');
            try {
                const res = await customFetch(`/api/v1/comments/post/${selectedPostId}`, {
                    signal: controller.signal
                });
                if (!isActive) return;
                if (res.ok) {
                    const data = await res.json();
                    const normalized = (Array.isArray(data) ? data : []).map(c => ({
                        ...c,
                        author: c.nickName || c.nick_name || c.author || '匿名顧客',
                        content: c.commentText || c.comment_text || c.content || '',
                        createdAt: c.createdAt || c.created_at,
                        created_at: c.createdAt || c.created_at
                    }));
                    setComments(normalized);
                } else {
                    setComments([]);
                    setCommentsError('留言暫時無法載入，請稍後再試');
                }
            } catch (err) {
                if (!isActive) return;
                console.error("載入留言失敗", err);
                setComments([]);
                setCommentsError(err.name === 'AbortError' ? '伺服器喚醒較慢，請點此重新載入留言' : '留言載入失敗，請檢查網路後重試');
            } finally {
                clearTimeout(timeoutId);
                if (isActive) {
                    setIsCommentsLoading(false);
                }
            }
        };

        fetchComments();
        return () => {
            isActive = false;
            clearTimeout(timeoutId);
            controller.abort();
        };
    }, [selectedPostId, commentsReloadKey]);

    // 3.5 瀏覽次數非同步累加與即時更新
    useEffect(() => {
        if (!selectedPostId) return;
        
        const postId = selectedPostId;
        if (!viewedPostIds.has(postId)) {
            const incrementView = async () => {
                try {
                    const res = await customFetch(`/api/v1/posts/${postId}/view`, {
                        method: 'POST'
                    });
                    if (res.ok) {
                        setViewedPostIds(prev => {
                            const newSet = new Set(prev);
                            newSet.add(postId);
                            return newSet;
                        });
                        
                        // 即時更新前端顯示
                        setPosts(prevPosts => 
                            prevPosts.map(p => 
                                p.id === postId ? { ...p, views: (p.views || 0) + 1 } : p
                            )
                        );
                        setSelectedPost(prev => 
                            prev && prev.id === postId ? { ...prev, views: (prev.views || 0) + 1 } : prev
                        );
                    }
                } catch (err) {
                    console.error("累加瀏覽量失敗", err);
                }
            };
            incrementView();
        }
    }, [selectedPostId, viewedPostIds]);

    // 3.6 偵測網址參數以自動開啟指定文章燈箱、漫畫閱讀器或分頁
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const comicId = params.get('comic');
        const tabParam = params.get('tab');
        const postId = params.get('post');

        if (comicId) {
            const matchedComic = COMIC_EPISODES.find(ep => ep.id === comicId);
            if (matchedComic) {
                if (activeCategory !== 'COMIC') {
                    setActiveCategory('COMIC');
                }
                if (!selectedComic || selectedComic.id !== matchedComic.id) {
                    setSelectedPost(null);
                    setSelectedComic(matchedComic);
                }
            }
            return;
        }

        if (tabParam && ['STORY', 'ANNOUNCEMENT', 'EVENT', 'SERIAL', 'COMIC'].includes(tabParam.toUpperCase())) {
            const targetTab = tabParam.toUpperCase();
            if (activeCategory !== targetTab && !postId) {
                setActiveCategory(targetTab);
            }
        }

        if (postId) {
            const id = parseInt(postId, 10);
            if (!isNaN(id)) {
                const matched = posts.find(p => p.id === id);
                if (matched) {
                    if (!selectedPost || selectedPost.id !== id) {
                        setSelectedComic(null);
                        setSelectedPost(matched);
                    }
                } else {
                    // 若當前列表中無此文章，單獨拉取
                    const fetchSinglePost = async () => {
                        try {
                            const res = await customFetch(`/api/v1/posts/${id}`);
                            if (res.ok) {
                                const p = await res.json();
                                const normalized = {
                                    ...p,
                                    coverImageUrl: p.coverImageUrl || p.cover_image_url || '',
                                    cover_image_url: p.coverImageUrl || p.cover_image_url || '',
                                    chapterNum: p.chapterNum !== undefined ? p.chapterNum : p.chapter_num,
                                    chapter_num: p.chapterNum !== undefined ? p.chapterNum : p.chapter_num,
                                    createdAt: p.createdAt || p.created_at,
                                    created_at: p.createdAt || p.created_at
                                };
                                if (normalized.category && normalized.category !== activeCategory) {
                                    setActiveCategory(normalized.category);
                                }
                                setSelectedComic(null);
                                setSelectedPost(normalized);
                            }
                        } catch (e) {
                            console.error("載入指定文章失敗", e);
                        }
                    };
                    fetchSinglePost();
                }
            }
        }
    }, [location.search, posts]);

    // 3.7 selectedPost / selectedComic 與網址的雙向連動
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const currentUrlPostId = params.get('post');
        const currentUrlComicId = params.get('comic');

        if (selectedComic) {
            if (currentUrlComicId !== selectedComic.id) {
                navigate(`/stories?comic=${selectedComic.id}`, { replace: true });
            }
        } else if (selectedPost) {
            if (currentUrlPostId !== String(selectedPost.id)) {
                navigate(`/stories?post=${selectedPost.id}`, { replace: true });
            }
        } else {
            if (currentUrlPostId || currentUrlComicId) {
                navigate('/stories', { replace: true });
            }
        }
    }, [selectedPost, selectedComic, location.search, navigate]);

    // 3.75 漫畫閱讀器鍵盤 ESC 關閉與切換話次時自動回到頂部
    useEffect(() => {
        if (!selectedComic) return;
        if (comicBodyRef.current) {
            comicBodyRef.current.scrollTop = 0;
        }
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setSelectedComic(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [selectedComic]);

    // 3.755 漫畫獨立瀏覽次數非同步累加與即時更新（從故事頁直開漫畫時也會同步真實基數）
    const selectedComicTrackingId = selectedComic?.trackingPostId ?? null;
    useEffect(() => {
        if (!selectedComicTrackingId) return;
        const postId = selectedComicTrackingId;

        const syncAndIncrementComicView = async () => {
            try {
                let baseViews = comicViewsMap[postId];
                if (baseViews === undefined) {
                    const getRes = await customFetch(`/api/v1/posts/${postId}`);
                    if (getRes.ok) {
                        const postData = await getRes.json();
                        baseViews = postData.views || 0;
                        setComicViewsMap(prev => ({ ...prev, [postId]: baseViews }));
                    }
                }

                if (!viewedPostIds.has(postId)) {
                    const res = await customFetch(`/api/v1/posts/${postId}/view`, {
                        method: 'POST'
                    });
                    if (res.ok) {
                        setViewedPostIds(prev => {
                            const nextSet = new Set(prev);
                            nextSet.add(postId);
                            return nextSet;
                        });
                        setComicViewsMap(prev => ({
                            ...prev,
                            [postId]: (prev[postId] ?? baseViews ?? 0) + 1
                        }));
                    }
                }
            } catch (err) {
                console.error("累加漫畫瀏覽數失敗", err);
            }
        };
        syncAndIncrementComicView();
    }, [selectedComicTrackingId, viewedPostIds]);

    // 3.76 漫畫上下話切換與分享處理
    const currentComicIndex = selectedComic ? COMIC_EPISODES.findIndex(ep => ep.id === selectedComic.id) : -1;
    const hasPrevComic = currentComicIndex > 0;
    const hasNextComic = currentComicIndex >= 0 && currentComicIndex < COMIC_EPISODES.length - 1;

    const getComicShareUrl = (comic) => {
        return `${window.location.origin}${window.location.pathname}#/stories?comic=${comic.id}`;
    };

    const handleCopyComicLink = (e) => {
        e.stopPropagation();
        if (!selectedComic) return;
        const shareUrl = getComicShareUrl(selectedComic);
        navigator.clipboard.writeText(shareUrl)
            .then(() => {
                setComicCopied(true);
                setTimeout(() => setComicCopied(false), 2000);
            })
            .catch(err => {
                console.error('複製漫畫連結失敗', err);
                alert('無法複製連結，請手動複製瀏覽器網址列！');
            });
    };

    const handleShareComicToLine = (e) => {
        e.stopPropagation();
        if (!selectedComic) return;
        const shareUrl = getComicShareUrl(selectedComic);
        const text = `【小灶私廚漫畫】第 ${selectedComic.episodeNum} 話《${selectedComic.title}》\n${shareUrl}`;
        const lineUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
        window.open(lineUrl, '_blank', 'noopener,noreferrer');
    };

    const handleShareComicToFb = (e) => {
        e.stopPropagation();
        if (!selectedComic) return;
        const shareUrl = getComicShareUrl(selectedComic);
        const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
        window.open(fbUrl, '_blank', 'noopener,noreferrer');
    };

    const handleOpenRelatedStory = (postId) => {
        if (!postId) return;
        setSelectedComic(null);
        setActiveCategory('SERIAL');
        navigate(`/stories?post=${postId}`, { replace: true });
    };

    // 3.8 SNS 分享相關處理函數
    const getShareUrl = () => {
        return `${window.location.origin}${window.location.pathname}#/stories?post=${selectedPost.id}`;
    };

    const handleCopyLink = (e) => {
        e.stopPropagation();
        const shareUrl = getShareUrl();
        navigator.clipboard.writeText(shareUrl)
            .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            })
            .catch(err => {
                console.error('複製失敗', err);
                alert('無法複製連結，請手動複製瀏覽器網址列！');
            });
    };

    const handleShareToLine = (e) => {
        e.stopPropagation();
        const shareUrl = getShareUrl();
        const title = selectedPost.title || (selectedPost.category === 'STORY' ? '日常隨筆' : '灶下動態');
        const text = `【小灶私廚】分享一篇溫暖的動態：${title}\n${shareUrl}`;
        const lineUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
        window.open(lineUrl, '_blank', 'noopener,noreferrer');
    };

    const handleShareToFb = (e) => {
        e.stopPropagation();
        const shareUrl = getShareUrl();
        const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
        window.open(fbUrl, '_blank', 'noopener,noreferrer');
    };

    // 4. 發言功能
    const handleCommentSubmit = async (e) => {
        e.preventDefault();
        if (!configs.ENABLE_COMMUNITY_COMMENTS) {
            alert("【防範騷擾】留言功能維護中，目前暫不開放發表新留言！");
            return;
        }
        if (!newComment.author.trim()) {
            alert("請填寫您的暱稱！");
            return;
        }
        if (!newComment.content.trim()) {
            alert("請輸入留言內容！");
            return;
        }

        setIsSubmittingComment(true);
        try {
            const res = await customFetch(`/api/v1/comments/post/${selectedPost.id}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nickName: newComment.author.trim(),
                    commentText: newComment.content.trim()
                })
            });

            if (res.ok) {
                const data = await res.json();
                const normalized = {
                    ...data,
                    author: data.nickName || data.nick_name || data.author || '匿名顧客',
                    content: data.commentText || data.comment_text || data.content || '',
                    createdAt: data.createdAt || data.created_at || new Date().toISOString(),
                    created_at: data.createdAt || data.created_at || new Date().toISOString()
                };
                setComments(prev => [...prev, normalized]);
                setNewComment(prev => ({ ...prev, content: '' })); // 清空內容，保留作者名字方便下一次留言
                
                // 成功回饋
                if (window.sweetAlert) {
                    window.sweetAlert("留言發表成功！");
                } else {
                    alert("留言發表成功！");
                }
            } else {
                const errData = await res.json();
                alert(errData.message || "發表留言失敗，請稍後再試！");
            }
        } catch (err) {
            console.error("發表留言發生錯誤", err);
            alert("發表留言失敗，請檢查網路連線！");
        } finally {
            setIsSubmittingComment(false);
        }
    };

    // 啟動隨筆編輯模式
    const startEditPost = () => {
        if (!selectedPost) return;
        setEditTitle(selectedPost.title || '');
        setEditContent(selectedPost.content || '');
        setEditCategory(selectedPost.category || 'STORY');
        setEditChapterNum(selectedPost.chapterNum !== undefined && selectedPost.chapterNum !== null ? String(selectedPost.chapterNum) : '');
        setIsEditingPost(true);
    };

    // 儲存隨筆更新
    const handleSavePost = async (e) => {
        e.preventDefault();
        if (!editTitle.trim()) {
            alert("請輸入標題！");
            return;
        }
        if (!editContent.trim()) {
            alert("請輸入內容！");
            return;
        }

        setIsSavingPost(true);
        try {
            const res = await customFetch(`/api/v1/posts/${selectedPost.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...selectedPost,
                    title: editTitle.trim(),
                    content: editContent.trim(),
                    category: editCategory,
                    chapterNum: editCategory === 'SERIAL' && editChapterNum.trim() ? Number(editChapterNum) : null
                })
            });

            if (res.ok) {
                const updated = await res.json();
                
                // 1. 更新選中的隨筆狀態
                setSelectedPost(prev => ({
                    ...prev,
                    title: updated.title,
                    content: updated.content,
                    category: updated.category,
                    chapterNum: updated.chapterNum
                }));

                // 2. 更新文章列表
                setPosts(prev => prev.map(p => p.id === selectedPost.id ? {
                    ...p,
                    title: updated.title,
                    content: updated.content,
                    category: updated.category,
                    chapterNum: updated.chapterNum
                } : p));

                setIsEditingPost(false);
                alert("隨筆內容更新成功！");
            } else {
                let msg = "更新隨筆失敗，請稍後再試！";
                try {
                    const errData = await res.json();
                    msg = errData.message || msg;
                } catch(e) {}
                alert(msg);
            }
        } catch (err) {
            console.error("更新隨筆發生錯誤", err);
            alert("更新隨筆失敗，請檢查網路連線！");
        } finally {
            setIsSavingPost(false);
        }
    };

    // 刪除留言 (隱藏)
    const handleDeleteComment = async (commentId) => {
        if (!window.confirm("確定要刪除這筆留言嗎？")) {
            return;
        }

        try {
            const res = await customFetch(`/api/v1/comments/${commentId}/status?status=HIDDEN`, {
                method: 'PUT'
            });

            if (res.ok) {
                // 從畫面留言狀態中移除
                setComments(prev => prev.filter(c => c.id !== commentId));
                alert("留言已成功刪除！");
            } else {
                let msg = "刪除留言失敗，請稍後再試！";
                try {
                    const errData = await res.json();
                    msg = errData.message || msg;
                } catch(e) {}
                alert(msg);
            }
        } catch (err) {
            console.error("刪除留言發生錯誤", err);
            alert("刪除留言失敗，請檢查網路連線！");
        }
    };

    // 5. 燈箱上一篇/下一篇切換邏輯 (尤其適用於日常隨筆與小說連載)
    const handlePrevPost = (e) => {
        e.stopPropagation();
        if (!selectedPost) return;
        const currentIndex = posts.findIndex(p => p.id === selectedPost.id);
        if (currentIndex > 0) {
            setSelectedPost(posts[currentIndex - 1]);
        }
    };

    const handleNextPost = (e) => {
        e.stopPropagation();
        if (!selectedPost) return;
        const currentIndex = posts.findIndex(p => p.id === selectedPost.id);
        if (currentIndex < posts.length - 1) {
            setSelectedPost(posts[currentIndex + 1]);
        }
    };

    const hasPrev = selectedPost ? posts.findIndex(p => p.id === selectedPost.id) > 0 : false;
    const hasNext = selectedPost ? posts.findIndex(p => p.id === selectedPost.id) < posts.length - 1 : false;

    // 6. 格式化時間
    const formatDateTime = (dateStr) => {
        if (!dateStr) return '';
        try {
            const date = new Date(dateStr);
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            const hh = String(date.getHours()).padStart(2, '0');
            const mm = String(date.getMinutes()).padStart(2, '0');
            return `${y}-${m}-${d} ${hh}:${mm}`;
        } catch (e) {
            return dateStr;
        }
    };

    // 7. 將純文字中的網址轉為可點擊超連結，並解析 Markdown 格式圖片 ![alt](url)
    const linkifyText = (str, keyPrefix) => {
        const urlRegex = /(https?:\/\/[^\s<>"')]+)/g;
        const segments = str.split(urlRegex);
        return segments.map((seg, i) => {
            if (/^https?:\/\//.test(seg)) {
                return (
                    <a
                        key={`${keyPrefix}-lnk-${i}`}
                        href={seg}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                            color: 'var(--color-primary)',
                            textDecoration: 'underline',
                            wordBreak: 'break-all',
                            fontWeight: 600
                        }}
                    >
                        {seg}
                    </a>
                );
            }
            return seg;
        });
    };

    const renderContentWithImages = (text) => {
        if (!text) return '';
        const regex = /!\[(.*?)\]\((.*?)\)/g;
        const parts = [];
        let lastIndex = 0;
        let match;
        
        while ((match = regex.exec(text)) !== null) {
            if (match.index > lastIndex) {
                parts.push(text.substring(lastIndex, match.index));
            }
            const alt = match[1];
            const url = match[2];
            parts.push(
                <img 
                    key={match.index} 
                    src={url} 
                    alt={alt} 
                    className="content-inline-img"
                    style={{ 
                        maxWidth: '100%', 
                        borderRadius: '8px', 
                        margin: '12px auto', 
                        display: 'block', 
                        boxShadow: 'var(--shadow-sm)',
                        border: '1px solid var(--color-border)'
                    }} 
                />
            );
            lastIndex = regex.lastIndex;
        }
        
        if (lastIndex < text.length) {
            parts.push(text.substring(lastIndex));
        }
        
        if (parts.length === 0) {
            return <span style={{ whiteSpace: 'pre-wrap' }}>{linkifyText(text, 'plain')}</span>;
        }
        
        return parts.map((part, index) => {
            if (typeof part === 'string') {
                return <span key={index} style={{ whiteSpace: 'pre-wrap' }}>{linkifyText(part, `p-${index}`)}</span>;
            }
            return part;
        });
    };

    return (
        <div className="community-layout main-layout">
            <div className="container">
                {/* 頂部質感 Banner */}
                <div className="community-banner">
                    <h1>📸 灶下動態</h1>
                    <p>分享灶下的柴米油鹽、日常瑣事與最新的活動消息</p>
                </div>

                {/* 分類 Tab Bar */}
                <div className="community-tabs-container">
                    <div className="community-tabs">
                        {[
                            { id: 'STORY', label: '📸 日常隨筆' },
                            { id: 'ANNOUNCEMENT', label: '🥘 灶下公告' },
                            { id: 'EVENT', label: '🎉 限時活動' },
                            { id: 'SERIAL', label: '📖 小灶故事' },
                            { id: 'COMIC', label: '🎨 小灶漫畫' }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                className={`community-tab-btn ${activeCategory === tab.id ? 'active' : ''}`}
                                onClick={() => {
                                    setActiveCategory(tab.id);
                                    setSelectedPost(null);
                                    setSelectedComic(null);
                                }}
                            >
                                {tab.label}
                            </button>
                        ))}
                        <a
                            href="/xiaoer.html"
                            className="community-tab-btn"
                            style={{ textDecoration: 'none', borderStyle: 'dashed' }}
                            title="查看小灶網站幕後店小二的工程師互動履歷"
                        >
                            🧑‍💻 認識店小二
                        </a>
                    </div>
                </div>

                {/* 內容展示區域 */}
                {activeCategory === 'COMIC' ? (
                    <div className="comic-section">
                        <div className="comic-intro-banner">
                            <span className="comic-intro-badge">🎨 原創暖心水彩漫畫連載</span>
                            <p>用暖黃水彩畫筆，記錄小灶私廚的每一道料理與深夜人情味</p>
                        </div>

                        <div className="comic-grid">
                            {COMIC_EPISODES.map(ep => (
                                <div
                                    key={ep.id}
                                    className="comic-card"
                                    onClick={() => setSelectedComic(ep)}
                                >
                                    <div className="comic-card-cover-wrap">
                                        <img
                                            src={ep.cover}
                                            alt={`第 ${ep.episodeNum} 話：${ep.title}`}
                                            className="comic-card-cover"
                                            loading="lazy"
                                        />
                                        <span className="comic-ep-badge">第 {ep.episodeNum} 話</span>
                                        <span className="comic-pages-badge">全 {ep.pages.length} 頁</span>
                                    </div>
                                    <div className="comic-card-body">
                                        <h3 className="comic-card-title">{ep.title}</h3>
                                        {ep.subtitle && <p className="comic-card-subtitle">{ep.subtitle}</p>}
                                        <p className="comic-card-summary">{ep.summary}</p>
                                        <div className="comic-card-footer">
                                            <div className="comic-card-meta-left">
                                                <span className="comic-card-date">🗓️ {ep.publishedDate}</span>
                                                {ep.trackingPostId && (
                                                    <span className="comic-card-views">
                                                        👁️ {comicViewsMap[ep.trackingPostId] ?? 0} 次瀏覽
                                                    </span>
                                                )}
                                            </div>
                                            <span className="comic-read-cta">開始看漫畫 →</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : isLoading ? (
                    <div style={{ textAlign: 'center', padding: '60px', color: 'var(--color-text-secondary)' }}>
                        <div style={{ fontSize: '24px', marginBottom: '12px' }}>⏳</div>
                        <div>美味動態載入中...</div>
                    </div>
                ) : posts.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '80px', background: 'var(--color-surface)', borderRadius: 'var(--radius)', border: '1px dashed var(--color-border)', color: 'var(--color-text-secondary)' }}>
                        <div style={{ fontSize: '32px', marginBottom: '16px' }}>🍃</div>
                        <div style={{ fontWeight: '700' }}>目前該頻道尚無發布動態</div>
                        <div style={{ fontSize: '13px', marginTop: '4px' }}>店主與闆娘正在用心籌備中，敬請期待！</div>
                    </div>
                ) : (
                    <>
                        {/* 依據分類展示不同的排版 */}
                        {activeCategory === 'STORY' && (
                            <div className="stories-grid">
                                {posts.map(post => {
                                    const images = post.coverImageUrl ? post.coverImageUrl.split(',').filter(Boolean) : [];
                                    const hasMultipleImages = images.length > 1;
                                    const trimmedContent = (post.content || '').replace(/\s+/g, ' ').trim();
                                    const displayTitle = (post.title || '').trim() || (trimmedContent ? (trimmedContent.slice(0, 18) + (trimmedContent.length > 18 ? '…' : '')) : '日常隨筆');
                                    return (
                                        <div 
                                            key={post.id} 
                                            className="story-grid-item"
                                            onClick={() => setSelectedPost(post)}
                                        >
                                            {images.length > 0 ? (
                                                <div className="story-card-inner">
                                                    <div className="story-image-wrap">
                                                        <img 
                                                            src={images[0]} 
                                                            alt={displayTitle} 
                                                            className="story-grid-image"
                                                            loading="lazy"
                                                        />
                                                        {hasMultipleImages && (
                                                            <div className="story-multiple-indicator" title="多張圖片">
                                                                📑
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="story-card-body">
                                                        <h3 className="story-card-title" title={displayTitle}>{displayTitle}</h3>
                                                        <div className="story-grid-meta">
                                                            <span className="story-meta-author">✍️ 闆娘隨筆</span>
                                                            <div className="story-meta-stats">
                                                                <span className="story-meta-views">👁️ {post.views || 0}</span>
                                                                <span className="story-meta-date">{formatDateTime(post.createdAt).split(' ')[0]}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="story-text-card">
                                                    <div>
                                                        <h3 className="story-text-title">{displayTitle}</h3>
                                                        <div className="story-text-preview">{post.content}</div>
                                                    </div>
                                                    <div className="story-text-meta">
                                                        <span className="story-meta-author">✍️ 闆娘隨筆</span>
                                                        <span className="story-meta-stats">
                                                            <span>👁️ {post.views || 0}</span>
                                                            <span>{formatDateTime(post.createdAt).split(' ')[0]}</span>
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {(activeCategory === 'ANNOUNCEMENT' || activeCategory === 'EVENT') && (
                            <div className="blog-list">
                                {posts.map(post => (
                                    <div 
                                        key={post.id} 
                                        className="blog-card"
                                        onClick={() => setSelectedPost(post)}
                                    >
                                        {post.coverImageUrl ? (
                                            <img src={post.coverImageUrl} alt={post.title} className="blog-card-cover" loading="lazy" />
                                        ) : (
                                            <div className="blog-card-placeholder">
                                                {activeCategory === 'ANNOUNCEMENT' ? '📢' : '🎉'}
                                            </div>
                                        )}
                                        <div className="blog-card-content">
                                            <span className="blog-card-date">
                                                🗓️ {formatDateTime(post.createdAt).split(' ')[0]}
                                            </span>
                                            <h3 className="blog-card-title">{post.title}</h3>
                                            <p className="blog-card-summary">{post.content}</p>
                                            
                                            <div className="blog-card-footer">
                                                <div className="tag-chips">
                                                    {post.tags ? post.tags.split(',').map((tag, idx) => (
                                                        <span key={idx} className="tag-chip">#{tag.trim()}</span>
                                                    )) : (
                                                        <span className="tag-chip">#{activeCategory === 'ANNOUNCEMENT' ? '公告' : '活動'}</span>
                                                    )}
                                                </div>
                                                <span className="blog-card-views">👁️ {post.views || 0} 次瀏覽</span>
                                                <span className="read-more-text">閱讀全文 →</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeCategory === 'SERIAL' && (
                            <div className="serial-list">
                                {posts.map(post => {
                                    const linkedComic = findComicByPostId(post.id);
                                    return (
                                        <div 
                                            key={post.id} 
                                            className="serial-card"
                                            onClick={() => setSelectedPost(post)}
                                        >
                                            {post.coverImageUrl && (
                                                <img src={post.coverImageUrl} alt={post.title} className="serial-card-cover" loading="lazy" />
                                            )}
                                            <div className="serial-card-info">
                                                <div>
                                                    <div className="serial-card-tags-row">
                                                        <div className="serial-chapter-tag">
                                                            第 {post.chapterNum || 0} 章
                                                        </div>
                                                        {linkedComic && (
                                                            <button
                                                                type="button"
                                                                className="serial-comic-chip"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedComic(linkedComic);
                                                                }}
                                                                title="直接閱讀本話全彩漫畫版"
                                                            >
                                                                🎨 另有漫畫版
                                                            </button>
                                                        )}
                                                    </div>
                                                    <h3 className="serial-card-title">{post.title}</h3>
                                                    <p className="serial-card-excerpt">{post.content}</p>
                                                </div>
                                                <div className="serial-card-meta">
                                                    <span>📅 連載日期: {formatDateTime(post.createdAt).split(' ')[0]}</span>
                                                    <span className="serial-views-meta">👁️ {post.views || 0} 次瀏覽</span>
                                                    <span className="read-more-text">點擊閱讀章節 →</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {/* 雙欄高質感燈箱 (Lightbox) */}
                {selectedPost && (
                    <div className="lightbox-overlay" onClick={() => setSelectedPost(null)}>
                            {/* 燈箱外的左右切換箭頭 (切換動態文章) */}
                            {hasPrev && (
                                <button className="lightbox-nav-btn prev" onClick={handlePrevPost} title="上一篇">
                                    <ChevronLeft size={24} />
                                </button>
                            )}
                            {hasNext && (
                                <button className="lightbox-nav-btn next" onClick={handleNextPost} title="下一篇">
                                    <ChevronRight size={24} />
                                </button>
                            )}

                            {/* 燈箱本體 */}
                            <div className="lightbox-container card" onClick={(e) => e.stopPropagation()}>
                                {/* 關閉按鈕 */}
                                <button className="lightbox-close-btn" onClick={() => setSelectedPost(null)}>
                                    <X size={18} />
                                </button>

                                {/* 燈箱左側：大圖 (支援多圖輪播) */}
                                <div className="lightbox-left">
                                    {imageUrls.length > 0 ? (
                                        <div className="lightbox-carousel-wrap" style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <img src={imageUrls[currentImgIndex]} alt="動態圖片" className="lightbox-main-img" />
                                            
                                            {/* 內部圖片輪播切換按鈕 */}
                                            {imageUrls.length > 1 && (
                                                <>
                                                    <button 
                                                        className="carousel-nav-btn prev"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setCurrentImgIndex(prev => (prev > 0 ? prev - 1 : imageUrls.length - 1));
                                                        }}
                                                        title="上一張"
                                                    >
                                                        ‹
                                                    </button>
                                                    <button 
                                                        className="carousel-nav-btn next"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setCurrentImgIndex(prev => (prev < imageUrls.length - 1 ? prev + 1 : 0));
                                                        }}
                                                        title="下一張"
                                                    >
                                                        ›
                                                    </button>
                                                    
                                                    {/* IG-style 圓點指示器 */}
                                                    <div className="carousel-dots">
                                                        {imageUrls.map((_, idx) => (
                                                            <span 
                                                                key={idx} 
                                                                className={`carousel-dot ${currentImgIndex === idx ? 'active' : ''}`}
                                                                onClick={(e) => { e.stopPropagation(); setCurrentImgIndex(idx); }}
                                                            />
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="lightbox-text-placeholder">
                                            <div>
                                                <div style={{ fontSize: '48px', marginBottom: '16px' }}>
                                                    {selectedPost.category === 'ANNOUNCEMENT' ? '📢' : 
                                                     selectedPost.category === 'EVENT' ? '🎉' : 
                                                     selectedPost.category === 'SERIAL' ? '📖' : '📸'}
                                                </div>
                                                <h2>{selectedPost.title || '日常隨筆'}</h2>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* 燈箱右側：內文詳情與留言 */}
                                <div className="lightbox-right">
                                    {isEditingPost ? (
                                        <div className="lightbox-edit-panel">
                                            <div className="lightbox-header">
                                                <h3 className="lightbox-title">✏️ 編輯隨筆</h3>
                                            </div>
                                            <form onSubmit={handleSavePost} className="lightbox-edit-form">
                                                <div className="edit-form-group">
                                                    <label className="edit-form-label">隨筆標題</label>
                                                    <input 
                                                        type="text" 
                                                        className="comment-form-control edit-title-input" 
                                                        value={editTitle} 
                                                        onChange={(e) => setEditTitle(e.target.value)} 
                                                        placeholder="請輸入標題"
                                                        required 
                                                    />
                                                </div>
                                                <div className="edit-form-group-row">
                                                    <div className="edit-form-group">
                                                        <label className="edit-form-label">隨筆分類</label>
                                                        <select 
                                                            className="comment-form-control edit-category-select" 
                                                            value={editCategory} 
                                                            onChange={(e) => setEditCategory(e.target.value)}
                                                        >
                                                            <option value="STORY">日常隨筆</option>
                                                            <option value="ANNOUNCEMENT">店內公告</option>
                                                            <option value="EVENT">美味活動</option>
                                                            <option value="SERIAL">故事連載</option>
                                                        </select>
                                                    </div>
                                                    {editCategory === 'SERIAL' && (
                                                        <div className="edit-form-group">
                                                            <label className="edit-form-label">章節編號</label>
                                                            <input 
                                                                type="number" 
                                                                className="comment-form-control edit-chapter-input" 
                                                                value={editChapterNum} 
                                                                onChange={(e) => setEditChapterNum(e.target.value)} 
                                                                placeholder="章節，例如：1"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="edit-form-group">
                                                    <label className="edit-form-label">內文內容 (支援 Markdown & 插圖標記)</label>
                                                    <textarea 
                                                        className="comment-form-control edit-content-textarea" 
                                                        value={editContent} 
                                                        onChange={(e) => setEditContent(e.target.value)} 
                                                        placeholder="請輸入內文內容"
                                                        required 
                                                    />
                                                </div>
                                                <div className="edit-form-actions">
                                                    <button type="button" className="edit-btn-cancel" onClick={() => setIsEditingPost(false)} disabled={isSavingPost}>
                                                        取消
                                                    </button>
                                                    <button type="submit" className="edit-btn-submit" disabled={isSavingPost}>
                                                        {isSavingPost ? "儲存中..." : "儲存變更"}
                                                    </button>
                                                </div>
                                            </form>
                                        </div>
                                    ) : (
                                        <>
                                            {/* 右側 Header (作者與時間) */}
                                            <div className="lightbox-header">
                                                <div className="lightbox-header-top" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                    <div className="lightbox-author-info">
                                                        <div className="lightbox-avatar">
                                                            {selectedPost.category === 'SERIAL' ? '✍️' : '👩'}
                                                        </div>
                                                        <div className="lightbox-author-meta">
                                                            <h4>
                                                                {selectedPost.category === 'STORY' ? '闆娘隨筆' : 
                                                                 selectedPost.category === 'SERIAL' ? '故事連載' : '小灶私廚'}
                                                            </h4>
                                                            <div className="lightbox-meta-row">
                                                                <span>發布於 {formatDateTime(selectedPost.createdAt)}</span>
                                                                <span className="lightbox-views">👁️ {selectedPost.views || 0} 次瀏覽</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {isAdmin && (
                                                        <button className="edit-post-trigger-btn" onClick={startEditPost} title="編輯隨筆內容">
                                                            <Edit3 size={14} />
                                                            <span>編輯隨筆</span>
                                                        </button>
                                                    )}
                                                </div>
                                                {selectedPost.title && (
                                                    <div className="lightbox-title-row">
                                                        <h3 className="lightbox-title">
                                                            {selectedPost.category === 'SERIAL' && `第 ${selectedPost.chapterNum} 章：`}
                                                            {selectedPost.title}
                                                        </h3>
                                                        {findComicByPostId(selectedPost.id) && (
                                                            <button
                                                                type="button"
                                                                className="serial-comic-chip"
                                                                onClick={() => {
                                                                    const comic = findComicByPostId(selectedPost.id);
                                                                    setSelectedPost(null);
                                                                    setSelectedComic(comic);
                                                                }}
                                                            >
                                                                🎨 切換漫畫版
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            {/* 右側 Body (內文滾動與留言) */}
                                            <div className="lightbox-body-scroll">
                                                {/* 文章完整內文 (支援內文 Markdown 插圖) */}
                                                <div className="lightbox-post-content">
                                                    {renderContentWithImages(selectedPost.content)}
                                                </div>

                                                {/* 故事連載或行動版上一篇／下一篇導航 */}
                                                {(selectedPost.category === 'SERIAL' || hasPrev || hasNext) && (
                                                    <div className={`serial-navigation ${selectedPost.category !== 'SERIAL' ? 'mobile-post-nav' : ''}`}>
                                                        <button 
                                                            className="serial-nav-btn"
                                                            onClick={handlePrevPost}
                                                            disabled={!hasPrev}
                                                        >
                                                            👈 {selectedPost.category === 'SERIAL' ? '上一章' : '上一篇'}
                                                        </button>
                                                        <button 
                                                            className="serial-nav-btn"
                                                            onClick={handleNextPost}
                                                            disabled={!hasNext}
                                                        >
                                                            {selectedPost.category === 'SERIAL' ? '下一章' : '下一篇'} 👉
                                                        </button>
                                                    </div>
                                                )}

                                                {/* SNS 一鍵分享按鈕列 */}
                                                <div className="sns-share-bar">
                                                    <span className="sns-share-label">分享這篇動態：</span>
                                                    <div className="sns-share-buttons">
                                                        <button className={`sns-btn copy ${copied ? 'copied' : ''}`} onClick={handleCopyLink} title="複製專屬連結">
                                                            {copied ? '✅ 已複製連結！' : '🔗 複製連結'}
                                                        </button>
                                                        <button className="sns-btn line" onClick={handleShareToLine} title="分享至 LINE">
                                                            🟢 LINE 分享
                                                        </button>
                                                        <button className="sns-btn fb" onClick={handleShareToFb} title="分享至 Facebook">
                                                            🔵 FB 分享
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* 留言系統區塊 */}
                                                <div className="comments-section">
                                                    <div className="comments-section-title">
                                                        <MessageSquare size={16} />
                                                        <span>留言交流 ({comments.length})</span>
                                                    </div>

                                                    {isCommentsLoading ? (
                                                        <div style={{ textAlign: 'center', padding: '16px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                                                            載入留言中...
                                                        </div>
                                                    ) : commentsError ? (
                                                        <div className="no-comments">
                                                            <div>{commentsError}</div>
                                                            <button
                                                                type="button"
                                                                className="serial-nav-btn"
                                                                style={{ marginTop: '10px', flex: 'none', padding: '6px 14px' }}
                                                                onClick={() => setCommentsReloadKey(k => k + 1)}
                                                            >
                                                                🔄 重新載入留言
                                                            </button>
                                                        </div>
                                                    ) : comments.length === 0 ? (
                                                        <div className="no-comments">
                                                            目前尚無留言。留下一句溫暖的話吧！
                                                        </div>
                                                    ) : (
                                                        <div className="comment-list">
                                                            {comments.map(comment => (
                                                                <div key={comment.id} className="comment-item">
                                                                    <div className="comment-meta">
                                                                        <div className="comment-meta-left">
                                                                            <span className="comment-author">{comment.author}</span>
                                                                            <span className="comment-time">{formatDateTime(comment.createdAt)}</span>
                                                                        </div>
                                                                        {isAdmin && (
                                                                            <button 
                                                                                className="comment-delete-btn" 
                                                                                onClick={() => handleDeleteComment(comment.id)} 
                                                                                title="刪除此留言"
                                                                            >
                                                                                <Trash2 size={13} />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                    <div className="comment-content">{comment.content}</div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* 右側 Footer (留言表單) */}
                                            <div className="comment-form-panel">
                                                {configs.ENABLE_COMMUNITY_COMMENTS ? (
                                                    <form className="comment-form" onSubmit={handleCommentSubmit}>
                                                        <div className="comment-form-inputs">
                                                            <input
                                                                type="text"
                                                                className="comment-form-control comment-input-author"
                                                                placeholder="您的暱稱"
                                                                value={newComment.author}
                                                                onChange={(e) => setNewComment(prev => ({ ...prev, author: e.target.value }))}
                                                                maxLength={15}
                                                                required
                                                                disabled={isSubmittingComment}
                                                            />
                                                            <textarea
                                                                className="comment-form-control comment-textarea"
                                                                placeholder="寫下您的留言..."
                                                                value={newComment.content}
                                                                onChange={(e) => setNewComment(prev => ({ ...prev, content: e.target.value }))}
                                                                maxLength={200}
                                                                required
                                                                disabled={isSubmittingComment}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                                                        handleCommentSubmit(e);
                                                                    }
                                                                }}
                                                            />
                                                            <button 
                                                                type="submit" 
                                                                className="comment-submit-btn"
                                                                disabled={isSubmittingComment}
                                                            >
                                                                <Send size={14} />
                                                            </button>
                                                        </div>
                                                    </form>
                                                ) : (
                                                    <div style={{ textAlign: 'center', fontSize: '13px', color: 'var(--color-danger)', backgroundColor: 'var(--color-danger-light)', padding: '10px', borderRadius: '8px', fontWeight: '700' }}>
                                                        ⚠️ 留言功能維護中，目前暫不開放發表新留言！
                                                    </div>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>
                        </div>
                    </div>
                )}
                {/* 專屬 Webtoon 直滑漫畫閱讀器 Modal */}
                {selectedComic && (
                    <div className="comic-reader-overlay" onClick={() => setSelectedComic(null)}>
                        <div className="comic-reader-modal" onClick={(e) => e.stopPropagation()}>
                            {/* 頂部黏性導覽列 */}
                            <div className="comic-reader-topbar">
                                <div className="comic-reader-heading">
                                    <span className="comic-reader-ep-pill">第 {selectedComic.episodeNum} 話</span>
                                    <h2 className="comic-reader-title">{selectedComic.title}</h2>
                                    {selectedComic.trackingPostId && (
                                        <span className="comic-reader-views" title="累積瀏覽次數">
                                            👁️ {comicViewsMap[selectedComic.trackingPostId] ?? 0}
                                        </span>
                                    )}
                                </div>
                                <div className="comic-reader-actions">
                                    {selectedComic.relatedPostId && (
                                        <button
                                            type="button"
                                            className="comic-reader-story-btn"
                                            onClick={() => handleOpenRelatedStory(selectedComic.relatedPostId)}
                                            title="切換閱讀文字原著版"
                                        >
                                            <BookOpen size={14} />
                                            <span>文字原著</span>
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="comic-reader-close-btn"
                                        onClick={() => setSelectedComic(null)}
                                        aria-label="關閉漫畫閱讀器"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* 滿寬直滑閱讀區 */}
                            <div className="comic-reader-scroll" ref={comicBodyRef}>
                                <div className="comic-reader-strip">
                                    {selectedComic.pages.map((pageUrl, idx) => (
                                        <figure key={pageUrl} className="comic-page-frame">
                                            <img
                                                src={pageUrl}
                                                alt={`第 ${selectedComic.episodeNum} 話《${selectedComic.title}》第 ${idx + 1} 頁`}
                                                className="comic-page-img"
                                                loading={idx === 0 ? 'eager' : 'lazy'}
                                            />
                                            <figcaption className="comic-page-caption">
                                                第 {idx + 1} / {selectedComic.pages.length} 頁
                                            </figcaption>
                                        </figure>
                                    ))}

                                    {/* 結尾導覽與分享區 */}
                                    <div className="comic-reader-endcap">
                                        <div className="comic-endcap-mark">✨ 第 {selectedComic.episodeNum} 話 完 ✨</div>
                                        <p className="comic-endcap-sub">喜歡這篇小灶故事嗎？歡迎分享給朋友，或前往文字原著留下溫暖的話！</p>

                                        {(hasPrevComic || hasNextComic) && (
                                            <div className="comic-endcap-nav">
                                                <button
                                                    type="button"
                                                    className="serial-nav-btn"
                                                    disabled={!hasPrevComic}
                                                    onClick={() => hasPrevComic && setSelectedComic(COMIC_EPISODES[currentComicIndex - 1])}
                                                >
                                                    👈 上一話
                                                </button>
                                                <button
                                                    type="button"
                                                    className="serial-nav-btn"
                                                    disabled={!hasNextComic}
                                                    onClick={() => hasNextComic && setSelectedComic(COMIC_EPISODES[currentComicIndex + 1])}
                                                >
                                                    下一話 👉
                                                </button>
                                            </div>
                                        )}

                                        {selectedComic.relatedPostId && (
                                            <button
                                                type="button"
                                                className="comic-endcap-story-cta"
                                                onClick={() => handleOpenRelatedStory(selectedComic.relatedPostId)}
                                            >
                                                📝 前往文字原著版・看讀者留言交流
                                            </button>
                                        )}

                                        <div className="sns-share-bar comic-share-bar">
                                            <span className="sns-share-label">分享這話小灶漫畫：</span>
                                            <div className="sns-share-buttons">
                                                <button
                                                    type="button"
                                                    className={`sns-btn copy ${comicCopied ? 'copied' : ''}`}
                                                    onClick={handleCopyComicLink}
                                                >
                                                    {comicCopied ? '✅ 已複製連結！' : '🔗 複製連結'}
                                                </button>
                                                <button type="button" className="sns-btn line" onClick={handleShareComicToLine}>
                                                    🟢 LINE 分享
                                                </button>
                                                <button type="button" className="sns-btn fb" onClick={handleShareComicToFb}>
                                                    🔵 FB 分享
                                                </button>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            className="comic-back-list-btn"
                                            onClick={() => setSelectedComic(null)}
                                        >
                                            返回小灶漫畫列表
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
