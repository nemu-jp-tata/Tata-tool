// share-image.js
import { showToast } from './ui-helpers.js';

const ELEMENT_ASSET_FALLBACK = {
  '草': 'emoji_grass.webp',
  '炎': 'emoji_fire.webp',
  '雷': 'emoji_thunder.webp',
  '水': 'emoji_warter.webp',
  '岩': 'emoji_rock.webp'
};

// 角丸四角形（roundRect非対応環境にも対応）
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
  ctx.quadraticCurveTo(
    x + w,
    y + h,
    x + w - radius,
    y + h
  );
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

  if (current) {
    lines.push(current);
  }

  return lines;
}

// 画像読み込み
function loadImageSafe(src) {
  return new Promise(resolve => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }

    const img = new Image();

    img.onload = () => {
      resolve(
        img.naturalWidth > 0 ? img : null
      );
    };

    img.onerror = () => {
      resolve(null);
    };

    try {
      // 外部画像のCanvas利用時のCORS対策
      img.crossOrigin = 'anonymous';
      img.src = src;
    } catch (err) {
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

  if (domImgSrc) {
    return domImgSrc;
  }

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

  if (domImgSrc) {
    return domImgSrc;
  }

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
  const height = 1000;

  const canvas = document.createElement('canvas');

  if (!canvas) return null;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    console.warn('Canvasを利用できません。');
    return null;
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 背景グラデーション
  const bgGrad = ctx.createLinearGradient(
    0,
    0,
    width,
    height
  );

  bgGrad.addColorStop(0, '#9f1239');
  bgGrad.addColorStop(0.5, '#b45309');
  bgGrad.addColorStop(1, '#881337');

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 外枠カード（御神籤台紙）
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 8;

  drawRoundRect(
    ctx,
    36,
    36,
    width - 72,
    height - 72,
    36
  );

  ctx.fill();
  ctx.stroke();

  // 内側の紅白ライン
  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 3;

  drawRoundRect(
    ctx,
    52,
    52,
    width - 104,
    height - 104,
    28
  );

  ctx.stroke();

  // ヘッダー帯
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;

  drawRoundRect(
    ctx,
    84,
    78,
    width - 168,
    52,
    26
  );

  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillText(
    '謹賀新年・モンスターサバイバル 新年タタおみくじ大レース',
    width / 2,
    104,
    width - 210
  );

  // レアリティバッジ
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 3;

  drawRoundRect(
    ctx,
    width / 2 - 190,
    144,
    380,
    38,
    19
  );

  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2c1810';
  ctx.font = '900 18px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';

  ctx.fillText(
    fortune.rarity || '新春開運！',
    width / 2,
    163
  );

  // メイン結果ボックス
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 5;

  drawRoundRect(
    ctx,
    76,
    198,
    width - 152,
    244,
    28
  );

  ctx.fill();
  ctx.stroke();

  // キャラクター画像枠
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;

  drawRoundRect(
    ctx,
    102,
    224,
    184,
    184,
    24
  );

  ctx.fill();
  ctx.stroke();

  // 画像読み込み
  const imageSpriteSrc =
    spriteSrc ||
    resultData.spriteSrc ||
    '';

  const elementAsset = getAssetUrl(
    resolveElementAsset(resultData)
  );

  const itemAsset = getAssetUrl(
    resolveItemAsset(resultData)
  );

  const [charImg, elementImg, itemImg] = await Promise.all([
    loadImageSafe(imageSpriteSrc),
    loadImageSafe(elementAsset),
    loadImageSafe(itemAsset)
  ]);

  // キャラクター画像
  if (charImg) {
    const pad = 14;
    const boxSize = 184 - pad * 2;

    const ratio = Math.min(
      boxSize / charImg.width,
      boxSize / charImg.height
    );

    const dw = charImg.width * ratio;
    const dh = charImg.height * ratio;

    const dx = 102 + (184 - dw) / 2;
    const dy = 224 + (184 - dh) / 2;

    ctx.save();

    if (resultData.flipX) {
      ctx.translate(dx + dw / 2, dy + dh / 2);
      ctx.scale(-1, 1);
      ctx.drawImage(
        charImg,
        -dw / 2,
        -dh / 2,
        dw,
        dh
      );
    } else {
      ctx.drawImage(
        charImg,
        dx,
        dy,
        dw,
        dh
      );
    }

    ctx.restore();
  } else {
    ctx.fillStyle = '#2c1810';
    ctx.font = '900 26px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';

    ctx.fillText(
      resultData.racerName || 'タタ',
      194,
      316,
      160
    );
  }

  // 当選理由＆運勢タイトル
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e11d48';
  ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';

  ctx.fillText(
    resultData.triggerText || '',
    308,
    246,
    400
  );

  const fortuneTitle = String(fortune.title || '吉');

  ctx.font = '900 48px "M PLUS Rounded 1c", sans-serif';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;

  ctx.strokeText(
    fortuneTitle,
    310,
    314,
    410
  );

  ctx.fillStyle = '#facc15';

  ctx.fillText(
    fortuneTitle,
    310,
    314,
    410
  );

  // ラッキー属性・スキル
  const skillY = 386;
  const elemIconSize = 28;

  if (elementImg) {
    ctx.drawImage(
      elementImg,
      308,
      skillY - elemIconSize / 2,
      elemIconSize,
      elemIconSize
    );
  } else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';
    ctx.fillStyle = '#2c1810';

    ctx.fillText(
      resultData.elementIcon || '✨',
      308 + elemIconSize / 2,
      skillY
    );
  }

  ctx.fillStyle = '#2c1810';
  ctx.font = '800 17px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const skillLabel =
    `ラッキー: ${resultData.element || ''}属性 / ${resultData.skill || ''}`;

  const clippedSkill =
    wrapTextLines(ctx, skillLabel, 365)[0] || skillLabel;

  ctx.fillText(
    clippedSkill,
    346,
    skillY,
    365
  );

  // ポエム枠
  const poemBoxX = 76;
  const poemBoxY = 456;
  const poemBoxW = width - 152;
  const poemBoxH = 128;

  ctx.fillStyle = '#fff1f2';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 4;

  drawRoundRect(
    ctx,
    poemBoxX,
    poemBoxY,
    poemBoxW,
    poemBoxH,
    24
  );

  ctx.fill();
  ctx.stroke();

  // poemBodyを優先し、タイトルの重複を防止
  const poemBody = cleanPoemText(
    resultData.poemBody ||
    fortune.poem ||
    resultData.fullPoem ||
    ''
  );

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // ポエムタイトル
  ctx.fillStyle = '#be123c';
  ctx.font = '900 16px "M PLUS Rounded 1c", sans-serif';

  ctx.fillText(
    'クレイジー博士のポエム',
    width / 2,
    poemBoxY + 28
  );

  // ポエム本文
  ctx.fillStyle = '#2c1810';
  ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';

  const poemLines = wrapTextLines(
    ctx,
    poemBody,
    poemBoxW - 48
  ).slice(0, 2);

  if (poemLines.length === 1) {
    ctx.fillText(
      poemLines[0],
      width / 2,
      poemBoxY + 78,
      poemBoxW - 48
    );
  } else {
    poemLines.forEach((line, i) => {
      ctx.fillText(
        line,
        width / 2,
        poemBoxY + 64 + i * 32,
        poemBoxW - 48
      );
    });
  }

  // 運勢項目（4項目）
  const items = [
    {
      label: 'ゾンビラッシュ運',
      text: fortune.zombieRush,
      color: '#f43f5e',
      textColor: '#ffffff'
    },
    {
      label: '金運・お年玉',
      text: fortune.money,
      color: '#facc15',
      textColor: '#2c1810'
    },
    {
      label: '仕事・学業',
      text: fortune.work,
      color: '#38bdf8',
      textColor: '#2c1810'
    },
    {
      label: '対人・恋愛',
      text: fortune.love,
      color: '#f472b6',
      textColor: '#2c1810'
    }
  ];

  let yCursor = 596;

  const badgeW = 168;

  items.forEach(it => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 3;

    drawRoundRect(
      ctx,
      76,
      yCursor,
      width - 152,
      52,
      16
    );

    ctx.fill();
    ctx.stroke();

    // 項目ラベル
    ctx.fillStyle = it.color;

    drawRoundRect(
      ctx,
      90,
      yCursor + 10,
      badgeW,
      32,
      8
    );

    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = it.textColor;
    ctx.font = '900 14px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillText(
      it.label,
      90 + badgeW / 2,
      yCursor + 26
    );

    // 項目内容
    ctx.fillStyle = '#2c1810';
    ctx.font = '800 16px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';

    const itemValue = String(it.text ?? '');

    const clipped = wrapTextLines(
      ctx,
      itemValue,
      width - 375
    )[0] || '';

    ctx.fillText(
      clipped,
      272,
      yCursor + 26,
      width - 375
    );

    yCursor += 62;
  });

  // 開運アイテム枠
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#2c1810';
  ctx.lineWidth = 3;

  drawRoundRect(
    ctx,
    76,
    850,
    width - 152,
    68,
    18
  );

  ctx.fill();
  ctx.stroke();

  // アイテム名
  ctx.font = '900 20px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const itemName = String(fortune.itemName || '');

  const itemText = `開運アイテム: ${itemName}`;

  const iconSize = 32;
  const gap = 12;
  const maxInnerW = width - 192;

  const maxTextW = Math.max(
    0,
    maxInnerW - iconSize - gap
  );

  const textW = Math.min(
    ctx.measureText(itemText).width,
    maxTextW
  );

  const totalW = iconSize + gap + textW;
  const startX = (width - totalW) / 2;
  const centerY = 884;

  // アイテム画像
  if (itemImg) {
    ctx.drawImage(
      itemImg,
      startX,
      centerY - iconSize / 2,
      iconSize,
      iconSize
    );
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2c1810';

    ctx.fillText(
      fortune.itemIcon || '🎁',
      startX + iconSize / 2,
      centerY
    );

    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#2c1810';

  ctx.fillText(
    itemText,
    startX + iconSize + gap,
    centerY,
    maxTextW
  );

  // クレジット表記
  if (creditText) {
    ctx.save();

    ctx.font = '800 14px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(44, 24, 16, 0.72)';

    ctx.fillText(
      String(creditText),
      width - 78,
      932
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

    // ダウンロード開始後にURLを解放
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

    return true;
  } catch (err) {
    if (url) {
      URL.revokeObjectURL(url);
    }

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
    console.error('おみくじ画像の生成中にエラーが発生しました。', err);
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
