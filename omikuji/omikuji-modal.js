import { generateFortuneForRank } from './fortune-data.js';
import { renderEmojiInto } from './ui-helpers.js';
import { copyResultImageOrDownload } from './share-image.js';

function cleanPoemText(text) {
  return String(text || '')
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .replace(/^[（(]|[）)]$/g, '')
    .trim();
}

function getValidRank(rank, fallback = 1) {
  const value = Number(rank);

  return Number.isInteger(value) && value > 0
    ? value
    : fallback;
}

function setText(id, value) {
  const el = document.getElementById(id);

  if (el) {
    el.textContent = String(value ?? '');
  }

  return el;
}

function applyPopClasses(el, classesToAdd = [], classesToRemove = []) {
  if (!el) return;

  classesToRemove.forEach(cls => el.classList.remove(cls));
  classesToAdd.forEach(cls => el.classList.add(cls));
}

function showModalElement(modal) {
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function applyPopModalTheme(fortuneTitle = '') {
  const modal = document.getElementById('omikujiModal');
  if (modal) {
    applyPopClasses(modal, ['backdrop-blur-[2px]']);
    const panel = modal.querySelector('[data-omikuji-panel], .modal-panel, .modal-card');
    if (panel) {
      applyPopClasses(
        panel,
        [
          'bg-[#fffdf7]',
          'border-[4px]',
          'border-[#2c1810]',
          'rounded-3xl',
          'shadow-[8px_8px_0_#2c1810]'
        ],
        ['rounded-xl', 'border', 'shadow-xl']
      );
    }
  }

  const rarityBadge = document.getElementById('resultRarityBadge');
  if (rarityBadge) {
    applyPopClasses(
      rarityBadge,
      [
        'bg-[#facc15]',
        'text-[#2c1810]',
        'border-[3px]',
        'border-[#2c1810]',
        'rounded-full',
        'font-black',
        'shadow-[3px_3px_0_#2c1810]'
      ],
      ['bg-amber-100', 'text-amber-900', 'border']
    );
  }

  const titleEl = document.getElementById('resultFortuneTitle');
  if (titleEl) {
    const t = String(fortuneTitle || '');
    let colorClass = 'text-[#e11d48]';

    if (t.includes('超大吉') || t.includes('極大吉') || t.includes('SSR')) {
      colorClass = 'text-[#ea580c]';
    } else if (t.includes('末吉') || t.includes('小吉')) {
      colorClass = 'text-[#0284c7]';
    } else if (t.includes('凶')) {
      colorClass = 'text-[#334155]';
    }

    applyPopClasses(
      titleEl,
      ['font-black', colorClass, 'drop-shadow-[2px_2px_0_#2c1810]'],
      ['text-transparent', 'bg-clip-text', 'bg-gradient-to-b']
    );
  }

  const cardIds = [
    'resultMainCard',
    'resultPoem',
    'resultLuckyCard',
    'resultItemCard'
  ];

  cardIds.forEach((id, idx) => {
    const card = document.getElementById(id);
    if (!card) return;

    const fills = [
      'bg-white',
      'bg-[#fff7ed]',
      'bg-[#fef9c3]',
      'bg-gradient-to-r from-[#fbcfe8] via-[#fef08a] to-[#bae6fd]'
    ];

    applyPopClasses(
      card,
      [
        fills[idx] || 'bg-white',
        'border-[3px]',
        'border-[#2c1810]',
        'rounded-2xl',
        'shadow-[4px_4px_0_#2c1810]'
      ],
      ['border', 'shadow-sm']
    );
  });
}

export function createOmikujiModal(state, sound) {
  function openOmikujiResultModal() {
    const modal = document.getElementById('omikujiModal');

    try {
      const finishOrder = Array.isArray(state.finishOrder)
        ? state.finishOrder
        : [];

      const racers = Array.isArray(state.racers)
        ? state.racers
        : [];

      let targetRacer = finishOrder[0] || racers[0];

      if (state.ruleMode === 'oshi') {
        const selectedRacer = racers.find(
          r => r && r.id === state.selectedOshiId
        );

        if (selectedRacer) {
          targetRacer = selectedRacer;
        }
      }

      if (!targetRacer) {
        console.warn('おみくじ結果を表示できません。対象タタが見つかりません。');
        showModalElement(modal);
        return;
      }

      const finishIndex = finishOrder.findIndex(
        r => r && r.id === targetRacer.id
      );

      const fallbackRank = finishIndex >= 0
        ? finishIndex + 1
        : 1;

      const rank = getValidRank(
        targetRacer.finishRank,
        fallbackRank
      );

      let fortune;

      if (state.ruleMode === 'oshi') {
        fortune = generateFortuneForRank(rank);
      } else {
        const assignedRank = getValidRank(
          targetRacer.assignedFortuneRank,
          1
        );

        fortune = generateFortuneForRank(assignedRank);
      }

      if (!fortune || typeof fortune !== 'object') {
        console.warn('運勢データを取得できませんでした。');
        showModalElement(modal);
        return;
      }

      fortune = { ...fortune };

      if (state.ruleMode !== 'oshi') {
        fortune.title =
          targetRacer.assignedFortunePreviewTitle ||
          fortune.title;
      }

      const racerName = String(targetRacer.name || '名無しのタタ');

      const triggerText = state.ruleMode === 'oshi'
        ? `推しタタ「${racerName}」が ${rank}位 でゴール！`
        : `1位ゴール「${racerName}」が運んできた御神籤！`;

      const poemBody = cleanPoemText(fortune.poem);
      const fullPoem = `クレイジー博士のポエム\n${poemBody}`;

      state.lastResultData = {
        racerName,
        rank,
        fortune,
        poemBody,
        fullPoem,
        triggerText,
        elementIcon: targetRacer.elementIcon || '',
        elementAsset: targetRacer.elementAsset || '',
        element: targetRacer.element || '',
        skill: targetRacer.skill || '',
        spriteSrc: targetRacer.spriteSrc || '',
        removeBlackBg: !!targetRacer.removeBlackBg,
        flipX: !!targetRacer.flipX
      };

      try {
        sound?.playFanfare?.();
      } catch (err) {
        console.warn('ファンファーレを再生できませんでした。', err);
      }

      const resImg = document.getElementById('resultTataGif');

      if (resImg) {
        if (targetRacer.spriteSrc) {
          resImg.src = targetRacer.spriteSrc;
        } else {
          resImg.removeAttribute('src');
        }

        resImg.classList.toggle(
          'blend-remove-black',
          !!targetRacer.removeBlackBg
        );

        resImg.style.transform = targetRacer.flipX
          ? 'scaleX(-1)'
          : 'scaleX(1)';
      }

      setText('resultRarityBadge', fortune.rarity ? `✦ ${fortune.rarity} ✦` : '');
      setText('resultTriggerReason', triggerText);
      setText('resultFortuneTitle', fortune.title);

      const poemEl = document.getElementById('resultPoem');

      if (poemEl) {
        poemEl.replaceChildren();

        const labelDiv = document.createElement('div');
        labelDiv.className = 'text-xs font-black text-[#f43f5e] tracking-wide mb-1';
        labelDiv.textContent = '★ クレイジー博士のポエム ★';

        const bodyDiv = document.createElement('div');
        bodyDiv.className = 'font-extrabold text-[#2c1810]';
        bodyDiv.textContent = poemBody;

        poemEl.appendChild(labelDiv);
        poemEl.appendChild(bodyDiv);
      }

      renderEmojiInto(
        document.getElementById('resultElementIcon'),
        targetRacer.elementAsset,
        targetRacer.elementIcon || '✨',
        'w-9 h-9 object-contain'
      );

      setText(
        'resultLuckySkill',
        `${targetRacer.element || ''}属性 / ${targetRacer.skill || ''}`
      );

      renderEmojiInto(
        document.getElementById('resultItemIcon'),
        fortune.itemAsset,
        fortune.itemIcon || '🎁',
        'w-9 h-9 object-contain'
      );

      setText('resultLuckyItem', fortune.itemName);
      setText('resultZombieRush', fortune.zombieRush);
      setText('resultMoney', fortune.money);
      setText('resultWork', fortune.work);
      setText('resultLove', fortune.love);

      const rankListEl = document.getElementById('resultRankingList');

      if (rankListEl) {
        rankListEl.replaceChildren();

        finishOrder.forEach((r, idx) => {
          if (!r) return;

          const span = document.createElement('span');
          const isHighlight = r.id === targetRacer.id;

          span.className = `px-3 py-0.5 rounded-full border-[2.5px] border-[#2c1810] font-black shadow-[2px_2px_0_#2c1810] ${
            isHighlight
              ? 'bg-[#facc15] text-[#2c1810]'
              : 'bg-white text-[#2c1810]'
          }`;

          span.textContent = `${idx + 1}位:${r.name || '名無しのタタ'}`;
          rankListEl.appendChild(span);
        });
      }

      applyPopModalTheme(fortune.title);

      const lastResultButton = document.getElementById('btnShowLastResult');
      if (lastResultButton) {
        lastResultButton.classList.remove('hidden');
      }
    } catch (err) {
      console.error('おみくじ結果の描画中にエラーが発生しました。', err);
    } finally {
      showModalElement(modal);
    }
  }

  async function shareCurrentResult() {
    if (!state.lastResultData) {
      console.warn('共有できるおみくじ結果がありません。');
      return;
    }

    const d = state.lastResultData;
    const fortune = d.fortune || {};
    const poemText = d.poemBody || cleanPoemText(fortune.poem);

    const shareText =
      `★ 謹賀新年・新春おみくじ大レース ★\n` +
      `${d.triggerText || ''}\n` +
      `【今年の運勢】${fortune.title || ''}（${fortune.rarity || ''}）\n` +
      `【ラッキー属性】${d.elementIcon || ''}${d.element || ''}属性（${d.skill || ''}）\n` +
      `【開運アイテム】${fortune.itemIcon || ''}${fortune.itemName || ''}\n` +
      `クレイジー博士のポエム：${poemText}`;

    let textCopied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        textCopied = true;
      }
    } catch (_err) {
      // フォールバックへ
    }

    if (!textCopied) {
      const textarea = document.createElement('textarea');
      textarea.value = shareText;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      textarea.style.opacity = '0';

      document.body.appendChild(textarea);

      try {
        textarea.focus();
        textarea.select();
        textCopied = document.execCommand('copy');
      } catch (err) {
        console.warn('テキストのコピーに失敗しました。', err);
      } finally {
        textarea.remove();
      }
    }

    const currentSpriteSrc =
      document.getElementById('resultTataGif')?.src ||
      d.spriteSrc ||
      '';

    try {
      await copyResultImageOrDownload(
        d,
        Array.isArray(state.finishOrder) ? state.finishOrder : [],
        currentSpriteSrc
      );
    } catch (err) {
      console.error('結果画像の共有に失敗しました。', err);
    }
  }

  return {
    openOmikujiResultModal,
    shareCurrentResult
  };
}
