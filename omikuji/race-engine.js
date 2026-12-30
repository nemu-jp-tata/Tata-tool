// race-engine.js
const ELEMENT_ADVANTAGE = Object.freeze({
  水: '炎',
  炎: '草',
  草: '岩',
  岩: '雷',
  雷: '水'
});

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0, edge1, x) {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function computePreRaceInspect(t) {
  const clampedT = clamp01(t);

  const zoomIn = smoothstep(0.0, 0.16, clampedT);
  const zoomOut = smoothstep(0.80, 1.0, clampedT);
  const zoom = 1.0 + 1.15 * (zoomIn - zoomOut);

  const panDown = smoothstep(0.14, 0.46, clampedT);
  const panUp = smoothstep(0.48, 0.82, clampedT);
  const laneOffset = 0.34 * (panDown - panUp * 2 + smoothstep(0.82, 0.98, clampedT));
  const focusLaneRatio = Math.max(0.16, Math.min(0.84, 0.50 + laneOffset));

  return { zoom, focusLaneRatio };
}

function getElementMatchup(attackerElement, defenderElement) {
  if (!attackerElement || !defenderElement) return 0;
  if (ELEMENT_ADVANTAGE[attackerElement] === defenderElement) return 1;
  if (ELEMENT_ADVANTAGE[defenderElement] === attackerElement) return -1;
  return 0;
}

export function createRaceEngine(
  state,
  dom,
  renderer,
  cutin,
  roster,
  sound,
  onAllFinished
) {
  const {
    raceStatusLabel,
    raceCommentary,
    distanceDisplay,
    photoFinishBadge
  } = dom;

  let finishCallbackTimer = null;

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => {
      const entities = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      };
      return entities[char];
    });
  }

  function playSound(method, ...args) {
    if (sound && typeof sound[method] === 'function') {
      sound[method](...args);
    }
  }

  function isOshiRacer(racer) {
    return Boolean(
      racer &&
      state.selectedOshiId &&
      racer.id === state.selectedOshiId
    );
  }

  function setStatusText(text) {
    if (!raceStatusLabel) return;
    const textEl = raceStatusLabel.querySelector('#raceStatusText');
    if (textEl) {
      textEl.textContent = text;
    } else {
      raceStatusLabel.textContent = text;
    }
  }

  function updateCommentary(htmlText, cooldownSec = 1.4) {
    if (!raceCommentary) return;
    if (state.commentaryCooldown > 0) return;

    const textEl = raceCommentary.querySelector('#raceCommentaryText');
    if (textEl) {
      textEl.innerHTML = htmlText;
    } else {
      raceCommentary.innerHTML = htmlText;
    }
    state.commentaryCooldown = cooldownSec;
  }

  function lockFirstPlaceToRacer(winnerId) {
    state.guaranteedWinnerId = winnerId;

    for (let i = 0; i < state.racers.length; i++) {
      const other = state.racers[i];
      if (other.id !== winnerId && !other.finished) {
        other.stateEffect = null;
        other.effectTimer = 0;
        other.shieldCharges = 0;
      }
    }
  }

  function triggerRacerMotion(racer, type, duration = 0.65, options = {}) {
    if (!racer || racer.finished) return;
    racer.motionType = type;
    racer.motionTimer = duration;
    racer.motionDuration = duration;
    racer.spinTurns = options.spinTurns ?? 1;
    racer.jumpPeak = options.jumpPeak ?? 1.0;

    if (type === 'RECOIL') {
      const pullMeters = options.pullMeters ?? 8;
      racer.recoilRemaining = Math.max(racer.recoilRemaining || 0, pullMeters);
    }
  }

  function updateRacerMotion(racer, dt) {
    racer.jumpHeight = 0;
    racer.spinAngle = 0;
    racer.motionOffsetX = 0;

    if ((racer.recoilRemaining || 0) > 0 && !racer.finished) {
      const step = Math.min(racer.recoilRemaining, 28 * dt);
      const minX = 10;
      const nextX = Math.max(minX, racer.x - step);
      racer.motionOffsetX = nextX - racer.x;
      racer.x = nextX;
      racer.recoilRemaining = Math.max(0, racer.recoilRemaining - step);
    }

    if ((racer.motionTimer || 0) <= 0 || (racer.motionDuration || 0) <= 0) {
      racer.motionType = null;
      return;
    }

    racer.motionTimer = Math.max(0, racer.motionTimer - dt);
    const progress = clamp01(1 - racer.motionTimer / racer.motionDuration);

    if (racer.motionType === 'JUMP') {
      const parabola = 4 * progress * (1 - progress);
      racer.jumpHeight = parabola * (racer.jumpPeak || 1.0);
    } else if (racer.motionType === 'SPIN') {
      const eased = smoothstep(0, 1, progress);
      racer.spinAngle = eased * Math.PI * 2 * (racer.spinTurns || 1);
      racer.jumpHeight = Math.sin(progress * Math.PI) * (racer.jumpPeak || 0.75);
    } else if (racer.motionType === 'RECOIL') {
      racer.jumpHeight = Math.sin(progress * Math.PI) * 0.15;
    }

    if (racer.motionTimer <= 0) {
      racer.motionType = null;
      racer.jumpHeight = 0;
      racer.spinAngle = 0;
    }
  }

  function spawnParticles(meterX, lane, color, count) {
    if (!Array.isArray(state.particles)) {
      state.particles = [];
    }

    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: meterX,
        lane,
        vx: (Math.random() - 0.5) * 35,
        life: 0.45 + Math.random() * 0.35,
        color,
        size: 4 + Math.random() * 4
      });
    }
  }

  function spawnTrackFlash(meterX, lane, color, maxLife = 0.45, type = 'DEFAULT') {
    if (!Array.isArray(state.trackFlashes)) {
      state.trackFlashes = [];
    }
    state.trackFlashes.push({
      x: meterX,
      lane,
      color,
      life: maxLife,
      maxLife,
      type
    });
  }

  function spawnFloatingText(meterX, lane, text, color) {
    if (!Array.isArray(state.floatingTexts)) {
      state.floatingTexts = [];
    }

    const originScreenX = renderer.meterToScreenX(meterX) + 18;

    state.floatingTexts.push({
      x: meterX,
      anchorScreenX: originScreenX,
      lane,
      text,
      color,
      life: 1.65,
      maxLife: 1.65,
      offsetY: -10
    });
  }

  function resetRacePositions() {
    if (finishCallbackTimer !== null) {
      clearTimeout(finishCallbackTimer);
      finishCallbackTimer = null;
    }

    if (cutin?.clearAllBannersAndTimers) {
      cutin.clearAllBannersAndTimers();
    }

    state.status = 'IDLE';
    state.cameraX = 0;

    state.racersFinishedCount = 0;
    state.finishOrder = [];

    state.particles = [];
    state.floatingTexts = [];
    state.trackFlashes = [];
    state.kagamimochiBarrier = {
      active: false,
      x: state.trackLength - 45,
      lane: 0,
      life: 0,
      maxLife: 2.0
    };

    state.slowMoFactor = 1.0;
    state.commentaryCooldown = 0;

    const dramaChancePerRace = 0.28;
    state.dramaScheduled = Math.random() < dramaChancePerRace;
    state.dramaTriggered = false;
    state.guaranteedWinnerId = null;

    state.photoFinishDuelScheduled = false;
    state.photoFinishDuel = {
      phase: 'IDLE',
      active: false,
      elapsed: 0,
      duration: 0,
      winnerId: null,
      contenderIds: [],
      startMeterX: state.trackLength - 95,
      anchorMeterX: state.trackLength - 95,
      focusLaneRatio: 0.5,
      focusScreenX: null,
      focusScreenY: null,
      zoom: 1.0,
      clashTick: 0,
      offsets: {}
    };

    for (let i = 0; i < state.racers.length; i++) {
      const r = state.racers[i];
      const speedFactor = r.conditionMods?.speedFactor ?? 1.0;

      r.x = 10;
      r.lane = i;
      r.speed = 0;
      r.baseSpeed = (76 + Math.random() * 10) * speedFactor;

      r.stateEffect = null;
      r.effectTimer = 0;
      r.shieldCharges = 0;
      r.elementMatchCooldown = 2.2 + Math.random() * 1.8;

      r.motionType = null;
      r.motionTimer = 0;
      r.motionDuration = 0;
      r.motionOffsetX = 0;
      r.recoilRemaining = 0;
      r.jumpHeight = 0;
      r.spinAngle = 0;
      r.spinTurns = 1;
      r.jumpPeak = 1.0;

      r.finished = false;
      r.finishRank = null;
    }

    for (let i = 0; i < state.obstacles.length; i++) {
      const o = state.obstacles[i];
      if (o.triggeredBy instanceof Set) {
        o.triggeredBy.clear();
      } else {
        o.triggeredBy = new Set();
      }
    }

    if (photoFinishBadge) {
      photoFinishBadge.classList.add('hidden');
    }

    setStatusText('新春出走スタンバイOK！');

    if (raceCommentary) {
      const textEl = raceCommentary.querySelector('#raceCommentaryText');
      const initialText = '初日の出の開運神社ゲートを目指してタタたちが大激走！';
      if (textEl) {
        textEl.textContent = initialText;
      } else {
        raceCommentary.textContent = initialText;
      }
    }

    if (distanceDisplay) {
      distanceDisplay.textContent = `0 / ${state.trackLength}m`;
    }

    const startButton = document.getElementById('btnStartRace');
    if (startButton) {
      startButton.disabled = false;
    }

    roster.updateMinimap();
    roster.syncRacerDomPositions();
  }

  function startRaceSequence() {
    if (!cutin?.startCountdown) return;

    cutin.startCountdown(() => {
      roster.generateTrackObjects();
      resetRacePositions();
    });
  }

  function updateRace(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;

    const { viewWidth: w, viewHeight: h } = dom.getView();

    if (Array.isArray(state.sakuraPetals)) {
      for (let i = 0; i < state.sakuraPetals.length; i++) {
        const p = state.sakuraPetals[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += 2.2 * dt;

        if (p.y > h) {
          p.y = -10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) {
          p.x = w + 10;
        }
      }
    }

    if (state.status === 'COUNTDOWN' && state.preRaceInspect?.active) {
      const insp = state.preRaceInspect;
      insp.elapsed = Math.min(insp.duration, insp.elapsed + dt);
      const t = insp.elapsed / Math.max(0.01, insp.duration);
      const next = computePreRaceInspect(t);
      insp.zoom = next.zoom;
      insp.focusLaneRatio = next.focusLaneRatio;
      return;
    }

    if (state.status !== 'RACING') return;
    if (state.midCutinPaused) return;
    const racers = state.racers;
    if (!Array.isArray(racers) || racers.length === 0) return;

    if (state.commentaryCooldown > 0) {
      state.commentaryCooldown = Math.max(0, state.commentaryCooldown - dt);
    }

    if (state.kagamimochiBarrier?.active) {
      state.kagamimochiBarrier.life = Math.max(0, state.kagamimochiBarrier.life - dt);
      if (state.kagamimochiBarrier.life <= 0) {
        state.kagamimochiBarrier.active = false;
      }
    }

    let leaderX = -Infinity;
    let activeCount = 0;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      if (r.x > leaderX) leaderX = r.x;
      if (!r.finished) activeCount++;
    }

    if (leaderX > state.trackLength - 115 && state.racersFinishedCount === 0) {
      state.slowMoFactor = 0.46;
      if (photoFinishBadge) photoFinishBadge.classList.remove('hidden');
    } else {
      state.slowMoFactor = 1.0;
      if (photoFinishBadge) photoFinishBadge.classList.add('hidden');
    }

    const effectiveDt = dt * state.slowMoFactor;

    if (
      state.dramaScheduled &&
      !state.dramaTriggered &&
      state.racersFinishedCount === 0 &&
      activeCount >= 2 &&
      leaderX >= state.trackLength - 135 &&
      leaderX < state.trackLength - 35
    ) {
      const sortedActive = racers
        .filter(r => !r.finished)
        .sort((a, b) => b.x - a.x);
      const frontRunner = sortedActive[0];
      const lastRunner = sortedActive[sortedActive.length - 1];
      const gap = frontRunner.x - lastRunner.x;

      if (gap >= 22) {
        const roll = Math.random();
        const allowHazardOnOshi = !isOshiRacer(frontRunner) || (state.streak?.current || 0) === 0;

        if (roll < 0.38 && allowHazardOnOshi) {
          state.dramaTriggered = true;

          const barrierX = Math.min(state.trackLength - 18, frontRunner.x + 14);
          state.kagamimochiBarrier = {
            active: true,
            x: barrierX,
            lane: frontRunner.lane,
            life: 2.1,
            maxLife: 2.1
          };

          frontRunner.stateEffect = 'MOCHI';
          frontRunner.effectTimer = 1.0;
          triggerRacerMotion(frontRunner, 'RECOIL', 0.8, { pullMeters: 16 });

          state.screenShake = {
            active: true,
            intensity: 16,
            remaining: 0.38,
            duration: 0.38
          };

          playSound('playTrap');
          spawnTrackFlash(barrierX, frontRunner.lane, '#ffffff', 0.5, 'MOCHI');
          spawnFloatingText(frontRunner.x, frontRunner.lane, '🍡 巨大鏡餅でボヨヨン！！', '#fde68a');
          spawnParticles(barrierX, frontRunner.lane, '#ffffff', 14);
          cutin.showMidRaceCutin(
            `<span>🍡 ゴール前に巨大鏡餅バリア！「${escapeHtml(frontRunner.name)}」がボヨヨン弾かれた！</span>`,
            'brake',
            1050
          );
          updateCommentary(
            `<span>🍡</span><span>ゴール直前に巨大鏡餅バリアが出現！「${escapeHtml(frontRunner.name)}」が弾かれて大混戦！</span>`,
            2.2
          );
          return;
        }

        if (roll < 0.66 && allowHazardOnOshi) {
          state.dramaTriggered = true;

          frontRunner.stateEffect = 'THUNDER_STUN';
          frontRunner.effectTimer = 0.72;
          triggerRacerMotion(frontRunner, 'RECOIL', 0.45, { pullMeters: 4 });

          state.screenShake = {
            active: true,
            intensity: 18,
            remaining: 0.36,
            duration: 0.36
          };

          playSound('playTrap');
          spawnTrackFlash(frontRunner.x, frontRunner.lane, '#fde047', 0.55, 'THUNDER');
          spawnFloatingText(frontRunner.x, frontRunner.lane, '⚡ ゴール直前落雷停止！！', '#fef08a');
          spawnParticles(frontRunner.x, frontRunner.lane, '#facc15', 14);
          cutin.showMidRaceCutin(
            `<span>⚡ ゴール直前で落雷直撃！「${escapeHtml(frontRunner.name)}」ビリビリ停止！！</span>`,
            'brake',
            1050
          );
          updateCommentary(
            `<span>⚡</span><span>ゴール直前で「${escapeHtml(frontRunner.name)}」に落雷！一瞬の停止で後続が一気に迫る！</span>`,
            2.2
          );
          return;
        }

        if (isOshiRacer(frontRunner)) {
          state.dramaTriggered = true;
        } else {
          state.dramaTriggered = true;

          if (roll < 0.84) {
            const nonOshiCandidates = sortedActive.filter((r, idx) => idx > 0 && !isOshiRacer(r));
            const challenger = nonOshiCandidates.length > 0
              ? nonOshiCandidates[Math.floor(Math.random() * nonOshiCandidates.length)]
              : lastRunner;

            frontRunner.stateEffect = 'BRAKE';
            frontRunner.effectTimer = 999;
            triggerRacerMotion(frontRunner, 'RECOIL', 0.75, { pullMeters: 14 });

            challenger.stateEffect = 'SUPER_SURGE';
            challenger.effectTimer = 999;
            triggerRacerMotion(challenger, 'SPIN', 1.05, { spinTurns: 2, jumpPeak: 1.35 });
            lockFirstPlaceToRacer(challenger.id);

            playSound('playTrap');
            cutin.showMidRaceCutin(
              `<span>🛑 一発逆転チャンス！先頭「${escapeHtml(frontRunner.name)}」大ブレーキ！</span>`,
              'brake',
              1100
            );
            spawnFloatingText(frontRunner.x, frontRunner.lane, '🛑 ゴール前大ブレーキ！！', '#fda4af');
            spawnParticles(frontRunner.x, frontRunner.lane, '#f43f5e', 10);
            updateCommentary(
              `<span>🛑 なんと先頭の「${escapeHtml(frontRunner.name)}」がゴール前で大ブレーキ！1位は「${escapeHtml(challenger.name)}」か！？</span>`,
              2.2
            );
            return;
          } else {
            const oshiChasing = racers.find(
              r => isOshiRacer(r) && !r.finished && r.id !== frontRunner.id
            );
            const surgeTarget = oshiChasing || lastRunner;

            surgeTarget.stateEffect = 'SUPER_SURGE';
            surgeTarget.effectTimer = 999;
            triggerRacerMotion(surgeTarget, 'SPIN', 1.1, { spinTurns: 3, jumpPeak: 1.25 });
            lockFirstPlaceToRacer(surgeTarget.id);

            playSound('playBoost');
            cutin.showMidRaceCutin(
              `<span>🔥</span><span>一発逆転！「${escapeHtml(surgeTarget.name)}」爆走ごぼう抜き！！</span>`,
              'surge',
              1100
            );
            spawnFloatingText(surgeTarget.x, surgeTarget.lane, '🔥 爆走ごぼう抜き！！', '#fde047');
            spawnParticles(surgeTarget.x, surgeTarget.lane, '#fb923c', 16);
            updateCommentary(
              `<span>🔥</span><span>「${escapeHtml(surgeTarget.name)}」が爆走ごぼう抜きで1位を奪取！！</span>`,
              2.2
            );
            return;
          }
        }
      }
    }

    const guaranteedWinner = state.guaranteedWinnerId
      ? racers.find(r => r.id === state.guaranteedWinnerId && !r.finished)
      : null;

    let maxOtherAheadX = 0;
    if (guaranteedWinner) {
      for (let i = 0; i < racers.length; i++) {
        const other = racers[i];
        if (other.id !== guaranteedWinner.id && !other.finished && other.x > maxOtherAheadX) {
          maxOtherAheadX = other.x;
        }
      }
    }

    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      if (r.finished) {
        updateRacerMotion(r, effectiveDt);
        continue;
      }

      if (r.effectTimer > 0 && r.effectTimer < 100) {
        r.effectTimer -= effectiveDt;
        if (r.effectTimer <= 0) {
          r.effectTimer = 0;
          const wasStun = r.stateEffect === 'THUNDER_STUN';
          r.stateEffect = null;
          if (wasStun) {
            triggerRacerMotion(r, 'JUMP', 0.55, { jumpPeak: 0.9 });
            spawnFloatingText(r.x, r.lane, '⚡ 復帰ダッシュ！', '#fef08a');
          }
        }
      }

      const isOshi = isOshiRacer(r);
      const rankRatio = 1 - (r.x / Math.max(1, leaderX));
      const catchupBonus = rankRatio * 21;
      const oshiBonus = isOshi ? 7.5 : 0;
      const randomSwing = (Math.random() - 0.49) * 26;

      const boostBonus = r.conditionMods?.boostBonus ?? 0;
      const boostChance = Math.max(0.05, (isOshi ? 0.37 : 0.25) + boostBonus) * effectiveDt;

      if (!r.stateEffect && r.id !== state.guaranteedWinnerId && Math.random() < boostChance) {
        const doSpin = Math.random() < 0.45;
        r.stateEffect = 'T3_BOOST';
        r.effectTimer = 1.25;
        triggerRacerMotion(r, doSpin ? 'SPIN' : 'JUMP', doSpin ? 0.85 : 0.65, {
          spinTurns: doSpin ? 1 : 0,
          jumpPeak: 1.05
        });
        playSound('playBoost');
        spawnFloatingText(r.x, r.lane, `🎍${r.skill}！`, '#fef08a');
        spawnParticles(r.x, r.lane, r.color, 10);
        updateCommentary(`<span>✨</span><span>${escapeHtml(r.name)} が「${escapeHtml(r.skill)}」を発動して急加速！</span>`);
      }

      if (typeof r.elementMatchCooldown !== 'number') {
        r.elementMatchCooldown = 2.5;
      } else if (r.elementMatchCooldown > 0) {
        r.elementMatchCooldown = Math.max(0, r.elementMatchCooldown - effectiveDt);
      }

      let elementMatchDelta = 0;
      if (r.elementMatchCooldown <= 0 && r.element) {
        let advantageTarget = null;
        let disadvantageTarget = null;

        for (let j = 0; j < racers.length; j++) {
          const other = racers[j];
          if (other.id === r.id || other.finished || !other.element) continue;
          if (Math.abs(other.x - r.x) > 28 || Math.abs((other.lane ?? 0) - (r.lane ?? 0)) > 2) continue;

          const match = getElementMatchup(r.element, other.element);
          if (match === 1 && !advantageTarget) advantageTarget = other;
          if (match === -1 && !disadvantageTarget) disadvantageTarget = other;
        }

        if (advantageTarget) {
          r.elementMatchCooldown = 5.5;
          elementMatchDelta = 11.5;
          if (!r.stateEffect && r.id !== state.guaranteedWinnerId) {
            r.stateEffect = 'T3_BOOST';
            r.effectTimer = 0.85;
          }
          triggerRacerMotion(r, 'SPIN', 0.72, { spinTurns: 1, jumpPeak: 0.95 });
          playSound('playBoost');
          spawnFloatingText(r.x, r.lane, `${r.elementIcon || '⚡'}相性◎！${r.element}→${advantageTarget.element}`, '#bbf7d0');
          spawnParticles(r.x, r.lane, r.color || '#38bdf8', 8);
          updateCommentary(
            `<span>${escapeHtml(r.elementIcon || '⚡')}</span><span>属性相性◎！「${escapeHtml(r.name)}」(${escapeHtml(r.element)}) が「${escapeHtml(advantageTarget.name)}」(${escapeHtml(advantageTarget.element)}) を圧倒して加速！</span>`,
            1.8
          );
        } else if (disadvantageTarget && r.id !== state.guaranteedWinnerId && r.stateEffect !== 'SUPER_SURGE') {
          r.elementMatchCooldown = 6.0;
          elementMatchDelta = -5.5;
          triggerRacerMotion(r, 'RECOIL', 0.45, { pullMeters: 4 });
          spawnFloatingText(r.x, r.lane, `💦相性△…(${disadvantageTarget.element}に注意)`, '#fecdd3');
        }
      }

      let currentSpeed = r.baseSpeed + catchupBonus + oshiBonus + randomSwing + elementMatchDelta;

      if (r.stateEffect === 'THUNDER_STUN') {
        currentSpeed = 0;
      } else if (r.stateEffect === 'SUPER_SURGE') {
        const aheadGap = guaranteedWinner
          ? Math.max(0, maxOtherAheadX - r.x)
          : 0;
        const surgeBoost = Math.min(6.0, 4.0 + aheadGap * 0.025);
        currentSpeed = Math.max(currentSpeed * surgeBoost, r.baseSpeed * surgeBoost);
      } else if (r.stateEffect === 'BRAKE') {
        currentSpeed = Math.max(22, currentSpeed * 0.32);
      } else if (r.stateEffect === 'T3_BOOST') {
        currentSpeed *= 1.42;
      } else if (r.stateEffect === 'FREEZE' || r.stateEffect === 'MOCHI') {
        currentSpeed *= 0.4;
      }

      if (guaranteedWinner && r.id !== guaranteedWinner.id && state.racersFinishedCount === 0) {
        currentSpeed *= 0.57;
      }

      r.speed = r.stateEffect === 'THUNDER_STUN' ? 0 : Math.max(18, currentSpeed);
      r.x += r.speed * effectiveDt;

      if (guaranteedWinner && r.id !== guaranteedWinner.id && !guaranteedWinner.finished && r.x >= state.trackLength) {
        r.x = state.trackLength - 0.01;
      }

      for (let k = 0; k < state.obstacles.length; k++) {
        const obs = state.obstacles[k];
        if (obs.lane !== r.lane) continue;
        if (!obs.triggeredBy) obs.triggeredBy = new Set();
        if (obs.triggeredBy.has(r.id) || Math.abs(r.x - obs.x) >= 14) continue;
        obs.triggeredBy.add(r.id);

        if (obs.effect === 'SHIELD') {
          if (r.stateEffect === 'FREEZE' || r.stateEffect === 'MOCHI') {
            r.stateEffect = null;
            r.effectTimer = 0;
          }
          r.shieldCharges = 1;
          triggerRacerMotion(r, 'SPIN', 0.65, { spinTurns: 1, jumpPeak: 0.8 });
          playSound('playBoost');
          spawnFloatingText(r.x, r.lane, '🧧お守りガード付与！', '#a7f3d0');
          spawnParticles(r.x, r.lane, '#34d399', 10);
          continue;
        }

        let resolvedEffect = obs.effect;
        let resolvedLabel = obs.label;

        if (obs.effect === 'RANDOM_DARUMA') {
          const hitBoost = Math.random() < 0.65;
          resolvedEffect = hitBoost ? 'T3_BOOST' : 'MOCHI';
          resolvedLabel = hitBoost
            ? '🏮だるま大当たり！急加速！'
            : '🏮だるま転がり！お餅減速…';
        }

        if (r.id === state.guaranteedWinnerId && resolvedEffect !== 'T3_BOOST') {
          spawnFloatingText(r.x, r.lane, '🛡️開運オーラで弾いた！', '#38bdf8');
          continue;
        }

        if (
          (resolvedEffect === 'FREEZE' || resolvedEffect === 'MOCHI') &&
          ((r.shieldCharges || 0) > 0 || r.stateEffect === 'T3_BOOST' || r.stateEffect === 'SUPER_SURGE')
        ) {
          if ((r.shieldCharges || 0) > 0) {
            r.shieldCharges = 0;
            spawnFloatingText(r.x, r.lane, '🧧お守りで完全ガード！', '#34d399');
          } else {
            spawnFloatingText(r.x, r.lane, '🛡️開運オーラで弾いた！', '#38bdf8');
          }
        } else {
          const hazardResist = r.conditionMods?.hazardResist ?? 0;
          const durationScale = resolvedEffect === 'T3_BOOST' ? 1.0 : Math.max(0.65, 1.0 - hazardResist);
          r.stateEffect = resolvedEffect;
          r.effectTimer = (resolvedEffect === 'T3_BOOST' ? 1.4 : 1.05) * durationScale;

          if (resolvedEffect === 'T3_BOOST') {
            triggerRacerMotion(r, 'SPIN', 0.8, {
              spinTurns: obs.effect === 'RANDOM_DARUMA' ? 2 : 1,
              jumpPeak: 1.05
            });
            playSound('playBoost');
            spawnFloatingText(r.x, r.lane, resolvedLabel, '#fde047');
            spawnParticles(r.x, r.lane, '#f59e0b', 10);
            if (obs.type === 'ZOMBIE_APPEAR') {
              updateCommentary(`<span>🦁</span><span>コースにゾンビが登場！${escapeHtml(r.name)} が猛ダッシュ！</span>`);
            }
          } else {
            triggerRacerMotion(r, 'RECOIL', 0.6, { pullMeters: 8 });
            playSound('playTrap');
            spawnFloatingText(r.x, r.lane, resolvedLabel, '#bae6fd');
            spawnParticles(r.x, r.lane, '#ffffff', 8);
          }
        }
      }

      updateRacerMotion(r, effectiveDt);

      if (r.x >= state.trackLength && !r.finished) {
        r.finished = true;
        state.racersFinishedCount++;
        r.finishRank = state.racersFinishedCount;
        if (!Array.isArray(state.finishOrder)) state.finishOrder = [];
        if (!state.finishOrder.includes(r)) {
          state.finishOrder.push(r);
        }

        if (r.finishRank === 1) {
          triggerRacerMotion(r, 'SPIN', 1.15, { spinTurns: 3, jumpPeak: 1.2 });
          playSound('playTaiko', 145, 0.4);
          spawnFloatingText(r.x, r.lane, '👑 1着ゴール！！', '#fde047');
          updateCommentary(`<span>🎉</span><span>1位は「${escapeHtml(r.name)}」！開運神社ゲートを突破！</span>`, 2.5);
        }
      }
    }

    let rawLeaderX = -Infinity;
    for (let i = 0; i < racers.length; i++) {
      if (racers[i].x > rawLeaderX) rawLeaderX = racers[i].x;
    }
    const activeLeaderX = Math.min(state.trackLength + 30, rawLeaderX);

    if (distanceDisplay) {
      distanceDisplay.textContent = `${Math.min(state.trackLength, Math.floor(activeLeaderX))} / ${state.trackLength}m`;
    }

    const viewMeters = renderer.getViewMeters();
    const targetCamX = Math.max(
      0,
      Math.min(state.trackLength - viewMeters + 85, activeLeaderX - viewMeters * 0.65)
    );
    const camLerp = 1 - Math.exp(-3.1 * dt);
    state.cameraX += (targetCamX - state.cameraX) * camLerp;

    roster.updateMinimap();

    if (racers.length > 0 && state.racersFinishedCount >= racers.length) {
      state.status = 'FINISHED';
      if (photoFinishBadge) photoFinishBadge.classList.add('hidden');
      setStatusText('全員ゴール！新春おみくじ発表！');

      const startButton = document.getElementById('btnStartRace');
      if (startButton) startButton.disabled = false;

      if (finishCallbackTimer === null) {
        finishCallbackTimer = setTimeout(() => {
          finishCallbackTimer = null;
          if (typeof onAllFinished === 'function') onAllFinished();
        }, 650);
      }
    }
  }

  return {
    resetRacePositions,
    startRaceSequence,
    updateRace
  };
}
