// race-renderer.js
import {
  EMOJI_ASSETS,
  getCachedEmojiImage,
  isEmojiImageReady
} from './emoji-assets.js';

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

function buildKadomatsuCache(img) {
  if (!isEmojiImageReady(img) || typeof document === 'undefined') return null;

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

function getObstacleGlowColor(obs) {
  if (obs?.type === 'ZOMBIE_APPEAR') return 'rgba(168, 85, 247, 0.46)';
  switch (obs?.effect) {
    case 'SHIELD':
      return 'rgba(52, 211, 153, 0.46)';
    case 'PACK_BURST':
      return 'rgba(244, 63, 94, 0.48)';
    case 'SHINY_AURA':
      return 'rgba(251, 146, 60, 0.52)';
    case 'PANIC_DASH':
      return 'rgba(168, 85, 247, 0.50)';
    case 'COIN_SHOWER':
      return 'rgba(250, 204, 21, 0.54)';
    case 'ROYAL_SURGE':
      return 'rgba(245, 158, 11, 0.58)';
    case 'HAGOITA_SMASH':
      return 'rgba(236, 72, 153, 0.50)';
    case 'KOMA_DRIFT':
      return 'rgba(20, 184, 166, 0.50)';
    case 'NEKO_FEVER':
      return 'rgba(251, 113, 133, 0.48)';
    case 'KITE_GALE':
      return 'rgba(56, 189, 248, 0.50)';
    case 'ENERGY_OVERDRIVE':
      return 'rgba(34, 197, 94, 0.54)';
    case 'DARUMA_LOT':
    case 'RANDOM_DARUMA':
      return 'rgba(251, 146, 60, 0.48)';
    case 'BANANA_SLIP':
      return 'rgba(250, 204, 21, 0.45)';
    case 'PITFALL_DROP':
      return 'rgba(71, 85, 105, 0.52)';
    case 'T3_BOOST':
      return 'rgba(250, 204, 21, 0.52)';
    case 'MOCHI':
      return 'rgba(244, 114, 182, 0.44)';
    case 'FREEZE':
    default:
      return 'rgba(56, 189, 248, 0.45)';
  }
}

export function createCanvasRenderer(canvas, ctx, state, getView) {
  const sceneImages = {
    sky: loadSceneImage('sky.webp'),
    fuji: loadSceneImage('fuji.webp'),
    sun: loadSceneImage('sun.webp'),
    grass: loadSceneImage('race_grass.webp'),
    kagamimochi: loadSceneImage('kagamimochi.webp')
  };

  let kadomatsuCache = null;
  let kadomatsuSourceReady = false;

  function getCameraTransform() {
    const view = getView?.() || {};
    const w = Number(view.viewWidth) || 0;
    const h = Number(view.viewHeight) || 0;

    if (w <= 0 || h <= 0) {
      return { active: false, zoom: 1, originX: w * 0.5, originY: h * 0.5 };
    }

    const insp = state.preRaceInspect;
    if (insp?.active) {
      const layout = getTrackLayout();
      const zoom = Number(insp.zoom) || 1.0;
      const focusRatio = Math.min(0.92, Math.max(0.08, Number(insp.focusLaneRatio) || 0.5));
      const rawOriginX = meterToScreenX(insp.anchorMeterX ?? 16) + 12;
      const originX = Math.round(Math.max(w * 0.06, Math.min(w * 0.24, rawOriginX)));
      const originY = Math.round(layout.trackTop + layout.trackHeight * focusRatio);
      return { active: Math.abs(zoom - 1) > 0.001, zoom, originX, originY };
    }

    return { active: false, zoom: 1, originX: Math.round(w * 0.5), originY: Math.round(h * 0.5) };
  }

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

  function positiveModulo(value, divisor) {
    if (!Number.isFinite(value) || !Number.isFinite(divisor) || divisor <= 0) return 0;
    return ((value % divisor) + divisor) % divisor;
  }

  function drawCanvasEmoji(key, cx, cy, size, fallbackOverride = '') {
    if (!ctx || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
    const src = getCachedEmojiImage(key);

    if (key === 'kadomatsu' && isEmojiImageReady(src) && !kadomatsuSourceReady) {
      kadomatsuCache = buildKadomatsuCache(src);
      kadomatsuSourceReady = Boolean(kadomatsuCache);
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (key === 'kadomatsu' && kadomatsuCache) {
      ctx.drawImage(kadomatsuCache, Math.round(cx - size / 2), Math.round(cy - size / 2), Math.round(size), Math.round(size));
    } else if (isEmojiImageReady(src)) {
      const aspect = src.naturalWidth / src.naturalHeight;
      let drawWidth = size;
      let drawHeight = size;
      if (aspect > 1) drawHeight = size / aspect;
      else drawWidth = size * aspect;

      const filterCss = key === 'lion'
        ? 'contrast(1.16) saturate(1.18) brightness(0.95)'
        : 'contrast(1.08) saturate(1.06)';

      drawCrispImage(
        ctx,
        src,
        undefined,
        undefined,
        undefined,
        undefined,
        cx - drawWidth / 2,
        cy - drawHeight / 2,
        drawWidth,
        drawHeight,
        filterCss
      );
    } else {
      const fallback = fallbackOverride || EMOJI_ASSETS[key]?.fallback || '✨';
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

  function drawBackground(w, h, skyHeight) {
    const cameraX = Number(state.cameraX) || 0;
    const parallaxScale = w / getViewMeters();

    if (isEmojiImageReady(sceneImages.sky)) {
      const skyScale = 1.14;
      const skyWidth = w * skyScale;
      const skyImageHeight = h * skyScale;
      drawCrispImage(ctx, sceneImages.sky, undefined, undefined, undefined, undefined, (w - skyWidth) / 2, -h * 0.12, skyWidth, skyImageHeight, 'contrast(1.05) saturate(1.05)');
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, skyHeight);
      gradient.addColorStop(0, '#29a9f4');
      gradient.addColorStop(0.55, '#9cddf4');
      gradient.addColorStop(1, '#ffe0a3');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }

    if (isEmojiImageReady(sceneImages.fuji)) {
      const img = sceneImages.fuji;
      const fujiHeight = skyHeight * 1.15;
      const fujiWidth = fujiHeight * (img.naturalWidth / img.naturalHeight);
      const fujiX = w * 0.63 - cameraX * parallaxScale * 0.035;
      const fujiY = skyHeight - fujiHeight * 0.78;
      drawCrispImage(ctx, img, undefined, undefined, undefined, undefined, fujiX - fujiWidth / 2, fujiY, fujiWidth, fujiHeight, 'contrast(1.06) saturate(1.04)');
    }

    if (isEmojiImageReady(sceneImages.sun)) {
      const img = sceneImages.sun;
      const sunSize = Math.min(skyHeight * 0.43, w * 0.15);
      const sunWidth = sunSize * (img.naturalWidth / img.naturalHeight);
      const sunX = w * 0.82 - cameraX * parallaxScale * 0.015;
      const sunY = skyHeight * 0.38;
      drawCrispImage(ctx, img, undefined, undefined, undefined, undefined, sunX - sunWidth / 2, sunY - sunSize / 2, sunWidth, sunSize, 'contrast(1.06) saturate(1.08)');
    }
  }

  function drawRaceGrass(w, trackTop, trackBottom, trackHeight, laneCount) {
    if (trackHeight <= 0 || laneCount <= 0) return;

    if (isEmojiImageReady(sceneImages.grass)) {
      const img = sceneImages.grass;
      const view = getView?.() || {};
      const canvasBottom = Math.max(trackBottom, Number(view.viewHeight) || trackBottom);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, trackTop, w, Math.max(0, canvasBottom - trackTop));
      ctx.clip();

      const trimPx = img.naturalWidth > 8 ? 2 : 0;
      const srcX = trimPx;
      const srcW = Math.max(1, img.naturalWidth - trimPx * 2);
      const srcH = img.naturalHeight;

      const grassScale = 1.30;
      const tileHeight = Math.max(1, Math.round(trackHeight * grassScale));
      const tileWidth = Math.max(1, Math.round(tileHeight * (srcW / srcH)));
      const grassY = Math.round(trackTop - (tileHeight - trackHeight) * 0.72);

      if (tileWidth > 0) {
        const scale = w / getViewMeters();
        const scrollOffset = Math.floor(positiveModulo((Number(state.cameraX) || 0) * scale, tileWidth));

        if (w < 640) {
          const extensionHeight = 14;
          const sourceStripHeight = Math.max(1, Math.floor(srcH * 0.12));
          const grassBottom = grassY + tileHeight;
          for (let x = -scrollOffset; x < w + tileWidth; x += tileWidth) {
            const rx = Math.round(x);
            drawCrispImage(
              ctx,
              img,
              srcX,
              srcH - sourceStripHeight,
              srcW,
              sourceStripHeight,
              rx,
              grassBottom,
              tileWidth,
              extensionHeight,
              'contrast(1.06) saturate(1.06)'
            );
          }
        }

        for (let x = -scrollOffset; x < w + tileWidth; x += tileWidth) {
          const rx = Math.round(x);
          drawCrispImage(
            ctx,
            img,
            srcX,
            0,
            srcW,
            srcH,
            rx,
            grassY,
            tileWidth,
            tileHeight,
            'contrast(1.06) saturate(1.06)'
          );
        }
      }
      ctx.restore();
    } else {
      const laneHeight = trackHeight / laneCount;
      for (let i = 0; i < laneCount; i++) {
        const ly = trackTop + i * laneHeight;
        ctx.fillStyle = i % 2 === 0 ? '#7ed957' : '#68c942';
        ctx.fillRect(0, ly, w, laneHeight);
      }
    }
  }

  function drawLightningBolt(targetX, targetY, topY) {
    ctx.save();
    const segments = 6;
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = (i === 0 || i === segments) ? 0 : (Math.random() - 0.5) * 34;
      pts.push({
        x: targetX + jitter,
        y: topY + (targetY - topY) * t
      });
    }

    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawKagamimochiBarrier(barrier, trackTop, trackHeight, laneHeight, w) {
    if (!barrier || !barrier.active) return;

    const bx = meterToScreenX(barrier.x) + 18;
    if (bx < -160 || bx > w + 160) return;

    const centerY = trackTop + ((Number(barrier.lane) || 0) + 0.5) * laneHeight;
    const maxLife = Math.max(0.1, Number(barrier.maxLife) || 2.2);
    const life = Math.max(0, Number(barrier.life) || 0);
    const alpha = Math.min(1, life / 0.35);
    const wobble = Math.sin((maxLife - life) * 18) * 0.08 * Math.min(1, life);
    const baseSize = Math.min(130, Math.max(82, trackHeight * 0.42));
    const drawSize = baseSize * (1 + wobble);

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = 'rgba(44, 24, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(bx, centerY + drawSize * 0.38, drawSize * 0.48, drawSize * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    const ringRadius = drawSize * 0.56;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(bx, centerY, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, centerY, ringRadius + 6, 0, Math.PI * 2);
    ctx.stroke();

    if (isEmojiImageReady(sceneImages.kagamimochi)) {
      const img = sceneImages.kagamimochi;
      const aspect = img.naturalWidth / img.naturalHeight;
      let dw = drawSize;
      let dh = drawSize;
      if (aspect > 1) dh = drawSize / aspect;
      else dw = drawSize * aspect;

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      drawCrispImage(
        ctx,
        img,
        undefined,
        undefined,
        undefined,
        undefined,
        bx - dw / 2,
        centerY - dh / 2,
        dw,
        dh,
        'contrast(1.1) saturate(1.1)'
      );
      ctx.restore();
    } else {
      ctx.font = `${Math.round(drawSize * 0.72)}px "M PLUS Rounded 1c", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎍', bx, centerY);
    }

    ctx.restore();
  }

  function drawFinishLightRings(dt, trackTop, trackHeight, laneCount, w) {
    const rings = Array.isArray(state.finishRings) ? state.finishRings : [];
    const laneHeight = laneCount > 0 ? trackHeight / laneCount : 0;

    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      if (!ring) { rings.splice(i, 1); continue; }
      ring.life -= dt;
      if (ring.life <= 0) { rings.splice(i, 1); continue; }

      const maxLife = Math.max(0.08, ring.maxLife || 1.45);
      const elapsed = maxLife - ring.life;
      const progress = Math.max(0, Math.min(1, elapsed / maxLife));
      const orbCount = (Number(ring.orbCount) === 8 || Number(ring.orbCount) === 6)
        ? Number(ring.orbCount)
        : 6;
      const startRadius = Number(ring.startRadius) || 24;
      const travelDistance = Number(ring.travelDistance) || 135;
      const angleOffset = Number(ring.angleOffset) || 0;
      const baseColor = ring.color || '#fef08a';

      const cx = meterToScreenX(ring.x) + 18;
      const cy = trackTop + ((Number(ring.lane) || 0) + 0.5) * laneHeight;
      if (cx < -320 || cx > w + 320) continue;

      const easeOut = 1 - Math.pow(1 - progress, 2.2);
      const radius = startRadius + easeOut * travelDistance;
      const fadeOut = progress < 0.15
        ? progress / 0.15
        : Math.max(0, 1 - (progress - 0.15) / 0.85);

      ctx.save();
      for (let idx = 0; idx < orbCount; idx++) {
        const angle = angleOffset + (Math.PI * 2 * idx) / orbCount;
        const ox = cx + Math.cos(angle) * radius;
        const oy = cy + Math.sin(angle) * radius;

        // 各○が外へ移動しながら点滅（波紋の輪ではなく個別の光の丸）
        const blinkWave = 0.5 + 0.5 * Math.sin(elapsed * 24 + idx * 1.35);
        const alpha = Math.max(0, Math.min(1, fadeOut * (0.22 + 0.78 * blinkWave)));
        const orbRadius = Math.max(4.5, (1 - progress * 0.45) * (9.5 + 3.2 * blinkWave));

        const glow = ctx.createRadialGradient(ox, oy, 1, ox, oy, orbRadius * 2.2);
        glow.addColorStop(0, `rgba(255, 255, 255, ${0.95 * alpha})`);
        glow.addColorStop(0.45, baseColor);
        glow.addColorStop(1, 'rgba(254, 240, 138, 0)');

        ctx.globalAlpha = alpha * 0.75;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ox, oy, orbRadius * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : baseColor;
        ctx.beginPath();
        ctx.arc(ox, oy, orbRadius * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawScene(dt) {
    const view = getView?.() || {};
    const w = Number(view.viewWidth) || 0;
    const h = Number(view.viewHeight) || 0;
    if (!canvas || !ctx || w <= 0 || h <= 0) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;

    ctx.clearRect(0, 0, w, h);

    const camTransform = getCameraTransform();
    ctx.save();
    if (camTransform.active) {
      ctx.translate(camTransform.originX, camTransform.originY);
      ctx.scale(camTransform.zoom, camTransform.zoom);
      ctx.translate(-camTransform.originX, -camTransform.originY);
    }

    const layout = getTrackLayout();
    const { skyHeight, trackTop, trackBottom, trackHeight, laneCount, laneHeight } = layout;

    drawBackground(w, h, skyHeight);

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
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, Math.round(trackTop - 7), w, 7);
    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, Math.round(trackTop - 7), w, 7);

    drawRaceGrass(w, trackTop, trackBottom, trackHeight, laneCount);

    const kadomatsuSize = Math.min(72, Math.max(54, laneHeight * 1.35));
    const kadomatsuOffsetY = Math.min(24, kadomatsuSize * 0.35);
    const startX = meterToScreenX(0);

    if (startX >= -80 && startX <= w + 80) {
      drawCanvasEmoji('kadomatsu', startX + 18, trackTop + kadomatsuSize * 0.45 - kadomatsuOffsetY, kadomatsuSize);
      drawCanvasEmoji('kadomatsu', startX + 18, trackBottom - kadomatsuSize * 0.45 + kadomatsuOffsetY, kadomatsuSize);
    }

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

      if (m % 300 === 0) drawCanvasEmoji('torii', sx, trackTop - 35, 42);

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

    drawFinishLightRings(dt, trackTop, trackHeight, laneCount, w);

    const flashes = Array.isArray(state.trackFlashes) ? state.trackFlashes : [];
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i];
      if (!fl) { flashes.splice(i, 1); continue; }
      fl.life -= dt;
      if (fl.life <= 0) { flashes.splice(i, 1); continue; }
      const lane = Number(fl.lane);
      if (!Number.isFinite(lane) || lane < 0 || lane >= laneCount) continue;

      const fx = meterToScreenX(fl.x) + 18;
      const fy = trackTop + (lane + 0.5) * laneHeight;
      const alpha = Math.max(0, Math.min(0.75, fl.life / Math.max(0.05, fl.maxLife || 0.35)));
      const bandW = 56 + (1 - alpha) * 44;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fl.color || '#fef08a';
      drawRoundedRect(fx - bandW * 0.5, fy - laneHeight * 0.34, bandW, laneHeight * 0.68, 12);
      ctx.fill();

      if (fl.type === 'ROYAL_SURGE' || fl.type === 'ENERGY_OVERDRIVE' || fl.type === 'HAGOITA_SMASH') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (fl.type === 'PITFALL_DROP') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.ellipse(fx, fy + laneHeight * 0.14, 24, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (fl.type === 'THUNDER') {
        drawLightningBolt(fx, fy, 12);
      }
      ctx.restore();
    }

    if (state.kagamimochiBarrier?.active) {
      drawKagamimochiBarrier(state.kagamimochiBarrier, trackTop, trackHeight, laneHeight, w);
    }

    const racers = Array.isArray(state.racers) ? state.racers : [];
    racers.forEach(r => {
      if (!r || r.finished) return;
      const rx = meterToScreenX(r.x) + 18;
      if (rx < -80 || rx > w + 80) return;
      const ry = trackTop + ((Number(r.lane) || 0) + 0.5) * laneHeight;

      if (r.stateEffect === 'THUNDER_STUN' && Math.random() < 0.55) {
        drawLightningBolt(rx, ry, Math.max(12, trackTop - 52));
      } else if (r.stateEffect === 'PITFALL_DROP') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.beginPath();
        ctx.ellipse(rx, ry + laneHeight * 0.25, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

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

      ctx.fillStyle = getObstacleGlowColor(obs);
      ctx.beginPath();
      ctx.ellipse(ox, isDango ? oy + itemSize * 0.34 : oy + itemSize * 0.42, itemSize * (isDango ? 0.48 : 0.62), itemSize * (isDango ? 0.16 : 0.22), 0, 0, Math.PI * 2);
      ctx.fill();

      drawCanvasEmoji(obs.canvasKey, ox, oy, itemSize, obs.icon || '');
    });

    const particles = Array.isArray(state.particles) ? state.particles : [];
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!p) { particles.splice(i, 1); continue; }
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += (Number(p.vx) || 0) * dt * 0.22;
      const lane = Number(p.lane);
      if (!Number.isFinite(p.x) || !Number.isFinite(lane)) { particles.splice(i, 1); continue; }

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

    const floatingTexts = Array.isArray(state.floatingTexts) ? state.floatingTexts : [];
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      if (!ft) { floatingTexts.splice(i, 1); continue; }
      ft.life -= dt;
      ft.offsetY = (Number(ft.offsetY) || 0) - 12 * dt;
      if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }

      const lane = Number(ft.lane);
      if (!Number.isFinite(lane)) { floatingTexts.splice(i, 1); continue; }

      const worldScreenX = meterToScreenX(ft.x) + 18;
      const anchorX = Number.isFinite(Number(ft.anchorScreenX)) ? Number(ft.anchorScreenX) : worldScreenX;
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
      const boxW = textWidth + 20;
      const boxH = 22;
      drawRoundedRect(fx - boxW / 2, fy - boxH / 2, boxW, boxH, 11);
      ctx.fillStyle = 'rgba(44, 24, 16, 0.88)';
      ctx.fill();
      ctx.strokeStyle = ft.color || '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = ft.color || '#ffffff';
      ctx.fillText(text, fx, fy + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    getViewMeters,
    meterToScreenX,
    getTrackLayout,
    getCameraTransform,
    drawScene
  };
}
