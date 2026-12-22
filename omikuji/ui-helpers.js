// ui-helpers.js

function escapeAttr(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeText(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * 絵文字画像のHTMLを生成する
 * 画像が読み込めない場合はfallbackEmojiを表示する
 */
export function getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  const cleanAsset = String(assetFile ?? '').trim();
  const safeFallback = escapeText(fallbackEmoji);
  const safeClass = escapeAttr(`emoji-asset-img ${sizeClass} object-contain`);

  if (!cleanAsset) {
    return [
      '<span class="inline-flex items-center justify-center shrink-0">',
      `<span class="leading-none select-none" aria-hidden="true">${safeFallback}</span>`,
      '</span>'
    ].join('');
  }

  const safeSrc = escapeAttr(`./assets/${cleanAsset}`);
  const safeAlt = escapeAttr(fallbackEmoji);

  return [
    '<span class="inline-flex items-center justify-center shrink-0">',
    `<img src="${safeSrc}" alt="${safeAlt}" loading="eager" decoding="sync" class="${safeClass}" onerror="this.classList.add('hidden'); if (this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');">`,
    `<span class="hidden leading-none select-none" aria-hidden="true">${safeFallback}</span>`,
    '</span>'
  ].join('');
}

/**
 * 指定した要素に絵文字画像を表示する
 */
export function renderEmojiInto(el, assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  if (!el) return;

  const cleanAsset = String(assetFile ?? '').trim();
  const fallback = document.createElement('span');
  fallback.className = 'leading-none select-none';
  fallback.setAttribute('aria-hidden', 'true');
  fallback.textContent = fallbackEmoji;

  if (!cleanAsset) {
    el.replaceChildren(fallback);
    return;
  }

  fallback.classList.add('hidden');

  const img = document.createElement('img');
  img.src = `./assets/${cleanAsset}`;
  img.alt = fallbackEmoji;
  img.loading = 'eager';
  img.decoding = 'sync';
  img.className = `emoji-asset-img ${sizeClass} object-contain`;

  img.addEventListener('error', () => {
    img.classList.add('hidden');
    fallback.classList.remove('hidden');
  }, { once: true });

  el.replaceChildren(img, fallback);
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
