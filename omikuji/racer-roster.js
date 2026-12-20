// racer-roster.js

import { FORTUNE_VARIATIONS, pickRandomLine } from './fortune-data.js';
import {
  FIXED_RACER_COUNT,
  ADMIN_TATA_CONFIG,
  pickFakeCondition
} from './racers-data.js';
import { TRACK_OBSTACLE_ITEMS } from './track-data.js';

// 配列をシャッフルする（元の配列を書き換える）
export function shuffleArray(arr) {
  if (!Array.isArray(arr)) return arr;

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
}

export function createRacerRoster(state, dom, renderer) {
  const {
    racerDomLayer,
    racerListGrid,
    minimapTrack
  } = dom;

  // 読み込み済みGIF画像のキャッシュ
  const loadedAssetCache = Object.create(null);

  // 高解像度WebPを段階縮小したData URLキャッシュ
  const downsampledEmojiCache = Object.create(null);
  const downsamplingInFlight = Object.create(null);

  // 古い画像読み込み処理を無効化するための番号
  let assetLoadGeneration = 0;

  // --------------------------------------------------
  // 高画質化：段階縮小キャッシュ
  // --------------------------------------------------

  function buildDownsampledEmojiUrl(assetFile) {
    if (downsampledEmojiCache[assetFile]) {
      return Promise.resolve(downsampledEmojiCache[assetFile]);
    }
    if (downsamplingInFlight[assetFile]) {
      return downsamplingInFlight[assetFile];
    }

    const task = new Promise(resolve => {
      const src = `./assets/${assetFile}`;
      const img = new Image();
      img.decoding = 'async';

      img.onload = () => {
        try {
          const nw = img.naturalWidth || 0;
          const nh = img.naturalHeight || 0;
          if (nw <= 0 || nh <= 0) {
            resolve(null);
            return;
          }

          // 元画像が小さい場合はそのまま
          if (Math.max(nw, nh) <= 160) {
            downsampledEmojiCache[assetFile] = src;
            resolve(src);
            return;
          }

          // 段階縮小（最大辺を 256 -> 96 の2段で落とす）
          const stages = [256, 96];
          let curCanvas = document.createElement('canvas');
          let curCtx = curCanvas.getContext('2d');
          if (!curCtx) {
            resolve(null);
            return;
          }

          const ratio0 = Math.min(1, stages[0] / Math.max(nw, nh));
          curCanvas.width = Math.max(1, Math.round(nw * ratio0));
          curCanvas.height = Math.max(1, Math.round(nh * ratio0));
          curCtx.imageSmoothingEnabled = true;
          curCtx.imageSmoothingQuality = 'high';
          curCtx.drawImage(img, 0, 0, curCanvas.width, curCanvas.height);

          const nextCanvas = document.createElement('canvas');
          const nextCtx = nextCanvas.getContext('2d');
          if (!nextCtx) {
            resolve(null);
            return;
          }

          const ratio1 = Math.min(1, stages[1] / Math.max(curCanvas.width, curCanvas.height));
          nextCanvas.width = Math.max(1, Math.round(curCanvas.width * ratio1));
          nextCanvas.height = Math.max(1, Math.round(curCanvas.height * ratio1));
          nextCtx.imageSmoothingEnabled = true;
          nextCtx.imageSmoothingQuality = 'high';
          nextCtx.drawImage(curCanvas, 0, 0, nextCanvas.width, nextCanvas.height);

          nextCanvas.toBlob(blob => {
            if (!blob) {
              resolve(null);
              return;
            }
            const url = URL.createObjectURL(blob);
            downsampledEmojiCache[assetFile] = url;
            resolve(url);
          }, 'image/webp', 0.92);
        } catch (_err) {
          resolve(null);
        }
      };

      img.onerror = () => resolve(null);
      img.src = src;
    }).finally(() => {
      delete downsamplingInFlight[assetFile];
    });

    downsamplingInFlight[assetFile] = task;
    return task;
  }

  // --------------------------------------------------
  // 共通DOM生成
  // --------------------------------------------------

  function createEmojiImage(assetFile, fallbackEmoji, sizeClass = 'w-4 h-4') {
    const img = document.createElement('img');

    const cachedUrl = assetFile ? downsampledEmojiCache[assetFile] : null;
    img.src = cachedUrl || `./assets/${assetFile}`;
    img.alt = fallbackEmoji;
    img.decoding = 'async';
    img.className = `emoji-asset-img ${sizeClass}`;
    img.draggable = false;

    if (assetFile && !cachedUrl) {
      buildDownsampledEmojiUrl(assetFile).then(url => {
        if (url && img.isConnected) {
          img.src = url;
        }
      });
    }

    img.onerror = () => {
      img.replaceWith(document.createTextNode(fallbackEmoji));
    };

    return img;
  }

  function createSpan(text, className = '') {
    const span = document.createElement('span');

    span.textContent = String(text ?? '');

    if (className) {
      span.className = className;
    }

    return span;
  }

  // --------------------------------------------------
  // キャラクター選出
  // --------------------------------------------------

  function pickRandomRacersConfig(count = FIXED_RACER_COUNT) {
    const safeCount = Math.max(0, Math.floor(Number(count) || 0));

    const pool = [...ADMIN_TATA_CONFIG];

    shuffleArray(pool);

    if (state.ruleMode === 'oshi' && state.selectedOshiId) {
      const oshiIdx = pool.findIndex(
        item => item.id === state.selectedOshiId
      );

      if (oshiIdx !== -1) {
        const [oshiItem] = pool.splice(oshiIdx, 1);

        const others = pool.slice(0, Math.max(0, safeCount - 1));

        const combined = [oshiItem, ...others];

        shuffleArray(combined);

        return combined;
      }
    }

    return pool.slice(0, safeCount);
  }

  // --------------------------------------------------
  // コースオブジェクト生成
  // --------------------------------------------------

  function generateTrackObjects() {
    state.obstacles = [];

    const racerCount = Math.max(
      1,
      Number(state.racerCount) || 1
    );

    const obstacleItems = Array.isArray(TRACK_OBSTACLE_ITEMS)
      ? TRACK_OBSTACLE_ITEMS
      : [];

    if (obstacleItems.length > 0) {
      for (
        let d = 130;
        d < state.trackLength - 65;
        d += 60
      ) {
        const lane = Math.floor(Math.random() * racerCount);

        const itemIndex = Math.floor(
          Math.random() * obstacleItems.length
        );

        const item = obstacleItems[itemIndex];

        if (!item) continue;

        state.obstacles.push({
          x: d + (Math.random() * 24 - 12),
          lane,
          ...item,
          triggeredBy: new Set()
        });
      }
    }

    state.clouds = Array.from({ length: 8 }, (_, i) => ({
      x: i * 260 + Math.random() * 80,
      y: 18 + Math.random() * 26,
      scale: 0.75 + Math.random() * 0.45
    }));

    state.sakuraPetals = Array.from({ length: 28 }, () => ({
      x: Math.random() * 1200,
      y: Math.random() * 450,
      vx: -18 - Math.random() * 20,
      vy: 14 + Math.random() * 18,
      size: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      color:
        Math.random() < 0.35
          ? '#facc15'
          : (Math.random() < 0.5 ? '#fb7185' : '#ffffff')
    }));
  }

  // --------------------------------------------------
  // キャラクター画像読み込み
  // --------------------------------------------------

  function probeGitHubAssetGif(racer, pathIdx, generation = assetLoadGeneration) {
    if (!racer || !Array.isArray(racer.gifPaths)) {
      return;
    }

    if (generation !== assetLoadGeneration) {
      return;
    }

    if (pathIdx >= racer.gifPaths.length) {
      return;
    }

    const candidatePath = racer.gifPaths[pathIdx];

    if (!candidatePath) {
      probeGitHubAssetGif(racer, pathIdx + 1, generation);
      return;
    }

    const testImg = new Image();
    testImg.decoding = 'async';

    testImg.onload = () => {
      if (generation !== assetLoadGeneration) {
        return;
      }

      if (!state.racers?.includes(racer)) {
        return;
      }

      loadedAssetCache[racer.id] = candidatePath;

      racer.spriteSrc = candidatePath;

      if (racer.imgEl) {
        racer.imgEl.src = candidatePath;
      }

      if (racer.cardThumbEl) {
        racer.cardThumbEl.src = candidatePath;
      }
    };

    testImg.onerror = () => {
      if (generation !== assetLoadGeneration) {
        return;
      }

      probeGitHubAssetGif(
        racer,
        pathIdx + 1,
        generation
      );
    };

    testImg.src = candidatePath;
  }

  // --------------------------------------------------
  // レース中のキャラクターDOM生成
  // --------------------------------------------------

  function buildRacerDomElements() {
    if (!racerDomLayer) return;

    racerDomLayer.replaceChildren();

    state.racers.forEach(r => {
      const wrapper = document.createElement('div');

      wrapper.className =
        'absolute top-0 left-0 flex flex-col items-center will-change-transform';

      wrapper.style.width = '124px';
      wrapper.style.marginLeft = '-62px';
      wrapper.style.marginTop = '0px';

      const topBadge = document.createElement('div');

      topBadge.className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-extrabold px-1.5 py-0.5 rounded-full hidden whitespace-nowrap z-20';

      const img = document.createElement('img');

      img.src = r.spriteSrc || '';
      img.alt = r.name || '';
      img.decoding = 'async';
      img.className =
        'tata-sprite-img w-12 h-12 sm:w-14 sm:h-14 shrink-0';

      img.draggable = false;

      const namePlate = document.createElement('div');

      namePlate.className =
        'max-w-[116px] overflow-hidden text-[9px] sm:text-[11px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-full border border-[#2c1810] shadow-sm whitespace-nowrap mt-0.5 z-20 inline-flex items-center justify-center gap-0.5';

      namePlate.textContent = r.name || '';

      wrapper.appendChild(topBadge);
      wrapper.appendChild(img);
      wrapper.appendChild(namePlate);

      racerDomLayer.appendChild(wrapper);

      r.domEl = wrapper;
      r.imgEl = img;
      r.badgeEl = topBadge;
      r.nameEl = namePlate;

      r._displayCache = {
        name: null,
        isOshi: null,
        badgeKey: null,
        imageClassKey: null
      };
    });
  }

  // --------------------------------------------------
  // キャラクター名プレート更新（推し星によるはみ出し防止）
  // --------------------------------------------------

  function updateNamePlate(r) {
    if (!r.nameEl) return;

    const isOshi =
      r.id === state.selectedOshiId &&
      state.ruleMode === 'oshi';

    const cache = r._displayCache;

    if (
      cache.name === r.name &&
      cache.isOshi === isOshi
    ) {
      return;
    }

    r.nameEl.replaceChildren();

    if (isOshi) {
      r.nameEl.appendChild(
        createEmojiImage('emoji_star.webp', '⭐', 'w-3 h-3 shrink-0')
      );
    }

    r.nameEl.appendChild(
      createSpan(r.name || '', 'truncate min-w-0')
    );

    r.nameEl.style.backgroundColor = isOshi
      ? '#facc15'
      : '#ffffff';

    r.nameEl.style.color = '#2c1810';

    cache.name = r.name;
    cache.isOshi = isOshi;
  }

  // --------------------------------------------------
  // キャラクター状態バッジ更新
  // --------------------------------------------------

  function updateRacerBadge(r) {
    if (!r.badgeEl) return;

    let key = 'none';
    let className = '';
    let icon = null;
    let label = '';

    if (r.finished && r.finishRank) {
      key = `rank-${r.finishRank}`;

      className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] font-pop-title px-2 py-0.5 rounded-full border border-[#2c1810] whitespace-nowrap z-20 inline-flex items-center gap-0.5 ' +
        (
          r.finishRank === 1
            ? 'bg-amber-400 text-[#2c1810]'
            : 'bg-white text-[#2c1810]'
        );

      if (r.finishRank === 1) {
        icon = ['emoji_crown.webp', '👑', 'w-3.5 h-3.5'];
        label = '1位！';
      } else {
        label = `${r.finishRank}位`;
      }
    } else if (r.stateEffect === 'BRAKE') {
      key = 'brake';

      className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-rose-500 text-white border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';

      label = '🛑ゴール前大ブレーキ！';
    } else if (r.stateEffect === 'SUPER_SURGE') {
      key = 'super-surge';

      className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-orange-400 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';

      icon = ['emoji_fire.webp', '🔥', 'w-3 h-3'];
      label = '爆走ごぼう抜き！！';
    } else if (r.stateEffect === 'FREEZE') {
      key = 'freeze';

      className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-sky-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';

      icon = ['emoji_ice_cube.webp', '🧊', 'w-3 h-3'];
      label = 'カチコチ！';
    } else if (r.stateEffect === 'MOCHI') {
      key = 'mochi';

      className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-rose-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';

      icon = ['emoji_dango.webp', '🍡', 'w-3 h-3'];
      label = 'お餅ペタッ！';
    } else if (r.stateEffect === 'T3_BOOST') {
      key = 't3-boost';

      className =
        'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-amber-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';

      icon = ['emoji_kadomatsu.webp', '🎍', 'w-4 h-4'];
      label = '開運T4覚醒！';
    }

    if (r._displayCache.badgeKey === key) {
      return;
    }

    r._displayCache.badgeKey = key;

    if (key === 'none') {
      r.badgeEl.classList.add('hidden');
      r.badgeEl.replaceChildren();
      return;
    }

    r.badgeEl.className = className;
    r.badgeEl.replaceChildren();

    if (icon) {
      r.badgeEl.appendChild(
        createEmojiImage(icon[0], icon[1], icon[2])
      );
    }

    r.badgeEl.appendChild(
      createSpan(label)
    );
  }

  // --------------------------------------------------
  // キャラクターDOM位置同期
  // --------------------------------------------------

  function syncRacerDomPositions() {
    if (!dom.getView || !renderer?.meterToScreenX) {
      return;
    }

    const view = dom.getView();

    const w = Number(view.viewWidth) || 0;
    const h = Number(view.viewHeight) || 0;

    if (!w || !h || state.racers.length === 0) {
      return;
    }

    const layout = renderer.getTrackLayout?.();

    const skyHeight = layout
      ? layout.skyHeight
      : Math.max(110, h * 0.40);

    const trackTop = layout
      ? layout.trackTop
      : skyHeight;

    const trackBottom = layout
      ? layout.trackBottom
      : h - 28;

    const trackHeight = layout
      ? layout.trackHeight
      : Math.max(0, trackBottom - trackTop);

    const laneHeight = layout
      ? layout.laneHeight
      : trackHeight / state.racers.length;

    if (laneHeight <= 0) {
      return;
    }

    const isMobile = w < 640;

    const baseCharPx = isMobile
      ? Math.min(54, Math.max(38, laneHeight * 0.78))
      : Math.min(68, Math.max(46, laneHeight * 0.90));

    const laneSpacing = isMobile ? 1.04 : 1.0;

    state.racers.forEach(r => {
      if (!r.domEl) return;

      const screenX =
        renderer.meterToScreenX(r.x) + 18;

      const laneCenterY =
        trackTop +
        trackHeight / 2 +
        (r.lane - (state.racers.length - 1) / 2) *
        laneHeight *
        laneSpacing;

      const scaledPx =
        baseCharPx * (r.scale || 1.0);

      let screenY = laneCenterY - scaledPx * 0.5;

      const minY = trackTop + 2;
      const maxY = Math.max(
        minY,
        trackBottom - scaledPx - 2
      );

      screenY = Math.min(
        maxY,
        Math.max(minY, screenY)
      );

      if (screenX < -100 || screenX > w + 100) {
        if (r.domEl.style.display !== 'none') {
          r.domEl.style.display = 'none';
        }

        return;
      }

      if (r.domEl.style.display !== 'flex') {
        r.domEl.style.display = 'flex';
      }

      const transform =
        `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;

      if (r.domEl.style.transform !== transform) {
        r.domEl.style.transform = transform;
      }

      const width = `${scaledPx}px`;

      if (r.imgEl.style.width !== width) {
        r.imgEl.style.width = width;
      }

      if (r.imgEl.style.height !== width) {
        r.imgEl.style.height = width;
      }

      r.nameEl.style.position = 'absolute';
      r.nameEl.style.left = '50%';
      r.nameEl.style.bottom = '-8px';
      r.nameEl.style.transform = 'translateX(-50%)';
      r.nameEl.style.marginTop = '0';

      const flipTransform = r.flipX
        ? 'scaleX(-1)'
        : 'scaleX(1)';

      if (r.imgEl.style.transform !== flipTransform) {
        r.imgEl.style.transform = flipTransform;
      }

      const imageClassKey = [
        !!r.removeBlackBg,
        r.stateEffect
      ].join('|');

      if (r._displayCache.imageClassKey !== imageClassKey) {
        r.imgEl.classList.toggle(
          'blend-remove-black',
          !!r.removeBlackBg
        );

        r.imgEl.classList.toggle(
          'aura-t3',
          r.stateEffect === 'T3_BOOST' ||
          r.stateEffect === 'SUPER_SURGE'
        );

        r.imgEl.classList.toggle(
          'state-frozen',
          r.stateEffect === 'FREEZE' ||
          r.stateEffect === 'BRAKE'
        );

        r._displayCache.imageClassKey = imageClassKey;
      }

      updateNamePlate(r);
      updateRacerBadge(r);
    });
  }

  // --------------------------------------------------
  // キャラクターカード生成
  // --------------------------------------------------

  function renderRacerCards() {
    if (!racerListGrid) return;

    racerListGrid.replaceChildren();

    state.racers.forEach((racer, idx) => {
      const isOshi =
        racer.id === state.selectedOshiId &&
        state.ruleMode === 'oshi';

      const card = document.createElement('div');

      card.className =
        'monsaba-subpanel p-2.5 flex flex-col justify-between gap-2 transition cursor-pointer ' +
        (
          isOshi
            ? 'ring-4 ring-amber-400 bg-amber-50'
            : 'hover:bg-amber-50/70'
        );

      card.addEventListener('click', () => {
        if (state.ruleMode !== 'oshi') {
          return;
        }

        state.selectedOshiId = racer.id;

        renderRacerCards();
        updateMinimap();
        syncRacerDomPositions();
      });

      const topRow = document.createElement('div');

      topRow.className =
        'flex items-center gap-2.5';

      const thumbWrap = document.createElement('div');

      thumbWrap.className =
        'w-12 h-12 rounded-xl bg-gradient-to-b from-sky-200 to-emerald-200 border-2 border-[#2c1810] flex items-center justify-center shrink-0 overflow-hidden p-0.5';

      const thumbImg = document.createElement('img');

      thumbImg.src = racer.spriteSrc || '';
      thumbImg.alt = racer.name || '';
      thumbImg.decoding = 'async';

      thumbImg.className =
        `w-full h-full object-contain ${
          racer.removeBlackBg ? 'blend-remove-black' : ''
        }`;

      thumbImg.draggable = false;

      if (racer.flipX) {
        thumbImg.style.transform = 'scaleX(-1)';
      }

      thumbImg.onerror = () => {
        thumbImg.replaceWith(
          document.createTextNode('🐾')
        );
      };

      racer.cardThumbEl = thumbImg;

      thumbWrap.appendChild(thumbImg);

      const infoCol = document.createElement('div');

      infoCol.className =
        'flex-1 min-w-0 flex flex-col gap-0.5';

      const badgeLine = document.createElement('div');

      badgeLine.className =
        'flex items-center justify-between gap-1 flex-wrap';

      const leftBadges = document.createElement('div');

      leftBadges.className =
        'flex items-center gap-1';

      const elementBadge = document.createElement('span');

      elementBadge.className =
        `text-[10px] font-extrabold px-1.5 py-0.2 rounded border border-[#2c1810] inline-flex items-center gap-1 ${
          racer.elementBadge || ''
        }`;

      elementBadge.appendChild(
        createEmojiImage(
          racer.elementAsset,
          racer.elementIcon,
          'w-3 h-3'
        )
      );

      elementBadge.appendChild(
        createSpan(racer.element)
      );

      const conditionBadge = document.createElement('span');

      conditionBadge.className =
        `text-[10px] font-extrabold px-1.5 py-0.2 rounded border border-[#2c1810] ${
          racer.fakeConditionClass || ''
        }`;

      conditionBadge.textContent =
        racer.fakeConditionBadge || '';

      leftBadges.appendChild(elementBadge);
      leftBadges.appendChild(conditionBadge);

      const fortuneLabel = document.createElement('span');

      fortuneLabel.className =
        'text-[10px] font-extrabold text-rose-700';

      fortuneLabel.textContent =
        state.ruleMode === 'first'
          ? `運勢: ${racer.assignedFortunePreviewTitle || ''}`
          : `#${idx + 1}枠`;

      badgeLine.appendChild(leftBadges);
      badgeLine.appendChild(fortuneLabel);

      const nameDisplay = document.createElement('div');

      nameDisplay.className =
        'text-sm sm:text-base font-extrabold text-[#2c1810] truncate';

      nameDisplay.textContent = racer.name || '';

      infoCol.appendChild(badgeLine);
      infoCol.appendChild(nameDisplay);

      topRow.appendChild(thumbWrap);
      topRow.appendChild(infoCol);

      const midRow = document.createElement('div');

      midRow.className =
        'flex flex-col gap-1';

      const skillBox = document.createElement('div');

      skillBox.className =
        'text-[11px] font-bold text-[#2c1810] bg-white/85 border border-[#2c1810]/30 px-2 py-0.5 rounded-lg truncate flex items-center gap-1';

      skillBox.appendChild(
        createEmojiImage(
          'emoji_sparkles.webp',
          '✨',
          'w-3.5 h-3.5 shrink-0'
        )
      );

      skillBox.appendChild(
        createSpan(`特技: ${racer.skill || ''}`, 'truncate')
      );

      const mottoBox = document.createElement('div');

      mottoBox.className =
        'text-[11px] font-extrabold text-rose-800 bg-rose-50/90 border border-rose-300 px-2 py-1 rounded-lg leading-snug';

      mottoBox.textContent = racer.fakeMotto || '';

      midRow.appendChild(skillBox);
      midRow.appendChild(mottoBox);

      card.appendChild(topRow);
      card.appendChild(midRow);

      if (state.ruleMode === 'oshi') {
        const oshiBtn = document.createElement('button');

        oshiBtn.type = 'button';

        oshiBtn.className =
          'btn-monsaba-sm w-full py-1.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 ' +
          (
            isOshi
              ? 'bg-amber-400 text-[#2c1810]'
              : 'bg-white hover:bg-amber-100 text-[#2c1810]'
          );

        if (isOshi) {
          oshiBtn.appendChild(
            createEmojiImage(
              'emoji_star.webp',
              '⭐',
              'w-3.5 h-3.5'
            )
          );

          oshiBtn.appendChild(
            createSpan('推しタタ選択中')
          );
        } else {
          oshiBtn.appendChild(
            createEmojiImage(
              'emoji_star_outline.webp',
              '☆',
              'w-3.5 h-3.5'
            )
          );

          oshiBtn.appendChild(
            createSpan('この子を推しにする')
          );
        }

        card.appendChild(oshiBtn);
      }

      racerListGrid.appendChild(card);
    });
  }

  // --------------------------------------------------
  // ミニマップ
  // --------------------------------------------------

  function renderMinimapDots() {
    if (!minimapTrack) return;

    minimapTrack
      .querySelectorAll('.racer-dot')
      .forEach(el => el.remove());

    state.racers.forEach(r => {
      const dot = document.createElement('div');

      dot.id = `minimap-dot-${r.id}`;

      dot.className =
        'racer-dot absolute -top-1.5 w-4 h-4 rounded-full border-2 border-[#2c1810] shadow transition-all duration-75';

      dot.style.backgroundColor = r.color || '#ffffff';
      dot.style.left = '0%';

      minimapTrack.appendChild(dot);

      r.minimapDot = dot;
    });
  }

  function updateMinimap() {
    const trackLength = Number(state.trackLength) || 1;

    state.racers.forEach(r => {
      const dot = r.minimapDot;

      if (!dot) return;

      const pct = Math.min(
        97,
        Math.max(0, (r.x / trackLength) * 97)
      );

      const left = `${pct}%`;

      if (dot.style.left !== left) {
        dot.style.left = left;
      }

      const isOshi =
        r.id === state.selectedOshiId &&
        state.ruleMode === 'oshi';

      const transform = isOshi
        ? 'scale(1.3)'
        : 'scale(1)';

      if (dot.style.transform !== transform) {
        dot.style.transform = transform;
      }

      const zIndex = isOshi ? '10' : '1';

      if (dot.style.zIndex !== zIndex) {
        dot.style.zIndex = zIndex;
      }
    });
  }

  // --------------------------------------------------
  // レーサー初期化
  // --------------------------------------------------

  function initRacers(resetPositionsFn) {
    assetLoadGeneration++;

    const currentGeneration = assetLoadGeneration;

    const count = FIXED_RACER_COUNT;

    state.racerCount = count;

    const selectedConfigs = pickRandomRacersConfig(count);

    const actualCount = selectedConfigs.length;

    const fortuneRanks = Array.from(
      { length: actualCount },
      (_, i) => i + 1
    );

    shuffleArray(fortuneRanks);

    state.racers = selectedConfigs.map((cfg, idx) => {
      const defaultGif = cfg.gifPaths?.[0] || '';

      const cachedUrl = loadedAssetCache[cfg.id];

      const assignedRank = fortuneRanks[idx];

      const rankPool =
        FORTUNE_VARIATIONS[assignedRank] ||
        FORTUNE_VARIATIONS[3];

      const fakeCondition = pickFakeCondition();

      const racerObj = {
        ...cfg,

        spriteSrc: cachedUrl || defaultGif,

        assignedFortuneRank: assignedRank,

        assignedFortunePreviewTitle: pickRandomLine(
          rankPool?.titles,
          '吉'
        ),

        fakeConditionBadge: fakeCondition.badge,
        fakeConditionClass: fakeCondition.badgeClass,
        fakeMotto: fakeCondition.motto,

        x: 10,
        lane: idx,
        speed: 0,
        baseSpeed: 76 + Math.random() * 10,

        stateEffect: null,
        effectTimer: 0,

        finished: false,
        finishRank: null,

        domEl: null,
        imgEl: null,
        cardThumbEl: null,
        badgeEl: null,
        nameEl: null,
        minimapDot: null,

        _displayCache: {
          name: null,
          isOshi: null,
          badgeKey: null,
          imageClassKey: null
        }
      };

      if (!cachedUrl) {
        probeGitHubAssetGif(
          racerObj,
          0,
          currentGeneration
        );
      }

      return racerObj;
    });

    if (
      !state.racers.some(
        r => r.id === state.selectedOshiId
      )
    ) {
      state.selectedOshiId =
        state.racers[0]?.id || null;
    }

    generateTrackObjects();

    buildRacerDomElements();

    renderRacerCards();

    renderMinimapDots();

    if (typeof resetPositionsFn === 'function') {
      resetPositionsFn();
    }
  }

  // --------------------------------------------------
  // 外部公開
  // --------------------------------------------------

  return {
    generateTrackObjects,
    buildRacerDomElements,
    syncRacerDomPositions,
    renderRacerCards,
    renderMinimapDots,
    updateMinimap,
    initRacers
  };
}
