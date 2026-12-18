import { FORTUNE_VARIATIONS, pickRandomLine } from './fortune-data.js';
import { FIXED_RACER_COUNT, ADMIN_TATA_CONFIG, pickFakeCondition } from './racers-data.js';
import { TRACK_OBSTACLE_ITEMS } from './track-data.js';
import { getEmojiImgHtml } from './ui-helpers.js';

export function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function createRacerRoster(state, dom, renderer) {
  const { racerDomLayer, racerListGrid, minimapTrack } = dom;
  const loadedAssetCache = {};

  function pickRandomRacersConfig(count = FIXED_RACER_COUNT) {
    const pool = [...ADMIN_TATA_CONFIG];
    shuffleArray(pool);

    if (state.ruleMode === 'oshi' && state.selectedOshiId) {
      const oshiIdx = pool.findIndex(item => item.id === state.selectedOshiId);
      if (oshiIdx !== -1) {
        const [oshiItem] = pool.splice(oshiIdx, 1);
        const others = pool.slice(0, Math.max(0, count - 1));
        const combined = [oshiItem, ...others];
        shuffleArray(combined);
        return combined;
      }
    }

    return pool.slice(0, count);
  }

  function generateTrackObjects() {
    state.obstacles = [];

    for (let d = 130; d < state.trackLength - 65; d += 60) {
      const lane = Math.floor(Math.random() * state.racerCount);
      const item = TRACK_OBSTACLE_ITEMS[Math.floor(Math.random() * TRACK_OBSTACLE_ITEMS.length)];
      state.obstacles.push({
        x: d + (Math.random() * 24 - 12),
        lane: lane,
        ...item,
        triggeredBy: new Set()
      });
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
      color: Math.random() < 0.35 ? '#facc15' : (Math.random() < 0.5 ? '#fb7185' : '#ffffff')
    }));
  }

  function probeGitHubAssetGif(racer, pathIdx) {
    if (!racer.gifPaths || pathIdx >= racer.gifPaths.length) {
      return;
    }
    const candidatePath = racer.gifPaths[pathIdx];
    const testImg = new Image();
    testImg.onload = () => {
      loadedAssetCache[racer.id] = candidatePath;
      racer.spriteSrc = candidatePath;
      if (racer.imgEl) {
        racer.imgEl.src = racer.spriteSrc;
      }
      renderRacerCards();
    };
    testImg.onerror = () => {
      probeGitHubAssetGif(racer, pathIdx + 1);
    };
    testImg.src = candidatePath;
  }

  function buildRacerDomElements() {
    racerDomLayer.innerHTML = '';

    state.racers.forEach(r => {
      const wrapper = document.createElement('div');
      wrapper.className = 'absolute top-0 left-0 flex flex-col items-center will-change-transform';
      wrapper.style.width = '112px';
      wrapper.style.marginLeft = '-56px';
      wrapper.style.marginTop = '0px';

      const topBadge = document.createElement('div');
      topBadge.className = 'absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-extrabold px-1.5 py-0.5 rounded-full hidden whitespace-nowrap z-20';

      const img = document.createElement('img');
      img.src = r.spriteSrc;
      img.alt = r.name;
      img.className = 'tata-sprite-img w-12 h-12 sm:w-14 sm:h-14 shrink-0';

      const namePlate = document.createElement('div');
      namePlate.className = 'text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-[#2c1810] shadow-sm whitespace-nowrap mt-0.5 z-20 inline-flex items-center gap-0.5';
      namePlate.textContent = r.name;

      wrapper.appendChild(topBadge);
      wrapper.appendChild(img);
      wrapper.appendChild(namePlate);
      racerDomLayer.appendChild(wrapper);

      r.domEl = wrapper;
      r.imgEl = img;
      r.badgeEl = topBadge;
      r.nameEl = namePlate;
    });
  }

  function syncRacerDomPositions() {
    const { viewWidth: w, viewHeight: h } = dom.getView();
    if (!w || !h) return;

    const skyHeight = Math.max(82, h * 0.24);
    const bottomPadding = 28;
    const trackHeight = Math.max(120, h - skyHeight - bottomPadding);
    const laneHeight = trackHeight / state.racers.length;

    const baseCharPx = Math.min(60, Math.max(38, laneHeight * 0.78));

    state.racers.forEach(r => {
      if (!r.domEl) return;

      const screenX = renderer.meterToScreenX(r.x) + 18;
      const laneCenterY = skyHeight + (r.lane + 0.5) * laneHeight;
      const scaledPx = baseCharPx * (r.scale || 1.0);
      const namePlateH = 22;
      const totalBlockH = scaledPx + namePlateH;
      const screenY = Math.min(h - totalBlockH - 4, Math.max(skyHeight + 4, laneCenterY - totalBlockH * 0.5));

      if (screenX < -100 || screenX > w + 100) {
        r.domEl.style.display = 'none';
        return;
      }
      r.domEl.style.display = 'flex';
      r.domEl.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;

      r.imgEl.style.width = `${scaledPx}px`;
      r.imgEl.style.height = `${scaledPx}px`;
      r.imgEl.style.transform = r.flipX ? 'scaleX(-1)' : 'scaleX(1)';

      r.imgEl.classList.toggle('blend-remove-black', !!r.removeBlackBg);
      r.imgEl.classList.toggle('aura-t3', r.stateEffect === 'T3_BOOST' || r.stateEffect === 'SUPER_SURGE');
      r.imgEl.classList.toggle('state-frozen', r.stateEffect === 'FREEZE' || r.stateEffect === 'BRAKE');

      const isOshi = r.id === state.selectedOshiId && state.ruleMode === 'oshi';
      r.nameEl.innerHTML = isOshi
        ? `${getEmojiImgHtml('emoji_star.webp', '⭐', 'w-3 h-3')}<span>${r.name}</span>`
        : `<span>${r.name}</span>`;
      r.nameEl.style.backgroundColor = isOshi ? '#facc15' : '#ffffff';
      r.nameEl.style.color = '#2c1810';

      if (r.finished && r.finishRank) {
        r.badgeEl.classList.remove('hidden');
        r.badgeEl.innerHTML = r.finishRank === 1
          ? `${getEmojiImgHtml('emoji_crown.webp', '👑', 'w-3.5 h-3.5')}<span>1位！</span>`
          : `<span>${r.finishRank}位</span>`;
        r.badgeEl.className = `absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] font-pop-title px-2 py-0.5 rounded-full border border-[#2c1810] whitespace-nowrap z-20 inline-flex items-center gap-0.5 ${
          r.finishRank === 1 ? 'bg-amber-400 text-[#2c1810]' : 'bg-white text-[#2c1810]'
        }`;
      } else if (r.stateEffect === 'BRAKE') {
        r.badgeEl.classList.remove('hidden');
        r.badgeEl.innerHTML = `<span>🛑ゴール前大ブレーキ！</span>`;
        r.badgeEl.className = 'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-rose-500 text-white border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      } else if (r.stateEffect === 'SUPER_SURGE') {
        r.badgeEl.classList.remove('hidden');
        r.badgeEl.innerHTML = `${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-3 h-3')}<span>爆走ごぼう抜き！！</span>`;
        r.badgeEl.className = 'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-orange-400 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      } else if (r.stateEffect === 'FREEZE') {
        r.badgeEl.classList.remove('hidden');
        r.badgeEl.innerHTML = `${getEmojiImgHtml('emoji_ice_cube.webp', '🧊', 'w-3 h-3')}<span>カチコチ！</span>`;
        r.badgeEl.className = 'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-sky-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      } else if (r.stateEffect === 'MOCHI') {
        r.badgeEl.classList.remove('hidden');
        r.badgeEl.innerHTML = `${getEmojiImgHtml('emoji_dango.webp', '🍡', 'w-3 h-3')}<span>お餅ペタッ！</span>`;
        r.badgeEl.className = 'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-rose-200 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      } else if (r.stateEffect === 'T3_BOOST') {
        r.badgeEl.classList.remove('hidden');
        r.badgeEl.innerHTML = `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-4 h-4')}<span>開運T4覚醒！</span>`;
        r.badgeEl.className = 'absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-extrabold bg-amber-300 text-[#2c1810] border border-[#2c1810] px-1.5 py-0.5 rounded-full whitespace-nowrap z-20 inline-flex items-center gap-0.5';
      } else {
        r.badgeEl.classList.add('hidden');
      }
    });
  }

  function renderRacerCards() {
    racerListGrid.innerHTML = '';

    state.racers.forEach((racer, idx) => {
      const isOshi = racer.id === state.selectedOshiId;

      const card = document.createElement('div');
      card.className = `monsaba-subpanel p-2.5 flex flex-col justify-between gap-2 transition cursor-pointer ${
        isOshi && state.ruleMode === 'oshi'
          ? 'ring-4 ring-amber-400 bg-amber-50'
          : 'hover:bg-amber-50/70'
      }`;

      card.addEventListener('click', () => {
        if (state.ruleMode === 'oshi') {
          state.selectedOshiId = racer.id;
          renderRacerCards();
          updateMinimap();
          syncRacerDomPositions();
        }
      });

      const topRow = document.createElement('div');
      topRow.className = 'flex items-center gap-2.5';

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'w-12 h-12 rounded-xl bg-gradient-to-b from-sky-200 to-emerald-200 border-2 border-[#2c1810] flex items-center justify-center shrink-0 overflow-hidden p-0.5';

      const thumbImg = document.createElement('img');
      thumbImg.src = racer.spriteSrc;
      thumbImg.alt = racer.name;
      thumbImg.className = `w-full h-full object-contain ${racer.removeBlackBg ? 'blend-remove-black' : ''}`;
      if (racer.flipX) thumbImg.style.transform = 'scaleX(-1)';
      thumbWrap.appendChild(thumbImg);

      const infoCol = document.createElement('div');
      infoCol.className = 'flex-1 min-w-0 flex flex-col gap-0.5';

      const badgeLine = document.createElement('div');
      badgeLine.className = 'flex items-center justify-between gap-1 flex-wrap';
      badgeLine.innerHTML = `
        <div class="flex items-center gap-1">
          <span class="text-[10px] font-extrabold px-1.5 py-0.2 rounded border border-[#2c1810] inline-flex items-center gap-1 ${racer.elementBadge}">
            ${getEmojiImgHtml(racer.elementAsset, racer.elementIcon, 'w-3 h-3')}
            <span>${racer.element}</span>
          </span>
          <span class="text-[10px] font-extrabold px-1.5 py-0.2 rounded border border-[#2c1810] ${racer.fakeConditionClass}">
            ${racer.fakeConditionBadge}
          </span>
        </div>
        <span class="text-[10px] font-extrabold text-rose-700">
          ${state.ruleMode === 'first' ? `運勢: ${racer.assignedFortunePreviewTitle}` : `#${idx + 1}枠`}
        </span>
      `;

      const nameDisplay = document.createElement('div');
      nameDisplay.className = 'text-sm sm:text-base font-extrabold text-[#2c1810] truncate';
      nameDisplay.textContent = racer.name;

      infoCol.appendChild(badgeLine);
      infoCol.appendChild(nameDisplay);

      topRow.appendChild(thumbWrap);
      topRow.appendChild(infoCol);

      const midRow = document.createElement('div');
      midRow.className = 'flex flex-col gap-1';

      const skillBox = document.createElement('div');
      skillBox.className = 'text-[11px] font-bold text-[#2c1810] bg-white/85 border border-[#2c1810]/30 px-2 py-0.5 rounded-lg truncate flex items-center gap-1';
      skillBox.innerHTML = `${getEmojiImgHtml('emoji_sparkles.webp', '✨', 'w-3.5 h-3.5 shrink-0')}<span class="truncate">特技: ${racer.skill}</span>`;

      const mottoBox = document.createElement('div');
      mottoBox.className = 'text-[11px] font-extrabold text-rose-800 bg-rose-50/90 border border-rose-300 px-2 py-1 rounded-lg leading-snug';
      mottoBox.textContent = racer.fakeMotto;

      midRow.appendChild(skillBox);
      midRow.appendChild(mottoBox);

      card.appendChild(topRow);
      card.appendChild(midRow);

      if (state.ruleMode === 'oshi') {
        const oshiBtn = document.createElement('button');
        oshiBtn.type = 'button';
        oshiBtn.className = `btn-monsaba-sm w-full py-1.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 ${
          isOshi
            ? 'bg-amber-400 text-[#2c1810]'
            : 'bg-white hover:bg-amber-100 text-[#2c1810]'
        }`;
        oshiBtn.innerHTML = isOshi
          ? `${getEmojiImgHtml('emoji_star.webp', '⭐', 'w-3.5 h-3.5')}<span>推しタタ選択中</span>`
          : `${getEmojiImgHtml('emoji_star_outline.webp', '☆', 'w-3.5 h-3.5')}<span>この子を推しにする</span>`;
        card.appendChild(oshiBtn);
      }

      racerListGrid.appendChild(card);
    });
  }

  function renderMinimapDots() {
    minimapTrack.querySelectorAll('.racer-dot').forEach(el => el.remove());
    state.racers.forEach(r => {
      const dot = document.createElement('div');
      dot.id = `minimap-dot-${r.id}`;
      dot.className = 'racer-dot absolute -top-1.5 w-4 h-4 rounded-full border-2 border-[#2c1810] shadow transition-all duration-75';
      dot.style.backgroundColor = r.color;
      dot.style.left = '0%';
      minimapTrack.appendChild(dot);
    });
  }

  function updateMinimap() {
    state.racers.forEach(r => {
      const dot = document.getElementById(`minimap-dot-${r.id}`);
      if (dot) {
        const pct = Math.min(97, Math.max(0, (r.x / state.trackLength) * 97));
        dot.style.left = `${pct}%`;
        const isOshi = r.id === state.selectedOshiId && state.ruleMode === 'oshi';
        dot.style.transform = isOshi ? 'scale(1.3)' : 'scale(1)';
        dot.style.zIndex = isOshi ? '10' : '1';
      }
    });
  }

  function initRacers(resetPositionsFn) {
    const count = FIXED_RACER_COUNT;
    state.racerCount = count;

    const selectedConfigs = pickRandomRacersConfig(count);
    const fortuneRanks = Array.from({ length: count }, (_, i) => i + 1);
    shuffleArray(fortuneRanks);

    state.racers = selectedConfigs.map((cfg, idx) => {
      const defaultGif = cfg.gifPaths?.[0] || '';
      const cachedUrl = loadedAssetCache[cfg.id];
      const assignedRank = fortuneRanks[idx];
      const rankPool = FORTUNE_VARIATIONS[assignedRank] || FORTUNE_VARIATIONS[3];
      const fakeCondition = pickFakeCondition();

      const racerObj = {
        ...cfg,
        spriteSrc: cachedUrl || defaultGif,
        assignedFortuneRank: assignedRank,
        assignedFortunePreviewTitle: pickRandomLine(rankPool.titles, '吉'),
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
        badgeEl: null,
        nameEl: null
      };

      if (!cachedUrl) {
        probeGitHubAssetGif(racerObj, 0);
      }

      return racerObj;
    });

    if (!state.racers.some(r => r.id === state.selectedOshiId)) {
      state.selectedOshiId = state.racers[0].id;
    }

    generateTrackObjects();
    buildRacerDomElements();
    renderRacerCards();
    renderMinimapDots();
    resetPositionsFn();
  }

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
