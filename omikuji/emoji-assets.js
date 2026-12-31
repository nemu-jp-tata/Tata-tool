// emoji-assets.js

export const EMOJI_ASSET_BASE = './assets';

export const EMOJI_ASSETS = Object.freeze({
  kadomatsu: Object.freeze({ file: 'emoji_kadomatsu.webp', fallback: '🎍' }),
  torii: Object.freeze({ file: 'emoji_torii.webp', fallback: '⛩️' }),
  envelope: Object.freeze({ file: 'emoji_red_envelope.webp', fallback: '🧧' }),
  charm: Object.freeze({ file: 'emoji_charm.webp', fallback: '🧧' }),
  tangerine: Object.freeze({ file: 'emoji_tangerine.webp', fallback: '🍊' }),
  lion: Object.freeze({ file: 'emoji_lion.webp', fallback: '🦁' }),
  snowflake: Object.freeze({ file: 'emoji_snowflake.webp', fallback: '❄️' }),
  dango: Object.freeze({ file: 'emoji_dango.webp', fallback: '🍡' }),
  bow: Object.freeze({ file: 'emoji_bow.webp', fallback: '🏹' }),
  daruma: Object.freeze({ file: 'emoji_daruma.webp', fallback: '🏮' }),
  cat: Object.freeze({ file: 'emoji_cat.webp', fallback: '🐱' }),
  coin: Object.freeze({ file: 'emoji_hunt_coin.webp', fallback: '🪙' }),
  taiko: Object.freeze({ file: 'emoji_taiko.webp', fallback: '🥁' }),
  sparkles: Object.freeze({ file: 'emoji_sparkles.webp', fallback: '✨' }),
  scroll: Object.freeze({ file: 'emoji_scroll.webp', fallback: '📜' }),
  crown: Object.freeze({ file: 'emoji_crown.webp', fallback: '👑' }),
  grass: Object.freeze({ file: 'emoji_grass.webp', fallback: '🌿' }),
  star: Object.freeze({ file: 'emoji_star.webp', fallback: '⭐' }),
  starOutline: Object.freeze({ file: 'emoji_star_outline.webp', fallback: '☆' }),
  fire: Object.freeze({ file: 'emoji_fire.webp', fallback: '🔥' }),
  iceCube: Object.freeze({ file: 'emoji_ice_cube.webp', fallback: '🧊' }),
  book: Object.freeze({ file: 'emoji_book.webp', fallback: '📖' }),
  soundOn: Object.freeze({ file: 'emoji_sound_on.webp', fallback: '🔊' }),
  soundOff: Object.freeze({ file: 'emoji_sound_off.webp', fallback: '🔇' }),
  dice: Object.freeze({ file: 'emoji_dice.webp', fallback: '🎲' }),
  paw: Object.freeze({ file: 'emoji_paw.webp', fallback: '🐾' }),
  reset: Object.freeze({ file: 'emoji_reset.webp', fallback: '🔄' }),
  crazyDoctor: Object.freeze({ file: 'emoji_crazy_doctor.webp', fallback: '🧪' }),
  bipapi: Object.freeze({ file: 'emoji_bipapi.webp', fallback: '🐶' }),
  birimo: Object.freeze({ file: 'emoji_birimo.webp', fallback: '🦇' }),

  // 通常ステージ追加ギミック
  hagoita: Object.freeze({ file: 'emoji_hagoita.webp', fallback: '🏓' }),
  koma: Object.freeze({ file: 'emoji_koma.webp', fallback: '🌀' }),
  luckyCat: Object.freeze({ file: 'emoji_lucky_cat.webp', fallback: '🐱' }),
  kite: Object.freeze({ file: 'emoji_kite.webp', fallback: '🪁' }),
  cans: Object.freeze({ file: 'emoji_cans.webp', fallback: '🥫' }),
  banana: Object.freeze({ file: 'emoji_banana.webp', fallback: '🍌' }),
  pitfall: Object.freeze({ file: 'emoji_pitfall.webp', fallback: '🕳️' })
});

const FILE_TO_KEY = Object.freeze(
  Object.fromEntries(
    Object.entries(EMOJI_ASSETS).map(([key, cfg]) => [cfg.file, key])
  )
);

const imageCache = new Map();

export function resolveEmojiEntry(keyOrFile, fallbackOverride = '') {
  if (keyOrFile && typeof keyOrFile === 'object') {
    const file = keyOrFile.file || '';
    const fallback = fallbackOverride || keyOrFile.fallback || '✨';
    return { file, fallback };
  }

  const raw = String(keyOrFile || '').trim();
  const byKey = EMOJI_ASSETS[raw];
  if (byKey) {
    return {
      file: byKey.file,
      fallback: fallbackOverride || byKey.fallback
    };
  }

  const cleanFile = raw.replace(/^\.\/assets\//, '');
  const byFileKey = FILE_TO_KEY[cleanFile];
  if (byFileKey) {
    const entry = EMOJI_ASSETS[byFileKey];
    return {
      file: entry.file,
      fallback: fallbackOverride || entry.fallback
    };
  }

  return {
    file: cleanFile,
    fallback: fallbackOverride || '✨'
  };
}

export function getEmojiAssetUrl(keyOrFile) {
  const { file } = resolveEmojiEntry(keyOrFile);
  return file ? `${EMOJI_ASSET_BASE}/${file}` : '';
}

export function createEmojiElement(keyOrFile, options = {}) {
  const {
    fallback = '',
    sizeClass = 'w-5 h-5',
    imgClass = '',
    wrapClass = 'inline-flex items-center justify-center shrink-0',
    decoding = 'sync',
    loading = 'eager'
  } = options;

  const entry = resolveEmojiEntry(keyOrFile, fallback);
  const wrap = document.createElement('span');
  wrap.className = wrapClass;

  const img = document.createElement('img');
  img.src = entry.file ? `${EMOJI_ASSET_BASE}/${entry.file}` : '';
  img.alt = entry.fallback;
  img.decoding = decoding;
  img.loading = loading;
  img.draggable = false;
  img.className = `emoji-asset-img object-contain ${sizeClass} ${imgClass}`.trim();

  const fallbackEl = document.createElement('span');
  fallbackEl.className = 'hidden leading-none select-none';
  fallbackEl.setAttribute('aria-hidden', 'true');
  fallbackEl.textContent = entry.fallback;

  img.addEventListener('error', () => {
    img.classList.add('hidden');
    fallbackEl.classList.remove('hidden');
  }, { once: true });

  wrap.appendChild(img);
  wrap.appendChild(fallbackEl);
  return wrap;
}

export function getCachedEmojiImage(keyOrFile) {
  const entry = resolveEmojiEntry(keyOrFile);
  if (!entry.file) return null;

  const cacheKey = entry.file;
  const cached = imageCache.get(cacheKey);
  if (cached) return cached;

  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  img.dataset.failed = '0';
  img.onerror = () => {
    img.dataset.failed = '1';
  };
  img.src = `${EMOJI_ASSET_BASE}/${entry.file}`;
  imageCache.set(cacheKey, img);
  return img;
}

export function isEmojiImageReady(img) {
  return Boolean(
    img &&
    img.dataset?.failed !== '1' &&
    img.complete &&
    img.naturalWidth > 0 &&
    img.naturalHeight > 0
  );
}

export function preloadAllEmojiAssets() {
  return Object.keys(EMOJI_ASSETS).map(key => getCachedEmojiImage(key));
}
