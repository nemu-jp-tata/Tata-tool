// racers-data.js

export const FIXED_RACER_COUNT = 6;

const DEFAULT_CONDITION_MODS = Object.freeze({
  speedFactor: 1.0,
  boostBonus: 0,
  hazardResist: 0
});

export const FAKE_CONDITION_POOL = [
  {
    badge: '🔥 絶好調',
    badgeClass: 'bg-rose-500 text-white',
    motto: '「お餅3個食べたから今日は誰にも負けない！」',
    mods: { speedFactor: 1.04, boostBonus: 0.08, hazardResist: 0.15 }
  },
  {
    badge: '⚡ バチバチ',
    badgeClass: 'bg-amber-400 text-[#2c1810]',
    motto: '「初日の出パワー全開！スタートダッシュはお任せ！」',
    mods: { speedFactor: 1.03, boostBonus: 0.06, hazardResist: 0.05 }
  },
  {
    badge: '✨ ノリノリ',
    badgeClass: 'bg-emerald-400 text-[#2c1810]',
    motto: '「お年玉ゲットしてT4覚醒する気マンマン！」',
    mods: { speedFactor: 1.02, boostBonus: 0.05, hazardResist: 0.08 }
  },
  {
    badge: '😎 余裕しゃくしゃく',
    badgeClass: 'bg-sky-400 text-[#2c1810]',
    motto: '「ゴール前の開運神社まで鼻歌まじりで走るよ〜」',
    mods: { speedFactor: 1.01, boostBonus: 0.02, hazardResist: 0.12 }
  },
  {
    badge: '🍡 お餅モード',
    badgeClass: 'bg-pink-300 text-[#2c1810]',
    motto: '「ちょっと食べすぎたけど、転がれば速いはず！」',
    mods: { speedFactor: 0.98, boostBonus: 0.02, hazardResist: 0.18 }
  },
  {
    badge: '💤 初夢の余韻',
    badgeClass: 'bg-purple-300 text-[#2c1810]',
    motto: '「ふぁ〜…夢の中で1位だったから多分いける…」',
    mods: { speedFactor: 0.97, boostBonus: -0.04, hazardResist: -0.05 }
  },
  {
    badge: '🎍 神がかり',
    badgeClass: 'bg-yellow-300 text-[#2c1810]',
    motto: '「今朝のおみくじでラッキーカラーが自分だった！」',
    mods: { speedFactor: 1.04, boostBonus: 0.09, hazardResist: 0.12 }
  },
  {
    badge: '💪 気合十分',
    badgeClass: 'bg-orange-400 text-[#2c1810]',
    motto: '「ゾンビラッシュより気合入れて突っ走るぞ！」',
    mods: { speedFactor: 1.02, boostBonus: 0.04, hazardResist: 0.10 }
  }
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
    scale: 1.1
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
    elementAsset: 'emoji_water.webp',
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
  },
  {
    id: 'tata_09',
    name: 'フリコー',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-lime-500 text-[#2c1810]',
    skill: 'パストゾーン',
    color: '#84cc16',
    gifPaths: ['./assets/09.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_10',
    name: 'ヒノムシ',
    element: '炎',
    elementIcon: '🔥',
    elementAsset: 'emoji_fire.webp',
    elementBadge: 'bg-rose-500 text-white',
    skill: 'ファイアリング',
    color: '#f43f5e',
    gifPaths: ['./assets/10.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_11',
    name: 'エレキネコ',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-amber-400 text-[#2c1810]',
    skill: '雷猫拳',
    color: '#f59e0b',
    gifPaths: ['./assets/11.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_12',
    name: 'ウミミ',
    element: '水',
    elementIcon: '💧',
    elementAsset: 'emoji_water.webp',
    elementBadge: 'bg-sky-400 text-[#2c1810]',
    skill: 'クラウドミスト',
    color: '#38bdf8',
    gifPaths: ['./assets/12.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_13',
    name: 'コワガルー',
    element: '岩',
    elementIcon: '🪨',
    elementAsset: 'emoji_rock.webp',
    elementBadge: 'bg-amber-700 text-white',
    skill: 'ジャブ',
    color: '#b45309',
    gifPaths: ['./assets/13.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_14',
    name: 'ヤミノメ',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-emerald-500 text-white',
    skill: '種ポイズン',
    color: '#10b981',
    gifPaths: ['./assets/14.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_15',
    name: 'コロコン',
    element: '炎',
    elementIcon: '🔥',
    elementAsset: 'emoji_fire.webp',
    elementBadge: 'bg-rose-500 text-white',
    skill: 'フレアスピン',
    color: '#f43f5e',
    gifPaths: ['./assets/15.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_16',
    name: 'ビリモ',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-yellow-400 text-[#2c1810]',
    skill: 'パルスエコー',
    color: '#eab308',
    gifPaths: ['./assets/16.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_17',
    name: 'トコペン',
    element: '水',
    elementIcon: '💧',
    elementAsset: 'emoji_water.webp',
    elementBadge: 'bg-sky-400 text-[#2c1810]',
    skill: 'アイスカウンター',
    color: '#38bdf8',
    gifPaths: ['./assets/17.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_18',
    name: 'ムムカバ',
    element: '岩',
    elementIcon: '🪨',
    elementAsset: 'emoji_rock.webp',
    elementBadge: 'bg-amber-700 text-white',
    skill: 'ムムのキス',
    color: '#b45309',
    gifPaths: ['./assets/18.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_19',
    name: 'ヒマワリン',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-lime-500 text-[#2c1810]',
    skill: '温かい陽光',
    color: '#84cc16',
    gifPaths: ['./assets/19.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_20',
    name: 'ヒニャオ',
    element: '炎',
    elementIcon: '🔥',
    elementAsset: 'emoji_fire.webp',
    elementBadge: 'bg-rose-500 text-white',
    skill: 'パチパチニャン弾',
    color: '#f43f5e',
    gifPaths: ['./assets/20.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_21',
    name: 'モエミン',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-amber-400 text-[#2c1810]',
    skill: 'パルス',
    color: '#f59e0b',
    gifPaths: ['./assets/21.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_22',
    name: 'シズクジ',
    element: '水',
    elementIcon: '💧',
    elementAsset: 'emoji_water.webp',
    elementBadge: 'bg-sky-400 text-[#2c1810]',
    skill: '水眠弾',
    color: '#38bdf8',
    gifPaths: ['./assets/22.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_23',
    name: 'ボウズヘビ',
    element: '岩',
    elementIcon: '🪨',
    elementAsset: 'emoji_rock.webp',
    elementBadge: 'bg-amber-700 text-white',
    skill: '一打退散',
    color: '#b45309',
    gifPaths: ['./assets/23.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_24',
    name: 'フクログモ',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-emerald-500 text-white',
    skill: '露バブル',
    color: '#10b981',
    gifPaths: ['./assets/24.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_25',
    name: 'フグマル',
    element: '炎',
    elementIcon: '🔥',
    elementAsset: 'emoji_fire.webp',
    elementBadge: 'bg-rose-500 text-white',
    skill: '板前修業',
    color: '#f43f5e',
    gifPaths: ['./assets/25.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_26',
    name: 'ビリピヨ',
    element: '雷',
    elementIcon: '⚡',
    elementAsset: 'emoji_thunder.webp',
    elementBadge: 'bg-yellow-400 text-[#2c1810]',
    skill: 'ダブルリンク',
    color: '#eab308',
    gifPaths: ['./assets/26.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_27',
    name: 'ネムクラゲ',
    element: '水',
    elementIcon: '💧',
    elementAsset: 'emoji_water.webp',
    elementBadge: 'bg-sky-400 text-[#2c1810]',
    skill: '水療玉',
    color: '#38bdf8',
    gifPaths: ['./assets/27.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_28',
    name: 'モグリン',
    element: '岩',
    elementIcon: '🪨',
    elementAsset: 'emoji_rock.webp',
    elementBadge: 'bg-amber-700 text-white',
    skill: 'モグタマ',
    color: '#b45309',
    gifPaths: ['./assets/28.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_29',
    name: 'コマキリ',
    element: '草',
    elementIcon: '🌿',
    elementAsset: 'emoji_grass.webp',
    elementBadge: 'bg-lime-500 text-[#2c1810]',
    skill: '二連撃',
    color: '#84cc16',
    gifPaths: ['./assets/29.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  },
  {
    id: 'tata_30',
    name: 'アタタマ',
    element: '炎',
    elementIcon: '🔥',
    elementAsset: 'emoji_fire.webp',
    elementBadge: 'bg-rose-500 text-white',
    skill: 'バブルブレス',
    color: '#f43f5e',
    gifPaths: ['./assets/30.gif'],
    flipX: false,
    removeBlackBg: false,
    scale: 1.0
  }
];

export function pickFakeCondition() {
  if (!Array.isArray(FAKE_CONDITION_POOL) || FAKE_CONDITION_POOL.length === 0) {
    return {
      badge: '✨ 通常',
      badgeClass: 'bg-amber-200 text-[#2c1810]',
      motto: '「今日も元気に走ろう！」',
      mods: { ...DEFAULT_CONDITION_MODS }
    };
  }

  const picked = FAKE_CONDITION_POOL[Math.floor(Math.random() * FAKE_CONDITION_POOL.length)];
  return {
    ...picked,
    mods: {
      ...DEFAULT_CONDITION_MODS,
      ...(picked.mods || {})
    }
  };
}
