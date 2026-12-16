import { getEmojiImgHtml } from './ui-helpers.js';

export function createCutinController(state, dom, sound) {
  const { overlayBanner, overlayText, raceStatusLabel } = dom;

  function clearAllBannersAndTimers() {
    if (state.cutinTimer) {
      clearTimeout(state.cutinTimer);
      state.cutinTimer = null;
    }
    if (state.hideBannerTimer) {
      clearTimeout(state.hideBannerTimer);
      state.hideBannerTimer = null;
    }
    if (state.countdownTimers && state.countdownTimers.length > 0) {
      state.countdownTimers.forEach(id => clearTimeout(id));
      state.countdownTimers = [];
    }
    state.midCutinPaused = false;
    overlayBanner.classList.add('hidden');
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

  function showBanner(htmlText, theme = 'default', autoHideMs = 0) {
    if (state.cutinTimer) {
      clearTimeout(state.cutinTimer);
      state.cutinTimer = null;
    }
    if (state.hideBannerTimer) {
      clearTimeout(state.hideBannerTimer);
      state.hideBannerTimer = null;
    }
    state.midCutinPaused = false;
    overlayBanner.classList.remove('hidden');
    overlayText.innerHTML = htmlText;
    overlayText.classList.remove(
      'mid-cutin-in',
      'mid-cutin-out',
      'scale-110',
      'bg-purple-950/95',
      'border-orange-400',
      'bg-rose-900/95',
      'border-amber-400'
    );
    overlayText.classList.add('scale-110');

    if (theme === 'brake') {
      overlayText.classList.add('bg-purple-950/95', 'border-orange-400');
    } else {
      overlayText.classList.add('bg-rose-900/95', 'border-amber-400');
    }

    if (autoHideMs > 0) {
      state.cutinTimer = setTimeout(() => {
        overlayBanner.classList.add('hidden');
        overlayText.classList.remove('scale-110');
      }, autoHideMs);
    }
  }

  function showMidRaceCutin(htmlText, theme = 'brake', holdMs = 1100) {
    if (state.cutinTimer) {
      clearTimeout(state.cutinTimer);
      state.cutinTimer = null;
    }
    if (state.hideBannerTimer) {
      clearTimeout(state.hideBannerTimer);
      state.hideBannerTimer = null;
    }

    state.midCutinPaused = true;
    overlayBanner.classList.remove('hidden');
    overlayText.innerHTML = htmlText;

    overlayText.classList.remove(
      'mid-cutin-in',
      'mid-cutin-out',
      'scale-110',
      'bg-purple-950/95',
      'border-orange-400',
      'bg-rose-900/95',
      'border-amber-400'
    );

    if (theme === 'brake') {
      overlayText.classList.add('bg-purple-950/95', 'border-orange-400');
    } else {
      overlayText.classList.add('bg-rose-900/95', 'border-amber-400');
    }

    void overlayText.offsetWidth;
    overlayText.classList.add('mid-cutin-in');

    state.cutinTimer = setTimeout(() => {
      overlayText.classList.remove('mid-cutin-in');
      overlayText.classList.add('mid-cutin-out');

      state.hideBannerTimer = setTimeout(() => {
        overlayBanner.classList.add('hidden');
        overlayText.classList.remove('mid-cutin-out');
        state.midCutinPaused = false;
        state.hideBannerTimer = null;
      }, 280);
    }, holdMs);
  }

  function startCountdown(onBeforeStart) {
    if (state.status === 'COUNTDOWN' || state.status === 'RACING') return;

    onBeforeStart();
    state.status = 'COUNTDOWN';
    document.getElementById('btnStartRace').disabled = true;
    document.getElementById('btnShowLastResult').classList.add('hidden');

    sound.playTaiko(140, 0.25);
    raceStatusLabel.innerHTML = `${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-5 h-5')}<span>スタート位置につきました…！</span>`;
    showBanner(`${getEmojiImgHtml('emoji_kadomatsu.webp', '🎍', 'w-7 h-7')}<span>よーい…</span>`, 'default', 0);

    const t1 = setTimeout(() => {
      state.status = 'RACING';
      sound.playTaiko(95, 0.45);
      raceStatusLabel.innerHTML = `${getEmojiImgHtml('emoji_fire.webp', '🔥', 'w-5 h-5')}<span>新春モンサバ大レース激走中！</span>`;
      showBanner(`${getEmojiImgHtml('emoji_taiko.webp', '🥁', 'w-7 h-7')}<span>ドン！！一斉スタート！！</span>`, 'default', 700);
    }, 950);

    state.countdownTimers.push(t1);
  }

  return {
    clearAllBannersAndTimers,
    showBanner,
    showMidRaceCutin,
    startCountdown
  };
}
