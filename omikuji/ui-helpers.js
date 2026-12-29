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

function normalizeAssetSrc(assetFile) {
  const clean = String(assetFile ?? '').trim();
  if (!clean) return '';

  if (
    clean.startsWith('./') ||
    clean.startsWith('../') ||
    clean.startsWith('/') ||
    clean.startsWith('//') ||
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:')
  ) {
    return clean;
  }

  if (clean.startsWith('assets/')) {
    return `./${clean}`;
  }

  return `./assets/${clean}`;
}

/**
 * 絵文字画像のHTMLを生成する
 * 画像が読み込めない場合は fallbackEmoji を表示する
 */
export function getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  const src = normalizeAssetSrc(assetFile);
  const safeFallback = escapeText(fallbackEmoji);
  const safeClass = escapeAttr(`emoji-asset-img ${sizeClass} object-contain shrink-0`);

  if (!src) {
    return `<span class="leading-none select-none shrink-0" aria-hidden="true">${safeFallback}</span>`;
  }

  const safeSrc = escapeAttr(src);
  const safeAlt = escapeAttr(fallbackEmoji);
  const fallbackHtml = escapeAttr(
    `<span class="leading-none select-none shrink-0" aria-hidden="true">${safeFallback}</span>`
  );

  return [
    '<span class="inline-flex items-center justify-center shrink-0">',
    `<img src="${safeSrc}" alt="${safeAlt}" data-fallback-emoji="${safeAlt}" loading="eager" decoding="sync" class="${safeClass}" onerror="this.outerHTML='${fallbackHtml}'">`,
    '</span>'
  ].join('');
}

/**
 * 指定した要素に絵文字画像を表示する
 * 画像が読み込めない場合は fallbackEmoji を表示する
 */
export function renderEmojiInto(el, assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  if (!el) return;

  const src = normalizeAssetSrc(assetFile);
  const fallbackText = String(fallbackEmoji ?? '');
  const expectedClass = `emoji-asset-img ${sizeClass} object-contain shrink-0`;

  const createFallback = () => {
    const span = document.createElement('span');
    span.className = 'leading-none select-none shrink-0';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = fallbackText;
    return span;
  };

  if (!src) {
    el.dataset.assetSrc = '';
    el.replaceChildren(createFallback());
    return;
  }

  const existingImg = el.querySelector('img');
  if (
    existingImg &&
    existingImg.isConnected &&
    el.dataset.assetSrc === src &&
    existingImg.className === expectedClass
  ) {
    return;
  }

  el.dataset.assetSrc = src;

  const img = document.createElement('img');
  img.src = src;
  img.alt = fallbackText;
  img.dataset.fallbackEmoji = fallbackText;
  img.loading = 'eager';
  img.decoding = 'sync';
  img.className = expectedClass;

  img.addEventListener('error', () => {
    if (img.isConnected) {
      el.dataset.assetSrc = '';
      img.replaceWith(createFallback());
    }
  }, { once: true });

  el.replaceChildren(img);
}

/**
 * トースト通知を表示する
 */
export function showToast(msg) {
  const toast = document.getElementById('toastMsg');
  if (!toast) return;

  if (!toast.hasAttribute('role')) {
    toast.setAttribute('role', 'status');
  }
  if (!toast.hasAttribute('aria-live')) {
    toast.setAttribute('aria-live', 'polite');
  }

  toast.textContent = String(msg ?? '');
  toast.classList.remove('hidden');

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.add('hidden');
    toast._timer = null;
  }, 2800);
}
