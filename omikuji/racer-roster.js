// racer-roster.js

import { createEmojiElement } from './emoji-assets.js';
import { FORTUNE_VARIATIONS, pickRandomLine } from './fortune-data.js';
import {
  FIXED_RACER_COUNT,
  ADMIN_TATA_CONFIG,
  pickFakeCondition
} from './racers-data.js';
import { TRACK_OBSTACLE_ITEMS } from './track-data.js';
import { showToast } from './ui-helpers.js';

const ELEMENT_ADVANTAGE = Object.freeze({
  水: '炎',
  炎: '草',
  草: '岩',
  岩: '雷',
  雷: '水'
});

const BOOST_EFFECTS = new Set([
  'T3_BOOST',
  'SUPER_SURGE',
  'PACK_BURST',
  'SHINY_AURA',
  'PANIC_DASH',
  'COIN_SHOWER',
  'ROYAL_SURGE',
  'HAGOITA_SMASH',
  'KOMA_DRIFT',
  'NEKO_FEVER',
  'KITE_GALE',
  'ENERGY_OVERDRIVE'
]);

const FREEZE_LIKE_EFFECTS = new Set([
  'FREEZE',
  'BRAKE',
  'THUNDER_STUN',
  'PITFALL_DROP'
]);

const ELEMENT_BURST_COLORS = Object.freeze({
  炎: 'rgba(251, 146, 60, 0.92)',
  水: 'rgba(56, 189, 248, 0.92)',
  草: 'rgba(74, 222, 128, 0.92)',
  岩: 'rgba(217, 119, 6, 0.92)',
  雷: 'rgba(250, 204, 21, 0.95)'
});

const SVG_SEIGAIHA =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='22' viewBox='0 0 44 22'%3E%3Cg fill='none' stroke='%230284c7' stroke-opacity='0.22' stroke-width='1.3'%3E%3Ccircle cx='22' cy='22' r='18'/%3E%3Ccircle cx='22' cy='22' r='12'/%3E%3Ccircle cx='22' cy='22' r='6'/%3E%3Ccircle cx='0' cy='22' r='18'/%3E%3Ccircle cx='44' cy='22' r='18'/%3E%3C/g%3E%3C/svg%3E")`;

const SVG_ASANOHA =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'%3E%3Cg fill='none' stroke='%23e11d48' stroke-opacity='0.18' stroke-width='1.1'%3E%3Cpath d='M18 0L36 18L18 36L0 18Z'/%3E%3Cpath d='M0 0L36 36M36 0L0 36M18 0V36M0 18H36'/%3E%3C/g%3E%3C/svg%3E")`;

const SVG_ICHIMATSU =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Crect x='0' y='0' width='12' height='12' fill='%2316a34a' fill-opacity='0.13'/%3E%3Crect x='12' y='12' width='12' height='12' fill='%2316a34a' fill-opacity='0.13'/%3E%3C/svg%3E")`;

const SVG_BISHAMON =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg fill='none' stroke='%2378350f' stroke-opacity='0.19' stroke-width='1.2'%3E%3Cpath d='M16 2L30 16L16 30L2 16Z'/%3E%3Cpath d='M16 8L24 16L16 24L8 16Z'/%3E%3C/g%3E%3C/svg%3E")`;

const SVG_YAGASURI =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Cg fill='none' stroke='%23ca8a04' stroke-opacity='0.24' stroke-width='1.4'%3E%3Cpath d='M4 24L24 4M14 4L24 4L24 14M4 14L4 24L14 24'/%3E%3C/g%3E%3C/svg%3E")`;

const ELEMENT_CARD_THEMES = Object.freeze({
  草: {
    cardBg: `${SVG_ICHIMATSU}, linear-gradient(180deg, rgba(240, 253, 244, 0.94) 0%, rgba(255, 253, 247, 0.90) 44%, rgba(187, 247, 208, 0.94) 100%)`,
    cardSize: '24px 24px, 100% 100%',
    cardBorder: '#15803d',
    thumbBg: 'radial-gradient(circle at 30% 25%, #bbf7d0 0%, #4ade80 75%, #16a34a 100%)',
    skillBg: '#ecfdf5',
    skillBorder: '#16a34a',
    mottoBg: '#fffbeb',
    mottoBorder: '#15803d',
    slotBg: '#14532d',
    slotColor: '#bbf7d0'
  },
  炎: {
    cardBg: `${SVG_ASANOHA}, linear-gradient(180deg, rgba(255, 241, 242, 0.94) 0%, rgba(255, 253, 247, 0.90) 44%, rgba(254, 215, 170, 0.94) 100%)`,
    cardSize: '36px 36px, 100% 100%',
    cardBorder: '#c2410c',
    thumbBg: 'radial-gradient(circle at 30% 25%, #fde68a 0%, #fb7185 72%, #dc2626 100%)',
    skillBg: '#fff7ed',
    skillBorder: '#ea580c',
    mottoBg: '#fff1f2',
    mottoBorder: '#e11d48',
    slotBg: '#7f1d1d',
    slotColor: '#fde68a'
  },
  水: {
    cardBg: `${SVG_SEIGAIHA}, linear-gradient(180deg, rgba(240, 249, 255, 0.94) 0%, rgba(255, 253, 247, 0.90) 44%, rgba(186, 230, 253, 0.94) 100%)`,
    cardSize: '44px 22px, 100% 100%',
    cardBorder: '#0369a1',
    thumbBg: 'radial-gradient(circle at 30% 25%, #bae6fd 0%, #38bdf8 75%, #0284c7 100%)',
    skillBg: '#f0f9ff',
    skillBorder: '#0284c7',
    mottoBg: '#eff6ff',
    mottoBorder: '#2563eb',
    slotBg: '#0c4a6e',
    slotColor: '#bae6fd'
  },
  岩: {
    cardBg: `${SVG_BISHAMON}, linear-gradient(180deg, rgba(254, 252, 232, 0.94) 0%, rgba(255, 253, 247, 0.90) 44%, rgba(214, 211, 209, 0.94) 100%)`,
    cardSize: '32px 32px, 100% 100%',
    cardBorder: '#78350f',
    thumbBg: 'radial-gradient(circle at 30% 25%, #e7e5e4 0%, #a8a29e 75%, #57534e 100%)',
    skillBg: '#fafaf9',
    skillBorder: '#78716c',
    mottoBg: '#fefce8',
    mottoBorder: '#a16207',
    slotBg: '#44403c',
    slotColor: '#fef08a'
  },
  雷: {
    cardBg: `${SVG_YAGASURI}, linear-gradient(180deg, rgba(254, 252, 232, 0.95) 0%, rgba(255, 253, 247, 0.90) 44%, rgba(254, 240, 138, 0.95) 100%)`,
    cardSize: '28px 28px, 100% 100%',
    cardBorder: '#a16207',
    thumbBg: 'radial-gradient(circle at 30% 25%, #fef9c3 0%, #facc15 75%, #ca8a04 100%)',
    skillBg: '#fefce8',
    skillBorder: '#eab308',
    mottoBg: '#fef3c7',
    mottoBorder: '#d97706',
    slotBg: '#713f12',
    slotColor: '#fef08a'
  }
});

const DEFAULT_CARD_THEME = Object.freeze({
  cardBg: '#fffdf7',
  cardSize: '100% 100%',
  cardBorder: '#2c1810',
  thumbBg: '#fef3c7',
  skillBg: '#fffbeb',
  skillBorder: '#2c1810',
  mottoBg: '#fff1f2',
  mottoBorder: '#2c1810',
  slotBg: '#2c1810',
  slotColor: '#fde68a'
});

function summarizeMatchups(racer, allRacers) {
  const adv = new Set();
  const dis = new Set();

  for (const other of allRacers) {
    if (!other || other.id === racer.id || !other.element) continue;
    if (ELEMENT_ADVANTAGE[racer.element] === other.element) {
      adv.add(other.element);
    } else if (ELEMENT_ADVANTAGE[other.element] === racer.element) {
      dis.add(other.element);
    }
  }

  return { adv: [...adv], dis: [...dis] };
}

export function shuffleArray(arr) {
  if (!Array.isArray(arr)) return arr;

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
}

export function createRacerRoster(state, dom, renderer) {
  const {
    racerDomLayer,
    racerListGrid,
    minimapTrack
  } = dom;

  const loadedAssetCache = Object.create(null);
  let assetLoadGeneration = 0;

  function createSpan(text, className = '') {
    const span = document.createElement('span');
    span.textContent = String(text ?? '');
    if (className) span.className = className;
    return span;
  }

  function triggerBurstBeam(racer, originX, originY, angleRad) {
    if (!racerDomLayer) return;

    const accent = ELEMENT_BURST_COLORS[racer.element] || 'rgba(251, 191, 36, 0.94)';
    const beam = document.createElement('div');
    const deg = (angleRad * 180) / Math.PI;

    beam.style.position = 'absolute';
    beam.style.left = `${originX.toFixed(1)}px`;
    beam.style.top = `${originY.toFixed(1)}px`;
    beam.style.width = '2200px';
    beam.style.height = '76px';
    beam.style.marginTop = '-38px';
    beam.style.transformOrigin = '0% 50%';
    beam.style.transform = `translate3d(0, 0, 0) rotate(${deg.toFixed(1)}deg) scaleX(0.05)`;
    beam.style.background = `linear-gradient(90deg, #ffffff 0%, ${accent} 18%, rgba(255, 255, 255, 0.78) 45%, transparent 100%)`;
    beam.style.boxShadow = `0 0 28px ${accent}, 0 0 60px rgba(255, 255, 255, 0.85)`;
    beam.style.borderRadius = '999px';
    beam.style.pointerEvents = 'none';
    beam.style.zIndex = '42';
    beam.style.opacity = '1';
    beam.style.transition =
      'transform 120ms cubic-bezier(0.08, 0.92, 0.2, 1), opacity 360ms ease-out 120ms';

    racerDomLayer.appendChild(beam);

    requestAnimationFrame(() => {
      beam.style.transform = `translate3d(0, 0, 0) rotate(${deg.toFixed(1)}deg) scaleX(1.15)`;
      beam.style.opacity = '0';
    });

    window.setTimeout(() => {
      beam.remove();
    }, 560);
  }

  function isOshiLocked() {
    if (typeof state.lockOshi === 'boolean') return state.lockOshi;
    return true;
  }

  function setOshiLocked(locked) {
    state.lockOshi = Boolean(locked);
  }

  function cloneCondition(cond) {
    if (!cond) return null;
    return {
      badge: cond.badge,
      badgeClass: cond.badgeClass,
      motto: cond.motto,
      mods: {
        speedFactor: cond.mods?.speedFactor ?? 1.0,
        boostBonus: cond.mods?.boostBonus ?? 0,
        hazardResist: cond.mods?.hazardResist ?? 0
      }
    };
  }

  function resolveOshiCondition(racerId) {
    const forceReroll = Boolean(state.forceRerollOshiCondition);
    const streakActive = (state.streak?.current || 0) > 0;
    const saved = state.oshiChallengeCondition;

    if (!forceReroll && streakActive && saved && saved.racerId === racerId) {
      return cloneCondition(saved);
    }

    const picked = cloneCondition(pickFakeCondition());
    state.oshiChallengeCondition = {
      racerId,
      ...picked
    };
    state.forceRerollOshiCondition = false;
    return picked;
  }

  function pickRandomRacersConfig(count = FIXED_RACER_COUNT) {
    const safeCount = Math.max(0, Math.floor(Number(count) || 0));
    const pool = [...ADMIN_TATA_CONFIG];
    shuffleArray(pool);

    const shouldKeepOshi = isOshiLocked() && state.selectedOshiId;
    const prioritizeFirst = Boolean(state.prioritizeOshiFirst);

    if (shouldKeepOshi) {
      const oshiIdx = pool.findIndex(item => item.id === state.selectedOshiId);
      if (oshiIdx !== -1) {
        const [oshiItem] = pool.splice(oshiIdx, 1);
        const others = pool.slice(0, Math.max(0, safeCount - 1));
        if (prioritizeFirst) {
          return [oshiItem, ...others];
        }
        const combined = [oshiItem, ...others];
        shuffleArray(combined);
        return combined;
      }
    }

    return pool.slice(0, safeCount);
  }

  function generateTrackObjects() {
    state.obstacles = [];
    state.trackFlashes = [];

    const racerCount = Math.max(1, Number(state.racerCount) || 1);
    const obstacleItems = Array.isArray(TRACK_OBSTACLE_ITEMS)
      ? TRACK_OBSTACLE_ITEMS
      : [];

    if (obstacleItems.length > 0) {
      for (let d = 130; d < state.trackLength - 65; d += 60) {
        const lane = Math.floor(Math.random() * racerCount);
        const item = obstacleItems[Math.floor(Math.random() * obstacleItems.length)];
        if (!item) continue;

        state.obstacles.push({
          x: d + (Math.random() * 24 - 12),
          lane,
          ...item,
          triggeredBy: new Set()
        });
      }
    }

    state.clouds = Array.from({ length: 8 }, (_, i) => ({
      x: i * 260 + Math.random() * 80,
      y: 18 + Math.random() * 26,
      scale: 0.75 + Math.random() * 0.45
    }));

    state.sakuraPetals = Array.from({ length: 28 }, () => ({
      x: Math.random() * 1200,
      y: Math.random() * 450,
      vx: -18 - Math.random() * 20,
      vy: 14 + Math.random() * 18,
      size: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      color:
        Math.random() < 0.35
          ? '#facc15'
          : (Math.random() < 0.5 ? '#fb7185' : '#ffffff')
    }));
  }

  function probeGitHubAssetGif(racer, pathIdx, generation = assetLoadGeneration) {
    if (!racer || !Array.isArray(racer.gifPaths)) return;
    if (generation !== assetLoadGeneration) return;
    if (pathIdx >= racer.gifPaths.length) return;

    const candidatePath = racer.gifPaths[pathIdx];
    if (!candidatePath) {
      probeGitHubAssetGif(racer, pathIdx + 1, generation);
      return;
    }

    const testImg = new Image();
    testImg.decoding = 'async';

    testImg.onload = () => {
      if (generation !== assetLoadGeneration) return;
      if (!state.racers?.includes(racer)) return;

      loadedAssetCache[racer.id] = candidatePath;
      racer.spriteSrc = candidatePath;
      if (racer.imgEl) racer.imgEl.src = candidatePath;
      if (racer.cardThumbEl) racer.cardThumbEl.src = candidatePath;
    };

    testImg.onerror = () => {
      if (generation !== assetLoadGeneration) return;
      probeGitHubAssetGif(racer, pathIdx + 1, generation);
    };

    testImg.src = candidatePath;
  }

  function buildRacerDomElements() {
    if (!racerDomLayer) return;
    racerDomLayer.replaceChildren();

    state.racers.forEach(r => {
      const wrapper = document.createElement('div');
      wrapper.className =
        'absolute top-0 left-0 flex flex-col items-center will-change-transform';
      wrapper.style.width = '116px';
      wrapper.style.marginLeft = '-58px';
      wrapper.style.marginTop = '0px';

      const topBadge = document.createElement('div');
      topBadge.className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] sm:text-[11px] font-extrabold px-1.5 py-0.5 rounded-full hidden whitespace-nowrap z-20';

      const img = document.createElement('img');
      img.src = r.spriteSrc || '';
      img.alt = r.name || '';
      img.decoding = 'async';
      img.className = 'tata-sprite-img w-11 h-11 sm:w-14 sm:h-14 shrink-0';
      img.draggable = false;

      const namePlate = document.createElement('div');
      namePlate.className =
        'max-w-[92px] sm:max-w-[112px] overflow-hidden text-[7.5px] sm:text-[10px] font-extrabold px-1 sm:px-1.5 py-[1px] sm:py-0.5 rounded-full border border-[#2c1810] shadow-sm whitespace-nowrap mt-0.5 z-20 inline-flex items-center justify-center gap-0.5 leading-none';
      namePlate.textContent = r.name || '';

      const condBadge = document.createElement('div');
      condBadge.className =
        'hidden text-[7.5px] sm:text-[9.5px] font-black px-1 sm:px-1.5 py-[1px] sm:py-0.5 rounded-full border border-[#2c1810] shadow-sm whitespace-nowrap z-10 pointer-events-none leading-none';

      wrapper.appendChild(topBadge);
      wrapper.appendChild(img);
      wrapper.appendChild(namePlate);
      wrapper.appendChild(condBadge);
      racerDomLayer.appendChild(wrapper);

      r.domEl = wrapper;
      r.imgEl = img;
      r.badgeEl = topBadge;
      r.nameEl = namePlate;
      r.condEl = condBadge;

      r._displayCache = {
        name: null,
        isOshi: null,
        showName: null,
        condText: null,
        condClass: null,
        status: null,
        badgeKey: null,
        imageClassKey: null
      };
    });
  }

  function updateNamePlate(r) {
    if (!r.nameEl) return;

    const status = String(state.status || 'IDLE');
    const showName = status === 'IDLE' || status === 'COUNTDOWN' || status === 'READY';
    const isOshi = r.id === state.selectedOshiId;
    const condText = r.fakeConditionBadge || '';
    const condClass = r.fakeConditionClass || 'bg-white text-[#2c1810]';
    const cache = r._displayCache;

    if (cache.showName !== showName) {
      r.nameEl.classList.toggle('hidden', !showName);
      if (r.condEl) {
        r.condEl.classList.toggle('hidden', !showName || !condText);
      }
      cache.showName = showName;
    }
    if (!showName) return;

    if (cache.name !== r.name || cache.isOshi !== isOshi) {
      r.nameEl.replaceChildren();
      if (isOshi) {
        r.nameEl.appendChild(
          createEmojiElement('emoji_star.webp', {
            fallback: '⭐',
            sizeClass: 'w-2 h-2 sm:w-2.5 sm:h-2.5 shrink-0'
          })
        );
      }
      r.nameEl.appendChild(createSpan(r.name || '', 'truncate min-w-0'));
      r.nameEl.style.backgroundColor = isOshi ? '#facc15' : '#ffffff';
      r.nameEl.style.color = '#2c1810';

      cache.name = r.name;
      cache.isOshi = isOshi;
    }

    if (r.condEl && (cache.condText !== condText || cache.condClass !== condClass)) {
      if (!condText) {
        r.condEl.classList.add('hidden');
        r.condEl.replaceChildren();
      } else {
        r.condEl.className =
          `text-[7.5px] sm:text-[9.5px] font-black px-1 sm:px-1.5 py-[1px] sm:py-0.5 rounded-full border border-[#2c1810] shadow-sm whitespace-nowrap z-10 pointer-events-none leading-none ${condClass}`;
        r.condEl.textContent = condText;
      }
      cache.condText = condText;
      cache.condClass = condClass;
    }
  }

  function updateRacerBadge(r) {
    if (!r.badgeEl) return;

    let key = 'none';
    let className = '';
    let icon = null;
    let label = '';

    if (r.finished && r.finishRank) {
      key = `rank-${r.finishRank}${r.pinballActive ? '-pb' : ''}`;
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] sm:text-[11px] font-pop-title px-1.5 py-0.5 rounded-full border border-[#2c1810] whitespace-nowrap z-20 inline-flex items-center gap-0.5 ' +
        (r.finishRank === 1
          ? 'bg-amber-400 text-[#2c1810]'
          : 'bg-white text-[#2c1810]');

      if (r.finishRank === 1) {
        icon = ['emoji_crown.webp', '👑', 'w-3 h-3'];
        label = r.pinballActive ? '1位！🎱' : '1位！';
      } else {
        label = r.pinballActive ? `${r.finishRank}位🎱` : `${r.finishRank}位`;
      }
    } else if (r.stateEffect === 'THUNDER_STUN') {
      key = 'thunder-stun';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-yellow-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      label = '⚡落雷ビリビリ停止！';
    } else if (r.stateEffect === 'PITFALL_DROP') {
      key = 'pitfall-drop';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-slate-700 text-white border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      label = '🕳️落とし穴ズボッ！';
    } else if (r.stateEffect === 'BANANA_SLIP') {
      key = 'banana-slip';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-yellow-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      label = '🍌バナナでクルッ！';
    } else if (r.stateEffect === 'BRAKE') {
      key = 'brake';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-rose-500 text-white border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      label = '🛑ゴール前大ブレーキ！';
    } else if (r.stateEffect === 'SUPER_SURGE') {
      key = 'super-surge';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-orange-400 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['emoji_fire.webp', '🔥', 'w-3 h-3'];
      label = '爆走ごぼう抜き！！';
    } else if (r.stateEffect === 'PACK_BURST') {
      key = 'pack-burst';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-rose-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['envelope', '🧧', 'w-3 h-3'];
      label = 'パック炸裂！';
    } else if (r.stateEffect === 'SHINY_AURA') {
      key = 'shiny-aura';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-orange-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['tangerine', '🍊', 'w-3 h-3'];
      label = 'ピカピカ覚醒！';
    } else if (r.stateEffect === 'PANIC_DASH') {
      key = 'panic-dash';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-purple-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['lion', '🦁', 'w-3 h-3'];
      label = 'パニック走！';
    } else if (r.stateEffect === 'COIN_SHOWER') {
      key = 'coin-shower';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-yellow-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['coin', '🪙', 'w-3 h-3'];
      label = 'コインシャワー！';
    } else if (r.stateEffect === 'ROYAL_SURGE') {
      key = 'royal-surge';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-amber-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['crown', '👑', 'w-3 h-3'];
      label = '王冠フィーバー！';
    } else if (r.stateEffect === 'HAGOITA_SMASH') {
      key = 'hagoita-smash';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-pink-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['hagoita', '🏓', 'w-3 h-3'];
      label = '羽子板大跳躍！';
    } else if (r.stateEffect === 'KOMA_DRIFT') {
      key = 'koma-drift';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-teal-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['koma', '🌀', 'w-3 h-3'];
      label = 'コマドリフト！';
    } else if (r.stateEffect === 'NEKO_FEVER') {
      key = 'neko-fever';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-rose-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['luckyCat', '🐱', 'w-3 h-3'];
      label = '招き猫フィーバー！';
    } else if (r.stateEffect === 'KITE_GALE') {
      key = 'kite-gale';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-sky-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['kite', '🪁', 'w-3 h-3'];
      label = 'たこ揚げ突風！';
    } else if (r.stateEffect === 'ENERGY_OVERDRIVE') {
      key = 'energy-overdrive';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-emerald-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['cans', '🥫', 'w-3 h-3'];
      label = 'エナドリ突破！';
    } else if (r.stateEffect === 'FREEZE') {
      key = 'freeze';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-sky-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['emoji_ice_cube.webp', '🧊', 'w-3 h-3'];
      label = 'カチコチ！';
    } else if (r.stateEffect === 'MOCHI') {
      key = 'mochi';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-rose-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['emoji_dango.webp', '🍡', 'w-3 h-3'];
      label = 'お餅ペタッ！';
    } else if (r.stateEffect === 'T3_BOOST') {
      key = 't3-boost';
      className =
        'absolute -top-4 left-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-extrabold bg-amber-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      icon = ['emoji_kadomatsu.webp', '🎍', 'w-3.5 h-3.5'];
      label = '開運T4覚醒！';
    }

    if (r._displayCache.badgeKey === key) return;
    r._displayCache.badgeKey = key;

    if (key === 'none') {
      r.badgeEl.classList.add('hidden');
      r.badgeEl.replaceChildren();
      return;
    }

    r.badgeEl.className = className;
    r.badgeEl.replaceChildren();
    if (icon) {
      r.badgeEl.appendChild(
        createEmojiElement(icon[0], { fallback: icon[1], sizeClass: icon[2] })
      );
    }
    r.badgeEl.appendChild(createSpan(label));
  }

  function syncRacerDomPositions() {
    if (!dom.getView || !renderer?.meterToScreenX) return;

    const view = dom.getView();
    const w = Number(view.viewWidth) || 0;
    const h = Number(view.viewHeight) || 0;
    if (!w || !h || state.racers.length === 0) return;

    const layout = renderer.getTrackLayout?.();
    const skyHeight = layout ? layout.skyHeight : Math.max(110, h * 0.40);
    const trackTop = layout ? layout.trackTop : skyHeight;
    const trackBottom = layout ? layout.trackBottom : h - 28;
    const trackHeight = layout ? layout.trackHeight : Math.max(0, trackBottom - trackTop);
    const laneHeight = layout ? layout.laneHeight : trackHeight / state.racers.length;
    if (laneHeight <= 0) return;

    const isMobile = w < 640;
    const baseCharPx = isMobile
      ? Math.min(48, Math.max(34, laneHeight * 0.72))
      : Math.min(68, Math.max(46, laneHeight * 0.90));
    const laneSpacing = isMobile ? 1.04 : 1.0;

    const camTransform = renderer.getCameraTransform?.() || {
      active: false,
      zoom: 1,
      originX: w * 0.5,
      originY: h * 0.5
    };
    const camZoom = camTransform.active ? Math.max(0.5, Number(camTransform.zoom) || 1) : 1;
    const duel = state.photoFinishDuel;
    const duelActive = Boolean(duel?.active);

    state.racers.forEach(r => {
      if (!r.domEl) return;

      const unzoomedPx = baseCharPx * (r.scale || 1.0);

      if (r.pinballActive) {
        if (r.domEl.style.display !== 'flex') r.domEl.style.display = 'flex';
        if (r.domEl.style.zIndex !== '45') r.domEl.style.zIndex = '45';
        if (r.domEl.style.opacity !== '1') r.domEl.style.opacity = '1';

        const scaledPx = unzoomedPx;
        const wrapperWidth = Math.max(116, Math.round(scaledPx * 2.1));
        r.domEl.style.width = `${wrapperWidth}px`;
        r.domEl.style.marginLeft = `${-Math.round(wrapperWidth / 2)}px`;

        const px = Number(r.pinballX) || 0;
        const py = (Number(r.pinballY) || 0) - scaledPx * 0.5;
        r.domEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;

        const width = `${scaledPx.toFixed(1)}px`;
        if (r.imgEl.style.width !== width) r.imgEl.style.width = width;
        if (r.imgEl.style.height !== width) r.imgEl.style.height = width;

        const flipScale = r.flipX ? -1 : 1;
        const deg = (((Number(r.pinballAngle) || 0) * 180) / Math.PI).toFixed(1);
        r.imgEl.style.transform = `scaleX(${flipScale}) rotate(${deg}deg)`;

        updateNamePlate(r);
        updateRacerBadge(r);
        return;
      }

      const duelOffset = duelActive ? (duel.offsets?.[r.id] || { dx: 0, dy: 0 }) : { dx: 0, dy: 0 };
      const recoilVisualOffset = (r.recoilRemaining || 0) > 0 ? -Math.min(18, (r.recoilRemaining || 0) * 1.4) : 0;
      const isStunned = r.stateEffect === 'THUNDER_STUN' || r.stateEffect === 'PITFALL_DROP';
      const stunJitterX = isStunned ? (Math.random() - 0.5) * 9 : 0;
      const stunJitterY = isStunned ? (Math.random() - 0.5) * 5 : 0;

      let screenX = renderer.meterToScreenX(r.x) + 18 + recoilVisualOffset + stunJitterX;
      const laneCenterY =
        trackTop +
        trackHeight / 2 +
        (r.lane - (state.racers.length - 1) / 2) * laneHeight * laneSpacing;

      const jumpPx = (Number(r.jumpHeight) || 0) * laneHeight * 0.62;
      let screenY = laneCenterY - unzoomedPx * 0.5 - jumpPx + stunJitterY;
      const minY = trackTop - 16;
      const maxY = Math.max(minY, trackBottom - unzoomedPx - 2);
      screenY = Math.min(maxY, Math.max(minY, screenY));

      const scaledPx = unzoomedPx * camZoom;

      if (camTransform.active) {
        const centerY = screenY + unzoomedPx * 0.5;
        screenX = camTransform.originX + (screenX - camTransform.originX) * camZoom + (duelOffset.dx || 0);
        screenY = camTransform.originY + (centerY - camTransform.originY) * camZoom - scaledPx * 0.5 + (duelOffset.dy || 0);
      }

      if (r.finishMotion === 'burst' && r.finished) {
        const progress = Math.min(1, Math.max(0, Number(r.burstProgress) || 0));
        const angle = typeof r.burstAngle === 'number' ? r.burstAngle : -Math.PI * 0.24;
        const hitstopEnd = 0.16;

        if (r.domEl.style.display !== 'flex') r.domEl.style.display = 'flex';
        if (r.domEl.style.zIndex !== '46') r.domEl.style.zIndex = '46';

        const wrapperWidth = Math.max(116, Math.round(scaledPx * 2.1));
        r.domEl.style.width = `${wrapperWidth}px`;
        r.domEl.style.marginLeft = `${-Math.round(wrapperWidth / 2)}px`;

        const width = `${scaledPx.toFixed(1)}px`;
        if (r.imgEl.style.width !== width) r.imgEl.style.width = width;
        if (r.imgEl.style.height !== width) r.imgEl.style.height = width;

        const flipScale = r.flipX ? -1 : 1;

        if (progress < hitstopEnd) {
          const jx = (Math.random() - 0.5) * 14;
          const jy = (Math.random() - 0.5) * 14;
          r.domEl.style.opacity = '1';
          r.domEl.style.transform = `translate3d(${(screenX + jx).toFixed(1)}px, ${(screenY + jy).toFixed(1)}px, 0)`;
          r.imgEl.style.transform = `scaleX(${flipScale}) scale(1.22)`;
        } else {
          if (!r.burstTriggered) {
            r.burstTriggered = true;
            triggerBurstBeam(r, screenX, screenY + scaledPx * 0.5, angle);
          }

          const t = (progress - hitstopEnd) / (1 - hitstopEnd);
          const eased = t * t * t;
          const distance = Math.max(w, h) * 1.45 * eased;
          const bx = screenX + Math.cos(angle) * distance;
          const by = screenY + Math.sin(angle) * distance;
          const rotDeg = t * 1440;
          const scale = Math.max(0.18, 1.25 - t * 0.95);

          r.domEl.style.opacity = String(Math.max(0, 1 - Math.pow(t, 1.6)));
          r.domEl.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
          r.imgEl.style.transform = `scaleX(${flipScale}) rotate(${rotDeg.toFixed(1)}deg) scale(${scale.toFixed(2)})`;
        }

        updateNamePlate(r);
        updateRacerBadge(r);
        return;
      }

      if (screenX < -160 || screenX > w + 160) {
        if (r.domEl.style.display !== 'none') r.domEl.style.display = 'none';
        return;
      }

      if (r.domEl.style.display !== 'flex') r.domEl.style.display = 'flex';

      const isBoosting = BOOST_EFFECTS.has(r.stateEffect);
      const isOshi = r.id === state.selectedOshiId;
      const zIndex = isBoosting ? 30 : (r.finished ? 25 : (isOshi ? 20 : 10 + (r.lane || 0)));
      if (r.domEl.style.zIndex !== String(zIndex)) r.domEl.style.zIndex = String(zIndex);

      const wrapperWidth = Math.max(116, Math.round(scaledPx * 2.1));
      const wrapperWidthPx = `${wrapperWidth}px`;
      const wrapperMarginLeft = `${-Math.round(wrapperWidth / 2)}px`;
      if (r.domEl.style.width !== wrapperWidthPx) r.domEl.style.width = wrapperWidthPx;
      if (r.domEl.style.marginLeft !== wrapperMarginLeft) r.domEl.style.marginLeft = wrapperMarginLeft;

      const transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
      if (r.domEl.style.transform !== transform) r.domEl.style.transform = transform;

      const width = `${scaledPx.toFixed(1)}px`;
      if (r.imgEl.style.width !== width) r.imgEl.style.width = width;
      if (r.imgEl.style.height !== width) r.imgEl.style.height = width;

      r.nameEl.style.position = 'absolute';
      r.nameEl.style.left = '50%';
      r.nameEl.style.bottom = '-5px';
      r.nameEl.style.transform = 'translateX(-50%)';
      r.nameEl.style.marginTop = '0';

      if (r.condEl) {
        const offsetPx = isMobile ? Math.round(scaledPx * 0.43) : Math.round(scaledPx * 0.55);
        r.condEl.style.position = 'absolute';
        r.condEl.style.left = `calc(50% + ${offsetPx}px)`;
        r.condEl.style.top = '50%';
        r.condEl.style.transform = 'translateY(-50%)';
      }

      const flipScale = r.flipX ? -1 : 1;
      if (r.finishMotion === 'light_ring' && r.finished) {
        const progress = Math.min(1, Math.max(0, Number(r.lightRingProgress) || 0));
        r.domEl.style.opacity = String(Math.max(0, 1 - progress * 1.25));
        const shrinkScale = Math.max(0.05, 1 - progress * 0.9);
        r.imgEl.style.transform = `scale(${shrinkScale.toFixed(2)})`;
      } else {
        if (r.domEl.style.opacity !== '1') r.domEl.style.opacity = '1';
        const spinDeg = ((Number(r.spinAngle) || 0) * 180) / Math.PI;
        const spriteTransform = spinDeg !== 0
          ? `scaleX(${flipScale}) rotate(${spinDeg.toFixed(1)}deg)`
          : `scaleX(${flipScale})`;
        if (r.imgEl.style.transform !== spriteTransform) r.imgEl.style.transform = spriteTransform;
      }

      const hasShield = (r.shieldCharges || 0) > 0;
      const imageClassKey = [!!r.removeBlackBg, r.stateEffect, hasShield].join('|');
      if (r._displayCache.imageClassKey !== imageClassKey) {
        r.imgEl.dataset.shielded = hasShield ? 'true' : 'false';
        r.imgEl.classList.toggle('blend-remove-black', !!r.removeBlackBg);
        r.imgEl.classList.toggle('aura-t3', BOOST_EFFECTS.has(r.stateEffect));
        r.imgEl.classList.toggle('state-frozen', FREEZE_LIKE_EFFECTS.has(r.stateEffect));
        r.imgEl.classList.toggle('state-mochi', r.stateEffect === 'MOCHI');
        r._displayCache.imageClassKey = imageClassKey;
      }

      updateNamePlate(r);
      updateRacerBadge(r);
    });
  }

  function selectOshi(racerId) {
    if (!racerId || state.selectedOshiId === racerId) return;

    const hadStreak = (state.streak?.current || 0) > 0;
    if (hadStreak) {
      state.streak.current = 0;
      state.oshiChallengeCondition = null;
      if (state.lastResultData) {
        state.lastResultData.won = false;
        state.lastResultData.streak = 0;
      }
      dom.onStreakReset?.();
    }

    state.selectedOshiId = racerId;
    state.oshiChallengeCondition = null;
    state.forceRerollOshiCondition = false;
    state.prioritizeOshiFirst = false;

    state.racers.forEach(r => {
      if (r._displayCache) {
        r._displayCache.isOshi = null;
        r._displayCache.condText = null;
        r._displayCache.condClass = null;
      }
      updateNamePlate(r);
    });

    renderRacerCards();
    updateMinimap();
    syncRacerDomPositions();

    if (hadStreak) {
      showToast('連勝中に推しを変更したため、連勝がリセットされました');
    }
  }

  function renderRacerCards() {
    if (!racerListGrid) return;
    racerListGrid.replaceChildren();

    state.racers.forEach((racer, idx) => {
      const isOshi = racer.id === state.selectedOshiId;
      const isLockedCondition =
        isOshi && (state.streak?.current || 0) > 0 && !state.forceRerollOshiCondition;
      const matchup = summarizeMatchups(racer, state.racers);
      const theme = ELEMENT_CARD_THEMES[racer.element] || DEFAULT_CARD_THEME;

      const card = document.createElement('div');
      card.dataset.element = racer.element || '';
      card.dataset.oshi = isOshi ? 'true' : 'false';
      card.className =
        'roster-card monsaba-subpanel p-3 flex flex-col justify-between gap-2.5 transition cursor-pointer ' +
        (isOshi ? 'ring-4 ring-amber-400 is-oshi' : 'hover:-translate-y-0.5');
      card.style.background = theme.cardBg;
      card.style.backgroundSize = theme.cardSize;
      card.style.borderColor = isOshi ? '#f59e0b' : theme.cardBorder;
      card.style.boxShadow = isOshi
        ? '0 5px 0 #2c1810, 0 0 18px rgba(251, 191, 36, 0.55)'
        : '0 4px 0 #2c1810';

      card.addEventListener('click', () => {
        selectOshi(racer.id);
      });

      const ribbonRow = document.createElement('div');
      ribbonRow.className = 'roster-card-ribbon flex items-center justify-between gap-2';

      const slotPill = document.createElement('span');
      slotPill.className = 'roster-slot-pill';
      slotPill.textContent = `出走 #${idx + 1}枠`;
      slotPill.style.backgroundColor = theme.slotBg;
      slotPill.style.color = theme.slotColor;

      ribbonRow.appendChild(slotPill);

      if (isOshi) {
        const oshiTag = document.createElement('span');
        oshiTag.className = 'roster-oshi-ribbon';
        oshiTag.appendChild(
          createEmojiElement('emoji_star.webp', { fallback: '⭐', sizeClass: 'w-3 h-3' })
        );
        oshiTag.appendChild(createSpan('推し出走中'));
        ribbonRow.appendChild(oshiTag);
      } else if (racer.assignedFortunePreviewTitle) {
        const previewTag = document.createElement('span');
        previewTag.className = 'roster-fortune-tag';
        previewTag.textContent = `札:${racer.assignedFortunePreviewTitle}`;
        ribbonRow.appendChild(previewTag);
      }

      const topRow = document.createElement('div');
      topRow.className = 'roster-card-head flex items-center gap-2.5';

      const thumbWrap = document.createElement('div');
      thumbWrap.className =
        'roster-thumb-wrap w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border-2 border-[#2c1810] flex items-center justify-center shrink-0 overflow-hidden p-1 relative shadow-inner';
      thumbWrap.style.background = theme.thumbBg;

      const thumbImg = document.createElement('img');
      thumbImg.src = racer.spriteSrc || '';
      thumbImg.alt = racer.name || '';
      thumbImg.decoding = 'async';
      thumbImg.className = `w-full h-full object-contain ${
        racer.removeBlackBg ? 'blend-remove-black' : ''
      }`;
      thumbImg.draggable = false;
      if (racer.flipX) thumbImg.style.transform = 'scaleX(-1)';

      const thumbFallback = document.createElement('span');
      thumbFallback.className = 'hidden leading-none select-none';
      thumbFallback.setAttribute('aria-hidden', 'true');
      thumbFallback.textContent = '🐾';

      thumbImg.addEventListener('error', () => {
        thumbImg.classList.add('hidden');
        thumbFallback.classList.remove('hidden');
      }, { once: true });

      racer.cardThumbEl = thumbImg;
      thumbWrap.appendChild(thumbImg);
      thumbWrap.appendChild(thumbFallback);

      const infoCol = document.createElement('div');
      infoCol.className = 'flex-1 min-w-0 flex flex-col gap-1';

      const nameDisplay = document.createElement('div');
      nameDisplay.className =
        'roster-name text-sm sm:text-base font-black text-[#2c1810] truncate leading-tight flex items-center gap-1.5';
      nameDisplay.textContent = racer.name || '';

      const badgeLine = document.createElement('div');
      badgeLine.className = 'flex items-center gap-1 flex-wrap';

      const elementBadge = document.createElement('span');
      elementBadge.className =
        `text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border border-[#2c1810] inline-flex items-center gap-1 leading-none ${
          racer.elementBadge || ''
        }`;
      elementBadge.appendChild(
        createEmojiElement(racer.elementAsset, {
          fallback: racer.elementIcon,
          sizeClass: 'w-3 h-3'
        })
      );
      elementBadge.appendChild(createSpan(racer.element));

      const conditionBadge = document.createElement('span');
      conditionBadge.className =
        `text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border border-[#2c1810] leading-none ${
          racer.fakeConditionClass || ''
        }`;
      conditionBadge.textContent = isLockedCondition
        ? `${racer.fakeConditionBadge || ''} 🔒`
        : (racer.fakeConditionBadge || '');

      badgeLine.appendChild(elementBadge);
      badgeLine.appendChild(conditionBadge);

      if (matchup.adv.length > 0) {
        const advBadge = document.createElement('span');
        advBadge.className =
          'text-[8.5px] sm:text-[9.5px] font-black px-1.5 py-0.5 rounded-md border border-[#2c1810] bg-emerald-100 text-emerald-900 leading-none';
        advBadge.textContent = `有利:${matchup.adv.join('/')}`;
        badgeLine.appendChild(advBadge);
      }

      if (matchup.dis.length > 0) {
        const disBadge = document.createElement('span');
        disBadge.className =
          'text-[8.5px] sm:text-[9.5px] font-black px-1.5 py-0.5 rounded-md border border-[#2c1810] bg-rose-100 text-rose-900 leading-none';
        disBadge.textContent = `苦手:${matchup.dis.join('/')}`;
        badgeLine.appendChild(disBadge);
      }

      infoCol.appendChild(nameDisplay);
      infoCol.appendChild(badgeLine);
      topRow.appendChild(thumbWrap);
      topRow.appendChild(infoCol);

      const midRow = document.createElement('div');
      midRow.className = 'flex flex-col gap-1.5';

      const skillBox = document.createElement('div');
      skillBox.className =
        'roster-skill-box text-[10px] sm:text-[11px] font-bold text-[#2c1810] px-2.5 py-1 rounded-xl truncate flex items-center gap-1.5 border-2';
      skillBox.style.backgroundColor = theme.skillBg;
      skillBox.style.borderColor = theme.skillBorder;
      skillBox.appendChild(
        createEmojiElement('emoji_sparkles.webp', {
          fallback: '✨',
          sizeClass: 'w-3.5 h-3.5 shrink-0'
        })
      );
      skillBox.appendChild(createSpan(`特技: ${racer.skill || ''}`, 'truncate'));

      const mottoBox = document.createElement('div');
      mottoBox.className =
        'roster-motto-box text-[10px] sm:text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl leading-snug border-2 border-l-4';
      mottoBox.style.backgroundColor = theme.mottoBg;
      mottoBox.style.borderColor = theme.mottoBorder;
      mottoBox.style.color = '#2c1810';
      mottoBox.textContent = racer.fakeMotto || '';

      midRow.appendChild(skillBox);
      midRow.appendChild(mottoBox);

      const oshiBtn = document.createElement('button');
      oshiBtn.type = 'button';
      oshiBtn.className =
        'roster-oshi-btn btn-monsaba-sm w-full min-h-[48px] py-3 px-4 rounded-2xl text-sm font-black flex items-center justify-center gap-2 ' +
        (isOshi ? 'is-selected' : '');

      if (isOshi) {
        oshiBtn.appendChild(
          createEmojiElement('emoji_star.webp', { fallback: '⭐', sizeClass: 'w-4 h-4' })
        );
        oshiBtn.appendChild(createSpan('推しタタ選択中'));
      } else {
        oshiBtn.appendChild(
          createEmojiElement('emoji_star_outline.webp', {
            fallback: '☆',
            sizeClass: 'w-4 h-4'
          })
        );
        oshiBtn.appendChild(createSpan('この子を推しにする'));
      }

      oshiBtn.addEventListener('click', event => {
        event.stopPropagation();
        selectOshi(racer.id);
      });

      card.appendChild(ribbonRow);
      card.appendChild(topRow);
      card.appendChild(midRow);
      card.appendChild(oshiBtn);

      racerListGrid.appendChild(card);
    });

    const noteEl = document.createElement('p');
    noteEl.className = 'roster-disclaimer-note col-span-full';
    noteEl.textContent =
      '※大変申し訳ございませんが、全てのタタを実装することはかないませんでした。';
    racerListGrid.appendChild(noteEl);
  }

  function renderMinimapDots() {
    if (!minimapTrack) return;
    minimapTrack.querySelectorAll('.racer-dot').forEach(el => el.remove());

    state.racers.forEach(r => {
      const dot = document.createElement('div');
      dot.id = `minimap-dot-${r.id}`;
      dot.className =
        'racer-dot absolute -top-1.5 w-4 h-4 rounded-full border-2 border-[#2c1810] shadow transition-all duration-75';
      dot.style.backgroundColor = r.color || '#ffffff';
      dot.style.left = '0%';
      minimapTrack.appendChild(dot);
      r.minimapDot = dot;
    });
  }

  function updateMinimap() {
    const trackLength = Number(state.trackLength) || 1;
    state.racers.forEach(r => {
      const dot = r.minimapDot;
      if (!dot) return;

      const pct = Math.min(97, Math.max(0, (r.x / trackLength) * 97));
      const left = `${pct}%`;
      if (dot.style.left !== left) dot.style.left = left;

      const isOshi = r.id === state.selectedOshiId;
      const transform = isOshi ? 'scale(1.3)' : 'scale(1)';
      if (dot.style.transform !== transform) dot.style.transform = transform;

      const zIndex = isOshi ? '10' : '1';
      if (dot.style.zIndex !== zIndex) dot.style.zIndex = zIndex;
    });
  }

  function initRacers(resetPositionsFn) {
    assetLoadGeneration++;
    const currentGeneration = assetLoadGeneration;

    const count = FIXED_RACER_COUNT;
    state.racerCount = count;

    const selectedConfigs = pickRandomRacersConfig(count);
    const actualCount = selectedConfigs.length;

    const fortuneRanks = Array.from({ length: actualCount }, (_, i) => i + 1);
    shuffleArray(fortuneRanks);

    state.racers = selectedConfigs.map((cfg, idx) => {
      const defaultGif = cfg.gifPaths?.[0] || '';
      const cachedUrl = loadedAssetCache[cfg.id];
      const assignedRank = fortuneRanks[idx];
      const rankPool = FORTUNE_VARIATIONS[assignedRank] || FORTUNE_VARIATIONS[3];

      const isOshi = cfg.id === state.selectedOshiId;
      const condition = isOshi
        ? resolveOshiCondition(cfg.id)
        : cloneCondition(pickFakeCondition());

      const conditionMods = condition.mods || {
        speedFactor: 1.0,
        boostBonus: 0,
        hazardResist: 0
      };
      const rawBaseSpeed = 76 + Math.random() * 10;

      const racerObj = {
        ...cfg,
        spriteSrc: cachedUrl || defaultGif,
        assignedFortuneRank: assignedRank,
        assignedFortunePreviewTitle: pickRandomLine(rankPool?.titles, '吉'),
        fakeConditionBadge: condition.badge,
        fakeConditionClass: condition.badgeClass,
        fakeMotto: condition.motto,
        conditionMods,

        x: 10,
        lane: idx,
        speed: 0,
        baseSpeed: rawBaseSpeed * conditionMods.speedFactor,

        stateEffect: null,
        effectTimer: 0,
        shieldCharges: 0,
        elementMatchCooldown: 2.2 + Math.random() * 1.8,
        finished: false,
        finishRank: null,

        finishMotion: null,
        lightRingProgress: 0,
        lightRingDuration: 0.78,
        burstProgress: 0,
        burstDuration: 0.85,
        burstAngle: -Math.PI * 0.24,
        burstTriggered: false,

        pinballActive: false,
        pinballX: 0,
        pinballY: 0,
        pinballVx: 0,
        pinballVy: 0,
        pinballAngle: 0,
        pinballSpinSpeed: 0,
        pinballBounces: 0,

        domEl: null,
        imgEl: null,
        cardThumbEl: null,
        badgeEl: null,
        nameEl: null,
        condEl: null,
        minimapDot: null,

        _displayCache: {
          name: null,
          isOshi: null,
          showName: null,
          condText: null,
          condClass: null,
          status: null,
          badgeKey: null,
          imageClassKey: null
        }
      };

      if (!cachedUrl) {
        probeGitHubAssetGif(racerObj, 0, currentGeneration);
      }

      return racerObj;
    });

    const hasSelectedInConfig = ADMIN_TATA_CONFIG.some(
      cfg => cfg.id === state.selectedOshiId
    );
    if (!hasSelectedInConfig && !state.racers.some(r => r.id === state.selectedOshiId)) {
      state.selectedOshiId = state.racers[0]?.id || null;
    }

    generateTrackObjects();
    buildRacerDomElements();
    renderRacerCards();
    renderMinimapDots();

    if (typeof resetPositionsFn === 'function') {
      resetPositionsFn();
    } else {
      updateMinimap();
      syncRacerDomPositions();
    }
  }

  return {
    generateTrackObjects,
    buildRacerDomElements,
    syncRacerDomPositions,
    selectOshi,
    renderRacerCards,
    renderMinimapDots,
    updateMinimap,
    initRacers,
    isOshiLocked,
    setOshiLocked
  };
}
