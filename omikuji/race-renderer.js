const CANVAS_EMOJI_MAP = {
  kadomatsu: { file: 'emoji_kadomatsu.webp', fallback: '🎍' },
  torii: { file: 'emoji_torii.webp', fallback: '⛩️' },
  envelope: { file: 'emoji_red_envelope.webp', fallback: '🧧' },
  tangerine: { file: 'emoji_tangerine.webp', fallback: '🍊' },
  lion: { file: 'emoji_lion.webp', fallback: '🦁' },
  snowflake: { file: 'emoji_snowflake.webp', fallback: '❄️' },
  dango: { file: 'emoji_dango.webp', fallback: '🍡' }
};

export function createCanvasRenderer(canvas, ctx, state, getView) {
  const canvasEmojiImgs = Object.create(null);

  // =========================================
  // 画像読み込み
  // =========================================

  const sceneImages = {
    sky: new Image(),
    fuji: new Image(),
    sun: new Image(),
    grass: new Image()
  };

  const sceneImageReady = {
    sky: false,
    fuji: false,
    sun: false,
    grass: false
  };

  const sceneImageFiles = {
    sky: 'sky.webp',
    fuji: 'fuji.webp',
    sun: 'sun.webp',
    grass: 'race_grass.webp'
  };

  Object.entries(sceneImageFiles).forEach(([key, file]) => {
    const img = sceneImages[key];

    img.onload = () => {
      sceneImageReady[key] = true;
    };

    img.onerror = () => {
      sceneImageReady[key] = false;
      console.warn(`${file} の読み込みに失敗しました。`);
    };

    img.src = `./assets/${file}`;
  });

  Object.entries(CANVAS_EMOJI_MAP).forEach(([key, cfg]) => {
    const img = new Image();

    img.onload = () => {
      canvasEmojiImgs[key] = img;
    };

    img.onerror = () => {
      delete canvasEmojiImgs[key];
    };

    img.src = `./assets/${cfg.file}`;
  });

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

    if (viewWidth <= 0) return 0;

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

    const racers = Array.isArray(state.racers)
      ? state.racers
      : [];

    const laneCount = racers.length;

    // 空の高さを調整してコースのスペースを確保
    const skyHeight = Math.max(
      90,
      Math.min(h * 0.30, h * 0.38)
    );

    // コース下部の余白
    const bottomPadding = 28;

    const trackTop = skyHeight;

    const trackBottom = Math.max(
      trackTop,
      h - bottomPadding
    );

    const trackHeight = Math.max(
      0,
      trackBottom - trackTop
    );

    const laneHeight = laneCount > 0
      ? trackHeight / laneCount
      : 0;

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
    return ((value % divisor) + divisor) % divisor;
  }

  function drawCanvasEmoji(key, cx, cy, size) {
    if (!ctx || !Number.isFinite(cx) || !Number.isFinite(cy)) {
      return;
    }

    const img = canvasEmojiImgs[key];

    if (img && img.complete && img.naturalWidth > 0) {
      const aspect = img.naturalWidth / img.naturalHeight;

      let drawWidth = size;
      let drawHeight = size;

      // 元画像の縦横比を維持して描画
      if (aspect > 1) {
        drawHeight = size / aspect;
      } else {
        drawWidth = size * aspect;
      }

      ctx.drawImage(
        img,
        cx - drawWidth / 2,
        cy - drawHeight / 2,
        drawWidth,
        drawHeight
      );
    } else {
      const fallback = CANVAS_EMOJI_MAP[key]?.fallback || '✨';

      ctx.font = `${size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fallback, cx, cy);
    }
  }

  function drawRoundedRect(x, y, width, height, radius) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      return;
    }

    const r = Math.max(
      0,
      Math.min(radius, width / 2, height / 2)
    );

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(
      x + width,
      y + height,
      x + width - r,
      y + height
    );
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

    // -----------------------------------------
    // 空
    // -----------------------------------------

    if (
      sceneImageReady.sky &&
      sceneImages.sky.complete &&
      sceneImages.sky.naturalWidth > 0
    ) {
      const img = sceneImages.sky;

      const skyScale = 1.14;

      const skyWidth = w * skyScale;
      const skyImageHeight = h * skyScale;

      const skyX = (w - skyWidth) / 2;
      const skyY = -h * 0.12;

      ctx.drawImage(
        img,
        skyX,
        skyY,
        skyWidth,
        skyImageHeight
      );
    } else {
      const gradient = ctx.createLinearGradient(
        0,
        0,
        0,
        skyHeight
      );

      gradient.addColorStop(0, '#29a9f4');
      gradient.addColorStop(0.55, '#9cddf4');
      gradient.addColorStop(1, '#ffe0a3');

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }

    // -----------------------------------------
    // 富士山
    // -----------------------------------------

    if (
      sceneImageReady.fuji &&
      sceneImages.fuji.complete &&
      sceneImages.fuji.naturalWidth > 0
    ) {
      const img = sceneImages.fuji;
      const aspect = img.naturalWidth / img.naturalHeight;

      const fujiHeight = skyHeight * 1.15;
      const fujiWidth = fujiHeight * aspect;

      const fujiX =
        w * 0.63 -
        cameraX * (w / getViewMeters()) * 0.035;

      const fujiY = skyHeight - fujiHeight * 0.78;

      ctx.drawImage(
        img,
        fujiX - fujiWidth / 2,
        fujiY,
        fujiWidth,
        fujiHeight
      );
    }

    // -----------------------------------------
    // 初日の出
    // -----------------------------------------

    if (
      sceneImageReady.sun &&
      sceneImages.sun.complete &&
      sceneImages.sun.naturalWidth > 0
    ) {
      const img = sceneImages.sun;
      const aspect = img.naturalWidth / img.naturalHeight;

      const sunSize = Math.min(
        skyHeight * 0.43,
        w * 0.15
      );

      const sunWidth = sunSize * aspect;
      const sunHeight = sunSize;

      const sunX =
        w * 0.82 -
        cameraX * (w / getViewMeters()) * 0.015;

      const sunY = skyHeight * 0.38;

      ctx.drawImage(
        img,
        sunX - sunWidth / 2,
        sunY - sunHeight / 2,
        sunWidth,
        sunHeight
      );
    }
  }

  // =========================================
  // 芝生描画
  // =========================================

  function drawRaceGrass(
    w,
    trackTop,
    trackBottom,
    trackHeight,
    laneCount
  ) {
    if (
      sceneImageReady.grass &&
      sceneImages.grass.complete &&
      sceneImages.grass.naturalWidth > 0
    ) {
      const img = sceneImages.grass;

      ctx.save();

      // 芝生の描画範囲
      // 上端は固定し、下端はCanvasの最下部まで許可
      ctx.beginPath();

      const view = getView?.() || {};
      const canvasBottom = Number(view.viewHeight) || trackBottom;

      ctx.rect(
        0,
        trackTop,
        w,
        Math.max(0, canvasBottom - trackTop)
      );

      ctx.clip();

      // 芝生を縦方向に30%拡大
      const grassScale = 1.30;

      const tileHeight = trackHeight * grassScale;

      const tileWidth =
        tileHeight * (img.naturalWidth / img.naturalHeight);

      // 拡大分を上側へ寄せる
      const grassY =
        trackTop - (tileHeight - trackHeight) * 0.72;

      // -----------------------------------------
      // スマホだけ芝生の下端を14px延長
      // -----------------------------------------

      const viewWidth = Number(view.viewWidth) || 0;

      if (viewWidth < 640 && tileWidth > 0) {
        const extensionHeight = 14;

        const sourceStripHeight = Math.max(
          1,
          Math.floor(img.naturalHeight * 0.12)
        );

        const grassBottom = grassY + tileHeight;

        const scale = w / getViewMeters();

        const scrollOffset = positiveModulo(
          (Number(state.cameraX) || 0) * scale,
          tileWidth
        );

        for (
          let x = -scrollOffset;
          x < w;
          x += tileWidth
        ) {
          ctx.drawImage(
            img,
            0,
            img.naturalHeight - sourceStripHeight,
            img.naturalWidth,
            sourceStripHeight,
            x,
            grassBottom,
            tileWidth,
            extensionHeight
          );
        }
      }

      // -----------------------------------------
      // 通常の芝生タイル描画
      // -----------------------------------------

      if (tileWidth > 0) {
        const scale = w / getViewMeters();

        const scrollOffset = positiveModulo(
          (Number(state.cameraX) || 0) * scale,
          tileWidth
        );

        for (
          let x = -scrollOffset;
          x < w;
          x += tileWidth
        ) {
          ctx.drawImage(
            img,
            x,
            grassY,
            tileWidth,
            tileHeight
          );
        }
      }

      ctx.restore();
    } else {
      const laneHeight = trackHeight / laneCount;

      for (let i = 0; i < laneCount; i++) {
        const ly = trackTop + i * laneHeight;

        ctx.fillStyle =
          i % 2 === 0 ? '#7ed957' : '#68c942';

        ctx.fillRect(
          0,
          ly,
          w,
          laneHeight
        );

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

    dt = Number.isFinite(dt) && dt > 0
      ? Math.min(dt, 0.1)
      : 0;

    ctx.clearRect(0, 0, w, h);

    const layout = getTrackLayout();

    const {
      skyHeight,
      trackTop,
      trackBottom,
      trackHeight,
      laneCount,
      laneHeight
    } = layout;

    // 背景
    drawBackground(w, h, skyHeight);

    // =========================================
    // 上部の旗
    // =========================================

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(w, 10);
    ctx.stroke();

    const flagStep = 40;

    const flagOffset = -positiveModulo(
      (Number(state.cameraX) || 0) * 2.2,
      flagStep
    );

    for (
      let fx = flagOffset, idx = 0;
      fx < w + flagStep;
      fx += flagStep, idx++
    ) {
      ctx.fillStyle =
        idx % 2 === 0 ? '#e11d48' : '#ffffff';

      ctx.fillRect(fx, 10, flagStep, 13);

      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(fx, 10, flagStep, 13);
    }

    // =========================================
    // コース
    // =========================================

    const racers = Array.isArray(state.racers)
      ? state.racers
      : [];

    if (laneCount <= 0 || trackHeight <= 0) {
      return;
    }

    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, trackTop - 7, w, 7);

    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, trackTop - 7, w, 7);

    // 芝生
    drawRaceGrass(
      w,
      trackTop,
      trackBottom,
      trackHeight,
      laneCount
    );

    // =========================================
    // スタート地点
    // =========================================

    const kadomatsuSize = Math.min(
      52,
      Math.max(40, laneHeight * 1.05)
    );
    const kadomatsuOffsetY = Math.min(18, kadomatsuSize * 0.35);

    const startX = meterToScreenX(0);

    if (startX >= -80 && startX <= w + 80) {
      drawCanvasEmoji(
        'kadomatsu',
        startX + 18,
        trackTop + kadomatsuSize * 0.45 - kadomatsuOffsetY,
        kadomatsuSize
      );

      drawCanvasEmoji(
        'kadomatsu',
        startX + 18,
        trackBottom - kadomatsuSize * 0.45 + kadomatsuOffsetY,
        kadomatsuSize
      );
    }

    // =========================================
    // 距離表示・鳥居
    // =========================================

    const trackLength = Number(state.trackLength) || 0;

    for (let m = 100; m < trackLength; m += 100) {
      const sx = meterToScreenX(m);

      if (sx < -60 || sx > w + 60) continue;

      ctx.strokeStyle = 'rgba(44, 24, 16, 0.25)';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(sx, trackTop);
      ctx.lineTo(sx, trackBottom);
      ctx.stroke();

      if (m % 300 === 0) {
        drawCanvasEmoji(
          'torii',
          sx,
          trackTop - 35,
          42
        );
      }

      const labelY = trackTop - 23;

      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 2;

      ctx.fillRect(
        sx - 20,
        labelY,
        40,
        16
      );

      ctx.strokeRect(
        sx - 20,
        labelY,
        40,
        16
      );

      ctx.fillStyle = '#2c1810';
      ctx.font = 'bold 10px "M PLUS Rounded 1c"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      ctx.fillText(
        `${m}m`,
        sx,
        labelY + 11
      );
    }

    // =========================================
    // ゴール地点
    // =========================================

    const goalX = meterToScreenX(trackLength);

    if (goalX >= -110 && goalX <= w + 130) {
      const stripeH = 14;

      for (
        let y = trackTop;
        y < trackBottom;
        y += stripeH
      ) {
        ctx.fillStyle =
          Math.floor(y / stripeH) % 2 === 0
            ? '#f43f5e'
            : '#ffffff';

        ctx.fillRect(
          goalX - 6,
          y,
          12,
          stripeH
        );
      }

      drawCanvasEmoji(
        'torii',
        goalX,
        trackTop - 35,
        62
      );

      drawCanvasEmoji(
        'kadomatsu',
        goalX - 14,
        trackTop + kadomatsuSize * 0.45 - kadomatsuOffsetY,
        kadomatsuSize
      );

      drawCanvasEmoji(
        'kadomatsu',
        goalX - 14,
        trackBottom - kadomatsuSize * 0.45 + kadomatsuOffsetY,
        kadomatsuSize
      );
    }

    // =========================================
    // 障害物
    // =========================================

    const obstacles = Array.isArray(state.obstacles)
      ? state.obstacles
      : [];

    obstacles.forEach(obs => {
      if (!obs || !Number.isFinite(obs.x)) return;

      const ox = meterToScreenX(obs.x);

      if (ox < -40 || ox > w + 40) return;

      const lane = Number(obs.lane);

      if (!Number.isFinite(lane) || lane < 0 || lane >= laneCount) {
        return;
      }

      const oy = trackTop + (lane + 0.55) * laneHeight;

      const itemSize = Math.min(
        36,
        Math.max(26, laneHeight * 0.85)
      );

      if (obs.type === 'ZOMBIE_APPEAR') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.38)';
        ctx.beginPath();

        ctx.ellipse(
          ox,
          oy + itemSize * 0.42,
          itemSize * 0.62,
          itemSize * 0.22,
          0,
          0,
          Math.PI * 2
        );

        ctx.fill();
      } else {
        ctx.fillStyle =
          obs.effect === 'T3_BOOST'
            ? 'rgba(250, 204, 21, 0.48)'
            : 'rgba(56, 189, 248, 0.45)';

        ctx.beginPath();

        ctx.ellipse(
          ox,
          oy + itemSize * 0.42,
          itemSize * 0.55,
          itemSize * 0.2,
          0,
          0,
          Math.PI * 2
        );

        ctx.fill();
      }

      drawCanvasEmoji(
        obs.canvasKey,
        ox,
        oy,
        itemSize
      );
    });

    // =========================================
    // タタの影
    // =========================================

    racers.forEach(r => {
      if (!r || !Number.isFinite(r.x)) return;

      const rx = meterToScreenX(r.x) + 18;

      if (rx < -60 || rx > w + 60) return;

      const lane = Number(r.lane);

      if (!Number.isFinite(lane) || lane < 0 || lane >= laneCount) {
        return;
      }

      const laneCenterY =
        trackTop + (lane + 0.5) * laneHeight;

      const isOshi =
        r.id === state.selectedOshiId &&
        state.ruleMode === 'oshi';

      const shadowY = laneCenterY + 10;

      ctx.fillStyle = isOshi
        ? 'rgba(250, 204, 21, 0.6)'
        : 'rgba(44, 24, 16, 0.25)';

      ctx.beginPath();

      ctx.ellipse(
        rx,
        shadowY,
        isOshi ? 22 : 16,
        6,
        0,
        0,
        Math.PI * 2
      );

      ctx.fill();

      if (isOshi) {
        ctx.strokeStyle = '#2c1810';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });

    // =========================================
    // パーティクル
    // =========================================

    const particles = Array.isArray(state.particles)
      ? state.particles
      : [];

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

      const py =
        trackTop +
        (lane + 0.5) * laneHeight;

      ctx.fillStyle = p.color || '#ffffff';
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1;

      ctx.beginPath();

      ctx.arc(
        px,
        py,
        Math.max(0, Number(p.size) || 0),
        0,
        Math.PI * 2
      );

      ctx.fill();
      ctx.stroke();
    }

    // =========================================
    // 桜の花びら
    // =========================================

    const sakuraPetals = Array.isArray(state.sakuraPetals)
      ? state.sakuraPetals
      : [];

    sakuraPetals.forEach(sp => {
      if (
        !sp ||
        !Number.isFinite(sp.x) ||
        !Number.isFinite(sp.y)
      ) {
        return;
      }

      ctx.save();

      ctx.translate(
        positiveModulo(sp.x, w),
        sp.y
      );

      ctx.rotate(Number(sp.rot) || 0);

      ctx.fillStyle = sp.color || '#f9a8d4';
      ctx.beginPath();

      ctx.ellipse(
        0,
        0,
        Math.max(0, Number(sp.size) || 0),
        Math.max(0, Number(sp.size) || 0) * 0.6,
        0,
        0,
        Math.PI * 2
      );

      ctx.fill();
      ctx.restore();
    });

    // =========================================
    // 浮遊テキスト
    // =========================================

    const floatingTexts = Array.isArray(state.floatingTexts)
      ? state.floatingTexts
      : [];

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];

      if (!ft) {
        floatingTexts.splice(i, 1);
        continue;
      }

      ft.life -= dt;
      ft.offsetY -= 12 * dt;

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

      const blendedX =
        worldScreenX * 0.25 +
        (Number(ft.anchorScreenX) || 0) * 0.75;

      const fx = Math.min(
        w - 95,
        Math.max(95, blendedX)
      );

      const fy = Math.max(
        trackTop + 18,
        trackTop + (lane + 0.22) * laneHeight + ft.offsetY
      );

      const alpha = Math.min(1, ft.life / 0.35);

      ctx.save();
      ctx.globalAlpha = alpha;

      ctx.font = '900 13px "M PLUS Rounded 1c"';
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

      drawRoundedRect(
        rx,
        ry,
        boxW,
        boxH,
        radius
      );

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
