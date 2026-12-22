// share-image.js
import { showToast } from './ui-helpers.js';

const ELEMENT_ASSET_FALLBACK = {
  '草': 'emoji_grass.webp',
  '炎': 'emoji_fire.webp',
  '雷': 'emoji_thunder.webp',
  '水': 'emoji_warter.webp',
  '岩': 'emoji_rock.webp'
};

const COLORS = {
  ink: '#2c1810',
  muted: '#6b4f4b',
  popRed: '#f43f5e',
  popOrange: '#fb923c',
  popYellow: '#facc15',
  popCream: '#fffdf7',
  popCard: '#ffffff',
  popMint: '#a7f3d0',
  popSky: '#bae6fd',
  popPink: '#fbcfe8'
};

// 運勢タイトルごとのアニメ調グラデーション
function getFortuneGradient(ctx, title, x, y, height = 64) {
  const t = String(title || '');
  const grad = ctx.createLinearGradient(
    x,
    y - height * 0.5,
    x,
    y + height * 0.5
  );

  if (t.includes('超大吉') || t.includes('極大吉') || t.includes('SSR')) {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#ea580c');
    return grad;
  }

  if (t.includes('大吉') || t.includes('逆転吉')) {
    grad.addColorStop(0, '#fb7185');
    grad.addColorStop(0.55, '#e11d48');
    grad.addColorStop(1, '#9f1239');
    return grad;
  }

  if (t.includes('中吉') || t.includes('吉')) {
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.55, '#fb923c');
    grad.addColorStop(1, '#e11d48');
    return grad;
  }

  if (t.includes('末吉') || t.includes('小吉')) {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#0284c7');
    return grad;
  }

  if (t.includes('凶')) {
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(1, '#334155');
    return grad;
  }

  grad.addColorStop(0, '#fb7185');
  grad.addColorStop(1, '#db2777');
  return grad;
}

// 角丸四角形
function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));

  ctx.beginPath();

  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }

  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ポップなハードシャドウ付きカード
function drawPopBox(ctx, x, y, w, h, r, fill, stroke = COLORS.ink, lineWidth = 3, shadowOffset = 4) {
  ctx.save();
  ctx.fillStyle = COLORS.ink;
  drawRoundRect(ctx, x + shadowOffset, y + shadowOffset, w, h, r);
  ctx.fill();

  ctx.fillStyle = fill;
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fill();

  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.stroke();
  }
  ctx.restore();
}

// 4点星（スパークル）
function drawSparkle(ctx, cx, cy, outerR, innerR, fill, stroke = COLORS.ink) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

// テキストを指定幅で改行
function wrapTextLines(ctx, text, maxWidth) {
  const chars = Array.from(String(text ?? ''));
  const lines = [];
  let current = '';

  for (const ch of chars) {
    const test = current + ch;

    if (
      ctx.measureText(test).width > maxWidth &&
      current.length > 0
    ) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }

  if (current) lines.push(current);
  return lines;
}

// 1行で収まるようにフォントサイズを縮小して描画（見切れ防止）
function drawFittedText(
  ctx,
  text,
  x,
  y,
  maxWidth,
  baseSize,
  minSize,
  weight = '700',
  align = 'left'
) {
  const str = String(text ?? '');

  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  let size = baseSize;

  while (size > minSize) {
    ctx.font = `${weight} ${size}px "M PLUS Rounded 1c", "M PLUS 2", sans-serif`;

    if (ctx.measureText(str).width <= maxWidth) break;

    size -= 0.5;
  }

  ctx.font = `${weight} ${size}px "M PLUS Rounded 1c", "M PLUS 2", sans-serif`;
  ctx.fillText(str, x, y, maxWidth);
  ctx.restore();
}

// 画像読み込み
function loadImageSafe(src) {
  return new Promise(resolve => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }

    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      resolve(img.naturalWidth > 0 ? img : null);
    };

    img.onerror = () => resolve(null);

    try {
      img.crossOrigin = 'anonymous';
      img.src = src;
    } catch (_err) {
      resolve(null);
    }
  });
}

// 画像ファイルのパスを統一
function getAssetUrl(assetName) {
  if (!assetName) return '';

  const value = String(assetName).trim();
  if (!value) return '';

  if (
    value.startsWith('./') ||
    value.startsWith('../') ||
    value.startsWith('/') ||
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('//') ||
    value.startsWith('data:') ||
    value.startsWith('blob:')
  ) {
    return value;
  }

  return `./assets/${value}`;
}

// 属性画像を取得
function resolveElementAsset(resultData) {
  if (resultData?.elementAsset) {
    return resultData.elementAsset;
  }

  const domImgSrc = document
    .querySelector('#resultElementIcon img')
    ?.getAttribute('src');

  if (domImgSrc) return domImgSrc;

  return ELEMENT_ASSET_FALLBACK[resultData?.element] || '';
}

// アイテム画像を取得
function resolveItemAsset(resultData) {
  if (resultData?.fortune?.itemAsset) {
    return resultData.fortune.itemAsset;
  }

  const domImgSrc = document
    .querySelector('#resultItemIcon img')
    ?.getAttribute('src');

  if (domImgSrc) return domImgSrc;

  return '';
}

// ポエムの不要な括弧を除去
function cleanPoemText(text) {
  return String(text || '')
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .replace(/^[（(]|[）)]$/g, '')
    .trim();
}

// 画像生成
export async function generateOmikujiImageBlob(
  resultData,
  _finishOrder = [],
  spriteSrc = '',
  creditText = 'Created by nemu'
) {
  if (!resultData || typeof resultData !== 'object') {
    console.warn('画像生成に必要な結果データがありません。');
    return null;
  }

  const fortune = resultData.fortune || {};
  const width = 800;
  const height = 1040;

  const canvas = document.createElement('canvas');
  if (!canvas) return null;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    console.warn('Canvasを利用できません。');
    return null;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.textBaseline = 'middle';

  // --------------------------------------------------
  // 背景・POPなアニメ調グラデーション＆ドット
  // --------------------------------------------------

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#ffedd5');
  bgGrad.addColorStop(0.5, '#ffe4e6');
  bgGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.10)';
  for (let y = 16; y < height; y += 34) {
    for (let x = (y % 68 === 16 ? 16 : 33); x < width; x += 34) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // メイン台紙（太枠＋ハードシャドウ）
  drawPopBox(ctx, 28, 28, 744, height - 56, 26, COLORS.popCream, COLORS.ink, 4, 6);

  // 内側のポップな点線フレーム
  ctx.save();
  ctx.strokeStyle = COLORS.popRed;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  drawRoundRect(ctx, 44, 44, 712, height - 88, 20);
  ctx.stroke();
  ctx.restore();

  // 四隅のスパークル
  drawSparkle(ctx, 68, 68, 13, 4.5, COLORS.popYellow);
  drawSparkle(ctx, 732, 68, 13, 4.5, COLORS.popSky);
  drawSparkle(ctx, 68, height - 68, 13, 4.5, COLORS.popPink);
  drawSparkle(ctx, 732, height - 68, 13, 4.5, COLORS.popMint);

  // --------------------------------------------------
  // ヘッダー（アニメ帯）
  // --------------------------------------------------

  const headerGrad = ctx.createLinearGradient(58, 56, 742, 138);
  headerGrad.addColorStop(0, '#f43f5e');
  headerGrad.addColorStop(0.55, '#fb7185');
  headerGrad.addColorStop(1, '#fb923c');
  drawPopBox(ctx, 58, 56, 684, 82, 18, headerGrad, COLORS.ink, 3.5, 4);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 16px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('★ 謹賀新年・新春おみくじ大レース ★', width / 2, 79);

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 4;
  ctx.font = '900 24px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.strokeText('モンスターサバイバル 新年タタおみくじ大レース', width / 2, 113, 640);
  ctx.fillText('モンスターサバイバル 新年タタおみくじ大レース', width / 2, 113, 640);
  ctx.restore();

  // レアリティバッジ（中央固定）
  const rarityText = String(fortune.rarity || '新春開運');
  const rarityBoxW = 330;
  const rarityBoxH = 38;
  const rarityBoxX = (width - rarityBoxW) / 2;
  const rarityBoxY = 154;

  drawPopBox(ctx, rarityBoxX, rarityBoxY, rarityBoxW, rarityBoxH, 19, COLORS.popYellow, COLORS.ink, 3, 3);
  ctx.fillStyle = COLORS.ink;
  drawFittedText(ctx, `✦ ${rarityText} ✦`, width / 2, rarityBoxY + rarityBoxH / 2, rarityBoxW - 24, 16, 12.5, '900', 'center');

  // --------------------------------------------------
  // メイン結果エリア
  // --------------------------------------------------

  drawPopBox(ctx, 72, 208, 656, 218, 20, COLORS.popCard, COLORS.ink, 3.5, 4);

  // キャラクター画像枠
  const thumbGrad = ctx.createLinearGradient(94, 228, 274, 406);
  thumbGrad.addColorStop(0, '#fef08a');
  thumbGrad.addColorStop(0.55, '#bae6fd');
  thumbGrad.addColorStop(1, '#fbcfe8');
  drawPopBox(ctx, 94, 228, 180, 178, 16, thumbGrad, COLORS.ink, 3, 3);

  const imageSpriteSrc = spriteSrc || resultData.spriteSrc || '';
  const elementAsset = getAssetUrl(resolveElementAsset(resultData));
  const itemAsset = getAssetUrl(resolveItemAsset(resultData));

  const [charImg, elementImg, itemImg] = await Promise.all([
    loadImageSafe(imageSpriteSrc),
    loadImageSafe(elementAsset),
    loadImageSafe(itemAsset)
  ]);

  if (charImg) {
    const pad = 12;
    const boxSize = 180 - pad * 2;
    const ratio = Math.min(boxSize / charImg.width, boxSize / charImg.height);
    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;
    const dx = 94 + (180 - dw) / 2;
    const dy = 228 + (178 - dh) / 2;

    ctx.save();
    if (resultData.flipX) {
      ctx.translate(dx + dw / 2, dy + dh / 2);
      ctx.scale(-1, 1);
      ctx.drawImage(charImg, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.drawImage(charImg, dx, dy, dw, dh);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 24px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(resultData.racerName || 'タタ', 184, 317, 150);
  }

  // 当選理由
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '800 17px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText(resultData.triggerText || '', 304, 250, 395);

  // 運勢タイトル（アニメ風白縁＋ドロップシャドウ）
  const fortuneTitle = String(fortune.title || '吉');

  ctx.save();
  ctx.font = '900 58px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(44, 24, 16, 0.35)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(fortuneTitle, 302, 320, 398);

  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeText(fortuneTitle, 302, 320, 398);

  ctx.fillStyle = getFortuneGradient(ctx, fortuneTitle, 302, 320, 64);
  ctx.fillText(fortuneTitle, 302, 320, 398);
  ctx.restore();

  // ラッキー属性・スキルピル
  const skillY = 388;
  drawRoundRect(ctx, 302, skillY - 19, 404, 38, 19);
  ctx.fillStyle = '#fff7ed';
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const elemIconSize = 24;
  if (elementImg) {
    ctx.drawImage(elementImg, 314, skillY - elemIconSize / 2, elemIconSize, elemIconSize);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.popRed;
    ctx.font = '800 18px sans-serif';
    ctx.fillText(resultData.elementIcon || '◆', 314 + elemIconSize / 2, skillY);
  }

  ctx.fillStyle = COLORS.ink;
  const skillLabel = `ラッキー: ${resultData.element || ''}属性 / ${resultData.skill || ''}`;
  drawFittedText(ctx, skillLabel, 346, skillY, 348, 15.5, 12, '800', 'left');

  // --------------------------------------------------
  // ポエム
  // --------------------------------------------------

  const poemBoxX = 72;
  const poemBoxY = 442;
  const poemBoxW = 656;
  const poemBoxH = 114;

  drawPopBox(ctx, poemBoxX, poemBoxY, poemBoxW, poemBoxH, 18, '#fff7ed', COLORS.ink, 3, 3);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.popRed;
  ctx.font = '900 15px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('★ クレイジー博士のポエム ★', width / 2, poemBoxY + 25);

  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 18px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  const poemLines = wrapTextLines(ctx, poemBody, poemBoxW - 56).slice(0, 2);

  if (poemLines.length === 1) {
    ctx.fillText(poemLines[0], width / 2, poemBoxY + 72, poemBoxW - 56);
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, poemBoxY + 60 + i * 27, poemBoxW - 56);
    });
  }

  // --------------------------------------------------
  // 今年の運勢（大枠セクション＋ビビッドな4項目）
  // --------------------------------------------------

  const items = [
    {
      label: 'ゾンビラッシュ運',
      text: fortune.zombieRush,
      badgeBg: '#fda4af',
      badgeText: '#881337'
    },
    {
      label: '金運・お年玉',
      text: fortune.money,
      badgeBg: '#fde047',
      badgeText: '#713f12'
    },
    {
      label: '仕事・学業',
      text: fortune.work,
      badgeBg: '#7dd3fc',
      badgeText: '#0c4a6e'
    },
    {
      label: '対人・恋愛',
      text: fortune.love,
      badgeBg: '#f9a8d4',
      badgeText: '#831843'
    }
  ];

  const sectionX = 72;
  const sectionY = 572;
  const sectionW = 656;
  const rowHeight = 48;
  const rowGap = 8;
  const sectionHeaderH = 42;
  const sectionH = sectionHeaderH + items.length * rowHeight + (items.length - 1) * rowGap + 18;

  drawPopBox(ctx, sectionX, sectionY, sectionW, sectionH, 20, '#fef9c3', COLORS.ink, 3.5, 4);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 17px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('今年の運勢', width / 2, sectionY + 23);

  let yCursor = sectionY + sectionHeaderH + 4;
  const badgeW = 168;
  const textX = sectionX + 18 + badgeW + 14;
  const textMaxW = sectionX + sectionW - 18 - textX;

  items.forEach(it => {
    drawRoundRect(ctx, sectionX + 14, yCursor, sectionW - 28, rowHeight, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawRoundRect(ctx, sectionX + 22, yCursor + 7, badgeW, 34, 9);
    ctx.fillStyle = it.badgeBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = it.badgeText;
    ctx.font = '900 14.5px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.label, sectionX + 22 + badgeW / 2, yCursor + rowHeight / 2);

    ctx.fillStyle = COLORS.ink;
    drawFittedText(
      ctx,
      String(it.text ?? ''),
      textX,
      yCursor + rowHeight / 2,
      textMaxW,
      15.5,
      12,
      '700',
      'left'
    );

    yCursor += rowHeight + rowGap;
  });

  // --------------------------------------------------
  // 開運アイテム
  // --------------------------------------------------

  const itemBoxY = sectionY + sectionH + 14;
  const itemBoxH = 70;

  const itemGrad = ctx.createLinearGradient(72, itemBoxY, 728, itemBoxY + itemBoxH);
  itemGrad.addColorStop(0, '#fbcfe8');
  itemGrad.addColorStop(0.5, '#fef08a');
  itemGrad.addColorStop(1, '#bae6fd');

  drawPopBox(ctx, 72, itemBoxY, 656, itemBoxH, 18, itemGrad, COLORS.ink, 3.5, 4);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 14px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ 開運アイテム ✦', width / 2, itemBoxY + 20);

  const itemName = String(fortune.itemName || '');
  const iconSize = 28;
  const gap = 10;

  ctx.font = '900 19px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  const maxInnerW = 590;
  const maxTextW = maxInnerW - iconSize - gap;
  const textW = Math.min(ctx.measureText(itemName).width, maxTextW);
  const totalW = iconSize + gap + textW;
  const startX = (width - totalW) / 2;
  const centerY = itemBoxY + 47;

  if (itemImg) {
    ctx.drawImage(itemImg, startX, centerY - iconSize / 2, iconSize, iconSize);
  } else {
    ctx.fillStyle = COLORS.popRed;
    ctx.textAlign = 'center';
    ctx.font = '900 22px sans-serif';
    ctx.fillText(fortune.itemIcon || '◆', startX + iconSize / 2, centerY);
  }

  ctx.fillStyle = COLORS.ink;
  drawFittedText(ctx, itemName, startX + iconSize + gap, centerY, maxTextW, 19, 14, '900', 'left');

  // --------------------------------------------------
  // クレジット
  // --------------------------------------------------

  if (creditText) {
    ctx.save();
    ctx.font = '700 13px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(String(creditText), 722, itemBoxY + itemBoxH + 26);
    ctx.restore();
  }

  // PNG生成
  return new Promise(resolve => {
    try {
      if (typeof canvas.toBlob !== 'function') {
        resolve(null);
        return;
      }

      canvas.toBlob(
        blob => resolve(blob || null),
        'image/png'
      );
    } catch (err) {
      console.error('PNG画像の生成に失敗しました。', err);
      resolve(null);
    }
  });
}

// PNGダウンロード
function downloadBlobAsPng(
  blob,
  filename = 'tata-omikuji-result.png'
) {
  if (!blob || typeof URL.createObjectURL !== 'function') {
    return false;
  }

  let url = '';

  try {
    url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

    return true;
  } catch (err) {
    if (url) URL.revokeObjectURL(url);

    console.error('PNGの保存に失敗しました。', err);
    return false;
  }
}

// 画像コピーまたはダウンロード
export async function copyResultImageOrDownload(
  resultData,
  finishOrder,
  spriteSrc
) {
  let blob = null;

  try {
    blob = await generateOmikujiImageBlob(
      resultData,
      finishOrder,
      spriteSrc
    );
  } catch (err) {
    console.error(
      'おみくじ画像の生成中にエラーが発生しました。',
      err
    );
  }

  if (!blob) {
    showToast('画像の生成に失敗しました');
    return;
  }

  // クリップボードへの画像コピー
  try {
    if (
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof ClipboardItem !== 'undefined'
    ) {
      const clipboardItem = new ClipboardItem({
        'image/png': blob
      });

      await navigator.clipboard.write([clipboardItem]);

      showToast('おみくじ画像をクリップボードにコピーしました！');
      return;
    }
  } catch (err) {
    // コピー非対応・権限エラー時はダウンロードへ
  }

  // コピーできない場合はPNG保存
  const downloaded = downloadBlobAsPng(blob);

  if (downloaded) {
    showToast('画像をPNGファイルとして保存しました！');
  } else {
    showToast('画像を保存できませんでした');
  }
}
