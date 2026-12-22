// omikuji-modal.js

import { FORTUNE_VARIATIONS, pickRandomLine } from './fortune-data.js';
import { downloadOmikujiImage } from './share-image.js';
import { renderEmojiInto, showToast } from './ui-helpers.js';

const STREAK_STORAGE_KEY = 'monsaba_omikuji_streak_v1';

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

function resolveStreakTier(current) {
  const count = Math.max(0, Math.floor(Number(current) || 0));

  if (count >= 5) {
    return {
      key: 'legend',
      title: '伝説の開運神',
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
      title: '破竹の開運マスター',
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
      title: '幸先の良いスタート',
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
    title: '仕切り直しの参拝',
    badgeText: '🎍 連勝リセット・仕切り直しの参拝',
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

export function createOmikujiModal(state, sound, hooks = {}) {
  const { onStreakUpdated } = hooks;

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

  let lastStreakOutcome = {
    won: false,
    isNewBest: false,
    current: state.streak.current,
    best: state.streak.best
  };
  let isSharing = false;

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

  function resetStreak() {
    state.streak = { current: 0, best: 0 };
    state.oshiChallengeCondition = null;
    lastStreakOutcome = {
      won: false,
      isNewBest: false,
      current: 0,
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

    if (won) {
      state.streak.current += 1;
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
      state.streak.current = 0;
      state.oshiChallengeCondition = null;
    }

    lastStreakOutcome = {
      won,
      isNewBest: won && state.streak.current > prevBest,
      current: state.streak.current,
      best: state.streak.best
    };

    emitStreakUpdate();
    syncModalStreakBanner();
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

  function syncModalStreakBanner() {
    const { current, best } = state.streak;
    const tier = resolveStreakTier(current);

    applyStreakCardDecoration(tier);

    const titleBadge = document.getElementById('modalStreakTitleBadge');
    if (titleBadge) {
      titleBadge.textContent = tier.badgeText;
    }

    const banner = document.getElementById('modalStreakBanner');
    if (!banner) return;

    banner.classList.remove(...STREAK_BANNER_CLASSES);
    banner.classList.add(...tier.bannerClass.split(' '));

    const newBestTag = lastStreakOutcome.isNewBest ? ' ★自己ベスト更新！' : '';
    const guideText = lastStreakOutcome.won
      ? '次のレースも1位で連勝継続！推しタタの調子は固定のまま、対戦相手と調子が入れ替わります。'
      : '連勝チャレンジ終了！次のレースから推しタタの調子も再抽選されます。';

    const summaryLine =
      current > 0
        ? `${tier.badgeText}（最高 ${best}連勝${newBestTag}）`
        : `${tier.badgeText}（最高 ${best}連勝）`;

    banner.innerHTML =
      `<div>${summaryLine}</div>` +
      `<div class="text-[11px] font-bold mt-0.5 opacity-90">${guideText}</div>`;
  }

  function buildResultData() {
    const sortedByRank = [...state.finishOrder].sort(
      (a, b) => (a.finishRank || 99) - (b.finishRank || 99)
    );

    const targetRacer =
      state.racers.find(r => r.id === state.selectedOshiId) ||
      sortedByRank[0];

    const rank = targetRacer?.finishRank || 1;
    const triggerReason = `推しタタ「${targetRacer?.name || ''}」が ${rank}位 でゴール！`;

    const rankKey = Math.min(
      6,
      Math.max(1, targetRacer?.finishRank || targetRacer?.assignedFortuneRank || 1)
    );
    const pool = FORTUNE_VARIATIONS[rankKey] || FORTUNE_VARIATIONS[3];

    return {
      targetRacer,
      targetRank: rankKey,
      triggerReason,
      rarity: pool.rarity || '✦ 開運おみくじ ✦',
      title: targetRacer?.assignedFortunePreviewTitle || pickRandomLine(pool.titles, '吉'),
      poem: pickRandomLine(pool.poems, '今年も良き一年になりますように！'),
      luckySkill: `${targetRacer?.element || '草'}属性 / ${targetRacer?.skill || ''}`,
      luckyItem: pickRandomLine(pool.luckyItems, '黄金の開運門松'),
      zombieRush: pickRandomLine(pool.zombieRush, 'ゾンビラッシュも軽々突破！'),
      money: pickRandomLine(pool.money, 'お年玉・臨時収入の予感！'),
      work: pickRandomLine(pool.work, 'コツコツ積み重ねて大吉！'),
      love: pickRandomLine(pool.love, '素敵なご縁に恵まれる予感！'),
      streak: state.streak.current,
      bestStreak: state.streak.best,
      rankings: sortedByRank.map(r => ({
        id: r.id,
        name: r.name,
        rank: r.finishRank
      }))
    };
  }

  function openOmikujiResultModal() {
    const resultData = buildResultData();
    state.lastResultData = resultData;

    recordStreakFromResult(resultData);
    resultData.streak = state.streak.current;
    resultData.bestStreak = state.streak.best;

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
      poemEl.innerHTML = `<p class="font-extrabold text-sm sm:text-base text-[#2c1810]">「${resultData.poem}」</p>`;
    }

    if (elemIconEl) {
      renderEmojiInto(
        elemIconEl,
        target?.elementAsset || 'emoji_grass.webp',
        target?.elementIcon || '🌿',
        'w-7 h-7'
      );
    }
    if (itemIconEl) {
      renderEmojiInto(itemIconEl, 'emoji_kadomatsu.webp', '🎍', 'w-7 h-7');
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

    if (sound && typeof sound.playFanfare === 'function') {
      sound.playFanfare();
    }
  }

  function buildImagePayload(data, target) {
    return {
      racerName: target?.name || 'タタ',
      spriteSrc: target?.spriteSrc || '',
      flipX: !!target?.flipX,
      triggerText: data.triggerReason,
      poemBody: data.poem,
      element: target?.element || '草',
      elementIcon: target?.elementIcon || '🌿',
      elementAsset: target?.elementAsset || 'emoji_grass.webp',
      skill: target?.skill || '',
      streak: state.streak.current,
      bestStreak: state.streak.best,
      fortune: {
        rarity: data.rarity,
        title: data.title,
        poem: data.poem,
        itemName: data.luckyItem,
        itemIcon: '🎍',
        itemAsset: 'emoji_kadomatsu.webp',
        zombieRush: data.zombieRush,
        money: data.money,
        work: data.work,
        love: data.love
      }
    };
  }

  async function shareCurrentResult() {
    const data = state.lastResultData;
    if (!data || isSharing) return;

    isSharing = true;
    try {
      const tier = resolveStreakTier(state.streak.current);
      const streakPart = `${tier.badgeText}（最高${state.streak.best}連勝）`;

      const text = [
        '🎍 モンスターサバイバル 新年タタおみくじ大レース 🎍',
        data.triggerReason,
        `運勢：${data.title}（${data.rarity}）`,
        streakPart,
        `ラッキー：${data.luckySkill} / ${data.luckyItem}`
      ].join('\n');

      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }

      const target =
        data.targetRacer || state.racers.find(r => r.id === state.selectedOshiId);
      const downloaded = await downloadOmikujiImage(
        buildImagePayload(data, target),
        state.finishOrder,
        target?.spriteSrc || ''
      );

      if (copied && downloaded) {
        showToast('結果をコピーし、シェア用画像をダウンロードしました！');
      } else if (downloaded) {
        showToast('コピーは失敗しましたが、シェア用画像をダウンロードしました！');
      } else if (copied) {
        showToast('結果をコピーしました（画像ダウンロードは失敗しました）');
      } else {
        showToast('コピーと画像ダウンロードに失敗しました。');
      }
    } finally {
      isSharing = false;
    }
  }

  syncModalStreakBanner();

  return {
    openOmikujiResultModal,
    shareCurrentResult,
    getStreakState,
    resetStreak,
    recordStreakFromResult,
    resolveStreakTier
  };
}
