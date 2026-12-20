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

export function createOmikujiModal(state, sound) {
  function openOmikujiResultModal() {
    const finishOrder = Array.isArray(state.finishOrder)
      ? state.finishOrder
      : [];

    const racers = Array.isArray(state.racers)
      ? state.racers
      : [];

    // 結果対象のタタを決定
    let targetRacer = finishOrder[0] || racers[0];

    if (state.ruleMode === 'oshi') {
      const selectedRacer = racers.find(
        r => r && r.id === state.selectedOshiId
      );

      if (selectedRacer) {
        targetRacer = selectedRacer;
      }
    }

    // 対象タタが存在しない場合は処理を中断
    if (!targetRacer) {
      console.warn('おみくじ結果を表示できません。対象タタが見つかりません。');
      return;
    }

    // 順位を取得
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

    // 運勢を取得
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

    // 運勢データが取得できなかった場合の保険
    if (!fortune || typeof fortune !== 'object') {
      console.warn('運勢データを取得できませんでした。');
      return;
    }

    // 元データを直接変更しない
    fortune = { ...fortune };

    if (state.ruleMode !== 'oshi') {
      fortune.title =
        targetRacer.assignedFortunePreviewTitle ||
        fortune.title;
    }

    // 表示用テキスト
    const racerName = String(targetRacer.name || '名無しのタタ');

    const triggerText = state.ruleMode === 'oshi'
      ? `推しタタ「${racerName}」が ${rank}位 でゴール！`
      : `1位ゴール「${racerName}」が運んできた御神籤！`;

    const poemBody = cleanPoemText(fortune.poem);
    const fullPoem = `クレイジー博士のポエム\n${poemBody}`;

    // 結果データを保存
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

    // ファンファーレ
    try {
      sound?.playFanfare?.();
    } catch (err) {
      console.warn('ファンファーレを再生できませんでした。', err);
    }

    // キャラクター画像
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

    // 運勢情報
    setText('resultRarityBadge', fortune.rarity);
    setText('resultTriggerReason', triggerText);
    setText('resultFortuneTitle', fortune.title);

    // ポエム
    const poemEl = document.getElementById('resultPoem');

    if (poemEl) {
      poemEl.replaceChildren();

      const labelDiv = document.createElement('div');
      labelDiv.className = 'text-xs font-extrabold text-rose-700 mb-1';
      labelDiv.textContent = 'クレイジー博士のポエム';

      const bodyDiv = document.createElement('div');
      bodyDiv.textContent = poemBody;

      poemEl.appendChild(labelDiv);
      poemEl.appendChild(bodyDiv);
    }

    // 属性アイコン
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

    // 開運アイテム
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

    // 順位一覧
    const rankListEl = document.getElementById('resultRankingList');

    if (rankListEl) {
      rankListEl.replaceChildren();

      finishOrder.forEach((r, idx) => {
        if (!r) return;

        const span = document.createElement('span');

        const isHighlight = r.id === targetRacer.id;

        span.className = `px-2.5 py-0.5 rounded-full border-2 border-[#2c1810] ${
          isHighlight
            ? 'bg-amber-400 text-[#2c1810]'
            : 'bg-white text-[#2c1810]'
        }`;

        span.textContent = `${idx + 1}位:${r.name || '名無しのタタ'}`;

        rankListEl.appendChild(span);
      });
    }

    // 結果表示ボタン
    const lastResultButton = document.getElementById('btnShowLastResult');

    if (lastResultButton) {
      lastResultButton.classList.remove('hidden');
    }

    // おみくじモーダル
    const modal = document.getElementById('omikujiModal');

    if (modal) {
      modal.classList.remove('hidden');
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
      `謹賀新年・モンスターサバイバル 新年タタおみくじ大レース\n` +
      `${d.triggerText || ''}\n` +
      `【今年の運勢】${fortune.title || ''}（${fortune.rarity || ''}）\n` +
      `【ラッキー属性】${d.elementIcon || ''}${d.element || ''}属性（${d.skill || ''}）\n` +
      `【開運アイテム】${fortune.itemIcon || ''}${fortune.itemName || ''}\n` +
      `クレイジー博士のポエム：${poemText}`;

    // テキストをクリップボードへコピー
    let textCopied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        textCopied = true;
      }
    } catch (err) {
      // 非対応・拒否の場合は下の方法を試す
    }

    // 従来方式のコピー処理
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

    // 画像共有・ダウンロード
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
