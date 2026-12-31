// race-engine.js
const ELEMENT_ADVANTAGE = Object.freeze({
  水: '炎',
  炎: '草',
  草: '岩',
  岩: '雷',
  雷: '水'
});

const EFFECT_SPEED_MULTIPLIER = Object.freeze({
  T3_BOOST: 1.42,
  PACK_BURST: 1.46,
  SHINY_AURA: 1.52,
  PANIC_DASH: 1.64,
  COIN_SHOWER: 1.48,
  ROYAL_SURGE: 1.68,
  HAGOITA_SMASH: 1.72,
  KOMA_DRIFT: 1.56,
  NEKO_FEVER: 1.58,
  KITE_GALE: 1.62,
  ENERGY_OVERDRIVE: 1.82,
  FREEZE: 0.4,
  MOCHI: 0.4,
  BANANA_SLIP: 0.28,
  PITFALL_DROP: 0.0
});

const NEGATIVE_EFFECTS = new Set([
  'FREEZE',
  'MOCHI',
  'BANANA_SLIP',
  'PITFALL_DROP',
  'BRAKE',
  'THUNDER_STUN'
]);

const BOOST_LIKE_EFFECTS = new Set([
  'T3_BOOST',
  'SUPER_SURGE',
  'PACK_BURST',
  'SHINY_AURA',
  'PANIC_DASH',
  'COIN_SHOWER',
  'ROYAL_SURGE',
  'HAGOITA_SMASH',
  'KOMA_DRIFT',
  'NEKO_FEVER',
  'KITE_GALE',
  'ENERGY_OVERDRIVE'
]);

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
  let pinballStopTimer = null;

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
    if (!racer) return;
    if (racer.finished && !options.allowFinished) return;
    racer.motionType = type;
    racer.motionTimer = duration;
    racer.motionDuration = duration;
    racer.spinTurns = options.spinTurns ?? 1;
    racer.jumpPeak = options.jumpPeak ?? 1.0;

    if (type === 'RECOIL' || type === 'SPIN') {
      const pullMeters = options.pullMeters ?? 0;
      if (pullMeters > 0) {
        racer.recoilRemaining = Math.max(racer.recoilRemaining || 0, pullMeters);
      }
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

  function startLightRingCelebration(r) {
    if (!Array.isArray(state.finishRings)) {
      state.finishRings = [];
    }
    const orbCount = Math.random() < 0.5 ? 6 : 8;
    const duration = 1.45;

    r.finishMotion = 'light_ring';
    r.lightRingProgress = 0;
    r.lightRingDuration = duration;

    state.finishRings.push({
      x: r.x,
      lane: r.lane,
      life: duration,
      maxLife: duration,
      orbCount,
      startRadius: 24,
      travelDistance: 135,
      color: r.color || '#fef08a',
      angleOffset: Math.random() * Math.PI * 2
    });

    playSound('playBoost');
    playSound('playRockmanBurst');
    spawnParticles(r.x, r.lane, r.color || '#fef08a', 14);
  }

  function triggerBurstImpact(r) {
    if (!r || r.burstTriggered) return;
    r.burstTriggered = true;

    if (!Array.isArray(state.finishRings)) {
      state.finishRings = [];
    }

    const pickedAngle = r.burstAngle ?? -Math.PI * 0.36;
    const ringDuration = 1.15;
    const impactX = r.x + Math.cos(pickedAngle) * 18;

    state.finishRings.push({
      kind: 'burst',
      x: impactX,
      lane: r.lane,
      life: ringDuration,
      maxLife: ringDuration,
      orbCount: 10,
      startRadius: 18,
      travelDistance: 210,
      angle: pickedAngle,
      color: r.color || '#fde047',
      angleOffset: Math.random() * Math.PI * 2
    });

    state.screenShake = {
      active: true,
      intensity: 26,
      remaining: 0.44,
      duration: 0.44
    };

    playSound('playBurstDokan');
    playSound('playRockmanBurst');
    spawnTrackFlash(impactX, r.lane, 'rgba(253, 224, 71, 0.72)', 0.55, 'BURST');
    spawnParticles(impactX, r.lane, r.color || '#fde047', 24);
  }

  function startBurstCelebration(r) {
    const angleCandidates = [
      -Math.PI * 0.24,
      -Math.PI * 0.36,
      -Math.PI * 0.50,
      -Math.PI * 0.68
    ];
    const pickedAngle = angleCandidates[Math.floor(Math.random() * angleCandidates.length)];

    r.finishMotion = 'burst';
    r.burstProgress = 0;
    r.burstDuration = 0.92;
    r.burstAngle = pickedAngle;
    r.burstTriggered = false;

    playSound('playBoost');
  }

  function startPinballCelebration(r, w, h) {
    const layout = renderer.getTrackLayout?.();
    const laneCount = Math.max(1, state.racers.length);
    const laneHeight = layout ? layout.laneHeight : (h - 120) / laneCount;
    const trackTop = layout ? layout.trackTop : 80;
    const startX = Math.max(60, Math.min(w - 60, renderer.meterToScreenX(r.x) + 18));
    const startY = trackTop + ((r.lane ?? 0) + 0.5) * laneHeight;

    const speed = 360 + Math.random() * 190;
    const angle = (Math.PI * 0.65) + Math.random() * (Math.PI * 0.7);

    r.finishMotion = 'pinball';
    r.pinballActive = true;
    r.pinballX = startX;
    r.pinballY = startY;
    r.pinballVx = Math.cos(angle) * speed * (Math.random() < 0.7 ? -1 : 1);
    r.pinballVy = Math.sin(angle) * speed * (Math.random() < 0.5 ? -1 : 1);
    if (Math.abs(r.pinballVx) < 160) r.pinballVx = r.pinballVx < 0 ? -240 : 240;
    if (Math.abs(r.pinballVy) < 140) r.pinballVy = r.pinballVy < 0 ? -210 : 210;
    r.pinballAngle = 0;
    r.pinballSpinSpeed = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 8);
    r.pinballBounces = 0;
  }

  function stopAllPinballCelebrations() {
    if (pinballStopTimer !== null) {
      clearTimeout(pinballStopTimer);
      pinballStopTimer = null;
    }
    if (!Array.isArray(state.racers)) return;
    for (let i = 0; i < state.racers.length; i++) {
      const r = state.racers[i];
      r.pinballActive = false;
      r.pinballVx = 0;
      r.pinballVy = 0;
      r.pinballAngle = 0;
      r.pinballSpinSpeed = 0;
    }
    roster.syncRacerDomPositions();
  }

  function updatePinball(r, dt, w, h) {
    if (!r.pinballActive || w <= 0 || h <= 0) return;

    const margin = 32;
    const minX = margin;
    const maxX = Math.max(minX + 10, w - margin);
    const minY = margin + 12;
    const maxY = Math.max(minY + 10, h - margin);

    r.pinballX += r.pinballVx * dt;
    r.pinballY += r.pinballVy * dt;
    r.pinballAngle += r.pinballSpinSpeed * dt;

    let bounced = false;
    if (r.pinballX <= minX) {
      r.pinballX = minX;
      r.pinballVx = Math.abs(r.pinballVx);
      bounced = true;
    } else if (r.pinballX >= maxX) {
      r.pinballX = maxX;
      r.pinballVx = -Math.abs(r.pinballVx);
      bounced = true;
    }

    if (r.pinballY <= minY) {
      r.pinballY = minY;
      r.pinballVy = Math.abs(r.pinballVy);
      bounced = true;
    } else if (r.pinballY >= maxY) {
      r.pinballY = maxY;
      r.pinballVy = -Math.abs(r.pinballVy);
      bounced = true;
    }

    if (bounced) {
      r.pinballBounces = (r.pinballBounces || 0) + 1;
      r.pinballSpinSpeed = -r.pinballSpinSpeed * (0.94 + Math.random() * 0.14);
      if (r.pinballBounces <= 14) {
        playSound('playPinballBounce', r.pinballBounces);
        spawnParticles(r.x, r.lane, r.color || '#facc15', 5);
      }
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

  function resolveObstacleFestivalEffect(r, obs) {
    const hazardResist = r.conditionMods?.hazardResist ?? 0;
    const resistScale = Math.max(0.65, 1.0 - hazardResist);

    switch (obs.effect) {
      case 'PACK_BURST':
        return {
          effect: 'PACK_BURST',
          duration: 1.35,
          label: '🧧 お年玉パック炸裂！＋加速！',
          color: '#fde047',
          particleColor: '#f43f5e',
          flashColor: 'rgba(251, 113, 133, 0.48)',
          motion: 'JUMP',
          motionOpts: { jumpPeak: 1.2 },
          sound: 'playItemPickup',
          commentary: `<span>🧧</span><span>${escapeHtml(r.name)} がお年玉パックを爆開！大歓声で加速！</span>`
        };

      case 'SHINY_AURA':
        r.shieldCharges = Math.max(r.shieldCharges || 0, 1);
        return {
          effect: 'SHINY_AURA',
          duration: 1.6,
          label: '🍊 ピカピカ覚醒＋ガード！',
          color: '#fef08a',
          particleColor: '#fb923c',
          flashColor: 'rgba(250, 204, 21, 0.52)',
          motion: 'SPIN',
          motionOpts: { spinTurns: 1, jumpPeak: 1.05 },
          sound: 'playItemPickup',
          commentary: `<span>🍊</span><span>${escapeHtml(r.name)} がピカピカの実で覚醒＆お守りオーラ！</span>`
        };

      case 'PANIC_DASH':
        return {
          effect: 'PANIC_DASH',
          duration: 1.5,
          label: '🦁 ゾンビ襲来！パニック爆走！',
          color: '#f5d0fe',
          particleColor: '#a855f7',
          flashColor: 'rgba(168, 85, 247, 0.45)',
          motion: 'SPIN',
          motionOpts: { spinTurns: 2, jumpPeak: 1.15 },
          sound: 'playItemPickup',
          commentary: `<span>🦁</span><span>コースにゾンビ出現！${escapeHtml(r.name)} が悲鳴の猛ダッシュ！</span>`
        };

      case 'COIN_SHOWER':
        return {
          effect: 'COIN_SHOWER',
          duration: 1.4,
          label: '🪙 黄金コインシャワー！',
          color: '#fde047',
          particleColor: '#facc15',
          flashColor: 'rgba(250, 204, 21, 0.5)',
          motion: 'JUMP',
          motionOpts: { jumpPeak: 1.1 },
          sound: 'playCoinShower',
          commentary: `<span>🪙</span><span>チャリンチャリン！${escapeHtml(r.name)} に黄金コインの雨！</span>`
        };

      case 'ROYAL_SURGE':
        return {
          effect: 'ROYAL_SURGE',
          duration: 1.55,
          label: '👑 王冠フィーバー突撃！',
          color: '#fef08a',
          particleColor: '#f59e0b',
          flashColor: 'rgba(245, 158, 11, 0.55)',
          motion: 'SPIN',
          motionOpts: { spinTurns: 2, jumpPeak: 1.3 },
          sound: 'playItemPickup',
          commentary: `<span>👑</span><span>王冠のオーラが炸裂！${escapeHtml(r.name)} がお祭り先頭へ！</span>`
        };

      case 'HAGOITA_SMASH':
        return {
          effect: 'HAGOITA_SMASH',
          duration: 1.35,
          label: '🏓 羽子板スマッシュ大跳躍！',
          color: '#fbcfe8',
          particleColor: '#ec4899',
          flashColor: 'rgba(236, 72, 153, 0.48)',
          motion: 'JUMP',
          motionOpts: { jumpPeak: 1.75 },
          sound: 'playHagoita',
          commentary: `<span>🏓</span><span>カーンッ！羽子板スマッシュで${escapeHtml(r.name)} が空を飛ぶ！</span>`
        };

      case 'KOMA_DRIFT':
        return {
          effect: 'KOMA_DRIFT',
          duration: 1.45,
          label: '🌀 コマ独楽ドリフト加速！',
          color: '#99f6e4',
          particleColor: '#14b8a6',
          flashColor: 'rgba(20, 184, 166, 0.48)',
          motion: 'SPIN',
          motionOpts: { spinTurns: 3, jumpPeak: 0.9 },
          sound: 'playItemPickup',
          commentary: `<span>🌀</span><span>${escapeHtml(r.name)} がコマ回転ドリフトでレーンを切り裂く！</span>`
        };

      case 'NEKO_FEVER':
        return {
          effect: 'NEKO_FEVER',
          duration: 1.5,
          label: '🐱 招き猫フィーバー招来！',
          color: '#fef9c3',
          particleColor: '#fb7185',
          flashColor: 'rgba(251, 113, 133, 0.45)',
          motion: 'JUMP',
          motionOpts: { jumpPeak: 1.25 },
          sound: 'playItemPickup',
          commentary: `<span>🐱</span><span>福よ来い！招き猫フィーバーで${escapeHtml(r.name)} が急上昇！</span>`
        };

      case 'KITE_GALE':
        return {
          effect: 'KITE_GALE',
          duration: 1.45,
          label: '🪁 たこ揚げ突風ライド！',
          color: '#bae6fd',
          particleColor: '#38bdf8',
          flashColor: 'rgba(56, 189, 248, 0.48)',
          motion: 'JUMP',
          motionOpts: { jumpPeak: 1.5 },
          sound: 'playItemPickup',
          commentary: `<span>🪁</span><span>春一番ならぬ初夢突風！${escapeHtml(r.name)} がカイト加速！</span>`
        };

      case 'ENERGY_OVERDRIVE':
        return {
          effect: 'ENERGY_OVERDRIVE',
          duration: 1.75,
          label: '🥫 エナドリ限界突破！！',
          color: '#bbf7d0',
          particleColor: '#22c55e',
          flashColor: 'rgba(34, 197, 94, 0.52)',
          motion: 'SPIN',
          motionOpts: { spinTurns: 2, jumpPeak: 1.2 },
          sound: 'playItemPickup',
          commentary: `<span>🥫</span><span>翼を授かった！？${escapeHtml(r.name)} がエナドリ超加速！</span>`
        };

      case 'DARUMA_LOT': {
        const hitBoost = Math.random() < 0.65;
        if (hitBoost) {
          return {
            effect: 'T3_BOOST',
            duration: 1.4,
            label: '🏮 だるま大当たり！開運加速！',
            color: '#fde047',
            particleColor: '#f59e0b',
            flashColor: 'rgba(250, 204, 21, 0.5)',
            motion: 'SPIN',
            motionOpts: { spinTurns: 2, jumpPeak: 1.15 },
            sound: 'playItemPickup',
            commentary: `<span>🏮</span><span>だるま抽選で大当たり！${escapeHtml(r.name)} が一気に前へ！</span>`
          };
        }
        return {
          effect: 'MOCHI',
          duration: 1.05 * resistScale,
          label: '🏮 だるまコロコロ減速…',
          color: '#fda4af',
          particleColor: '#fb7185',
          flashColor: 'rgba(251, 113, 133, 0.42)',
          motion: 'RECOIL',
          motionOpts: { pullMeters: 7 },
          sound: 'playTrap',
          commentary: `<span>🏮</span><span>だるまがゴロン！${escapeHtml(r.name)} が足を取られた！</span>`
        };
      }

      case 'BANANA_SLIP':
        return {
          effect: 'BANANA_SLIP',
          duration: 1.0 * resistScale,
          label: '🍌 バナナでクルッとスピン！',
          color: '#fef08a',
          particleColor: '#facc15',
          flashColor: 'rgba(250, 204, 21, 0.42)',
          motion: 'SPIN',
          motionOpts: { spinTurns: 2, jumpPeak: 0.75, pullMeters: 11 },
          sound: 'playTrap',
          commentary: `<span>🍌</span><span>すってんコロリン！${escapeHtml(r.name)} がバナナでスピン後退！</span>`
        };

      case 'PITFALL_DROP':
        return {
          effect: 'PITFALL_DROP',
          duration: 0.72 * resistScale,
          label: '🕳️ 落とし穴ズボッ！停止！',
          color: '#cbd5e1',
          particleColor: '#64748b',
          flashColor: 'rgba(71, 85, 105, 0.55)',
          motion: 'RECOIL',
          motionOpts: { pullMeters: 5 },
          sound: 'playTrap',
          commentary: `<span>🕳️</span><span>${escapeHtml(r.name)} が落とし穴にズボッ！すぐ這い上がれ！</span>`
        };

      case 'MOCHI':
        return {
          effect: 'MOCHI',
          duration: 1.1 * resistScale,
          label: '🍡 のび〜るお餅トラップ！',
          color: '#fbcfe8',
          particleColor: '#ffffff',
          flashColor: 'rgba(255, 255, 255, 0.48)',
          motion: 'RECOIL',
          motionOpts: { pullMeters: 8 },
          sound: 'playTrap'
        };

      case 'FREEZE':
      default:
        return {
          effect: 'FREEZE',
          duration: 1.05 * resistScale,
          label: '❄️ 初雪ひんやり減速！',
          color: '#bae6fd',
          particleColor: '#e0f2fe',
          flashColor: 'rgba(125, 211, 252, 0.45)',
          motion: 'RECOIL',
          motionOpts: { pullMeters: 6 },
          sound: 'playTrap'
        };
    }
  }

  function resetRacePositions() {
    if (finishCallbackTimer !== null) {
      clearTimeout(finishCallbackTimer);
      finishCallbackTimer = null;
    }
    if (pinballStopTimer !== null) {
      clearTimeout(pinballStopTimer);
      pinballStopTimer = null;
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
    state.finishRings = [];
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

      r.finishMotion = null;
      r.lightRingProgress = 0;
      r.lightRingDuration = 1.45;
      r.burstProgress = 0;
      r.burstDuration = 0.92;
      r.burstAngle = -Math.PI * 0.24;
      r.burstTriggered = false;

      r.pinballActive = false;
      r.pinballX = 0;
      r.pinballY = 0;
      r.pinballVx = 0;
      r.pinballVy = 0;
      r.pinballAngle = 0;
      r.pinballSpinSpeed = 0;
      r.pinballBounces = 0;

      r.finished = false;
      r.finishRank = null;
    }

    if (!Array.isArray(state.obstacles) || state.obstacles.length === 0) {
      roster.generateTrackObjects();
    } else {
      for (let i = 0; i < state.obstacles.length; i++) {
        const o = state.obstacles[i];
        if (o.triggeredBy instanceof Set) {
          o.triggeredBy.clear();
        } else {
          o.triggeredBy = new Set();
        }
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
      resetRacePositions();
    });
  }

  function updateFinishedRacerEffects(r, dt, w, h) {
    if (r.pinballActive) {
      updatePinball(r, dt, w, h);
      return true;
    }
    if (r.finishMotion === 'burst' && (r.burstProgress || 0) < 1) {
      const dur = Math.max(0.1, r.burstDuration || 0.92);
      const nextProgress = Math.min(1, (r.burstProgress || 0) + dt / dur);
      r.burstProgress = nextProgress;
      if (nextProgress >= 0.52 && !r.burstTriggered) {
        triggerBurstImpact(r);
      }
      return true;
    }
    if (r.finishMotion === 'light_ring' && (r.lightRingProgress || 0) < 1) {
      const dur = Math.max(0.1, r.lightRingDuration || 1.45);
      r.lightRingProgress = Math.min(1, (r.lightRingProgress || 0) + dt / dur);
      return true;
    }
    if (r.motionTimer > 0) {
      updateRacerMotion(r, dt);
      return true;
    }
    return false;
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

    if (state.status === 'FINISHED') {
      let anyUpdated = false;
      for (let i = 0; i < racersLength(state.racers); i++) {
        if (updateFinishedRacerEffects(state.racers[i], dt, w, h)) {
          anyUpdated = true;
        }
      }
      if (anyUpdated) {
        roster.syncRacerDomPositions();
      }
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
        updateFinishedRacerEffects(r, dt, w, h);
        continue;
      }

      if (r.effectTimer > 0 && r.effectTimer < 100) {
        r.effectTimer -= effectiveDt;
        if (r.effectTimer <= 0) {
          r.effectTimer = 0;
          const wasStun = r.stateEffect === 'THUNDER_STUN' || r.stateEffect === 'PITFALL_DROP';
          r.stateEffect = null;
          if (wasStun) {
            triggerRacerMotion(r, 'JUMP', 0.55, { jumpPeak: 0.95 });
            spawnFloatingText(r.x, r.lane, '🎉 復帰ダッシュ！', '#fef08a');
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

      if (r.stateEffect === 'THUNDER_STUN' || r.stateEffect === 'PITFALL_DROP') {
        currentSpeed = 0;
      } else if (r.stateEffect === 'SUPER_SURGE') {
        const aheadGap = guaranteedWinner
          ? Math.max(0, maxOtherAheadX - r.x)
          : 0;
        const surgeBoost = Math.min(6.0, 4.0 + aheadGap * 0.025);
        currentSpeed = Math.max(currentSpeed * surgeBoost, r.baseSpeed * surgeBoost);
      } else if (r.stateEffect === 'BRAKE') {
        currentSpeed = Math.max(22, currentSpeed * 0.32);
      } else if (r.stateEffect && EFFECT_SPEED_MULTIPLIER[r.stateEffect] !== undefined) {
        currentSpeed *= EFFECT_SPEED_MULTIPLIER[r.stateEffect];
      }

      if (guaranteedWinner && r.id !== guaranteedWinner.id && state.racersFinishedCount === 0) {
        currentSpeed *= 0.57;
      }

      const isStopped = r.stateEffect === 'THUNDER_STUN' || r.stateEffect === 'PITFALL_DROP';
      r.speed = isStopped ? 0 : Math.max(18, currentSpeed);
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
          if (NEGATIVE_EFFECTS.has(r.stateEffect)) {
            r.stateEffect = null;
            r.effectTimer = 0;
          }
          r.shieldCharges = 1;
          triggerRacerMotion(r, 'SPIN', 0.65, { spinTurns: 1, jumpPeak: 0.85 });
          playSound('playItemPickup');
          spawnTrackFlash(obs.x, r.lane, 'rgba(52, 211, 153, 0.45)', 0.45, 'SHIELD');
          spawnFloatingText(r.x, r.lane, '🧧 お守りガード付与！', '#a7f3d0');
          spawnParticles(r.x, r.lane, '#34d399', 10);
          continue;
        }

        const spec = resolveObstacleFestivalEffect(r, obs);
        const isNegative = NEGATIVE_EFFECTS.has(spec.effect);

        if (r.id === state.guaranteedWinnerId && isNegative) {
          spawnFloatingText(r.x, r.lane, '🛡️ 開運オーラで弾いた！', '#38bdf8');
          continue;
        }

        if (
          isNegative &&
          ((r.shieldCharges || 0) > 0 || BOOST_LIKE_EFFECTS.has(r.stateEffect))
        ) {
          if ((r.shieldCharges || 0) > 0) {
            r.shieldCharges = 0;
            spawnFloatingText(r.x, r.lane, '🧧 お守りで完全ガード！', '#34d399');
          } else {
            spawnFloatingText(r.x, r.lane, '🛡️ 開運オーラで弾いた！', '#38bdf8');
          }
          continue;
        }

        r.stateEffect = spec.effect;
        r.effectTimer = spec.duration;

        if (spec.motion) {
          triggerRacerMotion(r, spec.motion, isNegative ? 0.62 : 0.86, spec.motionOpts || {});
        }
        playSound(spec.sound || (isNegative ? 'playTrap' : 'playItemPickup'));
        spawnTrackFlash(obs.x, r.lane, spec.flashColor || '#fef08a', 0.48, spec.effect);
        spawnFloatingText(r.x, r.lane, spec.label, spec.color || '#fde047');
        spawnParticles(r.x, r.lane, spec.particleColor || '#f59e0b', isNegative ? 9 : 14);
        if (spec.commentary) {
          updateCommentary(spec.commentary, 1.6);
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
          triggerRacerMotion(r, 'SPIN', 1.15, { spinTurns: 3, jumpPeak: 1.2, allowFinished: true });
          playSound('playTaiko', 145, 0.4);
          spawnFloatingText(r.x, r.lane, '👑 1着ゴール！！', '#fde047');
          updateCommentary(`<span>🎉</span><span>1位は「${escapeHtml(r.name)}」！開運神社ゲートを突破！</span>`, 2.5);
        }

        const motionRoll = Math.random();
        if (motionRoll < 0.25) {
          startPinballCelebration(r, w, h);
          spawnFloatingText(r.x, r.lane, '🎱 喜びのピンボール暴走！！', '#fde047');
          updateCommentary(`<span>🎱</span><span>ゴールした「${escapeHtml(r.name)}」が嬉しすぎてピンボールみたいに跳ね回っている！！</span>`, 2.6);
        } else if (motionRoll < 0.50) {
          r.finishMotion = 'spin';
          triggerRacerMotion(r, 'SPIN', 1.4, { spinTurns: 7, jumpPeak: 0.35, allowFinished: true });
          playSound('playBoost');
          spawnFloatingText(r.x, r.lane, '🌀 超高速コマ回り！！', '#99f6e4');
          updateCommentary(`<span>🌀</span><span>ゴールした「${escapeHtml(r.name)}」がその場で超高速回転！！</span>`, 2.4);
        } else if (motionRoll < 0.75) {
          startLightRingCelebration(r);
          spawnFloatingText(r.x, r.lane, '✨ 光の輪になって昇華！！', '#fef08a');
          updateCommentary(`<span>✨</span><span>ゴールした「${escapeHtml(r.name)}」が光の輪になって消滅した！！</span>`, 2.4);
        } else {
          startBurstCelebration(r);
          spawnFloatingText(r.x, r.lane, '💥 バースト吹っ飛び！！', '#fde047');
          updateCommentary(`<span>💥</span><span>ゴールした「${escapeHtml(r.name)}」がバースト光柱とともに画面外へ吹っ飛んだ！！</span>`, 2.5);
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

          if (pinballStopTimer !== null) clearTimeout(pinballStopTimer);
          pinballStopTimer = setTimeout(() => {
            pinballStopTimer = null;
            stopAllPinballCelebrations();
          }, 1150);
        }, 2400);
      }
    }
  }

  function racersLength(arr) {
    return Array.isArray(arr) ? arr.length : 0;
  }

  return {
    resetRacePositions,
    startRaceSequence,
    updateRace,
    stopAllPinballCelebrations
  };
}
