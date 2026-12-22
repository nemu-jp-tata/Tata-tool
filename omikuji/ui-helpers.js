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
 * 画像が読み込めない場合は fallbackEmoji を表示する
 */
export function getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  const cleanAsset = String(assetFile ?? '').trim();
  const safeFallback = escapeText(fallbackEmoji);
  const safeClass = escapeAttr(`emoji-asset-img ${sizeClass} object-contain shrink-0`);

  if (!cleanAsset) {
    return `<span class="leading-none select-none shrink-0" aria-hidden="true">${safeFallback}</span>`;
  }

  const safeSrc = escapeAttr(`./assets/${cleanAsset}`);
  const safeAlt = escapeAttr(fallbackEmoji);

  return [
    '<span class="inline-flex items-center justify-center shrink-0">',
    `<img src="${safeSrc}" alt="${safeAlt}" loading="eager" decoding="sync" class="${safeClass}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'leading-none select-none',textContent:${JSON.stringify(String(fallbackEmoji ?? ''))}}));">`,
    '</span>'
  ].join('');
}

/**
 * 指定した要素に絵文字画像を表示する
 * 画像が読み込めない場合は fallbackEmoji を表示する
 */
export function renderEmojiInto(el, assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  if (!el) return;

  const cleanAsset = String(assetFile ?? '').trim();
  const fallbackText = String(fallbackEmoji ?? '');

  const createFallback = () => {
    const span = document.createElement('span');
    span.className = 'leading-none select-none shrink-0';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = fallbackText;
    return span;
  };

  if (!cleanAsset) {
    el.replaceChildren(createFallback());
    return;
  }

  const img = document.createElement('img');
  img.src = `./assets/${cleanAsset}`;
  img.alt = fallbackText;
  img.loading = 'eager';
  img.decoding = 'sync';
  img.className = `emoji-asset-img ${sizeClass} object-contain shrink-0`;

  img.addEventListener('error', () => {
    if (img.isConnected) {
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

  toast.textContent = String(msg ?? '');
  toast.classList.remove('hidden');

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.add('hidden');
    toast._timer = null;
  }, 2800);
}
