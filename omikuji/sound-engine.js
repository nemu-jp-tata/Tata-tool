// sound-engine.js
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.masterGain = null;
    this.filterBus = null;
    this.delayNode = null;
    this.delayFeedback = null;
    this.delayWet = null;
  }

  init() {
    if (!this.enabled) return null;

    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;

        if (!AudioCtx) return null;

        this.ctx = new AudioCtx();
        this.setupAudioBus();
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

  setupAudioBus() {
    if (!this.ctx || this.masterGain) return;

    const filterBus = this.ctx.createBiquadFilter();
    filterBus.type = 'lowpass';
    filterBus.frequency.setValueAtTime(5200, this.ctx.currentTime);
    filterBus.Q.setValueAtTime(0.7, this.ctx.currentTime);

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);

    // 控えめなステレオ/空間ディレイで現代的な奥行きを付与
    const delayNode = this.ctx.createDelay(1.0);
    delayNode.delayTime.setValueAtTime(0.14, this.ctx.currentTime);

    const delayFeedback = this.ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.22, this.ctx.currentTime);

    const delayWet = this.ctx.createGain();
    delayWet.gain.setValueAtTime(0.24, this.ctx.currentTime);

    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(2400, this.ctx.currentTime);

    filterBus.connect(masterGain);
    filterBus.connect(delayNode);

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(masterGain);

    masterGain.connect(this.ctx.destination);

    this.filterBus = filterBus;
    this.masterGain = masterGain;
    this.delayNode = delayNode;
    this.delayFeedback = delayFeedback;
    this.delayWet = delayWet;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  createSoundNode(
    type,
    frequency,
    startTime,
    volume,
    duration,
    rampType = 'exponential',
    endFrequency = null,
    options = {}
  ) {
    if (!this.ctx || !this.enabled) return null;
    if (!this.filterBus) this.setupAudioBus();

    let osc;
    let gain;
    let filter;

    try {
      osc = this.ctx.createOscillator();
      filter = this.ctx.createBiquadFilter();
      gain = this.ctx.createGain();

      const safeDuration = Math.max(0.015, Number(duration) || 0.015);
      const safeStart = Math.max(0, Number(startTime) || 0);
      const safeVolume = Math.max(0.002, Number(volume) || 0.002);
      const safeFreq = Math.max(20, Number(frequency) || 440);
      const attack = Math.min(safeDuration * 0.35, Number(options.attack) || 0.012);

      filter.type = options.filterType || 'lowpass';
      filter.frequency.setValueAtTime(options.cutoff || 3800, safeStart);
      if (options.endCutoff) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(80, Number(options.endCutoff)),
          safeStart + safeDuration
        );
      }
      filter.Q.setValueAtTime(options.q || 0.9, safeStart);

      osc.type = type;
      osc.frequency.setValueAtTime(safeFreq, safeStart);
      if (options.detune) {
        osc.detune.setValueAtTime(options.detune, safeStart);
      }

      if (endFrequency !== null) {
        const safeEndFreq = Math.max(20, Number(endFrequency) || safeFreq);
        if (rampType === 'linear') {
          osc.frequency.linearRampToValueAtTime(safeEndFreq, safeStart + safeDuration);
        } else {
          osc.frequency.exponentialRampToValueAtTime(safeEndFreq, safeStart + safeDuration);
        }
      }

      gain.gain.setValueAtTime(0.0008, safeStart);
      gain.gain.linearRampToValueAtTime(safeVolume, safeStart + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, safeStart + safeDuration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.filterBus);

      osc.onended = () => {
        try {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch (_error) {
          // 再生終了後の切断エラーは無視
        }
      };

      osc.start(safeStart);
      osc.stop(safeStart + safeDuration + 0.02);

      return { osc, filter, gain };
    } catch (error) {
      try {
        if (osc) {
          osc.onended = null;
          osc.disconnect();
        }
        if (filter) filter.disconnect();
        if (gain) gain.disconnect();
      } catch (_disconnectError) {
        // 後始末時のエラーは無視
      }

      console.warn('効果音の再生に失敗しました:', error);
      return null;
    }
  }

  playClick() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.createSoundNode('triangle', 784, now, 0.09, 0.07, 'exponential', 1046.5, {
        attack: 0.004,
        cutoff: 4200
      });
    } catch (error) {
      console.warn('クリック音の再生に失敗しました:', error);
    }
  }

  playTaiko(pitch = 110, duration = 0.38) {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // キック寄りの低域ドロップ
      this.createSoundNode(
        'sine',
        pitch * 1.9,
        now,
        0.52,
        duration,
        'exponential',
        pitch * 0.44,
        { attack: 0.004, cutoff: 950 }
      );

      // 打ち始めの軽いアタック（和太鼓の皮感）
      this.createSoundNode(
        'triangle',
        pitch * 3.2,
        now,
        0.14,
        0.06,
        'exponential',
        pitch * 1.1,
        { attack: 0.002, cutoff: 2600 }
      );

      // 5度上の控えめな倍音で現代的な抜け感を追加
      this.createSoundNode(
        'sine',
        pitch * 2.98,
        now + 0.015,
        0.07,
        duration * 0.55,
        'exponential',
        pitch * 1.45,
        { attack: 0.008, cutoff: 1800 }
      );
    } catch (error) {
      console.warn('太鼓音の再生に失敗しました:', error);
    }
  }

  playDonImpact() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // 超低域の腹に響く「ドン！」
      this.createSoundNode('sine', 165, now, 0.65, 0.58, 'exponential', 38, {
        attack: 0.002,
        cutoff: 520
      });

      // 太鼓の皮の張り詰めたアタック
      this.createSoundNode('triangle', 340, now, 0.24, 0.14, 'exponential', 92, {
        attack: 0.002,
        cutoff: 3200
      });

      // スタート合図の短いシンセ・スナップ
      this.createSoundNode('sawtooth', 520, now, 0.10, 0.09, 'exponential', 140, {
        attack: 0.002,
        cutoff: 3800,
        endCutoff: 600,
        q: 2.0
      });
    } catch (error) {
      console.warn('ドン！効果音の再生に失敗しました:', error);
    }
  }

  playBoost() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      // Fmaj9 -> G6 系のきらっとしたモダンアルペジオ
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];

      notes.forEach((f, i) => {
        const t = now + i * 0.042;
        this.createSoundNode('triangle', f, t, 0.13, 0.22, 'exponential', null, {
          attack: 0.008,
          cutoff: 4800,
          detune: -4
        });
        this.createSoundNode('sine', f * 2, t + 0.01, 0.045, 0.18, 'exponential', null, {
          attack: 0.01,
          cutoff: 6200,
          detune: 6
        });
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

      // ローパス落ちする今っぽいダウンリフター
      this.createSoundNode('sawtooth', 310, now, 0.11, 0.28, 'exponential', 82, {
        attack: 0.008,
        cutoff: 2200,
        endCutoff: 260,
        q: 2.2
      });

      // 不協和ぎみの短いサブトーン
      this.createSoundNode('triangle', 220, now + 0.02, 0.08, 0.22, 'linear', 110, {
        attack: 0.01,
        cutoff: 900
      });
    } catch (error) {
      console.warn('トラップ音の再生に失敗しました:', error);
    }
  }

  playFanfare() {
    if (!this.enabled) return;

    const ctx = this.init();
    if (!ctx) return;

    try {
      const baseTime = ctx.currentTime;

      // シティポップ／J-POP風の解決コード（Dmaj9 ニュアンス）
      const chordPad = [
        { freq: 293.66, delay: 0.42, dur: 0.85, vol: 0.08 }, // D4
        { freq: 440.00, delay: 0.42, dur: 0.85, vol: 0.07 }, // A4
        { freq: 554.37, delay: 0.42, dur: 0.85, vol: 0.07 }, // C#5
        { freq: 659.25, delay: 0.42, dur: 0.85, vol: 0.06 }  // E5
      ];

      chordPad.forEach(({ freq, delay, dur, vol }) => {
        this.createSoundNode('sine', freq, baseTime + delay, vol, dur, 'exponential', null, {
          attack: 0.04,
          cutoff: 2800
        });
      });

      const melody = [
        { freq: 587.33, offset: 0.00, dur: 0.14, vol: 0.15 },  // D5
        { freq: 659.25, offset: 0.09, dur: 0.14, vol: 0.15 },  // E5
        { freq: 739.99, offset: 0.19, dur: 0.16, vol: 0.16 },  // F#5
        { freq: 880.00, offset: 0.31, dur: 0.20, vol: 0.17 },  // A5
        { freq: 1174.66, offset: 0.44, dur: 0.34, vol: 0.18 }, // D6
        { freq: 1108.73, offset: 0.64, dur: 0.18, vol: 0.14 }, // C#6
        { freq: 1318.51, offset: 0.78, dur: 0.52, vol: 0.19 }  // E6
      ];

      melody.forEach(({ freq, offset, dur, vol }) => {
        this.createSoundNode('triangle', freq, baseTime + offset, vol, dur, 'exponential', null, {
          attack: 0.01,
          cutoff: 5400,
          detune: -3
        });
        this.createSoundNode('sine', freq * 2, baseTime + offset + 0.015, vol * 0.25, dur * 0.8, 'exponential', null, {
          attack: 0.015,
          cutoff: 6800,
          detune: 5
        });
      });
    } catch (error) {
      console.warn('ファンファーレの再生に失敗しました:', error);
    }
  }
}
