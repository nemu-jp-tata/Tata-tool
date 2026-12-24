// cutin-controller.js
import { getEmojiImgHtml } from './ui-helpers.js';

const PRE_RACE_INSPECT_MS = 3200;

export function createCutinController(state, dom, sound) {
  const {
    overlayBanner,
    overlayText,
    raceStatusLabel
  } = dom || {};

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

  function resetOverlayClasses() {
    if (!overlayText) return;

    overlayText.classList.remove(
      'mid-cutin-in',
      'mid-cutin-out',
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

    ensureCountdownTimers();

    state.countdownTimers.forEach(id => {
      clearTimeout(id);
    });

    state.countdownTimers = [];
    state.midCutinPaused = false;
    resetPreRaceInspect();

    if (overlayBanner) {
      overlayBanner.classList.add('hidden');
    }

    resetOverlayClasses();
  }

  function showBanner(htmlText, theme = 'default', autoHideMs = 0) {
    clearTimer('cutinTimer');
    clearTimer('hideBannerTimer');

    state.midCutinPaused = false;

    if (!overlayBanner || !overlayText) return;

    overlayBanner.classList.remove('hidden');
    overlayText.innerHTML = String(htmlText ?? '');

    resetOverlayClasses();
    overlayText.classList.add('scale-110');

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
          overlayText.classList.remove('scale-110');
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
      zoom: 1.65,
      focusLaneRatio: 0.12,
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

    playTaikoSafely(140, 0.25);

    if (raceStatusLabel) {
      raceStatusLabel.innerHTML =
        `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-5 h-5')}<span>スタート位置につきました…！</span>`;
    }

    showBanner(
      `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-11 h-11 sm:w-12 sm:h-12')}<span>よーい…</span>`,
      'default',
      0
    );

    let timerId = null;

    timerId = setTimeout(() => {
      state.countdownTimers = state.countdownTimers.filter(
        id => id !== timerId
      );

      if (state.status !== 'COUNTDOWN') {
        return;
      }

      resetPreRaceInspect();
      state.status = 'RACING';

      playTaikoSafely(95, 0.45);

      if (raceStatusLabel) {
        raceStatusLabel.innerHTML =
          `${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-5 h-5')}<span>新春モンサバ大レース激走中！</span>`;
      }

      showBanner(
        `${getEmojiImgHtml('emoji_taiko.webp', '🥁', 'w-12 h-12 sm:w-14 sm:h-14')}<span>ドン！！一斉スタート！！</span>`,
        'default',
        700
      );

    }, PRE_RACE_INSPECT_MS);

    state.countdownTimers.push(timerId);
  }

  return {
    clearAllBannersAndTimers,
    showBanner,
    showMidRaceCutin,
    startCountdown
  };
}
