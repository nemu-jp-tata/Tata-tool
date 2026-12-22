// share-image.js
import { showToast } from './ui-helpers.js';

const ELEMENT_ASSET_FALLBACK = {
  '草': 'emoji_grass.webp',
  '炎': 'emoji_fire.webp',
  '雷': 'emoji_thunder.webp',
  '水': 'emoji_water.webp',
  '岩': 'emoji_rock.webp'
};

const COLORS = {
  ink: '#2c1810',
  muted: '#5c403c',
  popRed: '#f43f5e',
  popOrange: '#fb923c',
  popYellow: '#facc15',
  popCream: '#fffdf7',
  popCard: '#ffffff',
  popMint: '#a7f3d0',
  popSky: '#bae6fd',
  popPink: '#fbcfe8'
};

function resolveStreakVisual(streakCount) {
  const count = Math.max(0, Math.floor(Number(streakCount) || 0));

  if (count >= 5) {
    return {
      tier: 'legend',
      count,
      stampText: `${count}連勝！！`,
      topColor: '#ff2e4c',
      midColor: '#dc2626',
      botColor: '#991b1b'
    };
  }

  if (count >= 3) {
    return {
      tier: 'master',
      count,
      stampText: `${count}連勝！！`,
      topColor: '#ff3b5c',
      midColor: '#e11d48',
      botColor: '#9f1239'
    };
  }

  if (count >= 1) {
    return {
      tier: 'starter',
      count,
      stampText: `${count}連勝！！`,
      topColor: '#ef4444',
      midColor: '#dc2626',
      botColor: '#b91c1c'
    };
  }

  return {
    tier: 'reset',
    count: 0,
    stampText: '',
    topColor: null,
    midColor: null,
    botColor: null
  };
}

function extractStreakInfo(resultData) {
  const rawStreak =
    typeof resultData?.streak === 'object'
      ? resultData.streak?.current
      : (resultData?.streak ?? resultData?.streakCurrent ?? 0);

  const current = Math.max(0, Math.floor(Number(rawStreak) || 0));

  const rawBest =
    typeof resultData?.streak === 'object'
      ? resultData.streak?.best
      : (resultData?.bestStreak ?? resultData?.streakBest ?? current);

  const best = Math.max(current, Math.floor(Number(rawBest) || 0));
  const displayCount = Math.max(current, best);

  return { current, best, displayCount };
}

function getFortuneGradient(ctx, title, x, y, height = 76) {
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

function drawPopBox(ctx, x, y, w, h, r, fill, stroke = COLORS.ink, lineWidth = 3.5, shadowOffset = 5) {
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
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBrushStreakStamp(ctx, text, centerX, centerY, maxWidth, visual) {
  if (!text) return;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(-0.12);

  const fontSize = visual.tier === 'legend' ? 50 : 46;
  ctx.font = `900 ${fontSize}px "Noto Serif JP", "Dela Gothic One", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 濃い赤の影でくっきり浮かせる
  ctx.save();
  ctx.shadowColor = 'rgba(153, 27, 27, 0.45)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(text, 0, 0, maxWidth);
  ctx.restore();

  // 鮮烈な赤グラデーション
  const brushGrad = ctx.createLinearGradient(0, -fontSize * 0.6, 0, fontSize * 0.6);
  brushGrad.addColorStop(0, visual.topColor);
  brushGrad.addColorStop(0.55, visual.midColor);
  brushGrad.addColorStop(1, visual.botColor);

  ctx.fillStyle = brushGrad;
  ctx.fillText(text, 0, 0, maxWidth);

  // 殴り書き風の小さなはね
  ctx.fillStyle = visual.midColor;
  ctx.beginPath();
  ctx.ellipse(maxWidth * 0.40, -fontSize * 0.42, 7, 3, -0.5, 0, Math.PI * 2);
  ctx.ellipse(-maxWidth * 0.42, fontSize * 0.44, 6, 2.5, 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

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

function drawFittedText(
  ctx,
  text,
  x,
  y,
  maxWidth,
  baseSize,
  minSize,
  weight = '900',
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

function drawMultilineFittedText(
  ctx,
  text,
  x,
  centerY,
  maxWidth,
  baseSize = 21,
  minSize = 15,
  weight = '800'
) {
  const str = String(text ?? '');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${baseSize}px "M PLUS Rounded 1c", "M PLUS 2", sans-serif`;

  const lines = wrapTextLines(ctx, str, maxWidth);
  if (lines.length <= 1) {
    drawFittedText(ctx, str, x, centerY, maxWidth, baseSize, minSize, weight, 'left');
    ctx.restore();
    return;
  }

  const displayLines = lines.slice(0, 2);
  if (lines.length > 2) {
    displayLines[1] = `${displayLines[1].slice(0, Math.max(0, displayLines[1].length - 1))}…`;
  }

  const lineSize = Math.max(minSize, baseSize - 2);
  ctx.font = `${weight} ${lineSize}px "M PLUS Rounded 1c", "M PLUS 2", sans-serif`;
  const lineHeight = 26;
  const startY = centerY - lineHeight * 0.5;
  displayLines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight, maxWidth);
  });
  ctx.restore();
}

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
      const value = String(src).trim();
      if (/^https?:\/\//i.test(value)) {
        img.crossOrigin = 'anonymous';
      }
      img.src = value;
    } catch (_err) {
      resolve(null);
    }
  });
}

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

function cleanPoemText(text) {
  return String(text || '')
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .replace(/^[（(]|[）)]$/g, '')
    .trim();
}

function buildTopRankSummary(finishOrder) {
  if (!Array.isArray(finishOrder) || finishOrder.length === 0) {
    return '';
  }

  const medals = ['1位', '2位', '3位'];
  const parts = finishOrder.slice(0, 3).map((entry, idx) => {
    const name = typeof entry === 'string'
      ? entry
      : (entry?.name || entry?.racerName || '');
    return name ? `${medals[idx]}:${name}` : '';
  }).filter(Boolean);

  return parts.length > 0 ? `レース結果: ${parts.join(' / ')}` : '';
}

export async function generateOmikujiImageBlob(
  resultData,
  finishOrder = [],
  spriteSrc = '',
  creditText = 'Created by nemu'
) {
  if (!resultData || typeof resultData !== 'object') {
    console.warn('画像生成に必要な結果データがありません。');
    return null;
  }

  const fortune = resultData.fortune || {};
  const streakInfo = extractStreakInfo(resultData);
  const streakVisual = resolveStreakVisual(streakInfo.displayCount);
  const width = 1080;
  const height = 1420; // 縦長レイアウト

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

  // 背景
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#ffedd5');
  bgGrad.addColorStop(0.5, '#ffe4e6');
  bgGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
  for (let y = 20; y < height; y += 44) {
    for (let x = (y % 88 === 20 ? 20 : 42); x < width; x += 44) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  drawPopBox(ctx, 44, 44, width - 88, height - 88, 32, COLORS.popCream, COLORS.ink, 5, 8);

  ctx.save();
  ctx.strokeStyle = COLORS.popRed;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 12]);
  drawRoundRect(ctx, 66, 66, width - 132, height - 132, 24);
  ctx.stroke();
  ctx.restore();

  // 四隅のスパークル
  drawSparkle(ctx, 20, 20, 12, 4.5, COLORS.popYellow);
  drawSparkle(ctx, width - 20, 20, 12, 4.5, COLORS.popSky);
  drawSparkle(ctx, 20, height - 20, 12, 4.5, COLORS.popPink);
  drawSparkle(ctx, width - 20, height - 20, 12, 4.5, COLORS.popMint);

  // ヘッダー
  const headerGrad = ctx.createLinearGradient(88, 88, width - 88, 208);
  headerGrad.addColorStop(0, '#f43f5e');
  headerGrad.addColorStop(0.55, '#fb7185');
  headerGrad.addColorStop(1, '#fb923c');
  drawPopBox(ctx, 88, 88, width - 176, 120, 22, headerGrad, COLORS.ink, 4, 5);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 22px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('★ 謹賀新年・新春おみくじ大レース ★', width / 2, 122);

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 6;
  ctx.font = '900 34px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.strokeText('モンスターサバイバル 新年タタおみくじ大レース', width / 2, 174, width - 220);
  ctx.fillText('モンスターサバイバル 新年タタおみくじ大レース', width / 2, 174, width - 220);
  ctx.restore();

  // レアリティバッジ＋推しタタバッジ
  const rarityText = String(fortune.rarity || '新春開運');
  const oshiName = String(resultData.racerName || '').trim();
  const badgeY = 228;
  const badgeH = 52;

  if (oshiName) {
    drawPopBox(ctx, 96, badgeY, 390, badgeH, 24, COLORS.popYellow, COLORS.ink, 3.5, 4);
    ctx.fillStyle = COLORS.ink;
    drawFittedText(ctx, `✦ ${rarityText} ✦`, 291, badgeY + badgeH / 2, 360, 22, 16, '900', 'center');

    drawPopBox(ctx, 504, badgeY, 480, badgeH, 24, '#ffffff', COLORS.ink, 3.5, 4);
    ctx.fillStyle = COLORS.popRed;
    drawFittedText(ctx, `★ 推しタタ: ${oshiName}`, 744, badgeY + badgeH / 2, 450, 22, 16, '900', 'center');
  } else {
    drawPopBox(ctx, 96, badgeY, width - 192, badgeH, 24, COLORS.popYellow, COLORS.ink, 3.5, 4);
    ctx.fillStyle = COLORS.ink;
    drawFittedText(ctx, `✦ ${rarityText} ✦`, width / 2, badgeY + badgeH / 2, width - 230, 23, 17, '900', 'center');
  }

  // メイン結果エリア
  const mainY = 302;
  const mainH = 264;
  drawPopBox(ctx, 96, mainY, width - 192, mainH, 24, COLORS.popCard, COLORS.ink, 4, 5.5);

  const thumbGrad = ctx.createLinearGradient(120, mainY + 22, 336, mainY + mainH - 22);
  thumbGrad.addColorStop(0, '#fef08a');
  thumbGrad.addColorStop(0.55, '#bae6fd');
  thumbGrad.addColorStop(1, '#fbcfe8');
  drawPopBox(ctx, 120, mainY + 22, 216, mainH - 44, 20, thumbGrad, COLORS.ink, 3.5, 4);

  const imageSpriteSrc = spriteSrc || resultData.spriteSrc || '';
  const elementAsset = getAssetUrl(resolveElementAsset(resultData));
  const itemAsset = getAssetUrl(resolveItemAsset(resultData));

  const [charImg, elementImg, itemImg] = await Promise.all([
    loadImageSafe(imageSpriteSrc),
    loadImageSafe(elementAsset),
    loadImageSafe(itemAsset)
  ]);

  if (charImg) {
    const pad = 14;
    const boxW = 216 - pad * 2;
    const boxH = (mainH - 44) - pad * 2;
    const ratio = Math.min(boxW / charImg.width, boxH / charImg.height);
    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;
    const dx = 120 + (216 - dw) / 2;
    const dy = mainY + 22 + (mainH - 44 - dh) / 2;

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
    ctx.font = '900 30px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(resultData.racerName || 'タタ', 228, mainY + mainH / 2, 180);
  }

  const textX = 362;
  const cardRight = width - 122;
  const textMaxW = cardRight - textX;

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.muted;
  drawFittedText(ctx, resultData.triggerText || '', textX, mainY + 52, textMaxW, 24, 16, '900', 'left');

  const fortuneTitle = String(fortune.title || '吉');
  const stampAreaW = streakVisual.stampText ? 275 : 0;
  const titleMaxW = Math.max(240, textMaxW - stampAreaW - 18);

  ctx.save();
  ctx.font = '900 76px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(44, 24, 16, 0.32)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(fortuneTitle, textX, mainY + 132, titleMaxW);

  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeText(fortuneTitle, textX, mainY + 132, titleMaxW);

  ctx.fillStyle = getFortuneGradient(ctx, fortuneTitle, textX, mainY + 132, 88);
  ctx.fillText(fortuneTitle, textX, mainY + 132, titleMaxW);
  ctx.restore();

  // 『○○吉』の右側の空いているスペースに鮮やかな赤の習字／殴り書き風連勝スタンプ
  if (streakVisual.stampText) {
    drawBrushStreakStamp(
      ctx,
      streakVisual.stampText,
      cardRight - stampAreaW * 0.5,
      mainY + 132,
      stampAreaW,
      streakVisual
    );
  }

  const skillY = mainY + 216;
  drawRoundRect(ctx, textX, skillY - 25, textMaxW, 50, 24);
  ctx.fillStyle = '#fff7ed';
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  const elemIconSize = 30;
  if (elementImg) {
    ctx.drawImage(elementImg, textX + 14, skillY - elemIconSize / 2, elemIconSize, elemIconSize);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.popRed;
    ctx.font = '900 22px sans-serif';
    ctx.fillText(resultData.elementIcon || '◆', textX + 14 + elemIconSize / 2, skillY);
  }

  ctx.fillStyle = COLORS.ink;
  const skillLabel = `${resultData.element || ''}属性 / ${resultData.skill || ''}`;
  drawFittedText(ctx, skillLabel, textX + 54, skillY, textMaxW - 68, 21, 15, '900', 'left');

  // ポエム
  const poemBoxX = 96;
  const poemBoxY = 592;
  const poemBoxW = width - 192;
  const poemBoxH = 132;

  drawPopBox(ctx, poemBoxX, poemBoxY, poemBoxW, poemBoxH, 22, '#fff7ed', COLORS.ink, 3.5, 5);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.popRed;
  ctx.font = '900 21px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('★ クレイジー博士のポエム ★', width / 2, poemBoxY + 32);

  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 26px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  const poemLines = wrapTextLines(ctx, poemBody, poemBoxW - 76).slice(0, 2);

  if (poemLines.length === 1) {
    ctx.fillText(poemLines[0], width / 2, poemBoxY + 86, poemBoxW - 76);
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, poemBoxY + 72 + i * 34, poemBoxW - 76);
    });
  }

  // 今年の運勢（4項目）
  const items = [
    { label: 'ゾンビラッシュ運', text: fortune.zombieRush, badgeBg: '#fda4af', badgeText: '#881337' },
    { label: '金運・お年玉', text: fortune.money, badgeBg: '#fde047', badgeText: '#713f12' },
    { label: '仕事・学業', text: fortune.work, badgeBg: '#7dd3fc', badgeText: '#0c4a6e' },
    { label: '対人・恋愛', text: fortune.love, badgeBg: '#f9a8d4', badgeText: '#831843' }
  ];

  const sectionX = 96;
  const sectionY = 752;
  const sectionW = width - 192;
  const rowHeight = 76;
  const rowGap = 12;
  const sectionHeaderH = 48;
  const sectionH = sectionHeaderH + items.length * rowHeight + (items.length - 1) * rowGap + 24;

  drawPopBox(ctx, sectionX, sectionY, sectionW, sectionH, 24, '#fef9c3', COLORS.ink, 4, 5.5);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 24px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('今年の運勢', width / 2, sectionY + 27);

  let yCursor = sectionY + sectionHeaderH + 4;
  const badgeW = 236;
  const itemTextX = sectionX + 26 + badgeW + 22;
  const itemTextMaxW = sectionX + sectionW - 26 - itemTextX;

  items.forEach(it => {
    drawRoundRect(ctx, sectionX + 18, yCursor, sectionW - 36, rowHeight, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    drawRoundRect(ctx, sectionX + 28, yCursor + 11, badgeW, rowHeight - 22, 12);
    ctx.fillStyle = it.badgeBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = it.badgeText;
    ctx.font = '900 21px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.label, sectionX + 28 + badgeW / 2, yCursor + rowHeight / 2);

    ctx.fillStyle = COLORS.ink;
    drawMultilineFittedText(
      ctx,
      String(it.text ?? ''),
      itemTextX,
      yCursor + rowHeight / 2,
      itemTextMaxW,
      21,
      15.5,
      '800'
    );

    yCursor += rowHeight + rowGap;
  });

  // 開運アイテム
  const itemBoxY = sectionY + sectionH + 24;
  const itemBoxH = 104;

  const itemGrad = ctx.createLinearGradient(96, itemBoxY, width - 96, itemBoxY + itemBoxH);
  itemGrad.addColorStop(0, '#fbcfe8');
  itemGrad.addColorStop(0.5, '#fef08a');
  itemGrad.addColorStop(1, '#bae6fd');

  drawPopBox(ctx, 96, itemBoxY, width - 192, itemBoxH, 22, itemGrad, COLORS.ink, 4, 5);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 19px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ 開運アイテム ✦', width / 2, itemBoxY + 29);

  const itemName = String(fortune.itemName || '');
  const iconSize = 38;
  const gap = 14;

  ctx.font = '900 28px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  const maxInnerW = 816;
  const maxTextW = maxInnerW - iconSize - gap;
  const textW = Math.min(ctx.measureText(itemName).width, maxTextW);
  const totalW = iconSize + gap + textW;
  const startX = (width - totalW) / 2;
  const centerY = itemBoxY + 70;

  if (itemImg) {
    ctx.drawImage(itemImg, startX, centerY - iconSize / 2, iconSize, iconSize);
  } else {
    ctx.fillStyle = COLORS.popRed;
    ctx.textAlign = 'center';
    ctx.font = '900 28px sans-serif';
    ctx.fillText(fortune.itemIcon || '◆', startX + iconSize / 2, centerY);
  }

  ctx.fillStyle = COLORS.ink;
  drawFittedText(ctx, itemName, startX + iconSize + gap, centerY, maxTextW, 28, 20, '900', 'left');

  // フッター
  const footerY = height - 102;
  const rankSummary = buildTopRankSummary(finishOrder);

  if (rankSummary) {
    ctx.save();
    ctx.font = '900 19px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;
    drawFittedText(ctx, rankSummary, 96, footerY, 640, 19, 15, '900', 'left');
    ctx.restore();
  }

  if (creditText) {
    ctx.save();
    ctx.font = '800 19px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(String(creditText), width - 96, footerY);
    ctx.restore();
  }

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

export async function downloadOmikujiImage(
  resultData,
  finishOrder = [],
  spriteSrc = '',
  filename = 'tata-omikuji-result.png',
  creditText = 'Created by nemu'
) {
  let blob = null;

  try {
    blob = await generateOmikujiImageBlob(
      resultData,
      finishOrder,
      spriteSrc,
      creditText
    );
  } catch (err) {
    console.error('おみくじ画像の生成中にエラーが発生しました。', err);
    return false;
  }

  if (!blob) {
    return false;
  }

  return downloadBlobAsPng(blob, filename);
}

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
    showToast('画像の生成に失敗しました。時間をおいて再度お試しください。');
    return;
  }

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
  } catch (_err) {
    // 端末やブラウザの制限で画像コピーできない場合は案内へ
  }

  showToast('この環境では画像コピーに非対応のため、画像のダウンロードをご利用ください。');
}
