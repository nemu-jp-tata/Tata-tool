// ui-helpers.js

function escapeAttr(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * 絵文字画像のHTMLをシンプルに生成する
 */
export function getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  const safeSrc = escapeAttr(`./assets/${assetFile}`);
  const safeAlt = escapeAttr(fallbackEmoji);
  const safeClass = escapeAttr(`emoji-asset-img ${sizeClass} object-contain shrink-0`);

  return `<img src="${safeSrc}" alt="${safeAlt}" loading="eager" decoding="sync" class="${safeClass}">`;
}

/**
 * 指定した要素に絵文字画像をポンと表示する
 */
export function renderEmojiInto(el, assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  if (!el) return;

  const img = document.createElement('img');
  img.src = `./assets/${assetFile}`;
  img.alt = fallbackEmoji;
  img.loading = 'eager';
  img.decoding = 'sync';
  img.className = `emoji-asset-img ${sizeClass} object-contain shrink-0`;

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
