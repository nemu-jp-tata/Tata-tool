// track-data.js
export const TRACK_OBSTACLE_ITEMS = Object.freeze([
  Object.freeze({ type: 'OTOSHIDAMA_PACK', icon: '🧧', canvasKey: 'envelope', label: 'お年玉パック炸裂！', effect: 'PACK_BURST' }),
  Object.freeze({ type: 'SHINY_FRUIT', icon: '🍊', canvasKey: 'tangerine', label: 'ピカピカの実で覚醒！', effect: 'SHINY_AURA' }),
  Object.freeze({ type: 'ZOMBIE_APPEAR', icon: '🦁', canvasKey: 'lion', label: 'ゾンビ出現パニック走！', effect: 'PANIC_DASH' }),
  Object.freeze({ type: 'COIN_DASH', icon: '🪙', canvasKey: 'coin', label: '黄金コインシャワー！', effect: 'COIN_SHOWER' }),
  Object.freeze({ type: 'CROWN_SURGE', icon: '👑', canvasKey: 'crown', label: '王冠フィーバー突撃！', effect: 'ROYAL_SURGE' }),
  Object.freeze({ type: 'CHARM_SHIELD', icon: '🧧', canvasKey: 'envelope', label: '開運お守りガード！', effect: 'SHIELD' }),
  Object.freeze({ type: 'DARUMA_ROULETTE', icon: '🏮', canvasKey: 'daruma', label: 'だるま大抽選！', effect: 'DARUMA_LOT' }),
  Object.freeze({ type: 'ICE', icon: '❄️', canvasKey: 'snowflake', label: '初雪フリーズ！', effect: 'FREEZE' }),
  Object.freeze({ type: 'MOCHI', icon: '🍡', canvasKey: 'dango', label: 'のび〜るお餅！', effect: 'MOCHI' }),

  // 通常ステージ追加ギミック（全部固有エフェクト）
  Object.freeze({ type: 'HAGOITA_BOUNCE', icon: '🏓', canvasKey: 'hagoita', label: '羽子板スマッシュ！', effect: 'HAGOITA_SMASH' }),
  Object.freeze({ type: 'KOMA_SPIN', icon: '🌀', canvasKey: 'koma', label: 'コマ独楽ドリフト！', effect: 'KOMA_DRIFT' }),
  Object.freeze({ type: 'MANEKI_NEKO', icon: '🐱', canvasKey: 'luckyCat', label: '招き猫大招来！', effect: 'NEKO_FEVER' }),
  Object.freeze({ type: 'KITE_LIFT', icon: '🪁', canvasKey: 'kite', label: 'たこ揚げ突風！', effect: 'KITE_GALE' }),
  Object.freeze({ type: 'ENERGY_DRINK', icon: '🥫', canvasKey: 'cans', label: 'エナドリ限界突破！', effect: 'ENERGY_OVERDRIVE' }),
  Object.freeze({ type: 'BANANA_SLIP', icon: '🍌', canvasKey: 'banana', label: 'バナナでクルッ！', effect: 'BANANA_SLIP' }),
  Object.freeze({ type: 'PITFALL_TRAP', icon: '🕳️', canvasKey: 'pitfall', label: '落とし穴ズボッ！', effect: 'PITFALL_DROP' })
]);
