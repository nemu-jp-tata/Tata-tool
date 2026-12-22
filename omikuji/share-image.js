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

function resolveStreakVisual(streakCount) {
  const count = Math.max(0, Math.floor(Number(streakCount) || 0));

  if (count >= 5) {
    return {
      tier: 'legend',
      count,
      title: '伝説の開運神',
      badgeText: `👑 ${count}連勝・伝説の開運神`,
      badgeBg: '#fde047',
      badgeTextColor: '#713f12',
      glowColor: 'rgba(251, 191, 36, 0.72)',
      outerRingColor: '#f43f5e'
    };
  }

  if (count >= 3) {
    return {
      tier: 'master',
      count,
      title: '破竹の開運マスター',
      badgeText: `🔥 ${count}連勝・破竹の開運マスター`,
      badgeBg: '#fed7aa',
      badgeTextColor: '#9a3412',
      glowColor: 'rgba(251, 146, 60, 0.55)',
      outerRingColor: '#fb923c'
    };
  }

  if (count >= 1) {
    return {
      tier: 'starter',
      count,
      title: '幸先の良いスタート',
      badgeText: `✨ ${count}連勝・幸先の良いスタート`,
      badgeBg: '#a7f3d0',
      badgeTextColor: '#065f46',
      glowColor: 'rgba(52, 211, 153, 0.45)',
      outerRingColor: '#10b981'
    };
  }

  return {
    tier: 'reset',
    count: 0,
    title: '仕切り直しの参拝',
    badgeText: '🎍 仕切り直しの参拝',
    badgeBg: '#fef3c7',
    badgeTextColor: COLORS.ink,
    glowColor: null,
    outerRingColor: null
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

  // 7連勝して負けた場合でも、最も良い記録（best）の装飾・称号を表示する
  const displayCount = Math.max(current, best);

  return { current, best, displayCount };
}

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

// 1〜2行で収まるように描画
function drawMultilineFittedText(
  ctx,
  text,
  x,
  centerY,
  maxWidth,
  baseSize = 16,
  minSize = 12.5,
  weight = '700'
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

  ctx.font = `${weight} ${Math.max(minSize, baseSize - 1.5)}px "M PLUS Rounded 1c", "M PLUS 2", sans-serif`;
  const lineHeight = 19;
  const startY = centerY - lineHeight * 0.5;
  displayLines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight, maxWidth);
  });
  ctx.restore();
}

// 画像読み込み（外部URLのみ crossOrigin を付与）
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

// 上位3位の順位サマリー文字列を生成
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

// 画像生成（Discord / X プレビュー向けに 1080x1080 の正方形カード）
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
  const height = 1080;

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

  // 背景・POPなアニメ調グラデーション＆ドット
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#ffedd5');
  bgGrad.addColorStop(0.5, '#ffe4e6');
  bgGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
  for (let y = 20; y < height; y += 42) {
    for (let x = (y % 84 === 20 ? 20 : 41); x < width; x += 42) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 最高記録ティアに応じた台紙外周グロー
  if (streakVisual.glowColor && streakVisual.outerRingColor) {
    ctx.save();
    ctx.shadowColor = streakVisual.glowColor;
    ctx.shadowBlur = streakVisual.tier === 'legend' ? 30 : 20;
    ctx.strokeStyle = streakVisual.outerRingColor;
    ctx.lineWidth = streakVisual.tier === 'legend' ? 8 : 6;
    drawRoundRect(ctx, 24, 24, width - 48, height - 48, 36);
    ctx.stroke();
    ctx.restore();
  }

  // メイン台紙（外枠にゆとりを確保）
  drawPopBox(ctx, 44, 44, width - 88, height - 88, 30, COLORS.popCream, COLORS.ink, 4.5, 7);

  // 内側のポップな点線フレーム
  ctx.save();
  ctx.strokeStyle = streakVisual.outerRingColor || COLORS.popRed;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 10]);
  drawRoundRect(ctx, 64, 64, width - 128, height - 128, 22);
  ctx.stroke();
  ctx.restore();

  // 四隅のスパークル（枠線と重ならないようコーナー余白へ配置）
  drawSparkle(ctx, 18, 18, 11, 4, COLORS.popYellow);
  drawSparkle(ctx, width - 18, 18, 11, 4, COLORS.popSky);
  drawSparkle(ctx, 18, height - 18, 11, 4, COLORS.popPink);
  drawSparkle(ctx, width - 18, height - 18, 11, 4, COLORS.popMint);

  // ヘッダー
  const headerGrad = ctx.createLinearGradient(88, 84, width - 88, 178);
  headerGrad.addColorStop(0, '#f43f5e');
  headerGrad.addColorStop(0.55, '#fb7185');
  headerGrad.addColorStop(1, '#fb923c');
  drawPopBox(ctx, 88, 84, width - 176, 94, 20, headerGrad, COLORS.ink, 3.5, 4);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 18px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('★ 謹賀新年・新春おみくじ大レース ★', width / 2, 112);

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 4.5;
  ctx.font = '900 30px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.strokeText('モンスターサバイバル 新年タタおみくじ大レース', width / 2, 152, width - 220);
  ctx.fillText('モンスターサバイバル 新年タタおみくじ大レース', width / 2, 152, width - 220);
  ctx.restore();

  // レアリティバッジ＋推しタタバッジ＋連勝称号バッジ
  const rarityText = String(fortune.rarity || '新春開運');
  const oshiName = String(resultData.racerName || '').trim();
  const badgeY = 196;
  const badgeH = 42;

  if (oshiName) {
    drawPopBox(ctx, 96, badgeY, 260, badgeH, 21, COLORS.popYellow, COLORS.ink, 3, 3.5);
    ctx.fillStyle = COLORS.ink;
    drawFittedText(ctx, `✦ ${rarityText} ✦`, 226, badgeY + badgeH / 2, 232, 17, 13, '900', 'center');

    drawPopBox(ctx, 370, badgeY, 230, badgeH, 21, '#ffffff', COLORS.ink, 3, 3.5);
    ctx.fillStyle = COLORS.popRed;
    drawFittedText(ctx, `★ 推し: ${oshiName}`, 485, badgeY + badgeH / 2, 202, 16.5, 13, '900', 'center');

    drawPopBox(ctx, 614, badgeY, 370, badgeH, 21, streakVisual.badgeBg, COLORS.ink, 3, 3.5);
    ctx.fillStyle = streakVisual.badgeTextColor;
    drawFittedText(ctx, streakVisual.badgeText, 799, badgeY + badgeH / 2, 342, 16.5, 13, '900', 'center');
  } else {
    drawPopBox(ctx, 140, badgeY, 376, badgeH, 21, COLORS.popYellow, COLORS.ink, 3, 3.5);
    ctx.fillStyle = COLORS.ink;
    drawFittedText(ctx, `✦ ${rarityText} ✦`, 328, badgeY + badgeH / 2, 346, 18, 14, '900', 'center');

    drawPopBox(ctx, 534, badgeY, 406, badgeH, 21, streakVisual.badgeBg, COLORS.ink, 3, 3.5);
    ctx.fillStyle = streakVisual.badgeTextColor;
    drawFittedText(ctx, streakVisual.badgeText, 737, badgeY + badgeH / 2, 376, 17.5, 13, '900', 'center');
  }

  // メイン結果エリア
  drawPopBox(ctx, 96, 256, width - 192, 214, 22, COLORS.popCard, COLORS.ink, 3.5, 4.5);

  const thumbGrad = ctx.createLinearGradient(120, 276, 316, 450);
  thumbGrad.addColorStop(0, '#fef08a');
  thumbGrad.addColorStop(0.55, '#bae6fd');
  thumbGrad.addColorStop(1, '#fbcfe8');
  drawPopBox(ctx, 120, 276, 196, 174, 18, thumbGrad, COLORS.ink, 3, 3.5);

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
    const boxW = 196 - pad * 2;
    const boxH = 174 - pad * 2;
    const ratio = Math.min(boxW / charImg.width, boxH / charImg.height);
    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;
    const dx = 120 + (196 - dw) / 2;
    const dy = 276 + (174 - dh) / 2;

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
    ctx.font = '800 26px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(resultData.racerName || 'タタ', 218, 363, 166);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '800 20px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText(resultData.triggerText || '', 344, 300, 610);

  const fortuneTitle = String(fortune.title || '吉');

  ctx.save();
  ctx.font = '900 68px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(44, 24, 16, 0.30)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(fortuneTitle, 342, 365, 612);

  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeText(fortuneTitle, 342, 365, 612);

  ctx.fillStyle = getFortuneGradient(ctx, fortuneTitle, 342, 365, 74);
  ctx.fillText(fortuneTitle, 342, 365, 612);
  ctx.restore();

  // ラッキー属性・スキルピル
  const skillY = 432;
  drawRoundRect(ctx, 342, skillY - 20, 612, 40, 20);
  ctx.fillStyle = '#fff7ed';
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const elemIconSize = 26;
  if (elementImg) {
    ctx.drawImage(elementImg, 356, skillY - elemIconSize / 2, elemIconSize, elemIconSize);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.popRed;
    ctx.font = '800 19px sans-serif';
    ctx.fillText(resultData.elementIcon || '◆', 356 + elemIconSize / 2, skillY);
  }

  ctx.fillStyle = COLORS.ink;
  const skillLabel = `ラッキー: ${resultData.element || ''}属性 / ${resultData.skill || ''}`;
  drawFittedText(ctx, skillLabel, 392, skillY, 550, 18, 14, '800', 'left');

  // ポエム
  const poemBoxX = 96;
  const poemBoxY = 488;
  const poemBoxW = width - 192;
  const poemBoxH = 98;

  drawPopBox(ctx, poemBoxX, poemBoxY, poemBoxW, poemBoxH, 18, '#fff7ed', COLORS.ink, 3, 4);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.popRed;
  ctx.font = '900 16px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('★ クレイジー博士のポエム ★', width / 2, poemBoxY + 24);

  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 20px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  const poemLines = wrapTextLines(ctx, poemBody, poemBoxW - 76).slice(0, 2);

  if (poemLines.length === 1) {
    ctx.fillText(poemLines[0], width / 2, poemBoxY + 64, poemBoxW - 76);
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, poemBoxY + 54 + i * 26, poemBoxW - 76);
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
  const sectionY = 604;
  const sectionW = width - 192;
  const rowHeight = 50;
  const rowGap = 7;
  const sectionHeaderH = 34;
  const sectionH = sectionHeaderH + items.length * rowHeight + (items.length - 1) * rowGap + 16;

  drawPopBox(ctx, sectionX, sectionY, sectionW, sectionH, 20, '#fef9c3', COLORS.ink, 3.5, 4.5);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 18px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.fillText('今年の運勢', width / 2, sectionY + 19);

  let yCursor = sectionY + sectionHeaderH + 2;
  const badgeW = 196;
  const textX = sectionX + 24 + badgeW + 18;
  const textMaxW = sectionX + sectionW - 24 - textX;

  items.forEach(it => {
    drawRoundRect(ctx, sectionX + 16, yCursor, sectionW - 32, rowHeight, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawRoundRect(ctx, sectionX + 26, yCursor + 8, badgeW, rowHeight - 16, 9);
    ctx.fillStyle = it.badgeBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = it.badgeText;
    ctx.font = '900 16px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.label, sectionX + 26 + badgeW / 2, yCursor + rowHeight / 2);

    ctx.fillStyle = COLORS.ink;
    drawMultilineFittedText(
      ctx,
      String(it.text ?? ''),
      textX,
      yCursor + rowHeight / 2,
      textMaxW,
      17,
      13.5,
      '700'
    );

    yCursor += rowHeight + rowGap;
  });

  // 開運アイテム
  const itemBoxY = sectionY + sectionH + 14;
  const itemBoxH = 70;

  const itemGrad = ctx.createLinearGradient(96, itemBoxY, width - 96, itemBoxY + itemBoxH);
  itemGrad.addColorStop(0, '#fbcfe8');
  itemGrad.addColorStop(0.5, '#fef08a');
  itemGrad.addColorStop(1, '#bae6fd');

  drawPopBox(ctx, 96, itemBoxY, width - 192, itemBoxH, 18, itemGrad, COLORS.ink, 3.5, 4);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 14.5px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ 開運アイテム ✦', width / 2, itemBoxY + 20);

  const itemName = String(fortune.itemName || '');
  const iconSize = 30;
  const gap = 12;

  ctx.font = '900 22px "M PLUS Rounded 1c", "M PLUS 2", sans-serif';
  const maxInnerW = 816;
  const maxTextW = maxInnerW - iconSize - gap;
  const textW = Math.min(ctx.measureText(itemName).width, maxTextW);
  const totalW = iconSize + gap + textW;
  const startX = (width - totalW) / 2;
  const centerY = itemBoxY + 48;

  if (itemImg) {
    ctx.drawImage(itemImg, startX, centerY - iconSize / 2, iconSize, iconSize);
  } else {
    ctx.fillStyle = COLORS.popRed;
    ctx.textAlign = 'center';
    ctx.font = '900 22px sans-serif';
    ctx.fillText(fortune.itemIcon || '◆', startX + iconSize / 2, centerY);
  }

  ctx.fillStyle = COLORS.ink;
  drawFittedText(ctx, itemName, startX + iconSize + gap, centerY, maxTextW, 22, 16, '900', 'left');

  // フッター（台紙内側の下余白に収めて枠線被りを防止）
  const footerY = height - 86;
  const rankSummary = buildTopRankSummary(finishOrder);
  const streakFooter = streakInfo.best > 0 ? `最高${streakInfo.best}連勝` : '';
  const leftFooter = [rankSummary, streakFooter].filter(Boolean).join('  |  ');

  if (leftFooter) {
    ctx.save();
    ctx.font = '800 15px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;
    drawFittedText(ctx, leftFooter, 96, footerY, 640, 15, 12.5, '800', 'left');
    ctx.restore();
  }

  if (creditText) {
    ctx.save();
    ctx.font = '700 15px "M PLUS Rounded 1c", sans-serif';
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

// シェア用PNG画像をダウンロード（手動保存・フォールバック用途）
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

// 画像コピーを優先し、非対応・失敗時は自動保存せずダウンロードを案内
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
