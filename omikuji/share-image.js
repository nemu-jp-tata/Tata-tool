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
  // 和紙の生成りを残しつつ、朱色と金色を少しだけ強めた配色
  paper: '#f3e5cf',
  paperLight: '#fffdf7',
  ink: '#35251f',
  muted: '#765b4c',
  vermilion: '#bd3540',
  vermilionDeep: '#84233b',
  vermilionSoft: '#f8dfda',
  gold: '#bd8a2e',
  goldBright: '#dca52f',
  goldSoft: '#fff0c4',
  line: '#d8bd86'
};

// 運勢タイトルごとのグラデーション定義
function getFortuneGradient(ctx, title, x, y, height = 64) {
  const t = String(title || '');
  const grad = ctx.createLinearGradient(
    x,
    y - height * 0.5,
    x,
    y + height * 0.5
  );

  if (t.includes('超大吉') || t.includes('極大吉') || t.includes('SSR')) {
    grad.addColorStop(0, '#fff09a');
    grad.addColorStop(0.48, '#f5b52e');
    grad.addColorStop(1, '#b96a1c');
    return grad;
  }

  if (t.includes('大吉') || t.includes('逆転吉')) {
    grad.addColorStop(0, '#f58a78');
    grad.addColorStop(0.55, '#cf3942');
    grad.addColorStop(1, '#84233b');
    return grad;
  }

  if (t.includes('中吉') || t.includes('吉')) {
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(1, '#b91c1c');
    return grad;
  }

  if (t.includes('末吉') || t.includes('小吉')) {
    grad.addColorStop(0, '#2dd4bf');
    grad.addColorStop(1, '#0f766e');
    return grad;
  }

  if (t.includes('凶')) {
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(1, '#1e293b');
    return grad;
  }

  grad.addColorStop(0, '#ef4444');
  grad.addColorStop(1, '#991b1b');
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

// 細い区切り線
function drawLine(ctx, x1, y1, x2, y2, color, lineWidth = 1) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// 小さな菱形飾り
function drawDiamond(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-size / 2, -size / 2, size, size);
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
  // 背景・正月らしい和紙グラデーション
  // --------------------------------------------------

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#f3dfc4');
  bgGrad.addColorStop(0.48, '#fbf1df');
  bgGrad.addColorStop(1, '#efd1b2');

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 四隅のほのかな朱・金グロー
  const topGlow = ctx.createRadialGradient(
    width / 2,
    0,
    20,
    width / 2,
    0,
    420
  );

  topGlow.addColorStop(0, 'rgba(189, 53, 64, 0.17)');
  topGlow.addColorStop(1, 'rgba(189, 53, 64, 0)');

  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  // 右下に淡い金色を重ね、背景に温かみを足す
  const goldGlow = ctx.createRadialGradient(
    width,
    height,
    10,
    width,
    height,
    430
  );

  goldGlow.addColorStop(0, 'rgba(220, 165, 47, 0.16)');
  goldGlow.addColorStop(1, 'rgba(220, 165, 47, 0)');

  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, width, height);

  // 控えめな和紙の横筋
  ctx.save();

  for (let y = 18; y < height; y += 24) {
    drawLine(
      ctx,
      0,
      y,
      width,
      y,
      'rgba(120, 72, 32, 0.05)',
      1
    );
  }

  ctx.restore();

  // 台紙
  ctx.fillStyle = COLORS.paperLight;
  drawRoundRect(ctx, 30, 30, 740, height - 60, 18);
  ctx.fill();

  // 外側の朱色ライン＋内側の金色ライン
  ctx.strokeStyle = COLORS.vermilion;
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 43, 43, 714, height - 86, 12);
  ctx.stroke();

  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 51, 51, 698, height - 102, 9);
  ctx.stroke();

  // 四隅の小さな飾り
  [
    [66, 66],
    [734, 66],
    [66, height - 66],
    [734, height - 66]
  ].forEach(([x, y]) => {
    drawDiamond(ctx, x, y, 10, '#c28a2b');
  });

  // --------------------------------------------------
  // ヘッダー（朱色×金色の御札帯）
  // --------------------------------------------------

  ctx.save();

  const headerGrad = ctx.createLinearGradient(55, 55, 745, 138);

  headerGrad.addColorStop(0, '#861d3b');
  headerGrad.addColorStop(0.5, '#b8323d');
  headerGrad.addColorStop(1, '#ad5424');

  ctx.fillStyle = headerGrad;
  drawRoundRect(ctx, 55, 55, 690, 82, 10);
  ctx.fill();

  ctx.strokeStyle = '#f4cf76';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 55, 55, 690, 82, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe6a0';
  ctx.font = '800 16px "M PLUS 2", sans-serif';
  ctx.fillText('謹 賀 新 年 ・ 新 春 大 レ ー ス', width / 2, 78);

  ctx.fillStyle = '#fffbeb';
  ctx.font = '800 24px "M PLUS 2", sans-serif';

  ctx.fillText(
    'モンスターサバイバル 新年タタおみくじ大レース',
    width / 2,
    112,
    640
  );

  ctx.restore();

  drawLine(ctx, 150, 148, 650, 148, COLORS.gold, 1.2);
  drawDiamond(ctx, 400, 148, 7, COLORS.vermilion);

  // レアリティ（金縁タグ・中央固定）
  const rarityText = String(fortune.rarity || '新春開運');
  const rarityBoxW = 320;
  const rarityBoxH = 36;
  const rarityBoxX = (width - rarityBoxW) / 2;
  const rarityBoxY = 159;

  ctx.save();

  const rarityGrad = ctx.createLinearGradient(
    rarityBoxX,
    rarityBoxY,
    rarityBoxX + rarityBoxW,
    rarityBoxY + rarityBoxH
  );

  rarityGrad.addColorStop(0, '#fff0bd');
  rarityGrad.addColorStop(1, '#f8d77c');

  ctx.fillStyle = rarityGrad;
  drawRoundRect(ctx, rarityBoxX, rarityBoxY, rarityBoxW, rarityBoxH, 18);
  ctx.fill();

  ctx.strokeStyle = '#c28a2b';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, rarityBoxX, rarityBoxY, rarityBoxW, rarityBoxH, 18);
  ctx.stroke();

  ctx.fillStyle = '#78351f';
  drawFittedText(
    ctx,
    rarityText,
    width / 2,
    rarityBoxY + rarityBoxH / 2,
    rarityBoxW - 28,
    16,
    12.5,
    '800',
    'center'
  );

  ctx.restore();

  // --------------------------------------------------
  // メイン結果エリア
  // --------------------------------------------------

  ctx.fillStyle = '#ffffff';
  drawRoundRect(ctx, 75, 210, 650, 216, 12);
  ctx.fill();

  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.6;
  drawRoundRect(ctx, 75, 210, 650, 216, 12);
  ctx.stroke();

  // キャラクター画像枠
  const thumbGrad = ctx.createLinearGradient(98, 230, 278, 406);

  thumbGrad.addColorStop(0, '#fff0c5');
  thumbGrad.addColorStop(0.52, '#fff8e8');
  thumbGrad.addColorStop(1, '#f9e1e8');

  ctx.fillStyle = thumbGrad;
  drawRoundRect(ctx, 98, 230, 180, 176, 10);
  ctx.fill();

  ctx.strokeStyle = '#bd6b45';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 98, 230, 180, 176, 10);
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
  ctx.fillStyle = COLORS.muted;
  ctx.font = '700 17px "M PLUS 2", sans-serif';
  ctx.fillText(resultData.triggerText || '', 310, 252, 385);

  // 運勢タイトル（グラデーション＋影・微細な縁取りで可読性向上）
  const fortuneTitle = String(fortune.title || '吉');

  ctx.save();

  ctx.font = '900 58px "M PLUS 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(44, 24, 16, 0.18)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 3;

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 253, 247, 0.75)';
  ctx.strokeText(fortuneTitle, 307, 320, 390);

  ctx.fillStyle = getFortuneGradient(
    ctx,
    fortuneTitle,
    307,
    320,
    64
  );

  ctx.fillText(fortuneTitle, 307, 320, 390);
  ctx.restore();

  const titleWidth = Math.min(
    ctx.measureText(fortuneTitle).width,
    300
  );

  const barGrad = ctx.createLinearGradient(
    310,
    363,
    310 + titleWidth,
    363
  );

  barGrad.addColorStop(0, '#dc2626');
  barGrad.addColorStop(1, '#f59e0b');

  drawLine(
    ctx,
    310,
    363,
    310 + titleWidth,
    363,
    barGrad,
    3.5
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
    ctx.fillStyle = COLORS.vermilion;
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
    '700',
    'left'
  );

  // --------------------------------------------------
  // ポエム
  // --------------------------------------------------

  const poemBoxX = 75;
  const poemBoxY = 440;
  const poemBoxW = 650;
  const poemBoxH = 114;

  ctx.fillStyle = '#fff1e6';
  drawRoundRect(
    ctx,
    poemBoxX,
    poemBoxY,
    poemBoxW,
    poemBoxH,
    10
  );
  ctx.fill();

  ctx.strokeStyle = '#d7a95b';
  ctx.lineWidth = 1.4;

  drawRoundRect(
    ctx,
    poemBoxX,
    poemBoxY,
    poemBoxW,
    poemBoxH,
    10
  );

  ctx.stroke();

  // 左側の朱色アクセントバー
  ctx.fillStyle = COLORS.vermilion;

  drawRoundRect(
    ctx,
    poemBoxX,
    poemBoxY + 10,
    6,
    poemBoxH - 20,
    3
  );

  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.vermilion;
  ctx.font = '800 15px "M PLUS 2", sans-serif';

  ctx.fillText(
    'クレイジー博士のポエム',
    width / 2,
    poemBoxY + 25
  );

  drawLine(
    ctx,
    270,
    poemBoxY + 43,
    530,
    poemBoxY + 43,
    COLORS.gold,
    1.2
  );

  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 18.5px "M PLUS 2", sans-serif';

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
  // 今年の運勢（大枠セクション＋彩度を上げた4項目）
  // --------------------------------------------------

  const items = [
    {
      label: 'ゾンビラッシュ運',
      text: fortune.zombieRush,
      badgeBg: '#f9dfdc',
      badgeBorder: '#e6a09a',
      badgeText: '#9c2935'
    },
    {
      label: '金運・お年玉',
      text: fortune.money,
      badgeBg: '#fff0bf',
      badgeBorder: '#e6c15c',
      badgeText: '#865812'
    },
    {
      label: '仕事・学業',
      text: fortune.work,
      badgeBg: '#dcebf4',
      badgeBorder: '#9bbdd4',
      badgeText: '#315f80'
    },
    {
      label: '対人・恋愛',
      text: fortune.love,
      badgeBg: '#f7dfeb',
      badgeBorder: '#e4a7c2',
      badgeText: '#963d65'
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

  ctx.fillStyle = '#fff9ec';

  drawRoundRect(
    ctx,
    sectionX,
    sectionY,
    sectionW,
    sectionH,
    12
  );

  ctx.fill();

  ctx.strokeStyle = '#d39a32';
  ctx.lineWidth = 1.8;

  drawRoundRect(
    ctx,
    sectionX,
    sectionY,
    sectionW,
    sectionH,
    12
  );

  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.vermilion;
  ctx.font = '900 16px "M PLUS 2", sans-serif';

  ctx.fillText(
    '今年の運勢',
    width / 2,
    sectionY + 23
  );

  drawLine(
    ctx,
    230,
    sectionY + 38,
    570,
    sectionY + 38,
    COLORS.gold,
    1.2
  );

  let yCursor = sectionY + sectionHeaderH + 4;

  const badgeW = 166;
  const textX = sectionX + 18 + badgeW + 14;
  const textMaxW = sectionX + sectionW - 18 - textX;

  items.forEach(it => {
    ctx.fillStyle = '#fffefb';

    drawRoundRect(
      ctx,
      sectionX + 14,
      yCursor,
      sectionW - 28,
      rowHeight,
      8
    );

    ctx.fill();

    ctx.strokeStyle = '#e5d5b5';
    ctx.lineWidth = 1.1;

    drawRoundRect(
      ctx,
      sectionX + 14,
      yCursor,
      sectionW - 28,
      rowHeight,
      8
    );

    ctx.stroke();

    // ラベルバッジ
    ctx.fillStyle = it.badgeBg;

    drawRoundRect(
      ctx,
      sectionX + 24,
      yCursor + 8,
      badgeW,
      32,
      6
    );

    ctx.fill();

    ctx.strokeStyle = it.badgeBorder;
    ctx.lineWidth = 1;

    drawRoundRect(
      ctx,
      sectionX + 24,
      yCursor + 8,
      badgeW,
      32,
      6
    );

    ctx.stroke();

    ctx.fillStyle = it.badgeText;
    ctx.font = '800 14.5px "M PLUS 2", sans-serif';
    ctx.textAlign = 'center';

    ctx.fillText(
      it.label,
      sectionX + 24 + badgeW / 2,
      yCursor + rowHeight / 2
    );

    // 内容（見切れ防止のため自動縮小）
    ctx.fillStyle = COLORS.ink;

    drawFittedText(
      ctx,
      String(it.text ?? ''),
      textX,
      yCursor + rowHeight / 2,
      textMaxW,
      15.5,
      12,
      '600',
      'left'
    );

    yCursor += rowHeight + rowGap;
  });

  // --------------------------------------------------
  // 開運アイテム
  // --------------------------------------------------

  const itemBoxY = sectionY + sectionH + 14;
  const itemBoxH = 68;

  const itemGrad = ctx.createLinearGradient(
    75,
    itemBoxY,
    725,
    itemBoxY + itemBoxH
  );

  itemGrad.addColorStop(0, '#ffedbd');
  itemGrad.addColorStop(0.48, '#fff5df');
  itemGrad.addColorStop(1, '#f8dfe2');

  ctx.fillStyle = itemGrad;

  drawRoundRect(
    ctx,
    75,
    itemBoxY,
    650,
    itemBoxH,
    10
  );

  ctx.fill();

  ctx.strokeStyle = '#c28a2b';
  ctx.lineWidth = 1.8;

  drawRoundRect(
    ctx,
    75,
    itemBoxY,
    650,
    itemBoxH,
    10
  );

  ctx.stroke();

  ctx.fillStyle = COLORS.vermilion;
  ctx.font = '800 14px "M PLUS 2", sans-serif';
  ctx.textAlign = 'center';

  ctx.fillText(
    '開 運 ア イ テ ム',
    width / 2,
    itemBoxY + 19
  );

  const itemName = String(fortune.itemName || '');
  const iconSize = 27;
  const gap = 10;

  ctx.font = '800 19px "M PLUS 2", sans-serif';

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
    ctx.fillStyle = COLORS.vermilion;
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
    '800',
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
    COLORS.gold,
    1.2
  );

  drawDiamond(
    ctx,
    400,
    footerLineY,
    6,
    COLORS.vermilion
  );

  if (creditText) {
    ctx.save();

    ctx.font = '600 13px "M PLUS 2", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted;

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
