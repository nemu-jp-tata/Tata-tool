// omikuji-modal.js

import { FORTUNE_VARIATIONS, pickRandomLine } from './fortune-data.js';
import { renderEmojiInto, showToast } from './ui-helpers.js';

const STREAK_STORAGE_KEY = 'monsaba_omikuji_streak_v1';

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

  function evaluateWinForStreak(resultData) {
    if (!resultData) return false;
    if (state.ruleMode === 'oshi') {
      const oshiRacer = state.racers.find(r => r.id === state.selectedOshiId);
      const rank = oshiRacer?.finishRank ?? resultData.targetRank;
      return rank === 1;
    }
    return resultData.targetRank === 1;
  }

  function recordStreakFromResult(resultData) {
    const won = evaluateWinForStreak(resultData);
    const prevBest = state.streak.best;

    if (won) {
      state.streak.current += 1;
      if (state.streak.current > state.streak.best) {
        state.streak.best = state.streak.current;
      }
    } else {
      state.streak.current = 0;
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

  function syncModalStreakBanner() {
    const banner = document.getElementById('modalStreakBanner');
    if (!banner) return;

    const { current, best } = state.streak;
    const newBestTag = lastStreakOutcome.isNewBest ? ' ★自己ベスト更新！' : '';
    const statusText = lastStreakOutcome.won
      ? `🔥 ${current}連勝中！（最高 ${best}連勝${newBestTag}）`
      : current > 0
        ? `🔥 ${current}連勝中！（最高 ${best}連勝）`
        : `連勝リセット（最高 ${best}連勝）`;

    banner.textContent = statusText;
  }

  function buildResultData() {
    const sortedByRank = [...state.finishOrder].sort(
      (a, b) => (a.finishRank || 99) - (b.finishRank || 99)
    );

    const oshiRacer =
      state.racers.find(r => r.id === state.selectedOshiId) ||
      sortedByRank[0];

    let targetRacer = oshiRacer;
    let triggerReason = '';

    if (state.ruleMode === 'first') {
      targetRacer = sortedByRank[0] || oshiRacer;
      triggerReason = `1位タタ「${targetRacer?.name || ''}」の神託が降りた！`;
    } else {
      const rank = oshiRacer?.finishRank || 1;
      triggerReason = `推しタタ「${oshiRacer?.name || ''}」が ${rank}位 でゴール！`;
    }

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

  async function shareCurrentResult() {
    const data = state.lastResultData;
    if (!data) return;

    const streakPart =
      state.streak.current > 0
        ? `🔥 ${state.streak.current}連勝中（最高${state.streak.best}連勝）\n`
        : `最高${state.streak.best}連勝\n`;

    const text = [
      '🎍 モンスターサバイバル 新年タタおみくじ大レース 🎍',
      data.triggerReason,
      `運勢：${data.title}（${data.rarity}）`,
      streakPart.trim(),
      `ラッキー：${data.luckySkill} / ${data.luckyItem}`
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('おみくじ結果と連勝記録をコピーしました！');
    } catch {
      showToast('コピーに失敗しました。手動で選択してください。');
    }
  }

  return {
    openOmikujiResultModal,
    shareCurrentResult,
    getStreakState,
    resetStreak,
    recordStreakFromResult
  };
}
