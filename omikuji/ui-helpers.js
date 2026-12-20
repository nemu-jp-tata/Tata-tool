// ui-helpers.js

/**
 * 絵文字画像のHTMLを生成する
 * 画像が読み込めない場合はfallbackEmojiを表示する
 */
export function getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  const img = document.createElement('img');

  img.src = `./assets/${assetFile}`;
  img.alt = fallbackEmoji;
  img.className = `emoji-asset-img ${sizeClass}`;

  img.onerror = function () {
    this.replaceWith(document.createTextNode(fallbackEmoji));
  };

  return img.outerHTML;
}

/**
 * 指定した要素に絵文字画像を表示する
 */
export function renderEmojiInto(el, assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  if (!el) return;

  const img = document.createElement('img');

  img.src = `./assets/${assetFile}`;
  img.alt = fallbackEmoji;
  img.className = `emoji-asset-img ${sizeClass}`;

  img.onerror = function () {
    this.replaceWith(document.createTextNode(fallbackEmoji));
  };

  el.replaceChildren(img);
}

/**
 * トースト通知を表示する
 */
export function showToast(msg) {
  const toast = document.getElementById('toastMsg');

  if (!toast) return;

  toast.textContent = String(msg ?? '');
  toast.classList.remove('hidden');

  clearTimeout(toast._timer);

  toast._timer = setTimeout(() => {
    toast.classList.add('hidden');
    toast._timer = null;
  }, 2800);
}
