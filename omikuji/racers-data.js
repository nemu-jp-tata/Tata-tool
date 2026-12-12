// racers-data.js

export const FIXED_RACER_COUNT = 6;

export const FAKE_CONDITION_POOL = [
  { badge: '🔥 絶好調', badgeClass: 'bg-rose-500 text-white', motto: '「お餅3個食べたから今日は誰にも負けない！」' },
  { badge: '⚡ バチバチ', badgeClass: 'bg-amber-400 text-[#2c1810]', motto: '「初日の出パワー全開！スタートダッシュはお任せ！」' },
  { badge: '✨ ノリノリ', badgeClass: 'bg-emerald-400 text-[#2c1810]', motto: '「お年玉ゲットしてT4覚醒する気マンマン！」' },
  { badge: '😎 余裕しゃくしゃく', badgeClass: 'bg-sky-400 text-[#2c1810]', motto: '「ゴール前の開運神社まで鼻歌まじりで走るよ〜」' },
  { badge: '🍡 お餅モード', badgeClass: 'bg-pink-300 text-[#2c1810]', motto: '「ちょっと食べすぎたけど、転がれば速いはず！」' },
  { badge: '💤 初夢の余韻', badgeClass: 'bg-purple-300 text-[#2c1810]', motto: '「ふぁ〜…夢の中で1位だったから多分いける…」' },
  { badge: '🎍 神がかり', badgeClass: 'bg-yellow-300 text-[#2c1810]', motto: '「今朝のおみくじでラッキーカラーが自分だった！」' },
  { badge: '💪 気合十分', badgeClass: 'bg-orange-400 text-[#2c1810]', motto: '「ゾンビラッシュより気合入れて突っ走るぞ！」' }
];

export const ADMIN_TATA_CONFIG = [
  {
    id: 'furuggu',
    name: 'フルッグ',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-lime-500 text-[#2c1810]',
    skill: 'ドラゴンフルーツ',
    color: '#84cc16',
    gifPaths: ['./assets/01.gif', './assets/フルッグ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.05
  },
  {
    id: 'himori',
    name: 'ヒモリ',
    element: '炎',
    elementIcon: '🔥',
    elementAsset: 'emoji_fire.webp',
    elementBadge: 'bg-rose-500 text-white',
    skill: 'フレイムボール',
    color: '#f43f5e',
    gifPaths: ['./assets/02.gif', './assets/ヒモリ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'kopanda',
    name: 'コパンダ',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-emerald-500 text-white',
    skill: 'タケノコの術',
    color: '#10b981',
    gifPaths: ['./assets/03.gif', './assets/コロパンダ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'birijika',
    name: 'ビリジカ',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-amber-400 text-[#2c1810]',
    skill: 'ビリリランス',
    color: '#f59e0b',
    gifPaths: ['./assets/04.gif', './assets/ビリジカ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'gaoden',
    name: 'ガオデン',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-yellow-400 text-[#2c1810]',
    skill: 'ストレートウェーブ',
    color: '#eab308',
    gifPaths: ['./assets/05.gif', './assets/ガオデン.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'nekoori',
    name: 'ネコオリ',
    element: '水',
    elementIcon: '💧',
    elementAsset: 'emoji_warter.webp',
    elementBadge: 'bg-sky-400 text-[#2c1810]',
    skill: 'アイスブロック',
    color: '#38bdf8',
    gifPaths: ['./assets/06.gif', './assets/ネコオリ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'purabi',
    name: 'プラビ',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-pink-400 text-[#2c1810]',
    skill: 'ラビットダンス',
    color: '#f472b6',
    gifPaths: ['./assets/07.gif', './assets/プラビ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'korokame',
    name: 'コロカメ',
    element: '岩',
    elementIcon: '🪨',
    elementAsset: 'emoji_rock.webp',
    elementBadge: 'bg-amber-700 text-white',
    skill: 'コロコロスピン',
    color: '#b45309',
    gifPaths: ['./assets/08.gif', './assets/コロカメ.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  }
];

export function pickFakeCondition() {
  return FAKE_CONDITION_POOL[Math.floor(Math.random() * FAKE_CONDITION_POOL.length)];
}
