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
  paper: '#fff2d8',
  paperLight: '#fffdf7',
  ink: '#352b35',
  muted: '#756477',
  red: '#ef5361',
  redDeep: '#c92f4c',
  orange: '#ff9b42',
  yellow: '#ffd65a',
  blue: '#65c5e8',
  blueDeep: '#397eae',
  pink: '#f5a6c7',
  green: '#75c98d',
  purple: '#a58be8',
  line: '#4a3540'
};

// 運勢タイトルの色
function getFortuneGradient(ctx, title, x, y, height = 64) {
  const t = String(title || '');
  const grad = ctx.createLinearGradient(
    x,
    y - height * 0.5,
    x,
    y + height * 0.5
  );

  if (
    t.includes('超大吉') ||
    t.includes('極大吉') ||
    t.includes('SSR')
  ) {
    grad.addColorStop(0, '#fff36a');
    grad.addColorStop(0.5, '#ffad27');
    grad.addColorStop(1, '#f16a32');
    return grad;
  }

  if (t.includes('大吉') || t.includes('逆転吉')) {
    grad.addColorStop(0, '#ff8c9b');
    grad.addColorStop(0.5, '#f34c69');
    grad.addColorStop(1, '#d52f5a');
    return grad;
  }

  if (t.includes('中吉') || t.includes('吉')) {
    grad.addColorStop(0, '#ffe66d');
    grad.addColorStop(1, '#ff9b38');
    return grad;
  }

  if (t.includes('末吉') || t.includes('小吉')) {
    grad.addColorStop(0, '#72e0c0');
    grad.addColorStop(1, '#29a995');
    return grad;
  }

  if (t.includes('凶')) {
    grad.addColorStop(0, '#9eb4ce');
    grad.addColorStop(1, '#607b9c');
    return grad;
  }

  grad.addColorStop(0, '#ff8b82');
  grad.addColorStop(1, '#e74761');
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

// 星形
function drawStar(ctx, cx, cy, outerRadius, innerRadius, color, rotation = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  ctx.beginPath();

  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 10;

    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// ドット柄
function drawDotPattern(ctx, x, y, columns, rows, spacing, radius, color) {
  ctx.save();
  ctx.fillStyle = color;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      ctx.beginPath();
      ctx.arc(
        x + col * spacing,
        y + row * spacing,
        radius,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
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

// 1行で収まるようにフォントサイズを縮小
function drawFittedText(
  ctx,
  text,
  x,
  y,
  maxWidth,
  baseSize,
  minSize,
  weight = '600',
  align = 'left'
) {
  const str = String(text ?? '');

  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  let size = baseSize;

  while (size > minSize) {
    ctx.font = `${weight} ${size}px "M PLUS 2", sans-serif`;

    if (ctx.measureText(str).width <= maxWidth) break;

    size -= 0.5;
  }

  ctx.font = `${weight} ${size}px "M PLUS 2", sans-serif`;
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

// 区切り線
function drawLine(ctx, x1, y1, x2, y2, color, lineWidth = 1) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// 太めのカード枠
function drawCard(ctx, x, y, w, h, fill, stroke, radius = 14, lineWidth = 2) {
  ctx.save();

  ctx.fillStyle = fill;
  drawRoundRect(ctx, x, y, w, h, radius);
  ctx.fill();

  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  drawRoundRect(ctx, x, y, w, h, radius);
  ctx.stroke();

  ctx.restore();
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
  // 背景：ポップなクリームカラー
  // --------------------------------------------------

  ctx.fillStyle = '#fff0d5';
  ctx.fillRect(0, 0, width, height);

  // 背景のドット柄
  drawDotPattern(
    ctx,
    18,
    20,
    13,
    21,
    62,
    2.2,
    'rgba(239, 83, 97, 0.12)'
  );

  drawDotPattern(
    ctx,
    42,
    44,
    12,
    20,
    62,
    1.8,
    'rgba(255, 165, 55, 0.15)'
  );

  // 背景の小さな星
  drawStar(ctx, 24, 230, 10, 4, '#ffbd45', 0.2);
  drawStar(ctx, 775, 185, 12, 5, '#f28a9b', 0.1);
  drawStar(ctx, 24, 760, 10, 4, '#65c5e8', 0.3);
  drawStar(ctx, 775, 830, 11, 5, '#ffbd45', 0.2);

  // 外側の白い台紙
  ctx.fillStyle = '#ffffff';
  drawRoundRect(ctx, 30, 30, 740, height - 60, 24);
  ctx.fill();

  // 外枠
  ctx.strokeStyle = '#4a3540';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 43, 43, 714, height - 86, 18);
  ctx.stroke();

  // 内側のカラフルな細枠
  ctx.strokeStyle = '#ffbd45';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 52, 52, 696, height - 104, 14);
  ctx.stroke();

  // --------------------------------------------------
  // ヘッダー
  // --------------------------------------------------

  ctx.save();

  // ヘッダーの影
  ctx.fillStyle = 'rgba(74, 53, 64, 0.16)';
  drawRoundRect(ctx, 59, 62, 690, 82, 14);
  ctx.fill();

  // ポップな赤～オレンジの帯
  const headerGrad = ctx.createLinearGradient(55, 55, 745, 138);
  headerGrad.addColorStop(0, '#ed4963');
  headerGrad.addColorStop(0.55, '#f45b51');
  headerGrad.addColorStop(1, '#ff9b42');

  ctx.fillStyle = headerGrad;
  drawRoundRect(ctx, 55, 55, 690, 82, 14);
  ctx.fill();

  ctx.strokeStyle = '#4a3540';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 55, 55, 690, 82, 14);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff5b9';
  ctx.font = '900 16px "M PLUS 2", sans-serif';
  ctx.fillText('謹 賀 新 年 ・ 新 春 大 レ ー ス', width / 2, 78);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px "M PLUS 2", sans-serif';
  ctx.fillText(
    'モンスターサバイバル 新年タタおみくじ大レース',
    width / 2,
    112,
    640
  );

  ctx.restore();

  // ヘッダー下の装飾
  drawLine(ctx, 150, 148, 650, 148, '#ffbd45', 3);
  drawStar(ctx, 400, 148, 9, 4, '#ed4963', 0.2);

  // --------------------------------------------------
  // レアリティタグ
  // --------------------------------------------------

  const rarityText = String(fortune.rarity || '新春開運');
  const rarityBoxW = 320;
  const rarityBoxH = 36;
  const rarityBoxX = (width - rarityBoxW) / 2;
  const rarityBoxY = 159;

  ctx.save();

  ctx.fillStyle = 'rgba(74, 53, 64, 0.12)';
  drawRoundRect(
    ctx,
    rarityBoxX + 2,
    rarityBoxY + 3,
    rarityBoxW,
    rarityBoxH,
    18
  );
  ctx.fill();

  ctx.fillStyle = '#fff0a8';
  drawRoundRect(
    ctx,
    rarityBoxX,
    rarityBoxY,
    rarityBoxW,
    rarityBoxH,
    18
  );
  ctx.fill();

  ctx.strokeStyle = '#4a3540';
  ctx.lineWidth = 2.5;
  drawRoundRect(
    ctx,
    rarityBoxX,
    rarityBoxY,
    rarityBoxW,
    rarityBoxH,
    18
  );
  ctx.stroke();

  ctx.fillStyle = '#70402e';
  drawFittedText(
    ctx,
    rarityText,
    width / 2,
    rarityBoxY + rarityBoxH / 2,
    rarityBoxW - 28,
    16,
    12.5,
    '900',
    'center'
  );

  ctx.restore();

  // --------------------------------------------------
  // メイン結果エリア
  // --------------------------------------------------

  drawCard(ctx, 75, 210, 650, 216, '#fffdf8', '#4a3540', 16, 2.5);

  // キャラクター画像枠
  ctx.fillStyle = '#ffe6b4';
  drawRoundRect(ctx, 98, 230, 180, 176, 14);
  ctx.fill();

  ctx.strokeStyle = '#ed5363';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 98, 230, 180, 176, 14);
  ctx.stroke();

  // 画像読み込み
  const imageSpriteSrc =
    spriteSrc ||
    resultData.spriteSrc ||
    '';

  const elementAsset = getAssetUrl(resolveElementAsset(resultData));
  const itemAsset = getAssetUrl(resolveItemAsset(resultData));

  const [charImg, elementImg, itemImg] = await Promise.all([
    loadImageSafe(imageSpriteSrc),
    loadImageSafe(elementAsset),
    loadImageSafe(itemAsset)
  ]);

  // キャラクター画像
  if (charImg) {
    const pad = 12;
    const boxSize = 180 - pad * 2;

    const ratio = Math.min(
      boxSize / charImg.width,
      boxSize / charImg.height
    );

    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;

    const dx = 98 + (180 - dw) / 2;
    const dy = 230 + (176 - dh) / 2;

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
    ctx.font = '700 24px "M PLUS 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(resultData.racerName || 'タタ', 188, 318, 150);
  }

  // 当選理由
  ctx.textAlign = 'left';
  ctx.fillStyle = '#756477';
  ctx.font = '800 17px "M PLUS 2", sans-serif';
  ctx.fillText(resultData.triggerText || '', 310, 252, 385);

  // --------------------------------------------------
  // 運勢タイトル：ポップな集中線＋太い縁取り
  // --------------------------------------------------

  const fortuneTitle = String(fortune.title || '吉');
  const titleX = 307;
  const titleY = 320;
  const titleMaxW = 390;

  ctx.save();
  ctx.font = '900 58px "M PLUS 2", sans-serif';
  const measuredTitleW = Math.min(ctx.measureText(fortuneTitle).width, titleMaxW);
  const burstCenterX = titleX + measuredTitleW * 0.5;

  // 背後の集中線（タイトル幅に連動）
  ctx.save();
  ctx.translate(burstCenterX, titleY);

  ctx.strokeStyle = 'rgba(255, 190, 65, 0.48)';
  ctx.lineWidth = 5;

  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12;

    const x1 = Math.cos(angle) * 62;
    const y1 = Math.sin(angle) * 35;
    const x2 = Math.cos(angle) * 100;
    const y2 = Math.sin(angle) * 65;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.restore();

  // 左右の星
  drawStar(ctx, 305, 285, 13, 6, '#ffbd45', 0.1);
  drawStar(ctx, 690, 292, 11, 5, '#f28ba5', 0.2);

  // タイトル文字
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // 濃い外側の縁取り
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#4a3540';
  ctx.strokeText(fortuneTitle, titleX, titleY, titleMaxW);

  // 白い内側の縁取り
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(fortuneTitle, titleX, titleY, titleMaxW);

  // タイトル本体
  ctx.fillStyle = getFortuneGradient(
    ctx,
    fortuneTitle,
    titleX,
    titleY,
    64
  );

  ctx.fillText(fortuneTitle, titleX, titleY, titleMaxW);

  ctx.restore();

  // タイトル下のカラーバー
  const titleWidth = Math.min(
    ctx.measureText(fortuneTitle).width,
    300
  );

  drawLine(
    ctx,
    310,
    363,
    310 + titleWidth,
    363,
    '#ff9b42',
    5
  );

  // ラッキー属性・スキル
  const skillY = 392;
  const elemIconSize = 25;

  if (elementImg) {
    ctx.drawImage(
      elementImg,
      310,
      skillY - elemIconSize / 2,
      elemIconSize,
      elemIconSize
    );
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ed5363';
    ctx.font = '700 20px "M PLUS 2", sans-serif';

    ctx.fillText(
      resultData.elementIcon || '◆',
      310 + elemIconSize / 2,
      skillY
    );
  }

  ctx.fillStyle = COLORS.ink;

  const skillLabel =
    `ラッキー: ${resultData.element || ''}属性 / ${resultData.skill || ''}`;

  drawFittedText(
    ctx,
    skillLabel,
    345,
    skillY,
    365,
    16,
    12.5,
    '800',
    'left'
  );

  // --------------------------------------------------
  // ポエム
  // --------------------------------------------------

  const poemBoxX = 75;
  const poemBoxY = 440;
  const poemBoxW = 650;
  const poemBoxH = 114;

  drawCard(
    ctx,
    poemBoxX,
    poemBoxY,
    poemBoxW,
    poemBoxH,
    '#fff0e9',
    '#ed8b83',
    14,
    2.5
  );

  // 左側のアクセント
  ctx.fillStyle = '#ed5363';
  drawRoundRect(
    ctx,
    poemBoxX,
    poemBoxY + 12,
    8,
    poemBoxH - 24,
    4
  );
  ctx.fill();

  // 見出し
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d84259';
  ctx.font = '900 15px "M PLUS 2", sans-serif';

  ctx.fillText(
    'クレイジー博士のポエム',
    width / 2,
    poemBoxY + 25
  );

  // 小さな星飾り
  drawStar(ctx, 265, poemBoxY + 25, 7, 3, '#ffb943');
  drawStar(ctx, 535, poemBoxY + 25, 7, 3, '#ffb943');

  drawLine(
    ctx,
    270,
    poemBoxY + 43,
    530,
    poemBoxY + 43,
    '#f2b84c',
    2
  );

  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 18.5px "M PLUS 2", sans-serif';

  const poemLines = wrapTextLines(
    ctx,
    poemBody,
    poemBoxW - 64
  ).slice(0, 2);

  if (poemLines.length === 1) {
    ctx.fillText(
      poemLines[0],
      width / 2,
      poemBoxY + 78,
      poemBoxW - 64
    );
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(
        line,
        width / 2,
        poemBoxY + 67 + i * 26,
        poemBoxW - 64
      );
    });
  }

  // --------------------------------------------------
  // 今年の運勢
  // --------------------------------------------------

  const items = [
    {
      label: 'ゾンビラッシュ運',
      text: fortune.zombieRush,
      badgeBg: '#ffe0df',
      badgeBorder: '#ed8790',
      badgeText: '#bd354d'
    },
    {
      label: '金運・お年玉',
      text: fortune.money,
      badgeBg: '#fff0b7',
      badgeBorder: '#edc34f',
      badgeText: '#946019'
    },
    {
      label: '仕事・学業',
      text: fortune.work,
      badgeBg: '#d9f0fb',
      badgeBorder: '#76bfdf',
      badgeText: '#316b91'
    },
    {
      label: '対人・恋愛',
      text: fortune.love,
      badgeBg: '#f9e0ef',
      badgeBorder: '#e49bc0',
      badgeText: '#a33f75'
    }
  ];

  const sectionX = 75;
  const sectionY = 570;
  const sectionW = 650;
  const rowHeight = 48;
  const rowGap = 8;
  const sectionHeaderH = 44;

  const sectionH =
    sectionHeaderH +
    items.length * rowHeight +
    (items.length - 1) * rowGap +
    16;

  drawCard(
    ctx,
    sectionX,
    sectionY,
    sectionW,
    sectionH,
    '#fff8e9',
    '#e9a43e',
    15,
    2.5
  );

  // セクション見出し
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d84259';
  ctx.font = '900 16px "M PLUS 2", sans-serif';

  ctx.fillText(
    '今年の運勢',
    width / 2,
    sectionY + 23
  );

  drawStar(ctx, 315, sectionY + 23, 7, 3, '#ffbd45');
  drawStar(ctx, 485, sectionY + 23, 7, 3, '#ffbd45');

  drawLine(
    ctx,
    230,
    sectionY + 38,
    570,
    sectionY + 38,
    '#f2b84c',
    2
  );

  let yCursor = sectionY + sectionHeaderH + 4;

  const badgeW = 166;
  const textX = sectionX + 18 + badgeW + 14;
  const textMaxW = sectionX + sectionW - 18 - textX;

  items.forEach(it => {
    // 各項目の白いカード
    drawCard(
      ctx,
      sectionX + 14,
      yCursor,
      sectionW - 28,
      rowHeight,
      '#ffffff',
      '#e5d9c8',
      9,
      1.4
    );

    // ラベルバッジ
    drawCard(
      ctx,
      sectionX + 24,
      yCursor + 8,
      badgeW,
      32,
      it.badgeBg,
      it.badgeBorder,
      8,
      1.5
    );

    ctx.fillStyle = it.badgeText;
    ctx.font = '900 14.5px "M PLUS 2", sans-serif';
    ctx.textAlign = 'center';

    ctx.fillText(
      it.label,
      sectionX + 24 + badgeW / 2,
      yCursor + rowHeight / 2
    );

    // 内容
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
  const itemBoxH = 68;

  drawCard(
    ctx,
    75,
    itemBoxY,
    650,
    itemBoxH,
    '#fff0b9',
    '#e99b39',
    14,
    2.5
  );

  ctx.fillStyle = '#d84259';
  ctx.font = '900 14px "M PLUS 2", sans-serif';
  ctx.textAlign = 'center';

  ctx.fillText(
    '開 運 ア イ テ ム',
    width / 2,
    itemBoxY + 19
  );

  const itemName = String(fortune.itemName || '');
  const iconSize = 27;
  const gap = 10;

  ctx.font = '900 19px "M PLUS 2", sans-serif';

  const maxInnerW = 590;
  const maxTextW = maxInnerW - iconSize - gap;

  const textW = Math.min(
    ctx.measureText(itemName).width,
    maxTextW
  );

  const totalW = iconSize + gap + textW;
  const startX = (width - totalW) / 2;
  const centerY = itemBoxY + 46;

  if (itemImg) {
    ctx.drawImage(
      itemImg,
      startX,
      centerY - iconSize / 2,
      iconSize,
      iconSize
    );
  } else {
    ctx.fillStyle = '#ed5363';
    ctx.textAlign = 'center';
    ctx.font = '700 23px "M PLUS 2", sans-serif';

    ctx.fillText(
      fortune.itemIcon || '◆',
      startX + iconSize / 2,
      centerY
    );
  }

  ctx.fillStyle = COLORS.ink;

  drawFittedText(
    ctx,
    itemName,
    startX + iconSize + gap,
    centerY,
    maxTextW,
    19,
    14,
    '900',
    'left'
  );

  // --------------------------------------------------
  // 下部の装飾・クレジット
  // --------------------------------------------------

  const footerLineY = itemBoxY + itemBoxH + 24;

  drawLine(
    ctx,
    170,
    footerLineY,
    630,
    footerLineY,
    '#ffbd45',
    3
  );

  drawStar(ctx, 400, footerLineY, 9, 4, '#ed5363');

  if (creditText) {
    ctx.save();

    ctx.font = '700 13px "M PLUS 2", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#756477';

    ctx.fillText(
      String(creditText),
      710,
      footerLineY + 18
    );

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
