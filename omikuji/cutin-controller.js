// cutin-controller.js
import { getEmojiImgHtml } from './ui-helpers.js';

const PRE_RACE_INSPECT_MS = 3450;
const PAUSE_BEFORE_GO_MS = 420;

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

  function triggerScreenShake(intensity = 14, duration = 0.42) {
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
      if (typeof sound.playDonImpact === 'function') {
        sound.playDonImpact();
      } else if (typeof sound.playTaiko === 'function') {
        sound.playTaiko(95, 0.45);
      }
    } catch (error) {
      console.warn('ドン！効果音の再生に失敗しました:', error);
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

    const inspectTimerId = setTimeout(() => {
      state.countdownTimers = state.countdownTimers.filter(
        id => id !== inspectTimerId
      );

      if (state.status !== 'COUNTDOWN') {
        return;
      }

      // ズームアウト完了後、ほんの少し間（溜め）を作る
      resetPreRaceInspect();
      playTaikoSafely(115, 0.14);

      if (raceStatusLabel) {
        raceStatusLabel.innerHTML =
          `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-5 h-5')}<span>息を合わせて…！</span>`;
      }

      showBanner(
        `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-11 h-11 sm:w-12 sm:h-12')}<span>……！</span>`,
        'default',
        0
      );

      const goTimerId = setTimeout(() => {
        state.countdownTimers = state.countdownTimers.filter(
          id => id !== goTimerId
        );

        if (state.status !== 'COUNTDOWN') {
          return;
        }

        state.status = 'RACING';
        triggerScreenShake(15, 0.45);
        playDonImpactSafely();

        if (raceStatusLabel) {
          raceStatusLabel.innerHTML =
            `${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-5 h-5')}<span>新春モンサバ大レース激走中！</span>`;
        }

        showBanner(
          `${getEmojiImgHtml('emoji_taiko.webp', '🥁', 'w-12 h-12 sm:w-14 sm:h-14')}<span>ドン！！</span>`,
          'default',
          750,
          { impact: true }
        );
      }, PAUSE_BEFORE_GO_MS);

      state.countdownTimers.push(goTimerId);
    }, PRE_RACE_INSPECT_MS);

    state.countdownTimers.push(inspectTimerId);
  }

  return {
    clearAllBannersAndTimers,
    showBanner,
    showMidRaceCutin,
    startCountdown
  };
}
