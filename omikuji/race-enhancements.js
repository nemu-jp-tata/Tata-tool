// race-enhancements.js

const MILESTONE_THRESHOLDS = [250, 500, 750, 900];

export function createRaceEnhancements(STATE, DOM, sound) {
  const triggeredMilestones = new Set();
  let eventTimer = 0;
  let cameraShake = 0;
  let lastLeadId = null;
  let lastFinishCount = 0;
  let lastShakeRemaining = 0;

  function setStatusAndCommentary(statusText, commentaryText) {
    const statusEl = document.getElementById('raceStatusText');
    const commentaryEl = document.getElementById('raceCommentaryText');
    if (statusEl && statusText) statusEl.textContent = statusText;
    if (commentaryEl && commentaryText) commentaryEl.textContent = commentaryText;
  }

  function spawnFloatingText(racer, text, color = '#fef08a') {
    if (!racer || !Array.isArray(STATE.floatingTexts)) return;
    STATE.floatingTexts.push({
      x: racer.x ?? 0,
      lane: racer.lane ?? 0,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
      offsetY: -10
    });
  }

  function spawnBurstParticles(meterX, lane, count = 12) {
    if (!Array.isArray(STATE.particles)) return;
    const palette = ['#f43f5e', '#facc15', '#38bdf8', '#a7f3d0', '#fb923c'];
    for (let i = 0; i < count; i++) {
      STATE.particles.push({
        x: meterX,
        lane,
        vx: (Math.random() - 0.5) * 45,
        size: 4 + Math.random() * 5,
        color: palette[i % palette.length],
        life: 0.65 + Math.random() * 0.35
      });
    }
  }

  function spawnTrackFlash(meterX, lane, color, maxLife = 0.5, type = 'FESTIVAL') {
    if (!Array.isArray(STATE.trackFlashes)) return;
    STATE.trackFlashes.push({
      x: meterX,
      lane,
      color,
      life: maxLife,
      maxLife,
      type
    });
  }

  function applyRacerBoost(racer, amount, label, color) {
    if (!racer || racer.finished) return;
    racer.speed = (racer.speed || 1) + amount;
    racer.stateEffect = 'T3_BOOST';
    racer.effectTimer = Math.max(racer.effectTimer || 0, 1.2);
    racer.motionType = 'JUMP';
    racer.motionDuration = 0.72;
    racer.motionTimer = 0.72;
    racer.jumpPeak = 1.2;
    spawnFloatingText(racer, label, color);
    spawnBurstParticles(racer.x || 120, racer.lane ?? 0, 12);
    spawnTrackFlash(racer.x || 120, racer.lane ?? 0, 'rgba(250, 204, 21, 0.45)', 0.5, 'BOOST');
  }

  function applyRacerSlow(racer, amount, label) {
    if (!racer || racer.finished) return;
    racer.speed = Math.max(0.45, (racer.speed || 1) - amount);
    racer.stateEffect = 'MOCHI';
    racer.effectTimer = Math.max(racer.effectTimer || 0, 0.95);
    racer.motionType = 'RECOIL';
    racer.motionDuration = 0.65;
    racer.motionTimer = 0.65;
    racer.recoilRemaining = Math.max(racer.recoilRemaining || 0, 9);
    spawnFloatingText(racer, label, '#fda4af');
    spawnTrackFlash(racer.x || 120, racer.lane ?? 0, 'rgba(251, 113, 133, 0.42)', 0.45, 'MOCHI');
  }

  function triggerMilestoneEvent(distance) {
    const racers = Array.isArray(STATE.racers) ? STATE.racers : [];
    if (racers.length === 0) return;

    const activeRacers = racers.filter(r => !r.finished);
    if (activeRacers.length === 0) return;

    if (distance === 250) {
      const lucky = activeRacers[Math.floor(Math.random() * activeRacers.length)];
      applyRacerBoost(lucky, 0.28, '🧧 お年玉ブースト!', '#fde047');
      setStatusAndCommentary('お年玉チャンス！', `「${lucky.name}」がお年玉を拾って加速！`);
      if (sound && typeof sound.playBoost === 'function') sound.playBoost();
    } else if (distance === 500) {
      const sorted = [...activeRacers].sort((a, b) => (b.x || 0) - (a.x || 0));
      const leader = sorted[0];
      const trailer = sorted[sorted.length - 1];
      if (leader && trailer && leader.id !== trailer.id) {
        applyRacerSlow(leader, 0.22, '🍡 鏡餅トラップ!');
        applyRacerBoost(trailer, 0.34, '🔥 追い上げ!', '#fb7185');
        setStatusAndCommentary('中間地点の波乱！', `先頭「${leader.name}」が鏡餅で減速、後方「${trailer.name}」が猛追！`);
        cameraShake = Math.max(cameraShake, 10);
      }
    } else if (distance === 750) {
      const oshi = racers.find(r => r.id === STATE.selectedOshiId);
      if (oshi && !oshi.finished) {
        applyRacerBoost(oshi, 0.32, '⛩️ 推し祈願!', '#fef08a');
      }
      setStatusAndCommentary('初日の出フィーバー！', '残り250m！全タタが開運ゲートへ突入！');
      cameraShake = Math.max(cameraShake, 10);
    } else if (distance === 900) {
      setStatusAndCommentary('ラストスパート！', 'ゴールまであと100m！写真判定レベルの接戦！');
      const badge = DOM?.photoFinishBadge;
      if (badge) badge.classList.remove('hidden');
    }
  }

  function update(dt, viewWidth = 0, viewHeight = 0) {
    const shakeState = STATE.screenShake;
    if (shakeState?.active && shakeState.remaining > 0) {
      shakeState.remaining = Math.max(0, shakeState.remaining - dt);
      const ratio = shakeState.duration > 0 ? shakeState.remaining / shakeState.duration : 0;
      const cutinShake = (shakeState.intensity || 0) * Math.pow(ratio, 0.65);
      if (shakeState.remaining > lastShakeRemaining) {
        cameraShake = Math.max(cameraShake, cutinShake);
      } else {
        cameraShake = Math.max(cameraShake * Math.exp(-9 * dt), cutinShake);
      }
      lastShakeRemaining = shakeState.remaining;
      if (shakeState.remaining <= 0) {
        shakeState.active = false;
        lastShakeRemaining = 0;
      }
    } else if (cameraShake > 0) {
      cameraShake = Math.max(0, cameraShake - dt * 28);
    }

    const viewport = document.getElementById('raceViewport');
    if (viewport) {
      if (cameraShake > 0.25) {
        const dx = (Math.random() - 0.5) * cameraShake * 1.4;
        const dy = (Math.random() - 0.5) * cameraShake * 0.95;
        viewport.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      } else if (viewport.style.transform) {
        viewport.style.transform = '';
      }
    }

    if (STATE.status !== 'RACING') return;

    const racers = Array.isArray(STATE.racers) ? STATE.racers : [];
    if (racers.length === 0) return;

    const trackLength = Number(STATE.trackLength) || 1000;
    const sorted = [...racers].sort((a, b) => (b.x || 0) - (a.x || 0));
    const leader = sorted[0];
    const leadMeters = Math.min(
      trackLength,
      Math.max(0, Math.floor(leader?.x || 0))
    );

    if (leader && leader.id !== lastLeadId && leadMeters > 80 && leadMeters < trackLength - 60) {
      lastLeadId = leader.id;
      const isOshi = leader.id === STATE.selectedOshiId;
      setStatusAndCommentary(
        isOshi ? '推しタタ先頭！' : '先頭交代！',
        isOshi
          ? `推しタタ「${leader.name}」が堂々の先頭をキープ！`
          : `「${leader.name}」が先頭に浮上！逆転なるか！？`
      );
    }

    for (const threshold of MILESTONE_THRESHOLDS) {
      if (leadMeters >= threshold && !triggeredMilestones.has(threshold)) {
        triggeredMilestones.add(threshold);
        triggerMilestoneEvent(threshold);
      }
    }

    const finishedCount = racers.filter(r => r.finished).length;
    if (finishedCount > lastFinishCount) {
      lastFinishCount = finishedCount;
      cameraShake = Math.max(cameraShake, 6);
      const latest = Array.isArray(STATE.finishOrder)
        ? STATE.finishOrder[STATE.finishOrder.length - 1]
        : null;
      if (latest) {
        spawnBurstParticles(
          latest.x || (viewWidth ? viewWidth * 0.85 : 640),
          latest.lane ?? 0,
          16
        );
      }
    }

    eventTimer += dt;
    if (eventTimer >= 2.6) {
      eventTimer = 0;
      const oshi = racers.find(r => r.id === STATE.selectedOshiId);
      const oshiRank = sorted.findIndex(r => r.id === STATE.selectedOshiId) + 1;
      if (oshi && !oshi.finished && oshiRank >= Math.ceil(racers.length * 0.65) && leadMeters < trackLength - 120) {
        applyRacerBoost(oshi, 0.18, '✨ 根性ダッシュ!', '#a7f3d0');
      }
    }
  }

  function resetEnhancements() {
    triggeredMilestones.clear();
    eventTimer = 0;
    cameraShake = 0;
    lastShakeRemaining = 0;
    lastLeadId = null;
    lastFinishCount = 0;

    const viewport = document.getElementById('raceViewport');
    if (viewport) viewport.style.transform = '';

    const badge = DOM?.photoFinishBadge;
    if (badge) badge.classList.add('hidden');
  }

  return {
    update,
    resetEnhancements
  };
}
