// sound-engine.js
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.enabled) return null;

    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;

        if (!AudioCtx) return null;

        this.ctx = new AudioCtx();
      }

      if (this.ctx.state === 'suspended') {
        const resumePromise = this.ctx.resume();

        if (resumePromise && typeof resumePromise.catch === 'function') {
          resumePromise.catch((error) => {
            console.warn('AudioContextの再開に失敗しました:', error);
          });
        }
      }

      return this.ctx;
    } catch (error) {
      console.warn('AudioContextの初期化に失敗しました:', error);
      return null;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  createSoundNode(type, frequency, startTime, volume, duration, rampType = 'exponential', endFrequency = null) {
    if (!this.ctx || !this.enabled) return null;

    let osc;
    let gain;

    try {
      osc = this.ctx.createOscillator();
      gain = this.ctx.createGain();

      const safeDuration = Math.max(0.01, Number(duration) || 0.01);
      const safeStart = Math.max(0, Number(startTime) || 0);
      const safeVolume = Math.max(0.002, Number(volume) || 0.002);
      const safeFreq = Math.max(20, Number(frequency) || 440);

      osc.type = type;
      osc.frequency.setValueAtTime(safeFreq, safeStart);

      if (endFrequency !== null) {
        const safeEndFreq = Math.max(20, Number(endFrequency) || safeFreq);
        if (rampType === 'linear') {
          osc.frequency.linearRampToValueAtTime(safeEndFreq, safeStart + safeDuration);
        } else {
          osc.frequency.exponentialRampToValueAtTime(safeEndFreq, safeStart + safeDuration);
        }
      }

      gain.gain.setValueAtTime(safeVolume, safeStart);
      gain.gain.exponentialRampToValueAtTime(0.001, safeStart + safeDuration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (error) {
          // 再生終了後の切断エラーは無視
        }
      };

      osc.start(safeStart);
      osc.stop(safeStart + safeDuration);

      return { osc, gain };
    } catch (error) {
      try {
        if (osc) {
          osc.onended = null;
          osc.disconnect();
        }
        if (gain) gain.disconnect();
      } catch (disconnectError) {
        // 後始末時のエラーは無視
      }

      console.warn('効果音の再生に失敗しました:', error);
      return null;
    }
  }

  playTaiko(pitch = 110, duration = 0.38) {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      this.createSoundNode(
        'sine',
        pitch * 1.75,
        now,
        0.58,
        duration,
        'exponential',
        pitch * 0.48
      );
    } catch (error) {
      console.warn('太鼓音の再生に失敗しました:', error);
    }
  }

  playBoost() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [440, 493.88, 587.33, 659.25, 880];

      notes.forEach((f, i) => {
        this.createSoundNode(
          'triangle',
          f,
          now + i * 0.04,
          0.15,
          0.16
        );
      });
    } catch (error) {
      console.warn('加速音の再生に失敗しました:', error);
    }
  }

  playTrap() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      this.createSoundNode(
        'sawtooth',
        240,
        now,
        0.12,
        0.25,
        'linear',
        90
      );
    } catch (error) {
      console.warn('トラップ音の再生に失敗しました:', error);
    }
  }

  playFanfare() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const notes = [587.33, 659.25, 783.99, 880.00, 1174.66, 1046.50, 1174.66];
      const times = [0, 0.1, 0.2, 0.32, 0.45, 0.62, 0.76];
      const durs = [0.09, 0.09, 0.1, 0.12, 0.16, 0.12, 0.45];

      const baseTime = ctx.currentTime;

      notes.forEach((freq, idx) => {
        const offset = times[idx] ?? idx * 0.12;
        const dur = durs[idx] ?? 0.15;
        this.createSoundNode(
          'triangle',
          freq,
          baseTime + offset,
          0.22,
          dur
        );
      });
    } catch (error) {
      console.warn('ファンファーレの再生に失敗しました:', error);
    }
  }
}
