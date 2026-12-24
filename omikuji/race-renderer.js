const CANVAS_EMOJI_MAP = {
  kadomatsu: { file: 'emoji_kadomatsu.webp', fallback: '🎍' },
  torii: { file: 'emoji_torii.webp', fallback: '⛩️' },
  envelope: { file: 'emoji_red_envelope.webp', fallback: '🧧' },
  tangerine: { file: 'emoji_tangerine.webp', fallback: '🍊' },
  lion: { file: 'emoji_lion.webp', fallback: '🦁' },
  snowflake: { file: 'emoji_snowflake.webp', fallback: '❄️' },
  dango: { file: 'emoji_dango.webp', fallback: '🍡' }
};

function loadSceneImage(file) {
  const img = new Image();
  img.decoding = 'async';
  img.dataset.failed = '0';
  img.onerror = () => {
    img.dataset.failed = '1';
  };
  img.src = `./assets/${file}`;
  return img;
}

function isImageReady(img) {
  return Boolean(
    img &&
    img.dataset.failed !== '1' &&
    img.complete &&
    img.naturalWidth > 0 &&
    img.naturalHeight > 0
  );
}

function buildKadomatsuCache(img) {
  if (!isImageReady(img) || typeof document === 'undefined') return null;

  const size = Math.min(256, Math.max(img.naturalWidth, img.naturalHeight, 128));
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;

  const octx = offscreen.getContext('2d');
  if (!octx) return null;

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';

  const aspect = img.naturalWidth / img.naturalHeight;
  let dw = size;
  let dh = size;
  if (aspect > 1) {
    dh = size / aspect;
  } else {
    dw = size * aspect;
  }

  const dx = Math.round((size - dw) / 2);
  const dy = Math.round((size - dh) / 2);

  try {
    if ('filter' in octx) {
      octx.filter = 'contrast(1.18) saturate(1.22) brightness(0.94)';
    }
  } catch {
    // filter未対応環境は無視
  }

  octx.drawImage(img, dx, dy, Math.round(dw), Math.round(dh));
  return offscreen;
}

function drawCrispImage(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh, filterCss = 'contrast(1.08) saturate(1.06)') {
  if (!ctx || !img) return;

  const rx = Math.round(dx);
  const ry = Math.round(dy);
  const rw = Math.max(1, Math.round(dw));
  const rh = Math.max(1, Math.round(dh));

  ctx.save();
  try {
    if (filterCss && 'filter' in ctx) {
      ctx.filter = filterCss;
    }
  } catch {
    // filter未対応環境は無視
  }

  if (typeof sx === 'number') {
    ctx.drawImage(
      img,
      Math.round(sx),
      Math.round(sy),
      Math.max(1, Math.round(sw)),
      Math.max(1, Math.round(sh)),
      rx,
      ry,
      rw,
      rh
    );
  } else {
    ctx.drawImage(img, rx, ry, rw, rh);
  }
  ctx.restore();
}

export function createCanvasRenderer(canvas, ctx, state, getView) {
  const sceneImages = {
    sky: loadSceneImage('sky.webp'),
    fuji: loadSceneImage('fuji.webp'),
    sun: loadSceneImage('sun.webp'),
    grass: loadSceneImage('race_grass.webp')
  };

  const canvasEmojiImgs = Object.fromEntries(
    Object.entries(CANVAS_EMOJI_MAP).map(([key, cfg]) => [key, loadSceneImage(cfg.file)])
  );

  let kadomatsuCache = null;
  let kadomatsuSourceReady = false;

  // =========================================
  // 基本設定
  // =========================================

  function getViewMeters() {
    const view = getView?.() || {};
    const viewWidth = Number(view.viewWidth) || 0;

    return viewWidth < 640 ? 195 : 280;
  }

  function meterToScreenX(meterX) {
    const view = getView?.() || {};
    const viewWidth = Number(view.viewWidth) || 0;

    if (viewWidth <= 0 || !Number.isFinite(meterX)) return 0;

    const scale = viewWidth / getViewMeters();
    const cameraX = Number(state.cameraX) || 0;

    return (meterX - cameraX) * scale;
  }

  // =========================================
  // コースレイアウト共通計算
  // =========================================

  function getTrackLayout() {
    const view = getView?.() || {};
    const h = Number(view.viewHeight) || 0;

    const racers = Array.isArray(state.racers) ? state.racers : [];
    const laneCount = racers.length;

    const skyHeight = Math.max(90, Math.min(h * 0.30, h * 0.38));
    const bottomPadding = 28;
    const trackTop = skyHeight;
    const trackBottom = Math.max(trackTop, h - bottomPadding);
    const trackHeight = Math.max(0, trackBottom - trackTop);
    const laneHeight = laneCount > 0 ? trackHeight / laneCount : 0;

    return {
      skyHeight,
      trackTop,
      trackBottom,
      trackHeight,
      laneCount,
      laneHeight
    };
  }

  // =========================================
  // 共通描画関数
  // =========================================

  function positiveModulo(value, divisor) {
    if (!Number.isFinite(value) || !Number.isFinite(divisor) || divisor <= 0) {
      return 0;
    }
    return ((value % divisor) + divisor) % divisor;
  }

  function drawCanvasEmoji(key, cx, cy, size) {
    if (!ctx || !Number.isFinite(cx) || !Number.isFinite(cy)) {
      return;
    }

    const src = canvasEmojiImgs[key];

    if (key === 'kadomatsu' && isImageReady(src) && !kadomatsuSourceReady) {
      kadomatsuCache = buildKadomatsuCache(src);
      kadomatsuSourceReady = Boolean(kadomatsuCache);
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (key === 'kadomatsu' && kadomatsuCache) {
      const dw = Math.max(1, Math.round(size));
      const dh = Math.max(1, Math.round(size));
      const dx = Math.round(cx - dw / 2);
      const dy = Math.round(cy - dh / 2);

      ctx.drawImage(kadomatsuCache, dx, dy, dw, dh);
    } else if (isImageReady(src)) {
      const srcW = src.naturalWidth;
      const srcH = src.naturalHeight;
      const aspect = srcW / srcH;

      let drawWidth = size;
      let drawHeight = size;

      if (aspect > 1) {
        drawHeight = size / aspect;
      } else {
        drawWidth = size * aspect;
      }

      const dw = Math.max(1, Math.round(drawWidth));
      const dh = Math.max(1, Math.round(drawHeight));
      const dx = Math.round(cx - dw / 2);
      const dy = Math.round(cy - dh / 2);

      const filterCss = key === 'lion'
        ? 'contrast(1.16) saturate(1.18) brightness(0.95)'
        : 'contrast(1.08) saturate(1.06)';

      drawCrispImage(ctx, src, undefined, undefined, undefined, undefined, dx, dy, dw, dh, filterCss);
    } else {
      const fallback = CANVAS_EMOJI_MAP[key]?.fallback || '✨';

      ctx.font = `${Math.round(size)}px "M PLUS Rounded 1c", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fallback, Math.round(cx), Math.round(cy));
    }

    ctx.restore();
  }

  function drawRoundedRect(x, y, width, height, radius) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      return;
    }

    const r = Math.max(0, Math.min(radius, width / 2, height / 2));

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // =========================================
  // 背景描画
  // =========================================

  function drawBackground(w, h, skyHeight) {
    const cameraX = Number(state.cameraX) || 0;
    const parallaxScale = w / getViewMeters();

    if (isImageReady(sceneImages.sky)) {
      const img = sceneImages.sky;
      const skyScale = 1.14;
      const skyWidth = w * skyScale;
      const skyImageHeight = h * skyScale;
      const skyX = (w - skyWidth) / 2;
      const skyY = -h * 0.12;

      drawCrispImage(ctx, img, undefined, undefined, undefined, undefined, skyX, skyY, skyWidth, skyImageHeight, 'contrast(1.05) saturate(1.05)');
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, skyHeight);
      gradient.addColorStop(0, '#29a9f4');
      gradient.addColorStop(0.55, '#9cddf4');
      gradient.addColorStop(1, '#ffe0a3');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }

    if (isImageReady(sceneImages.fuji)) {
      const img = sceneImages.fuji;
      const aspect = img.naturalWidth / img.naturalHeight;
      const fujiHeight = skyHeight * 1.15;
      const fujiWidth = fujiHeight * aspect;
      const fujiX = w * 0.63 - cameraX * parallaxScale * 0.035;
      const fujiY = skyHeight - fujiHeight * 0.78;

      drawCrispImage(ctx, img, undefined, undefined, undefined, undefined, fujiX - fujiWidth / 2, fujiY, fujiWidth, fujiHeight, 'contrast(1.06) saturate(1.04)');
    }

    if (isImageReady(sceneImages.sun)) {
      const img = sceneImages.sun;
      const aspect = img.naturalWidth / img.naturalHeight;
      const sunSize = Math.min(skyHeight * 0.43, w * 0.15);
      const sunWidth = sunSize * aspect;
      const sunHeight = sunSize;
      const sunX = w * 0.82 - cameraX * parallaxScale * 0.015;
      const sunY = skyHeight * 0.38;

      drawCrispImage(ctx, img, undefined, undefined, undefined, undefined, sunX - sunWidth / 2, sunY - sunHeight / 2, sunWidth, sunHeight, 'contrast(1.06) saturate(1.08)');
    }
  }

  // =========================================
  // 芝生描画
  // =========================================

  function drawRaceGrass(w, trackTop, trackBottom, trackHeight, laneCount) {
    if (trackHeight <= 0 || laneCount <= 0) return;

    if (isImageReady(sceneImages.grass)) {
      const img = sceneImages.grass;
      const view = getView?.() || {};
      const canvasBottom = Math.max(trackBottom, Number(view.viewHeight) || trackBottom);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, trackTop, w, Math.max(0, canvasBottom - trackTop));
      ctx.clip();

      const grassScale = 1.30;
      const tileHeight = trackHeight * grassScale;
      const tileWidth = tileHeight * (img.naturalWidth / img.naturalHeight);
      const grassY = trackTop - (tileHeight - trackHeight) * 0.72;

      if (tileWidth > 0) {
        const scale = w / getViewMeters();
        const scrollOffset = positiveModulo((Number(state.cameraX) || 0) * scale, tileWidth);

        if (w < 640) {
          const extensionHeight = 14;
          const sourceStripHeight = Math.max(1, Math.floor(img.naturalHeight * 0.12));
          const grassBottom = grassY + tileHeight;

          for (let x = -scrollOffset; x < w; x += tileWidth) {
            drawCrispImage(
              ctx,
              img,
              0,
              img.naturalHeight - sourceStripHeight,
              img.naturalWidth,
              sourceStripHeight,
              x,
              grassBottom,
              tileWidth,
              extensionHeight,
              'contrast(1.06) saturate(1.06)'
            );
          }
        }

        for (let x = -scrollOffset; x < w; x += tileWidth) {
          drawCrispImage(ctx, img, undefined, undefined, undefined, undefined, x, grassY, tileWidth, tileHeight, 'contrast(1.06) saturate(1.06)');
        }
      }

      ctx.restore();
    } else {
      const laneHeight = trackHeight / laneCount;

      for (let i = 0; i < laneCount; i++) {
        const ly = trackTop + i * laneHeight;
        ctx.fillStyle = i % 2 === 0 ? '#7ed957' : '#68c942';
        ctx.fillRect(0, ly, w, laneHeight);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(w, ly);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // =========================================
  // メイン描画
  // =========================================

  function drawScene(dt) {
    const view = getView?.() || {};
    const w = Number(view.viewWidth) || 0;
    const h = Number(view.viewHeight) || 0;

    if (!canvas || !ctx || w <= 0 || h <= 0) {
      return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;

    ctx.clearRect(0, 0, w, h);

    const layout = getTrackLayout();
    const { skyHeight, trackTop, trackBottom, trackHeight, laneCount, laneHeight } = layout;

    drawBackground(w, h, skyHeight);

    // 上部の旗
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(w, 10);
    ctx.stroke();

    const flagStep = 40;
    const flagOffset = -positiveModulo((Number(state.cameraX) || 0) * 2.2, flagStep);

    for (let fx = flagOffset, idx = 0; fx < w + flagStep; fx += flagStep, idx++) {
      ctx.fillStyle = idx % 2 === 0 ? '#e11d48' : '#ffffff';
      ctx.fillRect(Math.round(fx), 10, flagStep, 13);
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(Math.round(fx), 10, flagStep, 13);
    }

    if (laneCount <= 0 || trackHeight <= 0) {
      return;
    }

    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, Math.round(trackTop - 7), w, 7);
    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, Math.round(trackTop - 7), w, 7);

    drawRaceGrass(w, trackTop, trackBottom, trackHeight, laneCount);

    // スタート地点
    const kadomatsuSize = Math.min(72, Math.max(54, laneHeight * 1.35));
    const kadomatsuOffsetY = Math.min(24, kadomatsuSize * 0.35);
    const startX = meterToScreenX(0);

    if (startX >= -80 && startX <= w + 80) {
      drawCanvasEmoji('kadomatsu', startX + 18, trackTop + kadomatsuSize * 0.45 - kadomatsuOffsetY, kadomatsuSize);
      drawCanvasEmoji('kadomatsu', startX + 18, trackBottom - kadomatsuSize * 0.45 + kadomatsuOffsetY, kadomatsuSize);
    }

    // 距離表示・鳥居
    const trackLength = Number(state.trackLength) || 0;

    for (let m = 100; m < trackLength; m += 100) {
      const sx = meterToScreenX(m);
      if (sx < -60 || sx > w + 60) continue;

      ctx.strokeStyle = 'rgba(44, 24, 16, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.round(sx), Math.round(trackTop));
      ctx.lineTo(Math.round(sx), Math.round(trackBottom));
      ctx.stroke();

      if (m % 300 === 0) {
        drawCanvasEmoji('torii', sx, trackTop - 35, 42);
      }

      const labelY = Math.round(trackTop - 23);
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 2;
      ctx.fillRect(Math.round(sx - 20), labelY, 40, 16);
      ctx.strokeRect(Math.round(sx - 20), labelY, 40, 16);

      ctx.fillStyle = '#2c1810';
      ctx.font = 'bold 10px "M PLUS Rounded 1c", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${m}m`, Math.round(sx), labelY + 11);
    }

    // ゴール地点
    const goalX = meterToScreenX(trackLength);

    if (goalX >= -110 && goalX <= w + 130) {
      const stripeH = 14;
      for (let y = trackTop; y < trackBottom; y += stripeH) {
        ctx.fillStyle = Math.floor(y / stripeH) % 2 === 0 ? '#f43f5e' : '#ffffff';
        ctx.fillRect(Math.round(goalX - 6), Math.round(y), 12, stripeH);
      }

      drawCanvasEmoji('torii', goalX, trackTop - 35, 62);
      drawCanvasEmoji('kadomatsu', goalX - 14, trackTop + kadomatsuSize * 0.45 - kadomatsuOffsetY, kadomatsuSize);
      drawCanvasEmoji('kadomatsu', goalX - 14, trackBottom - kadomatsuSize * 0.45 + kadomatsuOffsetY, kadomatsuSize);
    }

    // 障害物
    const obstacles = Array.isArray(state.obstacles) ? state.obstacles : [];

    obstacles.forEach(obs => {
      if (!obs || !Number.isFinite(obs.x)) return;

      const ox = meterToScreenX(obs.x);
      if (ox < -40 || ox > w + 40) return;

      const lane = Number(obs.lane);
      if (!Number.isFinite(lane) || lane < 0 || lane >= laneCount) return;

      const isDango = obs.canvasKey === 'dango';
      const itemSize = Math.min(36, Math.max(26, laneHeight * 0.85));
      const baseOy = trackTop + (lane + 0.55) * laneHeight;
      const oy = isDango ? baseOy + itemSize * 0.24 : baseOy;

      if (obs.type === 'ZOMBIE_APPEAR') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.38)';
        ctx.beginPath();
        ctx.ellipse(
          ox,
          isDango ? oy + itemSize * 0.34 : oy + itemSize * 0.42,
          itemSize * (isDango ? 0.48 : 0.62),
          itemSize * (isDango ? 0.16 : 0.22),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        ctx.fillStyle = obs.effect === 'T3_BOOST' ? 'rgba(250, 204, 21, 0.48)' : 'rgba(56, 189, 248, 0.45)';
        ctx.beginPath();
        ctx.ellipse(
          ox,
          isDango ? oy + itemSize * 0.34 : oy + itemSize * 0.42,
          itemSize * (isDango ? 0.45 : 0.55),
          itemSize * (isDango ? 0.16 : 0.2),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      drawCanvasEmoji(obs.canvasKey, ox, oy, itemSize);
    });

    // パーティクル
    const particles = Array.isArray(state.particles) ? state.particles : [];

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!p) {
        particles.splice(i, 1);
        continue;
      }

      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      p.x += (Number(p.vx) || 0) * dt * 0.22;
      const lane = Number(p.lane);
      if (!Number.isFinite(p.x) || !Number.isFinite(lane)) {
        particles.splice(i, 1);
        continue;
      }

      const px = meterToScreenX(p.x) + 18;
      const py = trackTop + (lane + 0.5) * laneHeight;

      ctx.fillStyle = p.color || '#ffffff';
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0, Number(p.size) || 0), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 桜の花びら
    const sakuraPetals = Array.isArray(state.sakuraPetals) ? state.sakuraPetals : [];

    sakuraPetals.forEach(sp => {
      if (!sp || !Number.isFinite(sp.x) || !Number.isFinite(sp.y)) return;
      if (sp.y < -20 || sp.y > h + 20) return;

      const radius = Math.max(0, Number(sp.size) || 0);
      if (radius <= 0) return;

      ctx.save();
      ctx.translate(positiveModulo(sp.x, w), sp.y);
      ctx.rotate(Number(sp.rot) || 0);
      ctx.fillStyle = sp.color || '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 浮遊テキスト
    const floatingTexts = Array.isArray(state.floatingTexts) ? state.floatingTexts : [];

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      if (!ft) {
        floatingTexts.splice(i, 1);
        continue;
      }

      ft.life -= dt;
      ft.offsetY = (Number(ft.offsetY) || 0) - 12 * dt;

      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }

      const lane = Number(ft.lane);
      if (!Number.isFinite(lane)) {
        floatingTexts.splice(i, 1);
        continue;
      }

      const worldScreenX = meterToScreenX(ft.x) + 18;
      const anchorX = Number.isFinite(Number(ft.anchorScreenX))
        ? Number(ft.anchorScreenX)
        : worldScreenX;
      const blendedX = worldScreenX * 0.25 + anchorX * 0.75;
      const fx = Math.min(w - 95, Math.max(95, blendedX));
      const fy = Math.max(trackTop + 18, trackTop + (lane + 0.22) * laneHeight + ft.offsetY);
      const alpha = Math.min(1, ft.life / 0.35);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 13px "M PLUS Rounded 1c", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const text = String(ft.text ?? '');
      const textWidth = ctx.measureText(text).width;
      const padX = 10;
      const boxW = textWidth + padX * 2;
      const boxH = 22;
      const rx = fx - boxW / 2;
      const ry = fy - boxH / 2;
      const radius = 11;

      ctx.fillStyle = 'rgba(44, 24, 16, 0.88)';
      ctx.strokeStyle = ft.color || '#ffffff';
      ctx.lineWidth = 1.8;
      drawRoundedRect(rx, ry, boxW, boxH, radius);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ft.color || '#ffffff';
      ctx.fillText(text, fx, fy + 0.5);
      ctx.restore();
    }
  }

  return {
    getViewMeters,
    meterToScreenX,
    getTrackLayout,
    drawScene
  };
}
