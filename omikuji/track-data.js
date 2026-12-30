// track-data.js
export const TRACK_OBSTACLE_ITEMS = Object.freeze([
  Object.freeze({ type: 'OTOSHIDAMA_PACK', icon: '🧧', canvasKey: 'envelope', label: 'お年玉カードパック加速！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'SHINY_FRUIT', icon: '🍊', canvasKey: 'tangerine', label: 'ピカピカの実でパワー覚醒！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'ZOMBIE_APPEAR', icon: '🦁', canvasKey: 'lion', label: 'ゾンビ登場！大パニックダッシュ！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'COIN_DASH', icon: '🪙', canvasKey: 'coin', label: '黄金コインでチャリンと加速！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'CROWN_SURGE', icon: '👑', canvasKey: 'crown', label: '王冠オーラで一気に前へ！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'CHARM_SHIELD', icon: '🧧', canvasKey: 'envelope', label: '開運お守り！減速をガード！', effect: 'SHIELD' }),
  Object.freeze({ type: 'DARUMA_ROULETTE', icon: '🏮', canvasKey: 'daruma', label: 'だるま運試し！', effect: 'RANDOM_DARUMA' }),
  Object.freeze({ type: 'ICE', icon: '❄️', canvasKey: 'snowflake', label: '初雪ひんやり減速！', effect: 'FREEZE' }),
  Object.freeze({ type: 'MOCHI', icon: '🍡', canvasKey: 'dango', label: 'のび〜るお餅トラップ！', effect: 'MOCHI' }),

  // 通常ステージ追加ギミック
  Object.freeze({ type: 'HAGOITA_BOUNCE', icon: '🏓', canvasKey: 'hagoita', label: '羽子板スマッシュで急加速！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'KOMA_SPIN', icon: '🌀', canvasKey: 'koma', label: 'コマ回転！運試しダッシュ！', effect: 'RANDOM_DARUMA' }),
  Object.freeze({ type: 'MANEKI_NEKO', icon: '🐱', canvasKey: 'luckyCat', label: '招き猫フィーバー！開運加速！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'KITE_LIFT', icon: '🪁', canvasKey: 'kite', label: 'たこ揚げ気流で一気に前へ！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'ENERGY_DRINK', icon: '🥫', canvasKey: 'cans', label: 'エナジードリンクでブースト！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'BANANA_SLIP', icon: '🍌', canvasKey: 'banana', label: 'バナナの皮でつるっと減速！', effect: 'MOCHI' }),
  Object.freeze({ type: 'PITFALL_TRAP', icon: '🕳️', canvasKey: 'pitfall', label: '落とし穴にハマって減速！', effect: 'FREEZE' })
]);
