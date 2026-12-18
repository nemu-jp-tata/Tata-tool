// share-image.js
import { showToast } from './ui-helpers.js';

const ELEMENT_ASSET_FALLBACK = {
  '草': 'emoji_grass.webp',
  '炎': 'emoji_fire.webp',
  '雷': 'emoji_thunder.webp',
  '水': 'emoji_warter.webp',
  '岩': 'emoji_rock.webp'
};

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapTextLines(ctx, text, maxWidth) {
  const chars = Array.from(String(text || ''));
  const lines = [];
  let current = '';

  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadImageSafe(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getAssetUrl(assetName) {
  if (!assetName) return '';
  if (String(assetName).startsWith('./') || String(assetName).startsWith('http')) {
    return assetName;
  }
  return `./assets/${assetName}`;
}

function resolveElementAsset(resultData) {
  if (resultData?.elementAsset) return resultData.elementAsset;
  const domImgSrc = document.querySelector('#resultElementIcon img')?.getAttribute('src');
  if (domImgSrc) return domImgSrc;
  return ELEMENT_ASSET_FALLBACK[resultData?.element] || '';
}

function resolveItemAsset(resultData) {
  if (resultData?.fortune?.itemAsset) return resultData.fortune.itemAsset;
  const domImgSrc = document.querySelector('#resultItemIcon img')?.getAttribute('src');
  if (domImgSrc) return domImgSrc;
  return '';
}

function cleanPoemText(text) {
  return String(text || '')
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .replace(/^[（(]|[）)]$/g, '')
    .trim();
}

export async function generateOmikujiImageBlob(
  resultData,
  _finishOrder = [],
  spriteSrc = '',
  creditText = 'Created by nemu'
) {
  const width = 800;
  const height = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 背景グラデーション
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#9f1239');
  bgGrad.addColorStop(0.5, '#b45309');
  bgGrad.addColorStop(1, '#881337');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 外枠カード（御神籤台紙）
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 8;
  drawRoundRect(ctx, 36, 36, width - 72, height - 72, 36);
  ctx.fill();
  ctx.stroke();

  // 内側の紅白ライン
  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 52, 52, width - 104, height - 104, 28);
  ctx.stroke();

  // ヘッダー帯
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 84, 78, width - 168, 52, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('謹賀新年・モンスターサバイバル 新年タタおみくじ大レース', width / 2, 104);

  // レアリティバッジ
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, width / 2 - 190, 144, 380, 38, 19);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2c1810';
  ctx.font = '900 18px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(resultData.fortune.rarity || '新春開運！', width / 2, 163);

  // メイン結果ボックス
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 5;
  drawRoundRect(ctx, 76, 198, width - 152, 244, 28);
  ctx.fill();
  ctx.stroke();

  // キャラクター画像枠
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 102, 224, 184, 184, 24);
  ctx.fill();
  ctx.stroke();

  const [charImg, elementImg, itemImg] = await Promise.all([
    loadImageSafe(spriteSrc),
    loadImageSafe(getAssetUrl(resolveElementAsset(resultData))),
    loadImageSafe(getAssetUrl(resolveItemAsset(resultData)))
  ]);

  if (charImg) {
    const pad = 14;
    const boxSize = 184 - pad * 2;
    const ratio = Math.min(boxSize / charImg.width, boxSize / charImg.height);
    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;
    ctx.drawImage(charImg, 102 + (184 - dw) / 2, 224 + (184 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#2c1810';
    ctx.font = '900 26px "M PLUS Rounded 1c", sans-serif';
    ctx.fillText(resultData.racerName, 194, 316);
  }

  // 当選理由＆運勢タイトル
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e11d48';
  ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(resultData.triggerText || '', 308, 246);

  const fortuneTitle = resultData.fortune.title || '吉';
  ctx.font = '900 48px "M PLUS Rounded 1c", sans-serif';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;
  ctx.strokeText(fortuneTitle, 310, 314);
  ctx.fillStyle = '#facc15';
  ctx.fillText(fortuneTitle, 310, 314);

  // ラッキー属性・スキル（アイコン画像＋テキスト）
  const skillY = 386;
  const elemIconSize = 28;
  if (elementImg) {
    ctx.drawImage(elementImg, 308, skillY - elemIconSize / 2, elemIconSize, elemIconSize);
  } else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';
    ctx.fillStyle = '#2c1810';
    ctx.fillText(resultData.elementIcon || '✨', 308 + elemIconSize / 2, skillY);
  }

  ctx.fillStyle = '#2c1810';
  ctx.font = '800 17px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const skillLabel = `ラッキー: ${resultData.element}属性 / ${resultData.skill}`;
  const clippedSkill = wrapTextLines(ctx, skillLabel, 365)[0] || skillLabel;
  ctx.fillText(clippedSkill, 346, skillY);

  // ポエム枠（先頭に「クレイジー博士のポエム」を表示し、カッコなしで枠内に描画）
  const poemBoxX = 76;
  const poemBoxY = 456;
  const poemBoxW = width - 152;
  const poemBoxH = 128;

  ctx.fillStyle = '#fff1f2';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, poemBoxX, poemBoxY, poemBoxW, poemBoxH, 24);
  ctx.fill();
  ctx.stroke();

  const poemBody = cleanPoemText(resultData.fullPoem || resultData.fortune.poem || '');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 先頭ラベル：クレイジー博士のポエム
  ctx.fillStyle = '#be123c';
  ctx.font = '900 16px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText('クレイジー博士のポエム', width / 2, poemBoxY + 28);

  // 本文：枠内に収まるよう行数を調整
  ctx.fillStyle = '#2c1810';
  ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';
  const poemLines = wrapTextLines(ctx, poemBody, poemBoxW - 48).slice(0, 2);
  if (poemLines.length === 1) {
    ctx.fillText(poemLines[0], width / 2, poemBoxY + 78);
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, poemBoxY + 64 + i * 32);
    });
  }

  // 運勢項目（4項目）
  const items = [
    { label: 'ゾンビラッシュ運', text: resultData.fortune.zombieRush, color: '#f43f5e', textColor: '#ffffff' },
    { label: '金運・お年玉', text: resultData.fortune.money, color: '#facc15', textColor: '#2c1810' },
    { label: '仕事・学業', text: resultData.fortune.work, color: '#38bdf8', textColor: '#2c1810' },
    { label: '対人・恋愛', text: resultData.fortune.love, color: '#f472b6', textColor: '#2c1810' }
  ];

  let yCursor = 596;
  const badgeW = 168;
  items.forEach((it) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 76, yCursor, width - 152, 52, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = it.color;
    drawRoundRect(ctx, 90, yCursor + 10, badgeW, 32, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = it.textColor;
    ctx.font = '900 14px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, 90 + badgeW / 2, yCursor + 26);

    ctx.fillStyle = '#2c1810';
    ctx.font = '800 16px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';
    const clipped = wrapTextLines(ctx, it.text, width - 375)[0] || '';
    ctx.fillText(clipped, 272, yCursor + 26);

    yCursor += 62;
  });

  // 開運アイテム枠（枠線被り防止のため文字幅を正確に計測して中央配置）
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 76, 850, width - 152, 68, 18);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const itemText = `開運アイテム: ${resultData.fortune.itemName || ''}`;
  const textW = ctx.measureText(itemText).width;
  const iconSize = 32;
  const gap = 12;
  const maxInnerW = width - 192;
  const safeTextW = Math.min(textW, maxInnerW - iconSize - gap);
  const totalW = iconSize + gap + safeTextW;
  const startX = (width - totalW) / 2;
  const centerY = 884;

  if (itemImg) {
    ctx.drawImage(itemImg, startX, centerY - iconSize / 2, iconSize, iconSize);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2c1810';
    ctx.fillText(resultData.fortune.itemIcon || '🎁', startX + iconSize / 2, centerY);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#2c1810';
  ctx.fillText(itemText, startX + iconSize + gap, centerY, safeTextW);

  // 右下クレジット表記
  if (creditText) {
    ctx.save();
    ctx.font = '800 14px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(44, 24, 16, 0.72)';
    ctx.fillText(creditText, width - 78, 932);
    ctx.restore();
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

function downloadBlobAsPng(blob, filename = 'tata-omikuji-result.png') {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyResultImageOrDownload(resultData, finishOrder, spriteSrc) {
  const blob = await generateOmikujiImageBlob(resultData, finishOrder, spriteSrc);
  if (!blob) {
    showToast('画像の生成に失敗しました');
    return;
  }

  try {
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      showToast('おみくじ画像をクリップボードにコピーしました！');
      return;
    }
  } catch (err) {
    // クリップボード画像書き込み非対応・権限エラー時はダウンロードにフォールバック
  }

  downloadBlobAsPng(blob);
  showToast('画像をPNGファイルとして保存しました！');
}
