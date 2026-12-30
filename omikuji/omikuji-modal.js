// omikuji-modal.js

import { getEmojiAssetUrl } from './emoji-assets.js';
import { FORTUNE_VARIATIONS, generateFortuneForRank, pickRandomLine } from './fortune-data.js';
import { copyResultImageOrDownload, prebuildOmikujiImageBlob } from './share-image.js';
import { renderEmojiInto, showToast } from './ui-helpers.js';

const STREAK_STORAGE_KEY = 'monsaba_omikuji_streak_v1';
const WIN_SNAPSHOT_STORAGE_KEY = 'monsaba_omikuji_last_win_share_v1';

const STREAK_CARD_DECO_CLASSES = [
  'ring-4',
  'ring-amber-300',
  'ring-orange-400',
  'ring-rose-400',
  'shadow-[0_0_28px_rgba(251,191,36,0.75)]',
  'shadow-[0_0_20px_rgba(251,146,60,0.55)]',
  'shadow-[0_0_14px_rgba(52,211,153,0.45)]'
];

const STREAK_BANNER_CLASSES = [
  'bg-amber-200',
  'bg-emerald-200',
  'bg-gradient-to-r',
  'from-amber-300',
  'via-orange-300',
  'to-rose-300',
  'from-yellow-200',
  'via-amber-300',
  'to-rose-400',
  'text-[#2c1810]'
];

const LUCKY_ITEM_VISUAL_RULES = [
  { keywords: ['門松'], asset: 'emoji_kadomatsu.webp', icon: '🎍' },
  { keywords: ['鏡餅', 'お餅', '餅'], asset: 'emoji_dango.webp', icon: '🍡' },
  { keywords: ['破魔矢', '弓', '矢'], asset: 'emoji_bow.webp', icon: '🏹' },
  { keywords: ['お守り', '御守', '守護'], asset: 'emoji_charm.webp', icon: '🧧' },
  { keywords: ['だるま', 'ダルマ'], asset: 'emoji_daruma.webp', icon: '🏮' },
  { keywords: ['招き猫', '猫'], asset: 'emoji_cat.webp', icon: '🐱' },
  { keywords: ['お年玉', 'ポチ袋', '小判', '金貨', 'ゴールド'], asset: 'emoji_coin.webp', icon: '🪙' },
  { keywords: ['獅子舞', '太鼓'], asset: 'emoji_taiko.webp', icon: '🥁' },
  { keywords: ['羽子板', 'コマ', '独楽'], asset: 'emoji_sparkles.webp', icon: '✨' },
  { keywords: ['扇子', '扇', '絵馬', '御朱印'], asset: 'emoji_scroll.webp', icon: '📜' },
  { keywords: ['宝船', '鳥居', '初日の出'], asset: 'emoji_torii.webp', icon: '⛩️' },
  { keywords: ['クラウン', '王冠', '冠'], asset: 'emoji_crown.webp', icon: '👑' }
];

const RANK_FALLBACK_ITEM_VISUALS = {
  1: { asset: 'emoji_crown.webp', icon: '👑' },
  2: { asset: 'emoji_sparkles.webp', icon: '✨' },
  3: { asset: 'emoji_coin.webp', icon: '🪙' },
  4: { asset: 'emoji_scroll.webp', icon: '📜' },
  5: { asset: 'emoji_dango.webp', icon: '🍡' },
  6: { asset: 'emoji_torii.webp', icon: '⛩️' }
};

function normalizePlayerName(raw) {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
}

function resolveLuckyItemVisual(itemName, rankKey = 1) {
  const name = String(itemName || '');
  for (const rule of LUCKY_ITEM_VISUAL_RULES) {
    if (rule.keywords.some(k => name.includes(k))) {
      return { asset: rule.asset, icon: rule.icon };
    }
  }
  return RANK_FALLBACK_ITEM_VISUALS[rankKey] || { asset: 'emoji_sparkles.webp', icon: '✨' };
}

function cleanPoemText(text) {
  let out = String(text || '').trim();
  while (
    (out.startsWith('「') && out.endsWith('」')) ||
    (out.startsWith('『') && out.endsWith('』'))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

function formatBadgeWithLargeEmoji(emoji, label) {
  return `<span class="text-lg sm:text-xl align-middle mr-1">${emoji}</span><span>${label}</span>`;
}

function resolveStreakTier(streakCount) {
  const count = Math.max(0, Math.floor(Number(streakCount) || 0));

  if (count >= 5) {
    return {
      key: 'legend',
      count,
      title: '伝説の開運神',
      emoji: '👑',
      label: `${count}連勝・伝説の開運神`,
      badgeText: `👑 ${count}連勝・伝説の開運神`,
      bannerClass:
        'bg-gradient-to-r from-yellow-200 via-amber-300 to-rose-400 text-[#2c1810]',
      cardDecoClasses: [
        'ring-4',
        'ring-rose-400',
        'shadow-[0_0_28px_rgba(251,191,36,0.75)]'
      ]
    };
  }

  if (count >= 3) {
    return {
      key: 'master',
      count,
      title: '破竹の開運マスター',
      emoji: '🔥',
      label: `${count}連勝・破竹の開運マスター`,
      badgeText: `🔥 ${count}連勝・破竹の開運マスター`,
      bannerClass:
        'bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 text-[#2c1810]',
      cardDecoClasses: [
        'ring-4',
        'ring-orange-400',
        'shadow-[0_0_20px_rgba(251,146,60,0.55)]'
      ]
    };
  }

  if (count >= 1) {
    return {
      key: 'starter',
      count,
      title: '幸先の良いスタート',
      emoji: '✨',
      label: `${count}連勝・幸先の良いスタート`,
      badgeText: `✨ ${count}連勝・幸先の良いスタート`,
      bannerClass: 'bg-emerald-200 text-[#2c1810]',
      cardDecoClasses: [
        'ring-4',
        'ring-amber-300',
        'shadow-[0_0_14px_rgba(52,211,153,0.45)]'
      ]
    };
  }

  return {
    key: 'reset',
    count: 0,
    title: '仕切り直しの参拝',
    emoji: '🎍',
    label: '仕切り直しの参拝',
    badgeText: '🎍 仕切り直しの参拝',
    bannerClass: 'bg-amber-200 text-[#2c1810]',
    cardDecoClasses: []
  };
}

function loadStoredStreak() {
  try {
    const raw = window.localStorage?.getItem(STREAK_STORAGE_KEY);
    if (!raw) return { current: 0, best: 0 };
    const parsed = JSON.parse(raw);
    const current = Math.max(0, Math.floor(Number(parsed?.current) || 0));
    const best = Math.max(current, Math.floor(Number(parsed?.best) || 0));
    return { current, best };
  } catch {
    return { current: 0, best: 0 };
  }
}

function saveStoredStreak(streak) {
  try {
    window.localStorage?.setItem(
      STREAK_STORAGE_KEY,
      JSON.stringify({
        current: Math.max(0, Math.floor(Number(streak?.current) || 0)),
        best: Math.max(0, Math.floor(Number(streak?.best) || 0))
      })
    );
  } catch {
    // ストレージ制限時はメモリ上のSTATEのみで継続
  }
}

function serializeRacerMeta(racer) {
  if (!racer) return null;
  return {
    id: racer.id,
    name: racer.name,
    spriteSrc: racer.spriteSrc || '',
    flipX: !!racer.flipX,
    element: racer.element || '草',
    elementIcon: racer.elementIcon || '🌿',
    elementAsset: racer.elementAsset || 'emoji_grass.webp',
    skill: racer.skill || ''
  };
}

function loadStoredWinSnapshot() {
  try {
    const raw = window.localStorage?.getItem(WIN_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveStoredWinSnapshot(snapshot) {
  try {
    if (!snapshot) {
      window.localStorage?.removeItem(WIN_SNAPSHOT_STORAGE_KEY);
      return;
    }
    window.localStorage?.setItem(
      WIN_SNAPSHOT_STORAGE_KEY,
      JSON.stringify({
        data: {
          ...snapshot.data,
          targetRacer: serializeRacerMeta(snapshot.target || snapshot.data?.targetRacer)
        },
        target: serializeRacerMeta(snapshot.target),
        finishOrder: Array.isArray(snapshot.finishOrder)
          ? snapshot.finishOrder.slice(0, 6).map(r => ({
              id: r?.id,
              name: r?.name,
              finishRank: r?.finishRank
            }))
          : []
      })
    );
  } catch {
    // ストレージ制限時は無視
  }
}

export function createOmikujiModal(state, sound, hooks = {}) {
  const { onStreakUpdated, onStartNextRace } = hooks;

  if (!state.streak || typeof state.streak !== 'object') {
    state.streak = loadStoredStreak();
  } else {
    const stored = loadStoredStreak();
    state.streak.current = Math.max(
      0,
      Math.floor(Number(state.streak.current ?? stored.current) || 0)
    );
    state.streak.best = Math.max(
      state.streak.current,
      Math.floor(Number(state.streak.best ?? stored.best) || 0)
    );
  }

  if (!state.lastWinningShareSnapshot) {
    state.lastWinningShareSnapshot = loadStoredWinSnapshot();
  }

  let lastStreakOutcome = {
    won: false,
    isNewBest: false,
    current: state.streak.current,
    evaluatedStreak: state.streak.current,
    best: state.streak.best
  };
  let isSharing = false;

  function syncPlayerHeading(nameOverride = null) {
    const headingEl = document.getElementById('resultPlayerHeading');
    if (!headingEl) return;

    const cleanName = normalizePlayerName(
      nameOverride !== null ? nameOverride : state.playerName
    );
    headingEl.textContent = cleanName
      ? `${cleanName}さんの2027年の運勢`
      : '2027年の運勢';
  }

  function emitStreakUpdate() {
    saveStoredStreak(state.streak);
    if (typeof onStreakUpdated === 'function') {
      onStreakUpdated({ ...state.streak }, { ...lastStreakOutcome });
    }
  }

  function getStreakState() {
    return {
      current: state.streak.current,
      best: state.streak.best
    };
  }

  function isStreakActive() {
    return (state.streak?.current || 0) > 0;
  }

  function resetStreak() {
    state.streak = { current: 0, best: 0 };
    state.oshiChallengeCondition = null;
    state.lastWinningShareSnapshot = null;
    saveStoredWinSnapshot(null);
    lastStreakOutcome = {
      won: false,
      isNewBest: false,
      current: 0,
      evaluatedStreak: 0,
      best: 0
    };
    emitStreakUpdate();
    syncModalStreakBanner();
    return getStreakState();
  }

  function evaluateWinForStreak() {
    const oshiRacer = state.racers.find(r => r.id === state.selectedOshiId);
    return oshiRacer?.finishRank === 1;
  }

  function recordStreakFromResult(resultData) {
    const won = evaluateWinForStreak();
    const prevBest = state.streak.best;
    const prevCurrent = Math.max(0, Math.floor(Number(state.streak.current) || 0));
    let evaluatedStreak = prevCurrent;

    if (won) {
      state.streak.current = prevCurrent + 1;
      evaluatedStreak = state.streak.current;
      if (state.streak.current > state.streak.best) {
        state.streak.best = state.streak.current;
      }
      if (resultData?.targetRacer) {
        state.oshiChallengeCondition = {
          racerId: resultData.targetRacer.id,
          badge: resultData.targetRacer.fakeConditionBadge,
          badgeClass: resultData.targetRacer.fakeConditionClass,
          motto: resultData.targetRacer.fakeMotto,
          mods: { ...(resultData.targetRacer.conditionMods || {}) }
        };
      }
    } else {
      evaluatedStreak = prevCurrent;
      state.streak.current = 0;
      state.oshiChallengeCondition = null;
    }

    lastStreakOutcome = {
      won,
      isNewBest: won && state.streak.current > prevBest,
      current: state.streak.current,
      evaluatedStreak,
      best: state.streak.best
    };

    emitStreakUpdate();
    syncModalStreakBanner(evaluatedStreak, won);
    return lastStreakOutcome;
  }

  function applyStreakCardDecoration(tier) {
    const cardWrap = document.querySelector('#omikujiModal .omikuji-card-wrap');
    if (!cardWrap) return;

    cardWrap.classList.remove(...STREAK_CARD_DECO_CLASSES);
    cardWrap.dataset.streakTier = tier.key;

    if (tier.cardDecoClasses.length > 0) {
      cardWrap.classList.add(...tier.cardDecoClasses);
    }
  }

  function setShareButtonLabel(label) {
    const shareBtn = document.getElementById('btnCopyShare');
    if (!shareBtn) return;

    const targetSpan =
      shareBtn.querySelector('[data-share-label]') ||
      shareBtn.querySelector('#btnCopyShareText') ||
      shareBtn.querySelector('span:last-child') ||
      null;

    if (targetSpan) {
      targetSpan.textContent = label;
    } else {
      shareBtn.textContent = label;
    }
  }

  function setShareButtonBusy(busy) {
    const shareBtn = document.getElementById('btnCopyShare');
    if (!shareBtn) return;

    shareBtn.disabled = Boolean(busy);
    shareBtn.setAttribute('aria-busy', busy ? 'true' : 'false');
    shareBtn.classList.toggle('opacity-70', Boolean(busy));
    shareBtn.classList.toggle('cursor-wait', Boolean(busy));

    if (busy) {
      setShareButtonLabel('画像を作成中...');
    } else {
      const { current } = state.streak;
      const wonFlag =
        typeof state.lastResultData?.won === 'boolean'
          ? state.lastResultData.won
          : lastStreakOutcome.won;
      const evaluatedCount = wonFlag
        ? current
        : Math.max(0, Math.floor(Number(state.lastResultData?.evaluatedStreak ?? lastStreakOutcome.evaluatedStreak ?? current) || 0));
      syncShareButtonLabel(evaluatedCount, wonFlag);
    }
  }

  function syncShareButtonLabel(evaluatedCount, wonFlag) {
    const shareBtn = document.getElementById('btnCopyShare');
    if (!shareBtn) return;

    const hasPrevWinSnapshot = !wonFlag && evaluatedCount > 0 && Boolean(state.lastWinningShareSnapshot);
    let label = '結果をコピーしてシェア';
    if (hasPrevWinSnapshot || (wonFlag && evaluatedCount > 0)) {
      label = `${evaluatedCount}連勝の結果をコピーしてシェア`;
    }

    setShareButtonLabel(label);
  }

  function syncModalStreakBanner(overrideEvaluatedStreak = null, overrideWon = null) {
    const { current, best } = state.streak;
    const wonFlag =
      typeof overrideWon === 'boolean'
        ? overrideWon
        : (typeof state.lastResultData?.won === 'boolean'
          ? state.lastResultData.won
          : lastStreakOutcome.won);

    const evaluatedCount =
      typeof overrideEvaluatedStreak === 'number'
        ? Math.max(0, Math.floor(overrideEvaluatedStreak))
        : (wonFlag
          ? current
          : Math.max(0, Math.floor(Number(state.lastResultData?.evaluatedStreak ?? lastStreakOutcome.evaluatedStreak ?? current) || 0)));

    const tier = resolveStreakTier(evaluatedCount);

    applyStreakCardDecoration(tier);
    if (!isSharing) {
      syncShareButtonLabel(evaluatedCount, wonFlag);
    }

    const titleBadge = document.getElementById('modalStreakTitleBadge');
    if (titleBadge) {
      titleBadge.className =
        'inline-block bg-gradient-to-b from-amber-200 to-amber-400 border-2 border-[#2c1810] shadow-[0_2px_0_#2c1810] rounded-full px-4 py-1 font-pop-title text-xs sm:text-sm text-rose-700 tracking-wider';
      titleBadge.innerHTML = formatBadgeWithLargeEmoji(tier.emoji, tier.label);
    }

    const raceAgainTextEl = document.getElementById('btnRaceAgainText');
    if (raceAgainTextEl) {
      raceAgainTextEl.innerHTML =
        current > 0
          ? `<span class="text-lg align-middle mr-0.5">🔥</span>${current}連勝のまま次へ！`
          : 'もう一回レースする';
    }

    const banner = document.getElementById('modalStreakBanner');
    if (!banner) return;

    banner.classList.remove(...STREAK_BANNER_CLASSES);
    banner.classList.add(...tier.bannerClass.split(' '));
    banner.classList.add('shadow-[0_3px_0_#2c1810]');

    const newBestTag = lastStreakOutcome.isNewBest ? ' ★自己ベスト更新！' : '';

    let guideText = '連勝チャレンジ開始！次のレースから推しタタの調子も再抽選されます。';
    if (wonFlag) {
      guideText =
        '連勝中は運勢シャッフル不可！ボタンからそのまま次のレースがスタートします。';
    } else if (evaluatedCount > 0 && state.lastWinningShareSnapshot) {
      guideText = `今回は惜敗でしたが、シェアボタンから直前の「${evaluatedCount}連勝（1位）」結果をコピーしてシェアできます！（最高 ${best}連勝）`;
    } else if (best > 0) {
      guideText = `今回の連勝は途切れましたが、達成記録（最高 ${best}連勝）を刻みました！`;
    }

    const summaryLine =
      evaluatedCount > 0
        ? `<div class="font-pop-title text-lg sm:text-2xl text-[#2c1810] tracking-wider leading-tight">${formatBadgeWithLargeEmoji(tier.emoji, tier.label)}</div>` +
          `<div class="text-[11px] sm:text-xs font-extrabold text-[#2c1810] mt-0.5">（最高 ${best}連勝${newBestTag}）</div>`
        : `<div class="font-pop-title text-sm sm:text-base text-[#2c1810] tracking-wide">${formatBadgeWithLargeEmoji(tier.emoji, tier.label)}（最高 ${best}連勝）</div>`;

    banner.innerHTML =
      summaryLine +
      `<div class="text-[11px] font-bold mt-1 opacity-95">${guideText}</div>`;
  }

  function buildResultData() {
    const sortedByRank = [...state.finishOrder].sort(
      (a, b) => (a.finishRank || 99) - (b.finishRank || 99)
    );

    const targetRacer =
      state.racers.find(r => r.id === state.selectedOshiId) ||
      sortedByRank[0];

    const rank = targetRacer?.finishRank || 1;
    const playerName = normalizePlayerName(state.playerName);
    const triggerReason = `推しタタ「${targetRacer?.name || ''}」が ${rank}位 でゴール！`;

    const rankKey = Math.min(
      6,
      Math.max(1, targetRacer?.finishRank || targetRacer?.assignedFortuneRank || 1)
    );
    const pool = FORTUNE_VARIATIONS[rankKey] || FORTUNE_VARIATIONS[3];
    const generated = generateFortuneForRank(rankKey);

    const luckyItem = generated.itemName || '黄金の開運門松';
    const itemVisual = generated.itemAsset
      ? { asset: generated.itemAsset, icon: generated.itemIcon || '✨' }
      : resolveLuckyItemVisual(luckyItem, rankKey);
    const poem = cleanPoemText(pickRandomLine(pool.poems, '今年も良き一年になりますように！'));

    return {
      playerName,
      targetRacer,
      targetRank: rankKey,
      triggerReason,
      rarity: generated.rarity || '✦ 開運おみくじ ✦',
      title: generated.title || targetRacer?.assignedFortunePreviewTitle || '吉',
      poem,
      luckySkill: `${targetRacer?.element || '草'}属性 / ${targetRacer?.skill || ''}`,
      luckyItem,
      luckyItemAsset: itemVisual.asset,
      luckyItemIcon: itemVisual.icon,
      zombieRush: generated.zombieRush || 'ゾンビラッシュも軽々突破！',
      money: generated.money || 'お年玉・臨時収入の予感！',
      work: generated.work || 'コツコツ積み重ねて大吉！',
      love: generated.love || '素敵なご縁に恵まれる予感！',
      won: false,
      streak: state.streak.current,
      evaluatedStreak: state.streak.current,
      bestStreak: state.streak.best,
      rankings: sortedByRank.map(r => ({
        id: r.id,
        name: r.name,
        rank: r.finishRank
      }))
    };
  }

  function buildImagePayload(data, target, overrideStreakCount = null, isStreakRecord = false) {
    const evaluatedStreak = Math.max(
      0,
      Math.floor(
        Number(
          overrideStreakCount !== null
            ? overrideStreakCount
            : (data?.evaluatedStreak ?? data?.streak ?? state.streak.current)
        ) || 0
      )
    );
    const bestStreak = Math.max(
      evaluatedStreak,
      Math.floor(Number(data?.bestStreak ?? state.streak.best) || 0)
    );
    const playerName = normalizePlayerName(data?.playerName ?? state.playerName);
    const headingText = playerName ? `${playerName}さんの2027年の運勢` : '2027年の運勢';

    const racerName = target?.name || data?.targetRacer?.name || 'タタ';
    const element = target?.element || data?.targetRacer?.element || '草';
    const elementIcon = target?.elementIcon || data?.targetRacer?.elementIcon || '🌿';
    const elementAsset = target?.elementAsset || data?.targetRacer?.elementAsset || 'emoji_grass.webp';
    const skill = target?.skill || data?.targetRacer?.skill || '';
    const spriteSrc = target?.spriteSrc || data?.targetRacer?.spriteSrc || '';
    const flipX = Boolean(target?.flipX ?? data?.targetRacer?.flipX);

    const triggerText = isStreakRecord && evaluatedStreak > 0
      ? `推しタタ「${racerName}」が ${evaluatedStreak}連勝（1位）を達成！`
      : data.triggerReason;

    return {
      playerName,
      headingText,
      racerName,
      spriteSrc,
      flipX,
      triggerText,
      poemBody: cleanPoemText(data.poem),
      element,
      elementIcon,
      elementAsset,
      skill,
      streak: evaluatedStreak,
      evaluatedStreak,
      bestStreak,
      isStreakRecord,
      fortune: {
        rarity: data.rarity,
        title: data.title,
        poem: cleanPoemText(data.poem),
        itemName: data.luckyItem,
        itemIcon: data.luckyItemIcon || '✨',
        itemAsset: data.luckyItemAsset || 'emoji_sparkles.webp',
        zombieRush: data.zombieRush,
        money: data.money,
        work: data.work,
        love: data.love
      }
    };
  }

  function openOmikujiResultModal() {
    const resultData = buildResultData();
    state.lastResultData = resultData;

    syncPlayerHeading(resultData.playerName);

    const outcome = recordStreakFromResult(resultData);
    resultData.won = outcome.won;
    resultData.streak = state.streak.current;
    resultData.evaluatedStreak = outcome.evaluatedStreak;
    resultData.bestStreak = state.streak.best;

    if (outcome.won) {
      const snapshot = {
        data: { ...resultData },
        target: resultData.targetRacer,
        finishOrder: [...state.finishOrder]
      };
      state.lastWinningShareSnapshot = snapshot;
      saveStoredWinSnapshot(snapshot);
    }

    syncModalStreakBanner(outcome.evaluatedStreak, outcome.won);

    const modalEl = document.getElementById('omikujiModal');
    if (!modalEl) return;

    const target = resultData.targetRacer;

    const rarityEl = document.getElementById('resultRarityBadge');
    const gifEl = document.getElementById('resultTataGif');
    const reasonEl = document.getElementById('resultTriggerReason');
    const titleEl = document.getElementById('resultFortuneTitle');
    const poemEl = document.getElementById('resultPoem');
    const elemIconEl = document.getElementById('resultElementIcon');
    const itemIconEl = document.getElementById('resultItemIcon');
    const skillEl = document.getElementById('resultLuckySkill');
    const itemEl = document.getElementById('resultLuckyItem');
    const zombieEl = document.getElementById('resultZombieRush');
    const moneyEl = document.getElementById('resultMoney');
    const workEl = document.getElementById('resultWork');
    const loveEl = document.getElementById('resultLove');
    const rankListEl = document.getElementById('resultRankingList');

    if (rarityEl) rarityEl.textContent = resultData.rarity;
    if (gifEl) {
      gifEl.src = target?.spriteSrc || '';
      gifEl.alt = target?.name || '当選タタ';
    }
    if (reasonEl) reasonEl.textContent = resultData.triggerReason;
    if (titleEl) titleEl.textContent = resultData.title;
    if (poemEl) {
      const cleanPoem = cleanPoemText(resultData.poem);
      poemEl.className =
        'bg-purple-50 border-2 border-[#2c1810] shadow-[2px_2px_0_#2c1810] rounded-2xl p-3 mb-3 text-center';
      poemEl.innerHTML =
        `<div class="inline-flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-purple-700 mb-0.5">` +
        `<img src="${getEmojiAssetUrl('crazyDoctor')}" alt="🧪" decoding="async" class="w-8 h-8 rounded-full object-cover border border-purple-500 bg-purple-100 shrink-0">` +
        `<span>クレイジー博士のポエム</span>` +
        `</div>` +
        `<p class="font-extrabold text-sm sm:text-base text-purple-950">${cleanPoem}</p>`;
    }

    if (elemIconEl) {
      renderEmojiInto(
        elemIconEl,
        target?.elementAsset || 'emoji_grass.webp',
        target?.elementIcon || '🌿',
        'w-9 h-9'
      );
    }
    if (itemIconEl) {
      renderEmojiInto(
        itemIconEl,
        resultData.luckyItemAsset || 'emoji_sparkles.webp',
        resultData.luckyItemIcon || '✨',
        'w-9 h-9'
      );
    }

    if (skillEl) skillEl.textContent = resultData.luckySkill;
    if (itemEl) itemEl.textContent = resultData.luckyItem;
    if (zombieEl) zombieEl.textContent = resultData.zombieRush;
    if (moneyEl) moneyEl.textContent = resultData.money;
    if (workEl) workEl.textContent = resultData.work;
    if (loveEl) loveEl.textContent = resultData.love;

    if (rankListEl) {
      rankListEl.replaceChildren();
      resultData.rankings.forEach(item => {
        const chip = document.createElement('span');
        chip.className =
          item.rank === 1
            ? 'bg-amber-400 text-[#2c1810] border border-[#2c1810] px-2 py-0.5 rounded-full'
            : 'bg-white text-[#2c1810] border border-[#2c1810]/60 px-2 py-0.5 rounded-full';
        chip.textContent = `${item.rank}位: ${item.name}`;
        rankListEl.appendChild(chip);
      });
    }

    const showLastBtn = document.getElementById('btnShowLastResult');
    if (showLastBtn) showLastBtn.classList.remove('hidden');

    modalEl.scrollTop = 0;
    modalEl.classList.remove('hidden');
    modalEl.classList.add('flex');

    const useWinningSnapshot =
      !outcome.won &&
      outcome.evaluatedStreak > 0 &&
      state.lastWinningShareSnapshot;

    if (useWinningSnapshot) {
      const snap = state.lastWinningShareSnapshot;
      const snapData = {
        ...snap.data,
        playerName: normalizePlayerName(state.playerName || snap.data?.playerName)
      };
      prebuildOmikujiImageBlob(
        buildImagePayload(snapData, snap.target, outcome.evaluatedStreak, true),
        snap.finishOrder,
        snap.target?.spriteSrc || snap.data?.targetRacer?.spriteSrc || ''
      );
    } else {
      prebuildOmikujiImageBlob(
        buildImagePayload(resultData, target, outcome.evaluatedStreak, false),
        state.finishOrder,
        target?.spriteSrc || ''
      );
    }

    if (sound && typeof sound.playFanfare === 'function') {
      sound.playFanfare();
    }
  }

  function startNextRaceFromModal() {
    if (typeof onStartNextRace === 'function') {
      onStartNextRace();
    }
  }

  async function shareCurrentResult() {
    const data = state.lastResultData;
    if (!data || isSharing) return;

    isSharing = true;
    setShareButtonBusy(true);
    try {
      const evaluatedStreak = Math.max(
        0,
        Math.floor(Number(data?.evaluatedStreak ?? lastStreakOutcome.evaluatedStreak ?? 0) || 0)
      );
      const useWinningSnapshot =
        !data.won &&
        evaluatedStreak > 0 &&
        state.lastWinningShareSnapshot;

      if (useWinningSnapshot) {
        const snap = state.lastWinningShareSnapshot;
        const snapData = {
          ...snap.data,
          playerName: normalizePlayerName(state.playerName || snap.data?.playerName)
        };
        await copyResultImageOrDownload(
          buildImagePayload(snapData, snap.target, evaluatedStreak, true),
          snap.finishOrder,
          snap.target?.spriteSrc || snap.data?.targetRacer?.spriteSrc || ''
        );
      } else {
        const target =
          data.targetRacer || state.racers.find(r => r.id === state.selectedOshiId);
        const currentData = {
          ...data,
          playerName: normalizePlayerName(state.playerName || data?.playerName)
        };
        await copyResultImageOrDownload(
          buildImagePayload(currentData, target, evaluatedStreak, false),
          state.finishOrder,
          target?.spriteSrc || ''
        );
      }
    } catch {
      showToast('結果画像のコピーに失敗しました。');
    } finally {
      isSharing = false;
      setShareButtonBusy(false);
    }
  }

  syncPlayerHeading();
  syncModalStreakBanner();

  return {
    openOmikujiResultModal,
    startNextRaceFromModal,
    shareCurrentResult,
    getStreakState,
    isStreakActive,
    resetStreak,
    recordStreakFromResult,
    resolveStreakTier
  };
}
