// cutin-controller.js
import { getEmojiImgHtml } from './ui-helpers.js';

const PRE_RACE_INSPECT_MS = 3450;
const DOT_STEP_MS = 260;
const FINAL_HOLD_BEFORE_GO_MS = 360;

export function createCutinController(state, dom, sound) {
  const {
    overlayBanner,
    overlayText,
    raceStatusLabel
  } = dom || {};

  let conditionStreamLayer = null;
  let conditionStreamTimer = null;
  let conditionStreamActive = false;

  function ensureCountdownTimers() {
    if (!Array.isArray(state.countdownTimers)) {
      state.countdownTimers = [];
    }
  }

  function clearTimer(timerName) {
    if (state[timerName]) {
      clearTimeout(state[timerName]);
      state[timerName] = null;
    }
  }

  function getStreamHost() {
    if (overlayBanner?.parentElement) return overlayBanner.parentElement;
    return document.getElementById('raceViewport') || document.body;
  }

  function ensureConditionStreamLayer() {
    const host = getStreamHost();
    if (!host) return null;

    if (conditionStreamLayer && conditionStreamLayer.isConnected && conditionStreamLayer.parentElement === host) {
      return conditionStreamLayer;
    }

    if (conditionStreamLayer) {
      conditionStreamLayer.remove();
    }

    const layer = document.createElement('div');
    layer.id = 'countdownConditionStreamLayer';
    layer.className = 'pointer-events-none absolute inset-0 overflow-hidden z-10';
    host.insertBefore(layer, overlayBanner || null);
    conditionStreamLayer = layer;
    return layer;
  }

  function pickConditionText() {
    const racers = Array.isArray(state.racers) ? state.racers : [];
    if (racers.length === 0) return '絶好調！';

    const r = racers[Math.floor(Math.random() * racers.length)];
    const pool = [
      r?.fakeConditionBadge,
      r?.fakeMotto,
      r?.name ? `${r.name} ${r.fakeConditionBadge || ''}` : ''
    ].filter(Boolean);

    return pool[Math.floor(Math.random() * pool.length)] || 'ノリノリ';
  }

  function spawnConditionStreamItem(layer) {
    if (!conditionStreamActive || !layer) return;

    const w = layer.clientWidth || 360;
    const h = layer.clientHeight || 360;

    // 角度と進行方向を一致させる（0:右, 1:左, 2:下, 3:上, 4:右下, 5:左下, 6:右上, 7:左上）
    const dir = Math.floor(Math.random() * 8);
    let angleDeg = 0;

    if (dir === 0) angleDeg = (Math.random() - 0.5) * 6;
    else if (dir === 1) angleDeg = 180 + (Math.random() - 0.5) * 6;
    else if (dir === 2) angleDeg = 90 + (Math.random() - 0.5) * 6;
    else if (dir === 3) angleDeg = -90 + (Math.random() - 0.5) * 6;
    else if (dir === 4) angleDeg = 26 + (Math.random() - 0.5) * 10;
    else if (dir === 5) angleDeg = 154 + (Math.random() - 0.5) * 10;
    else if (dir === 6) angleDeg = -26 + (Math.random() - 0.5) * 10;
    else angleDeg = -154 + (Math.random() - 0.5) * 10;

    const rad = (angleDeg * Math.PI) / 180;
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);

    const diagonal = Math.hypot(w, h);
    const travel = diagonal + 280;
    const anchorX = Math.random() * w;
    const anchorY = Math.random() * h;

    const startX = anchorX - dirX * (travel * 0.5);
    const startY = anchorY - dirY * (travel * 0.5);
    const endX = anchorX + dirX * (travel * 0.5);
    const endY = anchorY + dirY * (travel * 0.5);

    // 逆向きの文字が上下逆さまになりすぎないよう、表示上の傾きは読みやすい範囲に抑える
    const displayAngleDeg =
      angleDeg > 90 ? angleDeg - 180 :
      angleDeg < -90 ? angleDeg + 180 :
      angleDeg;

    const el = document.createElement('div');
    const peakOpacity = 0.28 + Math.random() * 0.34;
    const fontSize = 16 + Math.floor(Math.random() * 13);
    el.textContent = pickConditionText();
    el.style.position = 'absolute';
    el.style.left = '0';
    el.style.top = '0';
    el.style.whiteSpace = 'nowrap';
    el.style.fontWeight = '900';
    el.style.fontSize = `${fontSize}px`;
    el.style.letterSpacing = '0.07em';
    el.style.color = Math.random() < 0.5 ? '#fef08a' : '#ffffff';
    el.style.textShadow = '0 2px 8px rgba(44, 24, 16, 0.82)';
    el.style.opacity = '0.05';
    el.style.willChange = 'transform, opacity';

    layer.appendChild(el);

    const durationMs = 1450 + Math.floor(Math.random() * 1000);

    if (typeof el.animate === 'function') {
      const anim = el.animate(
        [
          {
            transform: `translate3d(${startX}px, ${startY}px, 0) rotate(${displayAngleDeg}deg)`,
            opacity: 0.05
          },
          {
            transform: `translate3d(${(startX + endX) * 0.5}px, ${(startY + endY) * 0.5}px, 0) rotate(${displayAngleDeg}deg)`,
            opacity: peakOpacity
          },
          {
            transform: `translate3d(${endX}px, ${endY}px, 0) rotate(${displayAngleDeg}deg)`,
            opacity: 0
          }
        ],
        {
          duration: durationMs,
          easing: 'linear',
          fill: 'forwards'
        }
      );
      anim.onfinish = () => el.remove();
      anim.oncancel = () => el.remove();
    } else {
      el.style.transform = `translate3d(${startX}px, ${startY}px, 0) rotate(${displayAngleDeg}deg)`;
      setTimeout(() => el.remove(), durationMs);
    }
  }

  function startConditionStream() {
    stopConditionStream();
    conditionStreamActive = true;
    const layer = ensureConditionStreamLayer();
    if (!layer) return;

    for (let i = 0; i < 6; i++) {
      spawnConditionStreamItem(layer);
    }

    conditionStreamTimer = setInterval(() => {
      if (!conditionStreamActive || state.status !== 'COUNTDOWN') {
        stopConditionStream();
        return;
      }
      const burst = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < burst; i++) {
        spawnConditionStreamItem(layer);
      }
    }, 190);
  }

  function stopConditionStream() {
    conditionStreamActive = false;
    if (conditionStreamTimer !== null) {
      clearInterval(conditionStreamTimer);
      conditionStreamTimer = null;
    }
    if (conditionStreamLayer) {
      conditionStreamLayer.getAnimations?.().forEach(anim => anim.cancel());
      conditionStreamLayer.replaceChildren();
    }
  }

  function resetPreRaceInspect() {
    state.preRaceInspect = {
      active: false,
      elapsed: 0,
      duration: PRE_RACE_INSPECT_MS / 1000,
      zoom: 1.0,
      focusLaneRatio: 0.5,
      anchorMeterX: 16
    };
  }

  function triggerScreenShake(intensity = 28, duration = 0.62) {
    state.screenShake = {
      active: true,
      intensity,
      remaining: duration,
      duration
    };
  }

  function resetOverlayClasses() {
    if (!overlayText) return;

    overlayText.classList.remove(
      'mid-cutin-in',
      'mid-cutin-out',
      'don-impact',
      'scale-110',
      'bg-purple-950/95',
      'border-orange-400',
      'bg-rose-900/95',
      'border-amber-400'
    );
  }

  function clearAllBannersAndTimers() {
    clearTimer('cutinTimer');
    clearTimer('hideBannerTimer');
    stopConditionStream();

    ensureCountdownTimers();

    state.countdownTimers.forEach(id => {
      clearTimeout(id);
    });

    state.countdownTimers = [];
    state.midCutinPaused = false;
    state.screenShake = {
      active: false,
      intensity: 0,
      remaining: 0,
      duration: 0
    };
    resetPreRaceInspect();

    if (overlayBanner) {
      overlayBanner.classList.add('hidden');
    }

    resetOverlayClasses();
  }

  function showBanner(htmlText, theme = 'default', autoHideMs = 0, options = {}) {
    clearTimer('cutinTimer');
    clearTimer('hideBannerTimer');

    state.midCutinPaused = false;

    if (!overlayBanner || !overlayText) return;

    overlayBanner.classList.remove('hidden');
    overlayText.innerHTML = String(htmlText ?? '');

    resetOverlayClasses();

    if (options.impact) {
      void overlayText.offsetWidth;
      overlayText.classList.add('don-impact');
    } else {
      overlayText.classList.add('scale-110');
    }

    if (theme === 'brake') {
      overlayText.classList.add(
        'bg-purple-950/95',
        'border-orange-400'
      );
    } else {
      overlayText.classList.add(
        'bg-rose-900/95',
        'border-amber-400'
      );
    }

    const hideTime = Number(autoHideMs);

    if (Number.isFinite(hideTime) && hideTime > 0) {
      state.cutinTimer = setTimeout(() => {
        if (overlayBanner) {
          overlayBanner.classList.add('hidden');
        }

        if (overlayText) {
          overlayText.classList.remove('scale-110', 'don-impact');
        }

        state.cutinTimer = null;
      }, hideTime);
    }
  }

  function showMidRaceCutin(htmlText, theme = 'brake', holdMs = 1100) {
    clearTimer('cutinTimer');
    clearTimer('hideBannerTimer');

    if (!overlayBanner || !overlayText) {
      state.midCutinPaused = false;
      return;
    }

    state.midCutinPaused = true;

    overlayBanner.classList.remove('hidden');
    overlayText.innerHTML = String(htmlText ?? '');

    resetOverlayClasses();

    if (theme === 'brake') {
      overlayText.classList.add(
        'bg-purple-950/95',
        'border-orange-400'
      );
    } else {
      overlayText.classList.add(
        'bg-rose-900/95',
        'border-amber-400'
      );
    }

    void overlayText.offsetWidth;

    overlayText.classList.add('mid-cutin-in');

    const duration = Number(holdMs);
    const safeHoldMs = Number.isFinite(duration)
      ? Math.max(0, duration)
      : 1100;

    state.cutinTimer = setTimeout(() => {
      state.cutinTimer = null;

      overlayText.classList.remove('mid-cutin-in');
      overlayText.classList.add('mid-cutin-out');

      state.hideBannerTimer = setTimeout(() => {
        overlayBanner.classList.add('hidden');
        overlayText.classList.remove('mid-cutin-out');

        state.midCutinPaused = false;
        state.hideBannerTimer = null;
      }, 280);

    }, safeHoldMs);
  }

  function playTaikoSafely(pitch, duration) {
    if (!sound || typeof sound.playTaiko !== 'function') {
      return;
    }

    try {
      sound.playTaiko(pitch, duration);
    } catch (error) {
      console.warn('カウントダウン音の再生に失敗しました:', error);
    }
  }

  function playDonImpactSafely() {
    if (!sound) return;

    try {
      if (typeof sound.playYoiDon === 'function') {
        sound.playYoiDon();
        return;
      }
      if (typeof sound.playDonImpact === 'function') {
        sound.playDonImpact();
      }
      if (typeof sound.playTaiko === 'function') {
        sound.playTaiko(82, 0.58);
        setTimeout(() => {
          if (state.status === 'RACING') {
            sound.playTaiko(64, 0.45);
          }
        }, 70);
      }
    } catch (error) {
      console.warn('ドン！効果音の再生に失敗しました:', error);
    }
  }

  function scheduleCountdownStep(delayMs, fn) {
    const timerId = setTimeout(() => {
      state.countdownTimers = state.countdownTimers.filter(id => id !== timerId);
      if (state.status !== 'COUNTDOWN') return;
      fn();
    }, delayMs);
    state.countdownTimers.push(timerId);
  }

  function startCountdown(onBeforeStart) {
    if (state.status === 'COUNTDOWN' || state.status === 'RACING') {
      return;
    }

    if (typeof onBeforeStart === 'function') {
      onBeforeStart();
    }

    state.status = 'COUNTDOWN';
    state.cameraX = 0;
    state.preRaceInspect = {
      active: true,
      elapsed: 0,
      duration: PRE_RACE_INSPECT_MS / 1000,
      zoom: 1.0,
      focusLaneRatio: 0.5,
      anchorMeterX: 16
    };

    ensureCountdownTimers();

    const startButton = document.getElementById('btnStartRace');
    const resultButton = document.getElementById('btnShowLastResult');

    if (startButton) {
      startButton.disabled = true;
    }

    if (resultButton) {
      resultButton.classList.add('hidden');
    }

    playTaikoSafely(156, 0.18);

    if (raceStatusLabel) {
      raceStatusLabel.innerHTML =
        `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-5 h-5')}<span>スタート位置につきました…！</span>`;
    }

    startConditionStream();

    showBanner(
      `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-11 h-11 sm:w-12 sm:h-12')}<span>よーい…</span>`,
      'default',
      0
    );

    const dotSteps = [
      { delay: PRE_RACE_INSPECT_MS, dots: '・', pitch: 122, playSound: true },
      { delay: PRE_RACE_INSPECT_MS + DOT_STEP_MS, dots: '・・', pitch: 112, playSound: true },
      { delay: PRE_RACE_INSPECT_MS + DOT_STEP_MS * 2, dots: '・・・', pitch: 102, playSound: true },
      { delay: PRE_RACE_INSPECT_MS + DOT_STEP_MS * 3, dots: '・・・', pitch: 92, playSound: false }
    ];

    dotSteps.forEach((step, idx) => {
      scheduleCountdownStep(step.delay, () => {
        if (idx === 0) {
          resetPreRaceInspect();
          if (raceStatusLabel) {
            raceStatusLabel.innerHTML =
              `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-5 h-5')}<span>息を合わせて…！</span>`;
          }
        }
        if (step.playSound) {
          playTaikoSafely(step.pitch, 0.16);
        }
        showBanner(
          `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-11 h-11 sm:w-12 sm:h-12')}<span>${step.dots}</span>`,
          'default',
          0
        );
      });
    });

    const goDelay = PRE_RACE_INSPECT_MS + DOT_STEP_MS * 3 + FINAL_HOLD_BEFORE_GO_MS;
    scheduleCountdownStep(goDelay, () => {
      stopConditionStream();
      state.status = 'RACING';
      triggerScreenShake(28, 0.62);
      playDonImpactSafely();

      if (raceStatusLabel) {
        raceStatusLabel.innerHTML =
          `${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-5 h-5')}<span>新春モンサバ大レース激走中！</span>`;
      }

      showBanner(
        `${getEmojiImgHtml('emoji_taiko.webp', '🥁', 'w-12 h-12 sm:w-14 sm:h-14')}<span>ドン！！</span>`,
        'default',
        800,
        { impact: true }
      );
    });
  }

  return {
    clearAllBannersAndTimers,
    showBanner,
    showMidRaceCutin,
    startCountdown
  };
}
