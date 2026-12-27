// track-data.js
export const TRACK_OBSTACLE_ITEMS = Object.freeze([
  Object.freeze({ type: 'OTOSHIDAMA_PACK', icon: '🧧', canvasKey: 'envelope', label: 'お年玉カードパック加速！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'SHINY_FRUIT', icon: '🍊', canvasKey: 'tangerine', label: 'ピカピカの実でパワー覚醒！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'ZOMBIE_APPEAR', icon: '🦁', canvasKey: 'lion', label: 'ゾンビ登場！大パニックダッシュ！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'COIN_DASH', icon: '🪙', canvasKey: 'envelope', label: '黄金コインでチャリンと加速！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'CROWN_SURGE', icon: '👑', canvasKey: 'tangerine', label: '王冠オーラで一気に前へ！', effect: 'T3_BOOST' }),
  Object.freeze({ type: 'CHARM_SHIELD', icon: '🧧', canvasKey: 'envelope', label: '開運お守り！減速をガード！', effect: 'SHIELD' }),
  Object.freeze({ type: 'DARUMA_ROULETTE', icon: '🦁', canvasKey: 'lion', label: 'だるま運試し！', effect: 'RANDOM_DARUMA' }),
  Object.freeze({ type: 'ICE', icon: '❄️', canvasKey: 'snowflake', label: '初雪ひんやり減速！', effect: 'FREEZE' }),
  Object.freeze({ type: 'MOCHI', icon: '🍡', canvasKey: 'dango', label: 'のび〜るお餅トラップ！', effect: 'MOCHI' })
]);
