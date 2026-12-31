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
    this.noiseBuffer = null;
    this.lastRockmanBurstAt = 0;
    this.lastBurstDokanAt = 0;
    this.lastPinballBounceAt = 0;
    this.lastItemPickupAt = 0;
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
    filterBus.frequency.setValueAtTime(6400, this.ctx.currentTime);
    filterBus.Q.setValueAtTime(0.65, this.ctx.currentTime);

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.86, this.ctx.currentTime);

    const delayNode = this.ctx.createDelay(1.2);
    delayNode.delayTime.setValueAtTime(0.19, this.ctx.currentTime);

    const delayFeedback = this.ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.28, this.ctx.currentTime);

    const delayWet = this.ctx.createGain();
    delayWet.gain.setValueAtTime(0.30, this.ctx.currentTime);

    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(2800, this.ctx.currentTime);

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

  getNoiseBuffer() {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;

    const length = Math.floor(this.ctx.sampleRate * 1.2);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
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
      const attack = Math.min(safeDuration * 0.35, Number(options.attack) || 0.01);

      filter.type = options.filterType || 'lowpass';
      filter.frequency.setValueAtTime(options.cutoff || 4200, safeStart);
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

  createNoiseBurst(startTime, duration, volume, options = {}) {
    if (!this.ctx || !this.enabled) return null;
    if (!this.filterBus) this.setupAudioBus();

    const buffer = this.getNoiseBuffer();
    if (!buffer) return null;

    let src;
    let filter;
    let gain;

    try {
      const safeStart = Math.max(0, Number(startTime) || 0);
      const safeDuration = Math.max(0.02, Number(duration) || 0.05);
      const safeVolume = Math.max(0.002, Number(volume) || 0.02);
      const attack = Math.min(safeDuration * 0.3, Number(options.attack) || 0.004);

      src = this.ctx.createBufferSource();
      src.buffer = buffer;

      filter = this.ctx.createBiquadFilter();
      filter.type = options.filterType || 'bandpass';
      filter.frequency.setValueAtTime(options.cutoff || 3200, safeStart);
      if (options.endCutoff) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(120, Number(options.endCutoff)),
          safeStart + safeDuration
        );
      }
      filter.Q.setValueAtTime(options.q || 1.4, safeStart);

      gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0008, safeStart);
      gain.gain.linearRampToValueAtTime(safeVolume, safeStart + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, safeStart + safeDuration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.filterBus);

      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch (_error) {
          // 再生終了後の切断エラーは無視
        }
      };

      src.start(safeStart, Math.random() * 0.4, safeDuration + 0.02);
      return { src, filter, gain };
    } catch (_error) {
      return null;
    }
  }

  playKotoPluck(freq, startTime, volume = 0.14, duration = 0.42, bendSemitones = 0) {
    const bendRatio = bendSemitones !== 0 ? Math.pow(2, bendSemitones / 12) : 1;
    const endFreq = bendSemitones !== 0 ? freq * bendRatio : null;

    this.createSoundNode('triangle', freq, startTime, volume, duration, 'exponential', endFreq, {
      attack: 0.004,
      cutoff: freq * 4.5,
      endCutoff: freq * 1.4,
      q: 1.2
    });
    this.createSoundNode('sine', freq * 2, startTime + 0.004, volume * 0.35, duration * 0.65, 'exponential', null, {
      attack: 0.003,
      cutoff: 6800
    });
  }

  playClick() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.createSoundNode('triangle', 1174.66, now, 0.11, 0.065, 'exponential', 880, {
        attack: 0.002,
        cutoff: 5200,
        q: 2.2
      });
      this.createNoiseBurst(now, 0.028, 0.05, {
        filterType: 'highpass',
        cutoff: 2800
      });
    } catch (error) {
      console.warn('クリック音の再生に失敗しました:', error);
    }
  }

  playTaiko(pitch = 110, duration = 0.42) {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.createSoundNode('sine', pitch * 1.95, now, 0.54, duration, 'exponential', pitch * 0.42, {
        attack: 0.003,
        cutoff: 920
      });
      this.createSoundNode('triangle', pitch * 3.1, now, 0.16, 0.075, 'exponential', pitch * 1.05, {
        attack: 0.002,
        cutoff: 2800
      });
      this.createSoundNode('sine', pitch * 2.98, now + 0.015, 0.075, duration * 0.58, 'exponential', pitch * 1.48, {
        attack: 0.008,
        cutoff: 1900
      });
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
      this.createSoundNode('sine', 162, now, 0.68, 0.66, 'exponential', 36, {
        attack: 0.002,
        cutoff: 540
      });
      this.createSoundNode('triangle', 340, now, 0.25, 0.15, 'exponential', 92, {
        attack: 0.002,
        cutoff: 3200
      });
      this.playSuzu(now + 0.03, 0.12);
    } catch (error) {
      console.warn('ドン！効果音の再生に失敗しました:', error);
    }
  }

  playYoiDon() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      // 「よーい」：拍子木＋高めの締太鼓で緊張感を作る
      this.createSoundNode('triangle', 1567.98, now, 0.16, 0.08, 'exponential', 1174.66, {
        attack: 0.002,
        cutoff: 5600,
        q: 2.5
      });
      this.createSoundNode('sine', 240, now + 0.08, 0.36, 0.26, 'exponential', 82, {
        attack: 0.003,
        cutoff: 880
      });

      // 「ドン！」：重低音インパクト＋和太鼓＋神楽鈴＋琴の立ち上がり
      const donAt = now + 0.34;
      this.createSoundNode('sine', 185, donAt, 0.78, 0.72, 'exponential', 30, {
        attack: 0.002,
        cutoff: 620
      });
      this.createSoundNode('triangle', 420, donAt, 0.28, 0.18, 'exponential', 85, {
        attack: 0.002,
        cutoff: 3400
      });
      this.createNoiseBurst(donAt, 0.14, 0.24, {
        filterType: 'bandpass',
        cutoff: 1800,
        endCutoff: 420,
        q: 1.1
      });
      this.playSuzu(donAt + 0.02, 0.16);
      this.playKotoPluck(587.33, donAt + 0.04, 0.16, 0.36);
      this.playKotoPluck(880.0, donAt + 0.10, 0.16, 0.38);
      this.playKotoPluck(1174.66, donAt + 0.16, 0.18, 0.48);
    } catch (error) {
      console.warn('よーいドン効果音の再生に失敗しました:', error);
    }
  }

  playSuzu(startTime = null, volume = 0.14) {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const base = startTime ?? ctx.currentTime;
      const bellFreqs = [2349.32, 2793.83, 3520.0, 4186.01];
      for (let i = 0; i < 4; i++) {
        const t = base + i * 0.045;
        bellFreqs.forEach((f, idx) => {
          this.createSoundNode('sine', f * (1 + (Math.random() - 0.5) * 0.02), t, volume * (0.35 - idx * 0.05), 0.22, 'exponential', null, {
            attack: 0.002,
            cutoff: 7800
          });
        });
        this.createNoiseBurst(t, 0.055, volume * 0.45, {
          filterType: 'bandpass',
          cutoff: 5600,
          q: 2.5
        });
      }
    } catch (error) {
      console.warn('神楽鈴の再生に失敗しました:', error);
    }
  }

  playOmikujiShake() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 7; i++) {
        const t = now + i * 0.075;
        const f = 540 + (i % 2 === 0 ? 180 : -90) + Math.random() * 70;
        this.createSoundNode('triangle', f, t, 0.11, 0.06, 'exponential', f * 0.78, {
          attack: 0.003,
          cutoff: 2400
        });
        this.createNoiseBurst(t, 0.05, 0.16, {
          filterType: 'bandpass',
          cutoff: 2200 + i * 240,
          q: 1.8
        });
      }
    } catch (error) {
      console.warn('おみくじ筒音の再生に失敗しました:', error);
    }
  }

  playOmikujiDraw(fortune = 'kichi') {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const key = String(fortune || 'kichi');

      if (key.includes('大吉') || key === 'daikichi') {
        const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
        scale.forEach((f, i) => this.playKotoPluck(f, now + i * 0.065, 0.15, 0.55, i === scale.length - 1 ? 1 : 0));
        this.playSuzu(now + 0.22, 0.16);
      } else if (key.includes('凶') || key === 'kyo') {
        this.playKotoPluck(440, now, 0.13, 0.45, -2);
        this.playKotoPluck(392, now + 0.14, 0.12, 0.55, -1);
      } else {
        const scale = [587.33, 739.99, 880.0, 1174.66];
        scale.forEach((f, i) => this.playKotoPluck(f, now + i * 0.075, 0.13, 0.45));
        this.playSuzu(now + 0.18, 0.10);
      }
    } catch (error) {
      console.warn('おみくじ発表音の再生に失敗しました:', error);
    }
  }

  playBellJoyanokane() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const partials = [
        { freq: 146.83, vol: 0.32, dur: 1.8 },
        { freq: 293.66, vol: 0.16, dur: 1.3 },
        { freq: 432.0, vol: 0.10, dur: 0.95 },
        { freq: 658.0, vol: 0.05, dur: 0.65 }
      ];
      partials.forEach(({ freq, vol, dur }) => {
        this.createSoundNode('sine', freq, now, vol, dur, 'exponential', freq * 0.992, {
          attack: 0.008,
          cutoff: 2200
        });
      });
    } catch (error) {
      console.warn('鐘の音の再生に失敗しました:', error);
    }
  }

  playKaguraFlute() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [
        { f: 659.25, t: 0.0, d: 0.24 },
        { f: 783.99, t: 0.18, d: 0.26 },
        { f: 987.77, t: 0.38, d: 0.38 }
      ];
      notes.forEach(({ f, t, d }) => {
        this.createSoundNode('sine', f, now + t, 0.11, d, 'exponential', f * 1.02, {
          attack: 0.045,
          cutoff: 3600
        });
        this.createNoiseBurst(now + t, d * 0.65, 0.035, {
          filterType: 'bandpass',
          cutoff: f * 2.2,
          q: 3.2
        });
      });
    } catch (error) {
      console.warn('神楽笛の再生に失敗しました:', error);
    }
  }

  playSheepBleat() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const formant = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.linearRampToValueAtTime(395, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(295, now + 0.56);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(14, now);
      lfoGain.gain.setValueAtTime(18, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(920, now);
      formant.frequency.linearRampToValueAtTime(1380, now + 0.22);
      formant.frequency.exponentialRampToValueAtTime(760, now + 0.56);
      formant.Q.setValueAtTime(3.6, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.filterBus);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.6);
      lfo.stop(now + 0.6);
    } catch (error) {
      console.warn('未年効果音の再生に失敗しました:', error);
    }
  }

  playHagoita() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.playKotoPluck(1318.51, now, 0.16, 0.18, 2);
      this.createNoiseBurst(now, 0.04, 0.14, { filterType: 'highpass', cutoff: 3400 });
    } catch (error) {
      console.warn('羽子板音の再生に失敗しました:', error);
    }
  }

  playCoinShower() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const coins = [1975.53, 2637.02, 2217.46, 3135.96, 2637.02];
      coins.forEach((f, i) => {
        this.playKotoPluck(f, now + i * 0.055, 0.11, 0.24);
      });
    } catch (error) {
      console.warn('コイン音の再生に失敗しました:', error);
    }
  }

  playShieldGuard() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.playSuzu(now, 0.12);
      this.playKotoPluck(880, now + 0.04, 0.12, 0.35);
    } catch (error) {
      console.warn('お守りガード音の再生に失敗しました:', error);
    }
  }

  playThunder() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.createNoiseBurst(now, 0.16, 0.38, { filterType: 'highpass', cutoff: 1800 });
      this.createNoiseBurst(now + 0.06, 0.65, 0.32, {
        filterType: 'lowpass',
        cutoff: 720,
        endCutoff: 140
      });
      this.playTaiko(72, 0.55);
    } catch (error) {
      console.warn('落雷音の再生に失敗しました:', error);
    }
  }

  playBoost() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
      notes.forEach((f, i) => {
        this.playKotoPluck(f, now + i * 0.045, 0.12, 0.28);
      });
    } catch (error) {
      console.warn('加速音の再生に失敗しました:', error);
    }
  }

  playItemPickup() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      if (now - this.lastItemPickupAt < 0.08) return;
      this.lastItemPickupAt = now;

      // アイテム取得専用の短いキラッ＋鈴音（ブースト音と区別）
      this.createSoundNode('sine', 1318.51, now, 0.13, 0.11, 'exponential', 1760, {
        attack: 0.002,
        cutoff: 6400
      });
      this.createSoundNode('triangle', 1975.53, now + 0.055, 0.12, 0.15, 'exponential', 2349.32, {
        attack: 0.002,
        cutoff: 7200
      });
      this.createNoiseBurst(now + 0.02, 0.035, 0.06, {
        filterType: 'highpass',
        cutoff: 4500
      });
    } catch (error) {
      console.warn('アイテム取得音の再生に失敗しました:', error);
    }
  }

  playPinballBounce(bounceIndex = 1) {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      if (now - this.lastPinballBounceAt < 0.045) return;
      this.lastPinballBounceAt = now;

      const step = Math.min(8, Math.max(0, Number(bounceIndex) - 1 || 0));
      const baseFreq = 520 * Math.pow(1.09, step);

      // ピンボールのバンパー／フリッパー風の弾性音
      this.createSoundNode('square', baseFreq, now, 0.09, 0.075, 'exponential', baseFreq * 1.45, {
        attack: 0.002,
        cutoff: 4200,
        q: 1.8
      });
      this.createSoundNode('sine', baseFreq * 0.5, now, 0.11, 0.09, 'exponential', baseFreq * 0.35, {
        attack: 0.002,
        cutoff: 1600
      });
    } catch (error) {
      console.warn('ピンボール反射音の再生に失敗しました:', error);
    }
  }

  playTrap() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      this.createSoundNode('sawtooth', 330, now, 0.11, 0.3, 'exponential', 86, {
        attack: 0.008,
        cutoff: 2100,
        endCutoff: 240,
        q: 2.2
      });
      this.createNoiseBurst(now, 0.09, 0.12, { filterType: 'bandpass', cutoff: 950, q: 1.5 });
    } catch (error) {
      console.warn('トラップ音の再生に失敗しました:', error);
    }
  }

  playRockmanBurst() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      if (now - this.lastRockmanBurstAt < 0.28) return;
      this.lastRockmanBurstAt = now;

      const steps = [
        { offset: 0.00, startFreq: 1320, endFreq: 880,  dur: 0.065, vol: 0.11 },
        { offset: 0.07, startFreq: 1180, endFreq: 760,  dur: 0.070, vol: 0.11 },
        { offset: 0.14, startFreq: 1020, endFreq: 640,  dur: 0.075, vol: 0.10 },
        { offset: 0.22, startFreq: 880,  endFreq: 520,  dur: 0.085, vol: 0.095 },
        { offset: 0.31, startFreq: 740,  endFreq: 410,  dur: 0.100, vol: 0.085 },
        { offset: 0.42, startFreq: 580,  endFreq: 260,  dur: 0.130, vol: 0.075 }
      ];

      steps.forEach((s) => {
        this.createSoundNode('square', s.startFreq, now + s.offset, s.vol, s.dur, 'exponential', s.endFreq, {
          attack: 0.002,
          cutoff: 3600,
          endCutoff: 1200,
          q: 1.0
        });
        this.createSoundNode('sine', s.startFreq * 0.5, now + s.offset, s.vol * 0.55, s.dur * 1.1, 'exponential', s.endFreq * 0.5, {
          attack: 0.002,
          cutoff: 1800
        });
      });
    } catch (error) {
      console.warn('ティウンティウン音の再生に失敗しました:', error);
    }
  }

  playBurstDokan() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      if (now - this.lastBurstDokanAt < 0.24) return;
      this.lastBurstDokanAt = now;

      this.createSoundNode('sine', 190, now, 0.58, 0.52, 'exponential', 32, {
        attack: 0.002,
        cutoff: 520
      });
      this.createSoundNode('triangle', 260, now, 0.22, 0.16, 'exponential', 64, {
        attack: 0.002,
        cutoff: 1800
      });
      this.createNoiseBurst(now, 0.28, 0.36, {
        filterType: 'bandpass',
        cutoff: 1400,
        endCutoff: 180,
        q: 0.85
      });
      this.playTaiko(92, 0.48);
    } catch (error) {
      console.warn('バーストドカン音の再生に失敗しました:', error);
    }
  }

  playFanfare() {
    if (!this.enabled) return;
    const ctx = this.init();
    if (!ctx) return;

    try {
      const baseTime = ctx.currentTime;
      this.playBellJoyanokane();

      const chordPad = [
        { freq: 293.66, delay: 0.35, dur: 1.1, vol: 0.08 },
        { freq: 440.00, delay: 0.35, dur: 1.1, vol: 0.07 },
        { freq: 587.33, delay: 0.35, dur: 1.1, vol: 0.07 },
        { freq: 739.99, delay: 0.35, dur: 1.1, vol: 0.06 }
      ];
      chordPad.forEach(({ freq, delay, dur, vol }) => {
        this.createSoundNode('sine', freq, baseTime + delay, vol, dur, 'exponential', null, {
          attack: 0.05,
          cutoff: 2800
        });
      });

      const melody = [
        { freq: 587.33, offset: 0.05, dur: 0.22, vol: 0.15 },
        { freq: 739.99, offset: 0.18, dur: 0.24, vol: 0.16 },
        { freq: 880.00, offset: 0.32, dur: 0.28, vol: 0.17 },
        { freq: 1174.66, offset: 0.48, dur: 0.45, vol: 0.19 },
        { freq: 987.77, offset: 0.72, dur: 0.26, vol: 0.15 },
        { freq: 1174.66, offset: 0.88, dur: 0.65, vol: 0.20 }
      ];
      melody.forEach(({ freq, offset, dur, vol }) => {
        this.playKotoPluck(freq, baseTime + offset, vol, dur);
      });

      this.playSuzu(baseTime + 0.52, 0.15);
    } catch (error) {
      console.warn('ファンファーレの再生に失敗しました:', error);
    }
  }
}
