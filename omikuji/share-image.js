// share-image.js
import { showToast } from './ui-helpers.js';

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

export async function generateOmikujiImageBlob(resultData, finishOrder = [], spriteSrc = '') {
  const width = 800;
  const height = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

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
  drawRoundRect(ctx, 84, 82, width - 168, 52, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('謹賀新年・モンスターサバイバル 新年タタおみくじ大レース', width / 2, 108);

  // レアリティバッジ
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, width / 2 - 170, 150, 340, 38, 19);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2c1810';
  ctx.font = '900 18px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(resultData.fortune.rarity || '新春開運！', width / 2, 169);

  // メイン結果ボックス
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 5;
  drawRoundRect(ctx, 76, 208, width - 152, 230, 28);
  ctx.fill();
  ctx.stroke();

  // キャラクター画像枠
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 106, 233, 180, 180, 24);
  ctx.fill();
  ctx.stroke();

  const charImg = await loadImageSafe(spriteSrc);
  if (charImg) {
    const pad = 16;
    const boxSize = 180 - pad * 2;
    const ratio = Math.min(boxSize / charImg.width, boxSize / charImg.height);
    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;
    ctx.drawImage(charImg, 106 + (180 - dw) / 2, 233 + (180 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#2c1810';
    ctx.font = '900 28px "M PLUS Rounded 1c", sans-serif';
    ctx.fillText(resultData.racerName, 196, 323);
  }

  // 当選理由＆運勢タイトル
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e11d48';
  ctx.font = '900 22px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(resultData.triggerText, 314, 266);

  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 8;
  ctx.font = '900 68px "Dela Gothic One", "M PLUS Rounded 1c", sans-serif';
  ctx.strokeText(resultData.fortune.title, 314, 345);
  ctx.fillText(resultData.fortune.title, 314, 345);

  ctx.fillStyle = '#2c1810';
  ctx.font = '800 18px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(`ラッキー: ${resultData.elementIcon} ${resultData.element}属性 / ${resultData.skill}`, 314, 398);

  // 句・メッセージ枠
  ctx.fillStyle = '#fff1f2';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 76, 458, width - 152, 118, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#2c1810';
  ctx.font = '900 22px "M PLUS Rounded 1c", sans-serif';
  const poemLines = wrapTextLines(ctx, resultData.fullPoem, width - 200).slice(0, 2);
  poemLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, 498 + i * 34);
  });

  // 運勢項目（4項目）
  const items = [
    { label: 'ゾンビラッシュ運', text: resultData.fortune.zombieRush, color: '#f43f5e', textColor: '#ffffff' },
    { label: '金運・お年玉', text: resultData.fortune.money, color: '#facc15', textColor: '#2c1810' },
    { label: '仕事・学業', text: resultData.fortune.work, color: '#38bdf8', textColor: '#2c1810' },
    { label: '対人・恋愛', text: resultData.fortune.love, color: '#f472b6', textColor: '#2c1810' }
  ];

  let yCursor = 596;
  items.forEach((it) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 76, yCursor, width - 152, 54, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = it.color;
    drawRoundRect(ctx, 90, yCursor + 12, 156, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = it.textColor;
    ctx.font = '900 15px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.label, 90 + 78, yCursor + 27);

    ctx.fillStyle = '#2c1810';
    ctx.font = '800 16px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';
    const clipped = wrapTextLines(ctx, it.text, width - 350)[0] || '';
    ctx.fillText(clipped, 260, yCursor + 28);

    yCursor += 64;
  });

  // 開運アイテム＆最終順位フッター
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 76, 856, width - 152, 76, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#2c1810';
  ctx.font = '900 18px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(`開運アイテム: ${resultData.fortune.itemIcon} ${resultData.fortune.itemName}`, width / 2, 882);

  const rankingSummary = finishOrder.map((r, i) => `${i + 1}位:${r.name}`).join(' / ');
  ctx.font = '800 15px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(rankingSummary ? `最終順位: ${rankingSummary}` : '', width / 2, 912);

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
