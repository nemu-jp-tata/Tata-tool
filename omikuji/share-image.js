// share-image.js
import { showToast } from './ui-helpers.js';

const ELEMENT_ASSET_FALLBACK = {
  '草': 'emoji_grass.webp',
  '炎': 'emoji_fire.webp',
  '雷': 'emoji_thunder.webp',
  '水': 'emoji_water.webp',
  '岩': 'emoji_rock.webp'
};

const CRAZY_DOCTOR_ASSET = './assets/emoji_crazy_doctor.webp';
const BIPAPI_ASSET = './assets/emoji_bipapi.webp';
const BIRIMO_ASSET = './assets/emoji_birimo.webp';

const POP_DISPLAY_FONT = '"Dela Gothic One", "M PLUS Rounded 1c", "Noto Sans JP", sans-serif';
const POP_BODY_FONT = '"M PLUS Rounded 1c", "Noto Sans JP", sans-serif';
const RENDER_SCALE = 2;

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

const KINSOKU_HEAD = new Set([
  '！', '？', '!', '?', '。', '、', '）', '」', '』', '…', 'ー'
]);

const imageCache = new Map();
let fontsReadyPromise = null;
let cachedBlobEntry = { key: '', promise: null, blob: null };

function ensureFontsReady() {
  if (fontsReadyPromise) return fontsReadyPromise;
  if (typeof document === 'undefined' || !document.fonts?.ready) {
    fontsReadyPromise = Promise.resolve();
    return fontsReadyPromise;
  }
  fontsReadyPromise = Promise.race([
    document.fonts.ready,
    new Promise(resolve => setTimeout(resolve, 450))
  ]).catch(() => {});
  return fontsReadyPromise;
}

function cleanPoemText(text) {
  let out = String(text || '').trim();
  out = out.replace(/[（(][^）)]*[）)]\s*$/, '').trim();
  while (
    (out.startsWith('「') && out.endsWith('」')) ||
    (out.startsWith('『') && out.endsWith('』'))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

function resolvePlayerHeading(resultData) {
  const explicitHeading = String(resultData?.headingText || '').trim();
  if (explicitHeading) return explicitHeading;

  const cleanName = String(resultData?.playerName || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);

  return cleanName ? `${cleanName}さんの2027年の運勢` : '2027年の運勢';
}

function drawCrispImage(ctx, img, dx, dy, dw, dh, filterCss = 'contrast(1.09) saturate(1.06)') {
  if (!img) return;
  const x = Math.round(dx);
  const y = Math.round(dy);
  const w = Math.max(1, Math.round(dw));
  const h = Math.max(1, Math.round(dh));

  ctx.save();
  try {
    if (filterCss && 'filter' in ctx) {
      ctx.filter = filterCss;
    }
  } catch {
    // filter未対応環境は無視
  }
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

function drawFloatingMascot(ctx, img, cx, cy, maxSize, flipX = false) {
  if (!img) return;
  const ratio = Math.min(maxSize / img.width, maxSize / img.height);
  const dw = img.width * ratio;
  const dh = img.height * ratio;

  ctx.save();
  ctx.shadowColor = 'rgba(44, 24, 16, 0.36)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;

  if (flipX) {
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(-1, 1);
    drawCrispImage(ctx, img, -dw / 2, -dh / 2, dw, dh, 'contrast(1.1) saturate(1.08)');
  } else {
    drawCrispImage(ctx, img, cx - dw / 2, cy - dh / 2, dw, dh, 'contrast(1.1) saturate(1.08)');
  }
  ctx.restore();
}

function drawSeigaihaPattern(ctx, width, height, strokeColor = 'rgba(225, 29, 72, 0.11)', radius = 26) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;

  const stepX = radius * 2;
  const stepY = radius * 1.15;

  for (let row = -1; row <= Math.ceil(height / stepY) + 1; row++) {
    const y = row * stepY;
    const offsetX = (row % 2) * radius;
    for (let x = -stepX; x <= width + stepX; x += stepX) {
      const cx = x + offsetX;
      for (let r = radius; r >= radius * 0.35; r -= radius * 0.28) {
        ctx.beginPath();
        ctx.arc(cx, y, r, Math.PI, 0, false);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawAsanohaBorder(ctx, x, y, w, h, strokeColor = 'rgba(190, 18, 60, 0.48)') {
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 24);
  ctx.clip();

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.2;
  const cell = 24;
  for (let gx = x - cell; gx <= x + w + cell; gx += cell) {
    for (let gy = y - cell; gy <= y + h + cell; gy += cell) {
      const cx = gx + cell * 0.5;
      const cy = gy + cell * 0.5;
      for (let i = 0; i < 6; i++) {
        const a1 = (i * Math.PI) / 3;
        const a2 = ((i + 1) * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * cell * 0.52, cy + Math.sin(a1) * cell * 0.52);
        ctx.moveTo(cx + Math.cos(a1) * cell * 0.52, cy + Math.sin(a1) * cell * 0.52);
        ctx.lineTo(cx + Math.cos(a2) * cell * 0.52, cy + Math.sin(a2) * cell * 0.52);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawMascotBadge(ctx, img, cx, cy, size, bgFill = '#fff7ed', fallbackText = '★') {
  const r = size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + 2.5, cy + 3, r, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.ink;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bgFill;
  ctx.fill();
  ctx.clip();

  if (img) {
    const ratio = Math.max(size / img.width, size / img.height);
    const dw = img.width * ratio;
    const dh = img.height * ratio;
    drawCrispImage(ctx, img, cx - dw / 2, cy - dh / 2, dw, dh, 'contrast(1.1) saturate(1.08)');
  } else {
    ctx.fillStyle = COLORS.ink;
    ctx.font = `900 ${Math.round(size * 0.5)}px ${POP_BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackText, cx, cy);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function resolveStreakVisual(streakCount) {
  const count = Math.max(0, Math.floor(Number(streakCount) || 0));

  if (count >= 10) {
    return {
      tier: 'mythic',
      count,
      stampText: `${count}連勝!!`,
      fontSize: 44,
      topColor: '#fef08a',
      midColor: '#ff1e42',
      botColor: '#7f1d1d',
      ringColor: '#991b1b',
      outerRingWidth: 10.5,
      innerRingWidth: 3.5,
      dashPattern: [10, 4],
      ringAlpha: 1.0,
      shadowAlpha: 0.55,
      bgAlpha: 0.99
    };
  }

  if (count >= 5) {
    return {
      tier: 'legend',
      count,
      stampText: `${count}連勝!!`,
      fontSize: 42,
      topColor: '#fef08a',
      midColor: '#ff2e4c',
      botColor: '#991b1b',
      ringColor: '#b91b1b',
      outerRingWidth: 9.5,
      innerRingWidth: 3.2,
      dashPattern: [12, 4.5],
      ringAlpha: 0.98,
      shadowAlpha: 0.5,
      bgAlpha: 0.98
    };
  }

  if (count >= 3) {
    return {
      tier: 'master',
      count,
      stampText: `${count}連勝!!`,
      fontSize: 40,
      topColor: '#fde047',
      midColor: '#e11d48',
      botColor: '#9f1239',
      ringColor: '#e11d48',
      outerRingWidth: 8,
      innerRingWidth: 2.8,
      dashPattern: [14, 5.5],
      ringAlpha: 0.96,
      shadowAlpha: 0.45,
      bgAlpha: 0.97
    };
  }

  if (count >= 1) {
    return {
      tier: 'starter',
      count,
      stampText: `${count}連勝!!`,
      fontSize: 38,
      topColor: '#fef08a',
      midColor: '#dc2626',
      botColor: '#991b1b',
      ringColor: '#ef4444',
      outerRingWidth: 6.5,
      innerRingWidth: 2.2,
      dashPattern: [18, 8],
      ringAlpha: 0.92,
      shadowAlpha: 0.4,
      bgAlpha: 0.96
    };
  }

  return {
    tier: 'reset',
    count: 0,
    stampText: '',
    fontSize: 0,
    topColor: null,
    midColor: null,
    botColor: null,
    ringColor: null,
    outerRingWidth: 0,
    innerRingWidth: 0,
    dashPattern: [],
    ringAlpha: 0,
    shadowAlpha: 0,
    bgAlpha: 0
  };
}

function extractStreakInfo(resultData) {
  const rawEvaluated =
    resultData?.evaluatedStreak ??
    (typeof resultData?.streak === 'object'
      ? resultData.streak?.current
      : (resultData?.streak ?? resultData?.streakCurrent ?? 0));

  const current = Math.max(0, Math.floor(Number(rawEvaluated) || 0));

  const rawBest =
    typeof resultData?.streak === 'object'
      ? resultData.streak?.best
      : (resultData?.bestStreak ?? resultData?.streakBest ?? current);

  const best = Math.max(current, Math.floor(Number(rawBest) || 0));
  const isStreakRecord = Boolean(resultData?.isStreakRecord) && current > 0;

  return { current, best, displayCount: current, isStreakRecord };
}

function getFortuneGradient(ctx, title, x, y, height = 104) {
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
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const radius = Math.max(0, Math.min(r, rw / 2, rh / 2));

  ctx.beginPath();

  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(rx, ry, rw, rh, radius);
    return;
  }

  ctx.moveTo(rx + radius, ry);
  ctx.lineTo(rx + rw - radius, ry);
  ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + radius);
  ctx.lineTo(rx + rw, ry + rh - radius);
  ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - radius, ry + rh);
  ctx.lineTo(rx + radius, ry + rh);
  ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - radius);
  ctx.lineTo(rx, ry + radius);
  ctx.quadraticCurveTo(rx, ry, rx + radius, ry);
  ctx.closePath();
}

function drawPopBox(
  ctx,
  x,
  y,
  w,
  h,
  r,
  fill,
  stroke = COLORS.ink,
  lineWidth = 3.5,
  shadowOffset = 5
) {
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

function drawBrushStreakStamp(ctx, text, centerX, centerY, maxWidth, visual, isStreakRecord = false) {
  if (!text) return;

  ctx.save();
  ctx.translate(Math.round(centerX), Math.round(centerY));
  ctx.rotate(-0.08);

  const radius = 96;
  const stampColor = visual.ringColor || visual.midColor || '#dc2626';

  ctx.save();
  ctx.globalAlpha = visual.bgAlpha ?? 0.97;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#fffdf7';
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = visual.ringAlpha ?? 0.96;
  ctx.strokeStyle = stampColor;

  ctx.beginPath();
  ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
  ctx.lineWidth = visual.outerRingWidth || 8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius - 13, 0, Math.PI * 2);
  ctx.lineWidth = visual.innerRingWidth || 3;
  if (Array.isArray(visual.dashPattern) && visual.dashPattern.length > 0) {
    ctx.setLineDash(visual.dashPattern);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (isStreakRecord) {
    drawPopBox(ctx, -60, -radius - 14, 120, 32, 13, COLORS.popYellow, COLORS.ink, 3, 3);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `900 18px ${POP_BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1位記録', 0, -radius + 2);
  }

  const innerTextMaxW = Math.min(maxWidth, (radius - 14) * 1.85);
  let fontSize = visual.fontSize || 38;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  while (fontSize > 22) {
    ctx.font = `${fontSize}px ${POP_DISPLAY_FONT}`;
    if (ctx.measureText(text).width <= innerTextMaxW) break;
    fontSize -= 1;
  }

  ctx.font = `${fontSize}px ${POP_DISPLAY_FONT}`;

  ctx.save();
  ctx.shadowColor = `rgba(44, 24, 16, ${visual.shadowAlpha ?? 0.45})`;
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 3.5;
  ctx.lineWidth = 9.5;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeText(text, 0, 0, innerTextMaxW);
  ctx.restore();

  ctx.save();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(text, 0, 0, innerTextMaxW);
  ctx.restore();

  const brushGrad = ctx.createLinearGradient(0, -fontSize * 0.65, 0, fontSize * 0.65);
  brushGrad.addColorStop(0, visual.topColor || '#fef08a');
  brushGrad.addColorStop(0.45, visual.midColor || '#e11d48');
  brushGrad.addColorStop(1, visual.botColor || '#881337');

  ctx.fillStyle = brushGrad;
  ctx.fillText(text, 0, 0, innerTextMaxW);

  ctx.restore();
}

function wrapTextLines(ctx, text, maxWidth) {
  const chars = Array.from(String(text ?? ''));
  const lines = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = current + ch;

    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      if (KINSOKU_HEAD.has(ch) && current.length > 1) {
        const lastChar = current.slice(-1);
        lines.push(current.slice(0, -1));
        current = lastChar + ch;
      } else {
        lines.push(current);
        current = ch;
      }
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
    ctx.font = `${weight} ${size}px ${POP_BODY_FONT}`;

    if (ctx.measureText(str).width <= maxWidth) break;

    size -= 0.5;
  }

  ctx.font = `${weight} ${size}px ${POP_BODY_FONT}`;
  ctx.fillText(str, Math.round(x), Math.round(y), maxWidth);
  ctx.restore();
}

function drawMultilineFittedText(
  ctx,
  text,
  x,
  centerY,
  maxWidth,
  baseSize = 28,
  minSize = 21,
  weight = '900'
) {
  const str = String(text ?? '');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${baseSize}px ${POP_BODY_FONT}`;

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

  const lineSize = Math.max(minSize, baseSize - 1);
  ctx.font = `${weight} ${lineSize}px ${POP_BODY_FONT}`;
  const lineHeight = 34;
  const startY = centerY - lineHeight * 0.5;
  displayLines.forEach((line, idx) => {
    ctx.fillText(line, Math.round(x), Math.round(startY + idx * lineHeight), maxWidth);
  });
  ctx.restore();
}

function loadImageSafe(src) {
  const value = String(src || '').trim();
  if (!value || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  if (imageCache.has(value)) {
    return imageCache.get(value);
  }

  const promise = new Promise(resolve => {
    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      resolve(img.naturalWidth > 0 ? img : null);
    };

    img.onerror = () => {
      imageCache.delete(value);
      resolve(null);
    };

    try {
      if (/^https?:\/\//i.test(value)) {
        img.crossOrigin = 'anonymous';
      }
      img.src = value;
    } catch {
      imageCache.delete(value);
      resolve(null);
    }
  });

  imageCache.set(value, promise);
  return promise;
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

function buildCacheKey(resultData, finishOrder, spriteSrc, creditText) {
  const ranks = Array.isArray(finishOrder)
    ? finishOrder.slice(0, 3).map(e => (typeof e === 'string' ? e : (e?.name || e?.racerName || ''))).join(',')
    : '';
  return JSON.stringify({
    heading: resolvePlayerHeading(resultData),
    racer: resultData?.racerName || '',
    trigger: resultData?.triggerText || '',
    streak: resultData?.evaluatedStreak ?? resultData?.streak ?? 0,
    record: Boolean(resultData?.isStreakRecord),
    title: resultData?.fortune?.title || '',
    rarity: resultData?.fortune?.rarity || '',
    poem: resultData?.poemBody || resultData?.fortune?.poem || '',
    item: resultData?.fortune?.itemName || '',
    sprite: spriteSrc || resultData?.spriteSrc || '',
    ranks,
    credit: creditText
  });
}

export function preloadShareAssets() {
  ensureFontsReady();
  const staticAssets = [
    CRAZY_DOCTOR_ASSET,
    BIPAPI_ASSET,
    BIRIMO_ASSET,
    ...Object.values(ELEMENT_ASSET_FALLBACK).map(getAssetUrl)
  ];
  staticAssets.forEach(src => {
    loadImageSafe(src);
  });
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', preloadShareAssets, { once: true });
  } else {
    preloadShareAssets();
  }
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

  await ensureFontsReady();

  const fortune = resultData.fortune || {};
  const streakInfo = extractStreakInfo(resultData);
  const streakVisual = resolveStreakVisual(streakInfo.displayCount);
  const playerHeading = resolvePlayerHeading(resultData);
  const width = 1080;
  const height = 1440;

  const canvas = document.createElement('canvas');
  if (!canvas) return null;

  canvas.width = width * RENDER_SCALE;
  canvas.height = height * RENDER_SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.warn('Canvasを利用できません。');
    return null;
  }

  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.textBaseline = 'middle';

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#ffedd5');
  bgGrad.addColorStop(0.5, '#ffe4e6');
  bgGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 和柄：外周背景に青海波を重ねる
  drawSeigaihaPattern(ctx, width, height, 'rgba(225, 29, 72, 0.10)', 28);

  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.07)';
  for (let y = 20; y < height; y += 44) {
    for (let x = (y % 88 === 20 ? 20 : 42); x < width; x += 44) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  drawPopBox(ctx, 44, 44, width - 88, height - 88, 32, COLORS.popCream, COLORS.ink, 5, 8);

  // 和柄：カード外枠に麻の葉アクセント
  drawAsanohaBorder(ctx, 64, 64, width - 128, height - 128, 'rgba(190, 18, 60, 0.34)');

  ctx.save();
  ctx.strokeStyle = COLORS.popRed;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 12]);
  drawRoundRect(ctx, 68, 68, width - 136, height - 136, 24);
  ctx.stroke();
  ctx.restore();

  drawSparkle(ctx, 20, 20, 12, 4.5, COLORS.popYellow);
  drawSparkle(ctx, width - 20, 20, 12, 4.5, COLORS.popSky);
  drawSparkle(ctx, 20, height - 20, 12, 4.5, COLORS.popPink);
  drawSparkle(ctx, width - 20, height - 20, 12, 4.5, COLORS.popMint);

  const imageSpriteSrc = spriteSrc || resultData.spriteSrc || '';
  const elementAsset = getAssetUrl(resolveElementAsset(resultData));
  const itemAsset = getAssetUrl(resolveItemAsset(resultData));

  const [charImg, elementImg, itemImg, doctorImg, bipapiImg, birimoImg] = await Promise.all([
    loadImageSafe(imageSpriteSrc),
    loadImageSafe(elementAsset),
    loadImageSafe(itemAsset),
    loadImageSafe(CRAZY_DOCTOR_ASSET),
    loadImageSafe(BIPAPI_ASSET),
    loadImageSafe(BIRIMO_ASSET)
  ]);

  const headerGrad = ctx.createLinearGradient(88, 88, width - 88, 212);
  headerGrad.addColorStop(0, '#9f1239');
  headerGrad.addColorStop(0.55, '#e11d48');
  headerGrad.addColorStop(1, '#ea580c');
  drawPopBox(ctx, 88, 88, width - 176, 124, 22, headerGrad, COLORS.ink, 4, 5);

  // ヘッダー内にも控えめな青海波パターン
  ctx.save();
  drawRoundRect(ctx, 90, 90, width - 180, 120, 20);
  ctx.clip();
  drawSeigaihaPattern(ctx, width, 220, 'rgba(254, 240, 138, 0.14)', 22);
  ctx.restore();

  const headerTextMaxW = width - 456;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  drawFittedText(
    ctx,
    `★ ${playerHeading} ★`,
    Math.round(width / 2),
    123,
    headerTextMaxW,
    29,
    20,
    '900',
    'center'
  );

  ctx.save();
  const titleGrad = ctx.createLinearGradient(0, 152, 0, 202);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.65, '#ffffff');
  titleGrad.addColorStop(1, '#fef9c3');

  ctx.fillStyle = titleGrad;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 7.5;
  ctx.font = `39px ${POP_DISPLAY_FONT}`;
  ctx.strokeText('モンスターサバイバル 新年タタおみくじ大レース', Math.round(width / 2), 178, headerTextMaxW);
  ctx.fillText('モンスターサバイバル 新年タタおみくじ大レース', Math.round(width / 2), 178, headerTextMaxW);
  ctx.restore();

  // 左右のbipapi・birimoを少し大きく配置
  drawFloatingMascot(ctx, bipapiImg, 122, 148, 152, false);
  drawFloatingMascot(ctx, birimoImg, width - 116, 146, 166, false);

  const rarityText = String(fortune.rarity || '新春開運');
  const oshiName = String(resultData.racerName || '').trim();
  const badgeY = 232;
  const badgeH = 56;

  if (oshiName) {
    drawPopBox(ctx, 96, badgeY, 390, badgeH, 24, COLORS.popYellow, COLORS.ink, 3.5, 4);
    ctx.fillStyle = COLORS.ink;
    drawFittedText(ctx, `✦ ${rarityText} ✦`, 291, badgeY + badgeH / 2, 360, 28, 20, '900', 'center');

    drawPopBox(ctx, 504, badgeY, 480, badgeH, 24, '#ffffff', COLORS.ink, 3.5, 4);
    ctx.fillStyle = COLORS.popRed;
    drawFittedText(ctx, `★ 推しタタ: ${oshiName}`, 744, badgeY + badgeH / 2, 450, 28, 20, '900', 'center');
  } else {
    drawPopBox(ctx, 96, badgeY, width - 192, badgeH, 24, COLORS.popYellow, COLORS.ink, 3.5, 4);
    ctx.fillStyle = COLORS.ink;
    drawFittedText(ctx, `✦ ${rarityText} ✦`, width / 2, badgeY + badgeH / 2, width - 230, 29, 21, '900', 'center');
  }

  const mainY = 308;
  const mainH = 274;
  drawPopBox(ctx, 96, mainY, width - 192, mainH, 24, COLORS.popCard, COLORS.ink, 4, 5.5);

  const thumbGrad = ctx.createLinearGradient(120, mainY + 24, 336, mainY + mainH - 24);
  thumbGrad.addColorStop(0, '#fef08a');
  thumbGrad.addColorStop(0.55, '#bae6fd');
  thumbGrad.addColorStop(1, '#fbcfe8');
  drawPopBox(ctx, 120, mainY + 24, 216, mainH - 48, 20, thumbGrad, COLORS.ink, 3.5, 4);

  if (charImg) {
    const pad = 14;
    const boxW = 216 - pad * 2;
    const boxH = (mainH - 48) - pad * 2;
    const ratio = Math.min(boxW / charImg.width, boxH / charImg.height);
    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;
    const dx = 120 + (216 - dw) / 2;
    const dy = mainY + 24 + (mainH - 48 - dh) / 2;

    ctx.save();
    if (resultData.flipX) {
      ctx.translate(Math.round(dx + dw / 2), Math.round(dy + dh / 2));
      ctx.scale(-1, 1);
      drawCrispImage(ctx, charImg, -dw / 2, -dh / 2, dw, dh, 'contrast(1.1) saturate(1.07)');
    } else {
      drawCrispImage(ctx, charImg, dx, dy, dw, dh, 'contrast(1.1) saturate(1.07)');
    }
    ctx.restore();
  } else {
    ctx.fillStyle = COLORS.ink;
    ctx.font = `900 34px ${POP_BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(resultData.racerName || 'タタ', 228, Math.round(mainY + mainH / 2), 180);
  }

  const textX = 362;
  const cardRight = width - 122;

  const hasStamp = Boolean(streakVisual.stampText);
  const stampDiameter = 200;
  const stampGap = hasStamp ? 16 : 0;
  const contentRight = hasStamp ? cardRight - stampDiameter - stampGap : cardRight;
  const contentMaxW = Math.max(180, contentRight - textX);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.muted;
  drawFittedText(
    ctx,
    resultData.triggerText || '',
    textX,
    mainY + 46,
    contentMaxW,
    28,
    20,
    '900',
    'left'
  );

  const fortuneTitle = String(fortune.title || '吉');

  ctx.save();
  let titleSize = 94;
  ctx.font = `${titleSize}px ${POP_DISPLAY_FONT}`;
  while (titleSize > 58 && ctx.measureText(fortuneTitle).width > contentMaxW) {
    titleSize -= 2;
    ctx.font = `${titleSize}px ${POP_DISPLAY_FONT}`;
  }
  ctx.textAlign = 'left';

  ctx.shadowColor = 'rgba(44, 24, 16, 0.42)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 5.5;
  ctx.lineWidth = 19;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeText(fortuneTitle, textX, Math.round(mainY + 132), contentMaxW);

  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(fortuneTitle, textX, Math.round(mainY + 132), contentMaxW);

  ctx.fillStyle = getFortuneGradient(ctx, fortuneTitle, textX, mainY + 132, 108);
  ctx.fillText(fortuneTitle, textX, Math.round(mainY + 132), contentMaxW);
  ctx.restore();

  if (hasStamp) {
    drawBrushStreakStamp(
      ctx,
      streakVisual.stampText,
      cardRight - stampDiameter * 0.5,
      mainY + mainH * 0.5,
      stampDiameter - 12,
      streakVisual,
      streakInfo.isStreakRecord
    );
  }

  const skillY = mainY + 228;
  drawRoundRect(ctx, textX, skillY - 27, contentMaxW, 54, 24);
  ctx.fillStyle = '#fff7ed';
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  const elemIconSize = 34;
  if (elementImg) {
    drawCrispImage(ctx, elementImg, textX + 13, skillY - elemIconSize / 2, elemIconSize, elemIconSize, 'contrast(1.1) saturate(1.07)');
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.popRed;
    ctx.font = `900 25px ${POP_BODY_FONT}`;
    ctx.fillText(resultData.elementIcon || '◆', textX + 14 + elemIconSize / 2, Math.round(skillY));
  }

  ctx.fillStyle = COLORS.ink;
  const skillLabel = `${resultData.element || ''}属性 / ${resultData.skill || ''}`;
  drawFittedText(ctx, skillLabel, textX + 56, skillY, contentMaxW - 70, 26, 19, '900', 'left');

  const poemBoxX = 96;
  const poemBoxY = 598;
  const poemBoxW = width - 192;
  const poemBoxH = 160;

  drawPopBox(ctx, poemBoxX, poemBoxY, poemBoxW, poemBoxH, 22, '#f5f3ff', COLORS.ink, 3.5, 5);

  const poemHeadingLabel = 'クレイジー博士のポエム';
  ctx.font = `900 30px ${POP_BODY_FONT}`;
  const headingTextW = ctx.measureText(poemHeadingLabel).width;
  const headingY = poemBoxY + 42;

  if (doctorImg) {
    const docSize = 58;
    const docGap = 12;
    const totalHeadingW = docSize + docGap + headingTextW;
    const docCx = width / 2 - totalHeadingW / 2 + docSize / 2;
    const docCy = headingY;

    drawMascotBadge(ctx, doctorImg, docCx, docCy, docSize, '#ede9fe', '🧪');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#6b21a8';
    ctx.fillText(poemHeadingLabel, Math.round(docCx + docSize / 2 + docGap), headingY);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b21a8';
    ctx.fillText(poemHeadingLabel, Math.round(width / 2), headingY);
  }

  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = '#3b0764';
  let poemFontSize = 33;
  ctx.font = `900 ${poemFontSize}px ${POP_BODY_FONT}`;
  let poemLines = wrapTextLines(ctx, poemBody, poemBoxW - 60);
  if (poemLines.length > 2) {
    poemFontSize = 30;
    ctx.font = `900 ${poemFontSize}px ${POP_BODY_FONT}`;
    poemLines = wrapTextLines(ctx, poemBody, poemBoxW - 60);
  }
  poemLines = poemLines.slice(0, 2);

  if (poemLines.length === 1) {
    ctx.fillText(poemLines[0], Math.round(width / 2), poemBoxY + 112, poemBoxW - 60);
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(line, Math.round(width / 2), Math.round(poemBoxY + 94 + i * 42), poemBoxW - 60);
    });
  }

  const items = [
    { label: 'ゾンビラッシュ運', text: fortune.zombieRush, badgeBg: '#fda4af', badgeText: '#881337' },
    { label: '金運・お年玉', text: fortune.money, badgeBg: '#fde047', badgeText: '#713f12' },
    { label: '仕事・学業', text: fortune.work, badgeBg: '#7dd3fc', badgeText: '#0c4a6e' },
    { label: '対人・恋愛', text: fortune.love, badgeBg: '#f9a8d4', badgeText: '#831843' }
  ];

  const sectionX = 96;
  const sectionY = 774;
  const sectionW = width - 192;
  const rowHeight = 80;
  const rowGap = 10;
  const sectionHeaderH = 54;
  const sectionH = sectionHeaderH + items.length * rowHeight + (items.length - 1) * rowGap + 20;

  drawPopBox(ctx, sectionX, sectionY, sectionW, sectionH, 24, '#fef9c3', COLORS.ink, 4, 5.5);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `900 34px ${POP_BODY_FONT}`;
  ctx.fillText('今年の運勢', Math.round(width / 2), sectionY + 31);

  let yCursor = sectionY + sectionHeaderH + 2;
  const badgeW = 266;
  const itemTextX = sectionX + 24 + badgeW + 18;
  const itemTextMaxW = sectionX + sectionW - 24 - itemTextX;

  items.forEach(it => {
    drawRoundRect(ctx, sectionX + 16, yCursor, sectionW - 32, rowHeight, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    drawRoundRect(ctx, sectionX + 26, yCursor + 11, badgeW, rowHeight - 22, 12);
    ctx.fillStyle = it.badgeBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = it.badgeText;
    ctx.font = `900 27px ${POP_BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(it.label, Math.round(sectionX + 26 + badgeW / 2), Math.round(yCursor + rowHeight / 2));

    ctx.fillStyle = COLORS.ink;
    drawMultilineFittedText(
      ctx,
      String(it.text ?? ''),
      itemTextX,
      yCursor + rowHeight / 2,
      itemTextMaxW,
      28,
      21,
      '900'
    );

    yCursor += rowHeight + rowGap;
  });

  const itemBoxY = sectionY + sectionH + 16;
  const itemBoxH = 104;

  const itemGrad = ctx.createLinearGradient(96, itemBoxY, width - 96, itemBoxY + itemBoxH);
  itemGrad.addColorStop(0, '#fbcfe8');
  itemGrad.addColorStop(0.5, '#fef08a');
  itemGrad.addColorStop(1, '#bae6fd');

  drawPopBox(ctx, 96, itemBoxY, width - 192, itemBoxH, 22, itemGrad, COLORS.ink, 4, 5);

  ctx.save();
  drawRoundRect(ctx, 98, itemBoxY + 2, width - 196, itemBoxH - 4, 20);
  ctx.clip();
  drawSeigaihaPattern(ctx, width, itemBoxY + itemBoxH + 20, 'rgba(255, 255, 255, 0.28)', 18);
  ctx.restore();

  ctx.fillStyle = COLORS.ink;
  ctx.font = `900 26px ${POP_BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('✦ 開運アイテム ✦', Math.round(width / 2), itemBoxY + 29);

  const itemName = String(fortune.itemName || '');
  const iconSize = 44;
  const gap = 14;

  ctx.font = `900 37px ${POP_BODY_FONT}`;
  const maxInnerW = 816;
  const maxTextW = maxInnerW - iconSize - gap;
  const textW = Math.min(ctx.measureText(itemName).width, maxTextW);
  const totalW = iconSize + gap + textW;
  const startX = (width - totalW) / 2;
  const centerY = itemBoxY + 70;

  if (itemImg) {
    drawCrispImage(ctx, itemImg, startX, centerY - iconSize / 2, iconSize, iconSize, 'contrast(1.1) saturate(1.07)');
  } else {
    ctx.fillStyle = COLORS.popRed;
    ctx.textAlign = 'center';
    ctx.font = `900 32px ${POP_BODY_FONT}`;
    ctx.fillText(fortune.itemIcon || '◆', Math.round(startX + iconSize / 2), Math.round(centerY));
  }

  ctx.fillStyle = COLORS.ink;
  drawFittedText(ctx, itemName, startX + iconSize + gap, centerY, maxTextW, 37, 26, '900', 'left');

  const footerY = height - 102;
  const rankSummary = buildTopRankSummary(finishOrder);

  if (rankSummary) {
    ctx.save();
    ctx.font = `900 25px ${POP_BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;
    drawFittedText(ctx, rankSummary, 96, footerY, 620, 25, 19, '900', 'left');
    ctx.restore();
  }

  if (creditText) {
    ctx.save();
    ctx.font = `900 25px ${POP_BODY_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;
    fillTextSafe(ctx, String(creditText), width - 96, footerY);
    ctx.restore();
  }

  const blob = await new Promise(resolve => {
    try {
      if (typeof canvas.toBlob !== 'function') {
        resolve(null);
        return;
      }

      canvas.toBlob(
        b => resolve(b || null),
        'image/png'
      );
    } catch (err) {
      console.error('PNG画像の生成に失敗しました。', err);
      resolve(null);
    }
  });

  if (blob) {
    const key = buildCacheKey(resultData, finishOrder, spriteSrc, creditText);
    cachedBlobEntry = { key, promise: Promise.resolve(blob), blob };
  }

  return blob;
}

export function prebuildOmikujiImageBlob(
  resultData,
  finishOrder = [],
  spriteSrc = '',
  creditText = 'Created by nemu'
) {
  if (!resultData || typeof resultData !== 'object') return Promise.resolve(null);

  const key = buildCacheKey(resultData, finishOrder, spriteSrc, creditText);
  if (cachedBlobEntry.key === key) {
    if (cachedBlobEntry.blob) return Promise.resolve(cachedBlobEntry.blob);
    if (cachedBlobEntry.promise) return cachedBlobEntry.promise;
  }

  const promise = generateOmikujiImageBlob(resultData, finishOrder, spriteSrc, creditText);
  cachedBlobEntry = { key, promise, blob: null };
  return promise;
}

function getOrBuildOmikujiImageBlob(
  resultData,
  finishOrder = [],
  spriteSrc = '',
  creditText = 'Created by nemu'
) {
  const key = buildCacheKey(resultData, finishOrder, spriteSrc, creditText);
  if (cachedBlobEntry.key === key) {
    if (cachedBlobEntry.blob) return Promise.resolve(cachedBlobEntry.blob);
    if (cachedBlobEntry.promise) return cachedBlobEntry.promise;
  }
  return prebuildOmikujiImageBlob(resultData, finishOrder, spriteSrc, creditText);
}

function fillTextSafe(ctx, text, x, y) {
  ctx.fillText(text, Math.round(x), Math.round(y));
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
    blob = await getOrBuildOmikujiImageBlob(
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
  const key = buildCacheKey(resultData, finishOrder, spriteSrc, 'Created by nemu');
  const isCached = cachedBlobEntry.key === key && Boolean(cachedBlobEntry.blob);

  if (!isCached) {
    showToast('おみくじ画像を作成中...');
  }

  try {
    if (
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof ClipboardItem !== 'undefined'
    ) {
      if (isCached) {
        const clipboardItem = new ClipboardItem({ 'image/png': cachedBlobEntry.blob });
        await navigator.clipboard.write([clipboardItem]);
        showToast('おみくじ画像をクリップボードにコピーしました！');
        return;
      }

      const blobPromise = getOrBuildOmikujiImageBlob(
        resultData,
        finishOrder,
        spriteSrc
      ).then(blob => {
        if (!blob) throw new Error('BLOB_GENERATION_FAILED');
        return blob;
      });

      const clipboardItem = new ClipboardItem({
        'image/png': blobPromise
      });

      await navigator.clipboard.write([clipboardItem]);
      showToast('おみくじ画像をクリップボードにコピーしました！');
      return;
    }
  } catch (err) {
    console.error('おみくじ画像のコピー中にエラーが発生しました。', err);
  }

  const fallbackBlob = await getOrBuildOmikujiImageBlob(resultData, finishOrder, spriteSrc);
  if (!fallbackBlob) {
    showToast('画像の生成に失敗しました。時間をおいて再度お試しください。');
    return;
  }

  showToast('この環境では画像コピーに非対応のため、画像のダウンロードをご利用ください。');
}
