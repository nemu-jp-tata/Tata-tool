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
  const canvasEmojiImgs = {};

  Object.entries(CANVAS_EMOJI_MAP).forEach(([key, cfg]) => {
    const img = new Image();
    img.onload = () => {
      canvasEmojiImgs[key] = img;
    };
    img.src = `./assets/${cfg.file}`;
  });

  function getViewMeters() {
    const { viewWidth } = getView();
    return viewWidth < 640 ? 195 : 280;
  }

  function meterToScreenX(meterX) {
    const { viewWidth } = getView();
    const viewMeters = getViewMeters();
    const scale = viewWidth / viewMeters;
    return (meterX - state.cameraX) * scale;
  }

  function drawCanvasEmoji(key, cx, cy, size) {
    if (!ctx) return;
    const img = canvasEmojiImgs[key];
    if (img) {
      ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
    } else {
      const fallback = CANVAS_EMOJI_MAP[key]?.fallback || '✨';
      ctx.font = `${size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fallback, cx, cy);
    }
  }

  function drawScene(dt) {
    const { viewWidth: w, viewHeight: h } = getView();
    if (!canvas || !ctx || !w || !h) return;
    ctx.clearRect(0, 0, w, h);

    const skyHeight = Math.max(82, h * 0.24);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, skyHeight);
    skyGrad.addColorStop(0, '#fb7185');
    skyGrad.addColorStop(0.55, '#fdba74');
    skyGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, skyHeight);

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

    const sunX = w * 0.85 - (state.cameraX * 0.02);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(sunX, skyHeight * 0.45, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(sunX, skyHeight * 0.45, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(w, 10);
    ctx.stroke();

    const flagStep = 40;
    const flagOffset = -(state.cameraX * 2.2) % flagStep;
    for (let fx = flagOffset, idx = 0; fx < w + flagStep; fx += flagStep, idx++) {
      ctx.fillStyle = idx % 2 === 0 ? '#e11d48' : '#ffffff';
      ctx.fillRect(fx, 10, flagStep, 13);
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(fx, 10, flagStep, 13);
    }

    const trackTop = skyHeight;
    const trackHeight = h - trackTop;
    const laneCount = state.racers.length;
    const laneHeight = trackHeight / laneCount;

    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, trackTop - 7, w, 7);
    ctx.strokeStyle = '#2c1810';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, trackTop - 7, w, 7);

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

    const kadomatsuSize = Math.min(46, Math.max(36, laneHeight * 0.95));
    const startX = meterToScreenX(0);
    if (startX >= -80 && startX <= w + 80) {
      drawCanvasEmoji('kadomatsu', startX - 2, trackTop + kadomatsuSize * 0.45, kadomatsuSize);
      drawCanvasEmoji('kadomatsu', startX - 2, h - kadomatsuSize * 0.45, kadomatsuSize);
    }

    for (let m = 100; m < state.trackLength; m += 100) {
      const sx = meterToScreenX(m);
      if (sx >= -60 && sx <= w + 60) {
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
    }

    const goalX = meterToScreenX(state.trackLength);
    if (goalX >= -110 && goalX <= w + 130) {
      const stripeH = 14;
      for (let y = trackTop; y < h; y += stripeH) {
        ctx.fillStyle = Math.floor(y / stripeH) % 2 === 0 ? '#f43f5e' : '#ffffff';
        ctx.fillRect(goalX - 6, y, 12, stripeH);
      }

      drawCanvasEmoji('torii', goalX, trackTop - 36, 76);
      drawCanvasEmoji('kadomatsu', goalX - 14, trackTop + kadomatsuSize * 0.45, kadomatsuSize);
      drawCanvasEmoji('kadomatsu', goalX - 14, h - kadomatsuSize * 0.45, kadomatsuSize);
    }

    state.obstacles.forEach(obs => {
      const ox = meterToScreenX(obs.x);
      if (ox < -40 || ox > w + 40) return;
      const oy = trackTop + (obs.lane + 0.55) * laneHeight;
      const itemSize = Math.min(36, Math.max(26, laneHeight * 0.85));

      if (obs.type === 'ZOMBIE_APPEAR') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.38)';
        ctx.beginPath();
        ctx.ellipse(ox, oy + itemSize * 0.42, itemSize * 0.62, itemSize * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = obs.effect === 'T3_BOOST' ? 'rgba(250, 204, 21, 0.48)' : 'rgba(56, 189, 248, 0.45)';
        ctx.beginPath();
        ctx.ellipse(ox, oy + itemSize * 0.42, itemSize * 0.55, itemSize * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      drawCanvasEmoji(obs.canvasKey, ox, oy, itemSize);
    });

    state.racers.forEach(r => {
      const rx = meterToScreenX(r.x) + 18;
      if (rx < -60 || rx > w + 60) return;
      const ry = trackTop + (r.lane + 0.5) * laneHeight;
      const isOshi = r.id === state.selectedOshiId && state.ruleMode === 'oshi';

      ctx.fillStyle = isOshi ? 'rgba(250, 204, 21, 0.6)' : 'rgba(44, 24, 16, 0.25)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 18, isOshi ? 22 : 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isOshi) {
        ctx.strokeStyle = '#2c1810';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt * 0.22;
      const px = meterToScreenX(p.x) + 18;
      const py = trackTop + (p.lane + 0.5) * laneHeight + (Math.random() - 0.5) * 18;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#2c1810';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    state.sakuraPetals.forEach(sp => {
      ctx.save();
      ctx.translate(sp.x % w, sp.y);
      ctx.rotate(sp.rot);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, sp.size, sp.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      ft.offsetY -= 12 * dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
        continue;
      }

      const worldScreenX = meterToScreenX(ft.x) + 18;
      const blendedX = worldScreenX * 0.25 + ft.anchorScreenX * 0.75;
      const fx = Math.min(w - 95, Math.max(95, blendedX));
      const fy = Math.max(trackTop + 18, trackTop + (ft.lane + 0.22) * laneHeight + ft.offsetY);
      const alpha = Math.min(1, ft.life / 0.35);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 13px "M PLUS Rounded 1c"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const textWidth = ctx.measureText(ft.text).width;
      const padX = 10;
      const boxW = textWidth + padX * 2;
      const boxH = 22;
      const rx = fx - boxW / 2;
      const ry = fy - boxH / 2;
      const radius = 11;

      ctx.fillStyle = 'rgba(44, 24, 16, 0.88)';
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(rx, ry, boxW, boxH, radius);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy + 0.5);
      ctx.restore();
    }
  }

  return {
    getViewMeters,
    meterToScreenX,
    drawScene
  };
}
