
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

  // 6レーン芝生画像
  const raceGrassImg = new Image();
  let raceGrassReady = false;

  raceGrassImg.onload = () => {
    raceGrassReady = true;
  };

  raceGrassImg.onerror = () => {
    raceGrassReady = false;
    console.warn(
      '芝生画像を読み込めませんでした。従来のレーン表示を使用します。'
    );
  };

  raceGrassImg.src = './assets/race_grass.webp';

  let cachedSkyGradient = null;
  let cachedSkyWidth = 0;
  let cachedSkyHeight = 0;

  // 画像読み込み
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

  function getViewMeters() {
    const view = getView?.() || {};
    const viewWidth = Number(view.viewWidth) || 0;

    return viewWidth < 640 ? 195 : 280;
  }

  function meterToScreenX(meterX) {
    const view = getView?.() || {};
    const viewWidth = Number(view.viewWidth) || 0;

    if (viewWidth <= 0) return 0;

    const viewMeters = getViewMeters();
    const cameraX = Number(state.cameraX) || 0;
    const scale = viewWidth / viewMeters;

    return (meterX - cameraX) * scale;
  }

  // 背景グラデーションを再利用
  function getSkyGradient(width, height) {
    const skyHeight = Math.max(82, height * 0.24);

    if (
      !cachedSkyGradient ||
      cachedSkyWidth !== width ||
      cachedSkyHeight !== skyHeight
    ) {
      cachedSkyGradient = ctx.createLinearGradient(
        0,
        0,
        0,
        skyHeight
      );

      cachedSkyGradient.addColorStop(0, '#fb7185');
      cachedSkyGradient.addColorStop(0.55, '#fdba74');
      cachedSkyGradient.addColorStop(1, '#fef08a');

      cachedSkyWidth = width;
      cachedSkyHeight = skyHeight;
    }

    return {
      gradient: cachedSkyGradient,
      skyHeight
    };
  }

  function drawCanvasEmoji(key, cx, cy, size) {
    if (!ctx || !Number.isFinite(cx) || !Number.isFinite(cy)) {
      return;
    }

    const img = canvasEmojiImgs[key];

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(
        img,
        cx - size / 2,
        cy - size / 2,
        size,
        size
      );
    } else {
      const fallback = CANVAS_EMOJI_MAP[key]?.fallback || '✨';

      ctx.font = `${size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fallback, cx, cy);
    }
  }

  // 負の座標にも対応した剰余
  function positiveModulo(value, divisor) {
    return ((value % divisor) + divisor) % divisor;
  }

  // roundRect非対応環境用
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

  function drawScene(dt) {
    const view = getView?.() || {};
    const w = Number(view.viewWidth) || 0;
    const h = Number(view.viewHeight) || 0;

    if (!canvas || !ctx || w <= 0 || h <= 0) {
      return;
    }

    dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;

    ctx.clearRect(0, 0, w, h);

    // 背景
    const { gradient: skyGrad, skyHeight } = getSkyGradient(w, h);

    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, skyHeight);

    // 富士山
    const fujiX = w * 0.65 - (state.cameraX * 0.04);

    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.moveTo(fujiX - 110, skyHeight);
    ctx.lineTo(fujiX - 22, skyHeight * 0.22);
    ctx.lineTo(fujiX + 22, skyHeight * 0.22);
    ctx.lineTo(fujiX + 110, skyHeight);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(fujiX - 22, skyHeight * 0.22);
    ctx.lineTo(fujiX + 22, skyHeight * 0.22);
    ctx.lineTo(fujiX + 42, skyHeight * 0.45);
    ctx.lineTo(fujiX + 18, skyHeight * 0.38);
    ctx.lineTo(fujiX, skyHeight * 0.46);
    ctx.lineTo(fujiX - 18, skyHeight * 0.38);
    ctx.lineTo(fujiX - 42, skyHeight * 0.45);
    ctx.closePath();
    ctx.fill();

    // 初日の出
    const sunX = w * 0.85 - (state.cameraX * 0.02);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(sunX, skyHeight * 0.45, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(sunX, skyHeight * 0.45, 20, 0, Math.PI * 2);
    ctx.fill();

    // 上部の旗
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(w, 10);
    ctx.stroke();

    const flagStep = 40;
    const flagOffset = -positiveModulo(
      state.cameraX * 2.2,
      flagStep
    );

    for (
      let fx = flagOffset, idx = 0;
      fx < w + flagStep;
      fx += flagStep, idx++
    ) {
      ctx.fillStyle = idx % 2 === 0 ? '#e11d48' : '#ffffff';
      ctx.fillRect(fx, 10, flagStep, 13);

      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(fx, 10, flagStep, 13);
    }

    // コース
    const trackTop = skyHeight;
    const trackHeight = Math.max(0, h - trackTop);

    const racers = Array.isArray(state.racers)
      ? state.racers
      : [];

    const laneCount = racers.length;

    if (laneCount <= 0 || trackHeight <= 0) {
      return;
    }

    const laneHeight = trackHeight / laneCount;

    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, trackTop - 7, w, 7);

    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, trackTop - 7, w, 7);

    // レーン描画：芝生画像を使用
    if (
      raceGrassReady &&
      raceGrassImg.complete &&
      raceGrassImg.naturalWidth > 0
    ) {
      ctx.save();

      // コース範囲内だけに画像を表示
      ctx.beginPath();
      ctx.rect(0, trackTop, w, trackHeight);
      ctx.clip();

      // 画像の縦横比を維持してコース全体に合わせる
      const tileHeight = trackHeight;
      const tileWidth =
        tileHeight *
        (raceGrassImg.naturalWidth / raceGrassImg.naturalHeight);

      if (tileWidth > 0) {
        // カメラ移動に合わせて横スクロール
        const scale = w / getViewMeters();
        const scrollOffset = positiveModulo(
          (Number(state.cameraX) || 0) * scale,
          tileWidth
        );

        // 画像を横方向に繰り返す
        for (
          let x = -scrollOffset;
          x < w;
          x += tileWidth
        ) {
          ctx.drawImage(
            raceGrassImg,
            x,
            trackTop,
            tileWidth,
            trackHeight
          );
        }
      }

      ctx.restore();

    } else {
      // 画像読み込み前・失敗時は従来の芝生表示
      for (let i = 0; i < laneCount; i++) {
        const ly = trackTop + i * laneHeight;

        ctx.fillStyle =
          i % 2 === 0 ? '#7ed957' : '#68c942';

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

    // スタート地点
    const kadomatsuSize = Math.min(
      46,
      Math.max(36, laneHeight * 0.95)
    );

    const startX = meterToScreenX(0);

    if (startX >= -80 && startX <= w + 80) {
      drawCanvasEmoji(
        'kadomatsu',
        startX - 2,
        trackTop + kadomatsuSize * 0.45,
        kadomatsuSize
      );

      drawCanvasEmoji(
        'kadomatsu',
        startX - 2,
        h - kadomatsuSize * 0.45,
        kadomatsuSize
      );
    }

    // 距離表示・鳥居
    const trackLength = Number(state.trackLength) || 0;

    for (let m = 100; m < trackLength; m += 100) {
      const sx = meterToScreenX(m);

      if (sx < -60 || sx > w + 60) continue;

      ctx.strokeStyle = 'rgba(44, 24, 16, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, trackTop);
      ctx.lineTo(sx, h);
      ctx.stroke();

      if (m % 300 === 0) {
        drawCanvasEmoji('torii', sx, trackTop - 26, 58);
      }

      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 2;
      ctx.fillRect(sx - 20, trackTop + 4, 40, 16);
      ctx.strokeRect(sx - 20, trackTop + 4, 40, 16);

      ctx.fillStyle = '#2c1810';
      ctx.font = 'bold 10px "M PLUS Rounded 1c"';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}m`, sx, trackTop + 15);
    }

    // ゴール地点
    const goalX = meterToScreenX(trackLength);

    if (goalX >= -110 && goalX <= w + 130) {
      const stripeH = 14;

      for (let y = trackTop; y < h; y += stripeH) {
        ctx.fillStyle =
          Math.floor(y / stripeH) % 2 === 0
            ? '#f43f5e'
            : '#ffffff';

        ctx.fillRect(goalX - 6, y, 12, stripeH);
      }

      drawCanvasEmoji('torii', goalX, trackTop - 36, 76);

      drawCanvasEmoji(
        'kadomatsu',
        goalX - 14,
        trackTop + kadomatsuSize * 0.45,
        kadomatsuSize
      );

      drawCanvasEmoji(
        'kadomatsu',
        goalX - 14,
        h - kadomatsuSize * 0.45,
        kadomatsuSize
      );
    }

    // 障害物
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

    // タタ本体・影
    racers.forEach(r => {
      if (!r || !Number.isFinite(r.x)) return;

      const rx = meterToScreenX(r.x) + 18;

      if (rx < -60 || rx > w + 60) return;

      const lane = Number(r.lane);

      if (!Number.isFinite(lane) || lane < 0 || lane >= laneCount) {
        return;
      }

      const ry = trackTop + (lane + 0.5) * laneHeight;

      const isOshi =
        r.id === state.selectedOshiId &&
        state.ruleMode === 'oshi';

      ctx.fillStyle = isOshi
        ? 'rgba(250, 204, 21, 0.6)'
        : 'rgba(44, 24, 16, 0.25)';

      ctx.beginPath();
      ctx.ellipse(
        rx,
        ry + 18,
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

    // パーティクル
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

      // ランダムな上下移動をなくし、安定した位置に描画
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

    // 桜の花びら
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

    // 浮遊テキスト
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
    drawScene
  };
}
