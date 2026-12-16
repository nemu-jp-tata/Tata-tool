import { getEmojiImgHtml } from './ui-helpers.js';

export function createRaceEngine(state, dom, renderer, cutin, roster, sound, onAllFinished) {
  const { raceStatusLabel, raceCommentary, distanceDisplay, photoFinishBadge } = dom;

  function updateCommentary(htmlText, cooldownSec = 1.4) {
    if (state.commentaryCooldown > 0) return;
    raceCommentary.innerHTML = htmlText;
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
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: meterX,
        lane: lane,
        vx: (Math.random() - 0.5) * 35,
        life: 0.45 + Math.random() * 0.35,
        color: color,
        size: 4 + Math.random() * 4
      });
    }
  }

  function spawnFloatingText(meterX, lane, text, color) {
    const originScreenX = renderer.meterToScreenX(meterX) + 18;
    state.floatingTexts.push({
      x: meterX,
      anchorScreenX: originScreenX,
      lane: lane,
      text: text,
      color: color,
      life: 1.65,
      maxLife: 1.65,
      offsetY: -10
    });
  }

  function resetRacePositions() {
    cutin.clearAllBannersAndTimers();
    state.status = 'IDLE';
    state.cameraX = 0;
    state.racersFinishedCount = 0;
    state.finishOrder = [];
    state.particles = [];
    state.floatingTexts = [];
    state.slowMoFactor = 1.0;
    state.commentaryCooldown = 0;
    state.dramaTriggered = false;
    state.guaranteedWinnerId = null;

    state.racers.forEach((r, idx) => {
      r.x = 10;
      r.lane = idx;
      r.speed = 0;
      r.baseSpeed = 76 + Math.random() * 10;
      r.stateEffect = null;
      r.effectTimer = 0;
      r.finished = false;
      r.finishRank = null;
    });

    state.obstacles.forEach(o => o.triggeredBy.clear());

    photoFinishBadge.classList.add('hidden');
    raceStatusLabel.innerHTML = `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-6 h-6 sm:w-7 sm:h-7')}<span>新春出走スタンバイOK！</span>`;
    raceCommentary.innerHTML = `${getEmojiImgHtml('emoji_torii.webp', '⛩️', 'w-6 h-6 sm:w-7 sm:h-7')}<span>初日の出の開運神社ゲートを目指してタタたちが大激走！</span>`;
    distanceDisplay.textContent = `0 / ${state.trackLength}m`;
    document.getElementById('btnStartRace').disabled = false;
    roster.updateMinimap();
    roster.syncRacerDomPositions();
  }

  function startRaceSequence() {
    cutin.startCountdown(() => {
      roster.generateTrackObjects();
      resetRacePositions();
    });
  }

  function updateRace(dt) {
    const { viewWidth: w, viewHeight: h } = dom.getView();

    state.sakuraPetals.forEach(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += 2.2 * dt;
      if (p.y > h) {
        p.y = -10;
        p.x = Math.random() * w;
      }
      if (p.x < -10) p.x = w + 10;
    });

    if (state.status !== 'RACING') return;
    if (state.midCutinPaused) return;

    if (state.commentaryCooldown > 0) {
      state.commentaryCooldown = Math.max(0, state.commentaryCooldown - dt);
    }

    const activeRacers = state.racers.filter(r => !r.finished);
    const leaderX = Math.max(...state.racers.map(r => r.x));
    if (leaderX > state.trackLength - 65 && state.racersFinishedCount === 0) {
      state.slowMoFactor = 0.45;
      photoFinishBadge.classList.remove('hidden');
    } else {
      state.slowMoFactor = 1.0;
      photoFinishBadge.classList.add('hidden');
    }

    const effectiveDt = dt * state.slowMoFactor;

    if (!state.dramaTriggered && state.racersFinishedCount === 0 && activeRacers.length >= 2 && leaderX >= 780 && leaderX < state.trackLength - 20) {
      const sortedActive = [...activeRacers].sort((a, b) => b.x - a.x);
      const frontRunner = sortedActive[0];
      const lastRunner = sortedActive[sortedActive.length - 1];
      const gap = frontRunner.x - lastRunner.x;

      if (gap >= 35) {
        const roll = Math.random();
        if (roll < 0.022) {
          const challenger = sortedActive.length >= 3
            ? sortedActive[1 + Math.floor(Math.random() * (sortedActive.length - 1))]
            : lastRunner;
          state.dramaTriggered = true;
          frontRunner.stateEffect = 'BRAKE';
          frontRunner.effectTimer = 999;
          challenger.stateEffect = 'SUPER_SURGE';
          challenger.effectTimer = 999;
          lockFirstPlaceToRacer(challenger.id);
          sound.playTrap();
          cutin.showMidRaceCutin(`<span>🛑 一発逆転チャンス！先頭「${frontRunner.name}」大ブレーキ！</span>`, 'brake', 1100);
          spawnFloatingText(frontRunner.x, frontRunner.lane, '🛑 ゴール前大ブレーキ！！', '#fda4af');
          spawnParticles(frontRunner.x, frontRunner.lane, '#f43f5e', 10);
          updateCommentary(`<span>🛑 なんと先頭の「${frontRunner.name}」がゴール前で大ブレーキ！1位は「${challenger.name}」か！？</span>`, 2.2);
          return;
        } else if (roll >= 0.022 && roll < 0.044) {
          state.dramaTriggered = true;
          lastRunner.stateEffect = 'SUPER_SURGE';
          lastRunner.effectTimer = 999;
          lockFirstPlaceToRacer(lastRunner.id);
          sound.playBoost();
          cutin.showMidRaceCutin(`${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-7 h-7')}<span>一発逆転！最後尾「${lastRunner.name}」爆走ごぼう抜き！！</span>`, 'surge', 1100);
          spawnFloatingText(lastRunner.x, lastRunner.lane, '🔥 最後尾から爆走ごぼう抜き！！', '#fde047');
          spawnParticles(lastRunner.x, lastRunner.lane, '#fb923c', 16);
          updateCommentary(`${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-5 h-5')}<span>最後尾の「${lastRunner.name}」が爆走ごぼう抜きで1位を奪取！！</span>`, 2.2);
          return;
        }
      }
    }

    const guaranteedWinner = state.guaranteedWinnerId
      ? state.racers.find(r => r.id === state.guaranteedWinnerId && !r.finished)
      : null;

    state.racers.forEach(r => {
      if (r.finished) {
        r.x += 16 * effectiveDt;
        return;
      }

      if (r.effectTimer > 0 && r.effectTimer < 100) {
        r.effectTimer -= effectiveDt;
        if (r.effectTimer <= 0) r.stateEffect = null;
      }

      const isOshi = r.id === state.selectedOshiId && state.ruleMode === 'oshi';
      const rankRatio = 1 - (r.x / Math.max(1, leaderX));
      const catchupBonus = rankRatio * 15;
      const oshiBonus = isOshi ? 4.5 : 0;
      const randomSwing = (Math.random() - 0.49) * 28;

      const boostChance = (isOshi ? 0.34 : 0.25) * effectiveDt;
      if (!r.stateEffect && r.id !== state.guaranteedWinnerId && Math.random() < boostChance) {
        r.stateEffect = 'T3_BOOST';
        r.effectTimer = 1.25;
        sound.playBoost();
        spawnFloatingText(r.x, r.lane, `🎍${r.skill}！`, '#fef08a');
        spawnParticles(r.x, r.lane, r.color, 10);
        updateCommentary(`${getEmojiImgHtml('emoji_sparkles.webp', '✨', 'w-5 h-5')}<span>${r.name} が「${r.skill}」を発動して急加速！</span>`);
      }

      let currentSpeed = r.baseSpeed + catchupBonus + oshiBonus + randomSwing;
      if (r.stateEffect === 'SUPER_SURGE') {
        const aheadGap = guaranteedWinner
          ? Math.max(0, Math.max(...state.racers.filter(other => other.id !== r.id && !other.finished).map(other => other.x), 0) - r.x)
          : 0;
        const surgeBoost = aheadGap > 0 ? Math.min(2.2, 1.55 + aheadGap * 0.015) : 1.5;
        currentSpeed = Math.max(currentSpeed * surgeBoost, r.baseSpeed * surgeBoost);
      } else if (r.stateEffect === 'BRAKE') {
        currentSpeed = Math.max(22, currentSpeed * 0.32);
      } else if (r.stateEffect === 'T3_BOOST') {
        currentSpeed *= 1.42;
      } else if (r.stateEffect === 'FREEZE' || r.stateEffect === 'MOCHI') {
        currentSpeed *= 0.4;
      }

      if (guaranteedWinner && r.id !== guaranteedWinner.id && state.racersFinishedCount === 0) {
        currentSpeed *= 0.62;
      }

      r.speed = Math.max(18, currentSpeed);
      r.x += r.speed * effectiveDt;

      state.obstacles.forEach(obs => {
        if (obs.lane === r.lane && !obs.triggeredBy.has(r.id) && Math.abs(r.x - obs.x) < 14) {
          obs.triggeredBy.add(r.id);
          if (r.id === state.guaranteedWinnerId && obs.effect !== 'T3_BOOST') {
            spawnFloatingText(r.x, r.lane, '🛡️開運オーラで弾いた！', '#38bdf8');
            return;
          }
          if ((obs.effect === 'FREEZE' || obs.effect === 'MOCHI') && (r.stateEffect === 'T3_BOOST' || r.stateEffect === 'SUPER_SURGE')) {
            spawnFloatingText(r.x, r.lane, '🛡️開運オーラで弾いた！', '#38bdf8');
          } else {
            r.stateEffect = obs.effect;
            r.effectTimer = obs.effect === 'T3_BOOST' ? 1.4 : 1.05;
            if (obs.effect === 'T3_BOOST') {
              sound.playBoost();
              spawnFloatingText(r.x, r.lane, obs.label, '#fde047');
              spawnParticles(r.x, r.lane, '#f59e0b', 10);
              if (obs.type === 'ZOMBIE_APPEAR') {
                updateCommentary(`${getEmojiImgHtml('emoji_lion.webp', '🦁', 'w-6 h-6')}<span>コースにゾンビが登場！${r.name} が猛ダッシュ！</span>`);
              }
            } else {
              sound.playTrap();
              spawnFloatingText(r.x, r.lane, obs.label, '#bae6fd');
              spawnParticles(r.x, r.lane, '#ffffff', 8);
            }
          }
        }
      });

      if (r.x >= state.trackLength) {
        r.finished = true;
        state.racersFinishedCount++;
        r.finishRank = state.racersFinishedCount;
        state.finishOrder.push(r);

        if (r.finishRank === 1) {
          sound.playTaiko(145, 0.4);
          spawnFloatingText(r.x, r.lane, '👑 1着ゴール！！', '#fde047');
          updateCommentary(`${getEmojiImgHtml('emoji_party.webp', '🎉', 'w-5 h-5')}<span>1位は「${r.name}」！開運神社ゲートを突破！</span>`, 2.5);
        }
      }
    });

    const activeLeaderX = Math.min(state.trackLength + 30, Math.max(...state.racers.map(r => r.x)));
    distanceDisplay.textContent = `${Math.min(state.trackLength, Math.floor(activeLeaderX))} / ${state.trackLength}m`;

    const viewMeters = renderer.getViewMeters();
    const targetCamX = Math.max(0, Math.min(state.trackLength - viewMeters + 85, activeLeaderX - viewMeters * 0.65));
    state.cameraX += (targetCamX - state.cameraX) * 3.1 * dt;

    roster.updateMinimap();

    if (state.racersFinishedCount >= state.racers.length) {
      state.status = 'FINISHED';
      photoFinishBadge.classList.add('hidden');
      raceStatusLabel.textContent = '全員ゴール！新春おみくじ発表！';
      document.getElementById('btnStartRace').disabled = false;

      setTimeout(() => {
        onAllFinished();
      }, 650);
    }
  }

  return {
    resetRacePositions,
    startRaceSequence,
    updateRace
  };
}
