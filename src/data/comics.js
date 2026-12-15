/**
 * 小灶漫畫專屬章節清單（模組化設定檔）
 * 未來新增 EP02～EP17 時，只需將 1600px WebP 放進 public/comics/epXX/ 並在此陣列新增一筆物件即可自動上架。
 */
export const COMIC_EPISODES = [
    {
        id: 'ep01',
        episodeNum: 1,
        title: '小灶私廚－前言',
        subtitle: '在冷漠忙碌的城市裡，為你留著一盞暖黃燈火的小角落',
        summary: '在新北市新店區的街邊，藏著一間暖黃燈光、原木桌椅的小餐飲店。手工水餃、餛飩、油潑辣子與慢火老滷味，伴隨每一個忙碌的夜晚，替過路旅人與鄰居端上一碗熱騰騰的慰藉。',
        cover: '/comics/ep01/cover.webp',
        pages: [
            '/comics/ep01/page1.webp',
            '/comics/ep01/page2.webp',
            '/comics/ep01/page3.webp',
        ],
        publishedDate: '2026-12-12',
        trackingPostId: 29, // 後端 COMIC 分類獨立計數紀錄 ID（用於持久化累加與顯示瀏覽次數）
        relatedPostId: 6, // 對應「小灶故事」第 1 章《小灶私廚-前言》（若未來新漫畫無對應文字故事，填 null 即可）
    },
    {
        id: 'ep02',
        episodeNum: 2,
        title: '媽媽的水餃',
        subtitle: '無論走到哪裡，還是媽媽的味道最無敵啊…',
        summary: '晚上八點準備打烊前，剛從台中出差搭高鐵趕回來的年輕上班族推開了店門。一碗滷肉飯、小菜配十顆熱騰騰的手工高麗菜水餃，勾起北漂遊子對媽媽拿手水餃的思念，也替滿腹委屈找到溫柔的出口。',
        cover: '/comics/ep02/cover.webp',
        pages: [
            '/comics/ep02/page1.webp',
            '/comics/ep02/page2.webp',
            '/comics/ep02/page3.webp',
        ],
        publishedDate: '2026-12-12',
        trackingPostId: 30, // 後端 COMIC 分類獨立計數紀錄 ID（第 2 話）
        relatedPostId: 9, // 對應「小灶故事」第 2 章《媽媽的水餃》
    },
    {
        id: 'ep03',
        episodeNum: 3,
        title: '油潑辣子',
        subtitle: '靈魂來了！香而不嗆的台灣版油潑辣子，一口喚醒家鄉記憶',
        summary: '秋高氣爽的中午，從陝西嫁來台灣的熟客王芳隨口問起店裡有沒有「油潑辣子」。為了重現那份香而不辣、帶著溫潤花椒香的滋味，打烊後的廚房成了實驗室；幾經反覆試煉，終於誕生讓全店聞香而動的招牌「靈魂伴侶」油潑辣子。',
        cover: '/comics/ep03/cover.webp',
        pages: [
            '/comics/ep03/page1.webp',
            '/comics/ep03/page2.webp',
            '/comics/ep03/page3.webp',
        ],
        publishedDate: '2026-12-16',
        trackingPostId: 36, // 後端 COMIC 分類獨立計數紀錄 ID（第 3 話）
        relatedPostId: 10, // 對應「小灶故事」第 3 章《油潑辣子》
    },
];

/**
 * 依據文字故事 ID 查找是否已有對應漫畫話次
 */
export function findComicByPostId(postId) {
    if (!postId) return null;
    return COMIC_EPISODES.find((ep) => ep.relatedPostId === postId) || null;
}
