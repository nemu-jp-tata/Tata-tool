import { generateFortuneForRank } from './fortune-data.js';
import { renderEmojiInto } from './ui-helpers.js';
import { copyResultImageOrDownload } from './share-image.js';

function cleanPoemText(text) {
  return String(text || '')
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .replace(/^[（(]|[）)]$/g, '')
    .trim();
}

export function createOmikujiModal(state, sound) {
  function openOmikujiResultModal() {
    sound.playFanfare();

    let targetRacer = state.finishOrder[0];
    let fortune = generateFortuneForRank(1);
    let triggerText = '';

    if (state.ruleMode === 'oshi') {
      const oshiRacer = state.racers.find(r => r.id === state.selectedOshiId) || state.finishOrder[0];
      const rank = oshiRacer.finishRank || 1;
      targetRacer = oshiRacer;
      fortune = generateFortuneForRank(rank);
      triggerText = `推しタタ「${oshiRacer.name}」が ${rank}位 でゴール！`;
    } else {
      const winner = state.finishOrder[0];
      targetRacer = winner;
      fortune = generateFortuneForRank(winner.assignedFortuneRank || 1);
      fortune.title = winner.assignedFortunePreviewTitle || fortune.title;
      triggerText = `1位ゴール「${winner.name}」が運んできた御神籤！`;
    }

    const poemBody = cleanPoemText(fortune.poem);
    const fullPoem = `クレイジー博士のポエム\n${poemBody}`;

    state.lastResultData = {
      racerName: targetRacer.name,
      rank: targetRacer.finishRank,
      fortune: fortune,
      poemBody: poemBody,
      fullPoem: fullPoem,
      triggerText: triggerText,
      elementIcon: targetRacer.elementIcon,
      elementAsset: targetRacer.elementAsset,
      element: targetRacer.element,
      skill: targetRacer.skill
    };

    const resImg = document.getElementById('resultTataGif');
    resImg.src = targetRacer.spriteSrc;
    resImg.classList.toggle('blend-remove-black', !!targetRacer.removeBlackBg);
    resImg.style.transform = targetRacer.flipX ? 'scaleX(-1)' : 'scaleX(1)';

    document.getElementById('resultRarityBadge').textContent = fortune.rarity;
    document.getElementById('resultTriggerReason').textContent = triggerText;
    document.getElementById('resultFortuneTitle').textContent = fortune.title;

    const poemEl = document.getElementById('resultPoem');
    poemEl.innerHTML = '';
    const labelDiv = document.createElement('div');
    labelDiv.className = 'text-xs font-extrabold text-rose-700 mb-1';
    labelDiv.textContent = 'クレイジー博士のポエム';
    const bodyDiv = document.createElement('div');
    bodyDiv.textContent = poemBody;
    poemEl.appendChild(labelDiv);
    poemEl.appendChild(bodyDiv);

    renderEmojiInto(document.getElementById('resultElementIcon'), targetRacer.elementAsset, targetRacer.elementIcon, 'w-9 h-9 object-contain');
    document.getElementById('resultLuckySkill').textContent = `${targetRacer.element}属性 / ${targetRacer.skill}`;
    renderEmojiInto(document.getElementById('resultItemIcon'), fortune.itemAsset, fortune.itemIcon, 'w-9 h-9 object-contain');
    document.getElementById('resultLuckyItem').textContent = fortune.itemName;
    document.getElementById('resultZombieRush').textContent = fortune.zombieRush;
    document.getElementById('resultMoney').textContent = fortune.money;
    document.getElementById('resultWork').textContent = fortune.work;
    document.getElementById('resultLove').textContent = fortune.love;

    const rankListEl = document.getElementById('resultRankingList');
    rankListEl.innerHTML = '';
    state.finishOrder.forEach((r, idx) => {
      const span = document.createElement('span');
      const isHighlight = r.id === targetRacer.id;
      span.className = `px-2.5 py-0.5 rounded-full border-2 border-[#2c1810] ${
        isHighlight ? 'bg-amber-400 text-[#2c1810]' : 'bg-white text-[#2c1810]'
      }`;
      span.textContent = `${idx + 1}位:${r.name}`;
      rankListEl.appendChild(span);
    });

    document.getElementById('btnShowLastResult').classList.remove('hidden');
    document.getElementById('omikujiModal').classList.remove('hidden');
  }

  async function shareCurrentResult() {
    if (!state.lastResultData) return;
    const d = state.lastResultData;
    const poemText = d.poemBody || cleanPoemText(d.fortune?.poem);
    const shareText =
      `謹賀新年・モンスターサバイバル 新年タタおみくじ大レース
` +
      `${d.triggerText}
` +
      `【今年の運勢】${d.fortune.title}（${d.fortune.rarity}）
` +
      `【ラッキー属性】${d.elementIcon}${d.element}属性（${d.skill}）
` +
      `【開運アイテム】${d.fortune.itemIcon}${d.fortune.itemName}
` +
      `クレイジー博士のポエム：${poemText}`;

    const textarea = document.createElement('textarea');
    textarea.value = shareText;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } catch (err) {
    }
    document.body.removeChild(textarea);

    const currentSpriteSrc = document.getElementById('resultTataGif')?.src || '';
    await copyResultImageOrDownload(d, state.finishOrder, currentSpriteSrc);
  }

  return {
    openOmikujiResultModal,
    shareCurrentResult
  };
}
