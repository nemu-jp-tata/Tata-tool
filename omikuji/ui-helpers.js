// ui-helpers.js
export function getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  return `<img src="./assets/${assetFile}" alt="${fallbackEmoji}" class="emoji-asset-img ${sizeClass}" onerror="this.replaceWith(document.createTextNode('${fallbackEmoji}'))">`;
}

export function renderEmojiInto(el, assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
  if (!el) return;
  el.innerHTML = getEmojiImgHtml(assetFile, fallbackEmoji, sizeClass);
}

export function showToast(msg) {
  const toast = document.getElementById('toastMsg');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2800);
}
