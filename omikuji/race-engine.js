// race-engine.js

const ELEMENT_ADVANTAGE = Object.freeze({
  水: '炎',
  炎: '草',
  草: '岩',
  岩: '雷',
  雷: '水'
});

// 確認用（本番で10%にする場合は 0.10 に変更）
const PHOTO_FINISH_DUEL_CHANCE = 0.85;
const PHOTO_FINISH_DUEL_DURATION = 5.2;

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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

    state.racers.forEach(other => {
      if (other.id !== winnerId && !other.finished) {
        other.stateEffect = null;
        other.effectTimer = 0;
      }
    });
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

  function resetPhotoFinishDuelState() {
    state.photoFinishDuelScheduled = Math.random() < PHOTO_FINISH_DUEL_CHANCE;
    state.photoFinishDuel = {
      phase: 'IDLE',
      active: false,
      elapsed: 0,
      duration: PHOTO_FINISH_DUEL_DURATION,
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

    state.slowMoFactor = 1.0;
    state.commentaryCooldown = 0;

    const dramaChancePerRace = 0.12;
    state.dramaScheduled = Math.random() < dramaChancePerRace;
    state.dramaTriggered = false;
    state.guaranteedWinnerId = null;

    resetPhotoFinishDuelState();

    state.racers.forEach((r, idx) => {
      const speedFactor = r.conditionMods?.speedFactor ?? 1.0;

      r.x = 10;
      r.lane = idx;
      r.speed = 0;
      r.baseSpeed = (76 + Math.random() * 10) * speedFactor;

      r.stateEffect = null;
      r.effectTimer = 0;
      r.elementMatchCooldown = 2.2 + Math.random() * 1.8;

      r.finished = false;
      r.finishRank = null;
    });

    state.obstacles.forEach(o => {
      if (o.triggeredBy instanceof Set) {
        o.triggeredBy.clear();
      } else {
        o.triggeredBy = new Set();
      }
    });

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

  function pickDuelContenders(activeRacers) {
    const sorted = [...activeRacers].sort((a, b) => b.x - a.x);
    if (sorted.length < 2) return [];

    const oshi = sorted.find(r => isOshiRacer(r));
    if (oshi) {
      const others = sorted
        .filter(r => r.id !== oshi.id)
        .sort((a, b) => Math.abs(a.x - oshi.x) - Math.abs(b.x - oshi.x));
      if (others[0]) {
        return [oshi, others[0]];
      }
    }

    return sorted.slice(0, 2);
  }

  function updatePhotoFinishDuel(dt, activeRacers, leaderX) {
    const duel = state.photoFinishDuel;
    if (!duel) return false;

    if (duel.phase === 'IDLE') {
      if (
        !state.photoFinishDuelScheduled ||
        state.racersFinishedCount > 0 ||
        activeRacers.length < 2 ||
        leaderX < state.trackLength - 135 ||
        leaderX >= state.trackLength - 35
      ) {
        return false;
      }

      const contenders = pickDuelContenders(activeRacers);
      if (contenders.length < 2) return false;

      const oshiContender = contenders.find(r => isOshiRacer(r));
      const winner =
        state.guaranteedWinnerId
          ? contenders.find(r => r.id === state.guaranteedWinnerId) || contenders[0]
          : (oshiContender && Math.random() < 0.65
            ? oshiContender
            : contenders[Math.floor(Math.random() * contenders.length)]);

      const baseX = Math.min(state.trackLength - 58, Math.max(state.trackLength - 115, leaderX));
      // 距離差によるネタバレを防ぐため2体を横並びへスナップ
      contenders.forEach(r => {
        r.x = baseX;
      });

      const laneCount = Math.max(1, state.racers.length);
      const avgLane = contenders.reduce((sum, r) => sum + (Number(r.lane) || 0), 0) / contenders.length;

      duel.phase = 'ACTIVE';
      duel.active = true;
      duel.elapsed = 0;
      duel.winnerId = winner.id;
      duel.contenderIds = contenders.map(r => r.id);
      duel.startMeterX = baseX;
      duel.anchorMeterX = baseX;
      duel.focusLaneRatio = Math.min(0.88, Math.max(0.12, (avgLane + 0.5) / laneCount));
      duel.zoom = 1.0;
      duel.clashTick = 0;
      duel.offsets = {};

      lockFirstPlaceToRacer(winner.id);
      playSound('playBoost');
      setStatusText(`🔥 2体デッドヒート突入！「${contenders[0].name}」vs「${contenders[1].name}」！`);
      updateCommentary('<span>🔥</span><span>他キャラ一時停止！残り距離から一騎打ちデッドヒート！！</span>', 5.5);
    }

    if (duel.phase !== 'ACTIVE') return false;

    duel.elapsed += dt;
    const progress = Math.min(1, duel.elapsed / duel.duration);

    const contenders = state.racers.filter(r => duel.contenderIds.includes(r.id));
    if (contenders.length < 2) {
      duel.phase = 'DONE';
      duel.active = false;
      return false;
    }

    const goalApproachX = state.trackLength - 3.2;
    const offsets = {};

    // フェーズ1 (0.00〜0.16): ズームイン開始
    // フェーズ2 (0.16〜0.58): 2体が少しずつ前進しながら逆位相で競り合い
    // フェーズ3 (0.58〜0.82): ゴール手前ギリギリでスロー＆溜め
    // フェーズ4 (0.82〜1.00): 勝者が先に抜け出しゴール
    let currentBaseX = duel.startMeterX;

    if (progress < 0.16) {
      const p = easeInOutCubic(progress / 0.16);
      currentBaseX = duel.startMeterX + (goalApproachX - 18 - duel.startMeterX) * p * 0.25;
      duel.zoom = 1.0 + p * 0.52;
    } else if (progress < 0.58) {
      const p = (progress - 0.16) / 0.42;
      currentBaseX = duel.startMeterX + (goalApproachX - duel.startMeterX) * (0.25 + p * 0.72);
      duel.zoom = 1.52 + Math.sin(p * Math.PI) * 0.08;
    } else if (progress < 0.82) {
      const p = (progress - 0.58) / 0.24;
      currentBaseX = goalApproachX - 0.8 + p * 0.8;
      duel.zoom = 1.60;
    } else {
      const p = easeInOutCubic((progress - 0.82) / 0.18);
      currentBaseX = goalApproachX + p * 6.0;
      duel.zoom = 1.60 - p * 0.60;
    }

    const tickInterval = progress < 0.58 ? 0.28 : 0.17;
    const nextTick = Math.floor(duel.elapsed / tickInterval);
    if (progress < 0.84 && nextTick > duel.clashTick) {
      duel.clashTick = nextTick;
      playSound('playTaiko', progress < 0.58 ? 185 : 230 + (nextTick % 2) * 35, 0.08);
    }

    contenders.forEach((r, idx) => {
      const sign = idx === 0 ? 1 : -1;
      if (progress < 0.58) {
        const duelWave = Math.sin(duel.elapsed * 9.5 + idx * Math.PI);
        r.x = Math.min(state.trackLength - 1.2, currentBaseX + duelWave * 2.2);
        offsets[r.id] = { dx: duelWave * 10, dy: sign * 1.5 };
      } else if (progress < 0.82) {
        // ゴール手前の見守り溜め（鼻先を交互に出し合う）
        const holdWave = Math.sin(duel.elapsed * 16 + idx * Math.PI);
        r.x = Math.min(state.trackLength - 0.4, goalApproachX + holdWave * 0.7);
        offsets[r.id] = { dx: holdWave * 9, dy: 0 };
      } else {
        const settle = easeInOutCubic((progress - 0.82) / 0.18);
        if (r.id === duel.winnerId) {
          r.x = state.trackLength + settle * 7.5;
          offsets[r.id] = { dx: settle * 24, dy: 0 };
        } else {
          r.x = Math.min(state.trackLength - 0.6, goalApproachX - settle * 4.5);
          offsets[r.id] = { dx: -settle * 12, dy: 0 };
        }
      }
    });

    duel.offsets = offsets;
    duel.anchorMeterX = Math.min(state.trackLength - 2, currentBaseX);

    const laneCount = Math.max(1, state.racers.length);
    const avgLane = contenders.reduce((sum, r) => sum + (Number(r.lane) || 0), 0) / contenders.length;
    duel.focusLaneRatio = Math.min(0.88, Math.max(0.12, (avgLane + 0.5) / laneCount));

    // 2体の並走に合わせてカメラも追従
    const viewMeters = renderer.getViewMeters();
    const targetCamX = Math.max(
      0,
      Math.min(state.trackLength - viewMeters + 85, duel.anchorMeterX - viewMeters * 0.56)
    );
    state.cameraX += (targetCamX - state.cameraX) * Math.min(1, 8.0 * dt);

    if (progress >= 1) {
      duel.phase = 'DONE';
      duel.active = false;
      duel.zoom = 1.0;
      duel.offsets = {};
      duel.focusScreenX = null;
      duel.focusScreenY = null;

      const winner = state.racers.find(r => r.id === duel.winnerId);
      if (winner && !winner.finished) {
        winner.x = state.trackLength + 1;
        winner.finished = true;
        state.racersFinishedCount++;
        winner.finishRank = state.racersFinishedCount;
        state.finishOrder.push(winner);

        playSound('playTaiko', 145, 0.4);
        spawnFloatingText(winner.x, winner.lane, '👑 1着ゴール！！', '#fde047');
        setStatusText('⚡ デッドヒート決着！他キャラのレース再開！');
        updateCommentary(`<span>🎉</span><span>一騎打ちを制したのは「${escapeHtml(winner.name)}」！</span>`, 2.5);
      }
    }

    return true;
  }

  function updateRace(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;

    const { viewWidth: w, viewHeight: h } = dom.getView();

    if (Array.isArray(state.sakuraPetals)) {
      state.sakuraPetals.forEach(p => {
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
      });
    }

    if (state.status === 'COUNTDOWN' && state.preRaceInspect?.active) {
      const insp = state.preRaceInspect;
      insp.elapsed = Math.min(insp.duration, insp.elapsed + dt);
      const t = insp.elapsed / Math.max(0.01, insp.duration);

      // 1. ゆっくり寄る（中央のままズームイン）
      // 2. 下へ動く
      // 3. 上へ動く
      // 4. ゆっくり引く（中央へ戻しつつズームアウト）
      if (t < 0.28) {
        const p = easeInOutCubic(t / 0.28);
        insp.zoom = 1.0 + p * 0.55;
        insp.focusLaneRatio = 0.50;
      } else if (t < 0.52) {
        const p = easeInOutCubic((t - 0.28) / 0.24);
        insp.zoom = 1.55;
        insp.focusLaneRatio = 0.50 + p * 0.34;
      } else if (t < 0.76) {
        const p = easeInOutCubic((t - 0.52) / 0.24);
        insp.zoom = 1.55;
        insp.focusLaneRatio = 0.84 - p * 0.68;
      } else {
        const p = easeInOutCubic((t - 0.76) / 0.24);
        insp.zoom = 1.55 - p * 0.55;
        insp.focusLaneRatio = 0.16 + p * 0.34;
      }
      return;
    }

    if (state.status !== 'RACING') return;
    if (state.midCutinPaused) return;
    if (!Array.isArray(state.racers) || state.racers.length === 0) return;

    if (state.commentaryCooldown > 0) {
      state.commentaryCooldown = Math.max(0, state.commentaryCooldown - dt);
    }

    const activeRacers = state.racers.filter(r => !r.finished);
    const leaderX = Math.max(...state.racers.map(r => r.x));

    if (leaderX > state.trackLength - 65 && state.racersFinishedCount === 0) {
      state.slowMoFactor = 0.45;
      if (photoFinishBadge) photoFinishBadge.classList.remove('hidden');
    } else {
      state.slowMoFactor = 1.0;
      if (photoFinishBadge) photoFinishBadge.classList.add('hidden');
    }

    const effectiveDt = dt * state.slowMoFactor;

    if (updatePhotoFinishDuel(dt, activeRacers, leaderX)) {
      roster.updateMinimap();
      roster.syncRacerDomPositions();
      return;
    }

    if (
      state.dramaScheduled &&
      !state.dramaTriggered &&
      state.racersFinishedCount === 0 &&
      activeRacers.length >= 2 &&
      leaderX >= 780 &&
      leaderX < state.trackLength - 20
    ) {
      const sortedActive = [...activeRacers].sort((a, b) => b.x - a.x);
      const frontRunner = sortedActive[0];
      const lastRunner = sortedActive[sortedActive.length - 1];
      const gap = frontRunner.x - lastRunner.x;

      if (gap >= 35) {
        if (isOshiRacer(frontRunner)) {
          state.dramaTriggered = true;
        } else {
          state.dramaTriggered = true;

          if (Math.random() < 0.35) {
            const nonOshiCandidates = sortedActive.filter((r, idx) => idx > 0 && !isOshiRacer(r));
            const challenger = nonOshiCandidates.length > 0
              ? nonOshiCandidates[Math.floor(Math.random() * nonOshiCandidates.length)]
              : lastRunner;

            frontRunner.stateEffect = 'BRAKE';
            frontRunner.effectTimer = 999;
            challenger.stateEffect = 'SUPER_SURGE';
            challenger.effectTimer = 999;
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
            const oshiChasing = state.racers.find(
              r => isOshiRacer(r) && !r.finished && r.id !== frontRunner.id
            );
            const surgeTarget = oshiChasing || lastRunner;

            surgeTarget.stateEffect = 'SUPER_SURGE';
            surgeTarget.effectTimer = 999;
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
      ? state.racers.find(r => r.id === state.guaranteedWinnerId && !r.finished)
      : null;

    state.racers.forEach(r => {
      if (r.finished) return;

      if (r.effectTimer > 0 && r.effectTimer < 100) {
        r.effectTimer -= effectiveDt;
        if (r.effectTimer <= 0) {
          r.effectTimer = 0;
          r.stateEffect = null;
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
        r.stateEffect = 'T3_BOOST';
        r.effectTimer = 1.25;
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
        const nearbyRivals = state.racers.filter(other => {
          if (other.id === r.id || other.finished || !other.element) return false;
          return Math.abs(other.x - r.x) <= 28 && Math.abs((other.lane ?? 0) - (r.lane ?? 0)) <= 2;
        });

        let advantageTarget = null;
        let disadvantageTarget = null;
        for (const rival of nearbyRivals) {
          const match = getElementMatchup(r.element, rival.element);
          if (match === 1 && !advantageTarget) advantageTarget = rival;
          if (match === -1 && !disadvantageTarget) disadvantageTarget = rival;
        }

        if (advantageTarget) {
          r.elementMatchCooldown = 5.5;
          elementMatchDelta = 11.5;
          if (!r.stateEffect && r.id !== state.guaranteedWinnerId) {
            r.stateEffect = 'T3_BOOST';
            r.effectTimer = 0.85;
          }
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
          spawnFloatingText(r.x, r.lane, `💦相性△…(${disadvantageTarget.element}に注意)`, '#fecdd3');
        }
      }

      let currentSpeed = r.baseSpeed + catchupBonus + oshiBonus + randomSwing + elementMatchDelta;

      if (r.stateEffect === 'SUPER_SURGE') {
        const otherRacers = state.racers.filter(other => other.id !== r.id && !other.finished);
        const aheadGap = guaranteedWinner
          ? Math.max(0, Math.max(...otherRacers.map(other => other.x), 0) - r.x)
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

      r.speed = Math.max(18, currentSpeed);
      r.x += r.speed * effectiveDt;

      if (guaranteedWinner && r.id !== guaranteedWinner.id && !guaranteedWinner.finished && r.x >= state.trackLength) {
        r.x = state.trackLength - 0.01;
      }

      state.obstacles.forEach(obs => {
        if (!obs.triggeredBy) obs.triggeredBy = new Set();
        if (obs.lane !== r.lane || obs.triggeredBy.has(r.id) || Math.abs(r.x - obs.x) >= 14) return;
        obs.triggeredBy.add(r.id);

        if (r.id === state.guaranteedWinnerId && obs.effect !== 'T3_BOOST') {
          spawnFloatingText(r.x, r.lane, '🛡️開運オーラで弾いた！', '#38bdf8');
          return;
        }

        if (
          (obs.effect === 'FREEZE' || obs.effect === 'MOCHI') &&
          (r.stateEffect === 'T3_BOOST' || r.stateEffect === 'SUPER_SURGE')
        ) {
          spawnFloatingText(r.x, r.lane, '🛡️開運オーラで弾いた！', '#38bdf8');
        } else {
          const hazardResist = r.conditionMods?.hazardResist ?? 0;
          const durationScale = obs.effect === 'T3_BOOST' ? 1.0 : Math.max(0.65, 1.0 - hazardResist);
          r.stateEffect = obs.effect;
          r.effectTimer = (obs.effect === 'T3_BOOST' ? 1.4 : 1.05) * durationScale;

          if (obs.effect === 'T3_BOOST') {
            playSound('playBoost');
            spawnFloatingText(r.x, r.lane, obs.label, '#fde047');
            spawnParticles(r.x, r.lane, '#f59e0b', 10);
            if (obs.type === 'ZOMBIE_APPEAR') {
              updateCommentary(`<span>🦁</span><span>コースにゾンビが登場！${escapeHtml(r.name)} が猛ダッシュ！</span>`);
            }
          } else {
            playSound('playTrap');
            spawnFloatingText(r.x, r.lane, obs.label, '#bae6fd');
            spawnParticles(r.x, r.lane, '#ffffff', 8);
          }
        }
      });

      if (r.x >= state.trackLength) {
        r.finished = true;
        state.racersFinishedCount++;
        r.finishRank = state.racersFinishedCount;
        state.finishOrder.push(r);

        if (r.finishRank === 1) {
          playSound('playTaiko', 145, 0.4);
          spawnFloatingText(r.x, r.lane, '👑 1着ゴール！！', '#fde047');
          updateCommentary(`<span>🎉</span><span>1位は「${escapeHtml(r.name)}」！開運神社ゲートを突破！</span>`, 2.5);
        }
      }
    });

    const activeLeaderX = Math.min(
      state.trackLength + 30,
      Math.max(...state.racers.map(r => r.x))
    );

    if (distanceDisplay) {
      distanceDisplay.textContent = `${Math.min(state.trackLength, Math.floor(activeLeaderX))} / ${state.trackLength}m`;
    }

    const viewMeters = renderer.getViewMeters();
    const targetCamX = Math.max(
      0,
      Math.min(state.trackLength - viewMeters + 85, activeLeaderX - viewMeters * 0.65)
    );
    state.cameraX += (targetCamX - state.cameraX) * 3.1 * dt;

    roster.updateMinimap();

    if (state.racers.length > 0 && state.racersFinishedCount >= state.racers.length) {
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
