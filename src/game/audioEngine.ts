import { SpecialType } from './types';

// Bright, uplifting C-major pentatonic / Lydian scale across 2.5 octaves
const POP_SCALE_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0,  // A6
  2093.0,  // C7
];

// Cozy kalimba / music-box chord progression arpeggio notes (Hz)
const BGM_SEQUENCE: Array<[number, number?]> = [
  [523.25, 261.63], [659.25], [783.99], [987.77],
  [880.0, 220.0],   [659.25], [783.99], [659.25],
  [698.46, 174.61], [880.0],  [1046.5], [880.0],
  [783.99, 196.0],  [659.25], [587.33], [783.99],
];

class MochiAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private feverMode = false;
  private lastLandSoundTime = 0;
  private unlocked = false;

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setSfxEnabled(v: boolean): void {
    this.sfxEnabled = v;
  }

  public setBgmEnabled(v: boolean): void {
    this.bgmEnabled = v;
    if (v && this.unlocked) {
      this.startBgmLoop();
    } else if (!v) {
      this.stopBgmLoop();
    }
  }

  public setFeverMode(active: boolean): void {
    this.feverMode = active;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.unlocked) {
      this.unlocked = true;
      if (this.bgmEnabled) {
        this.startBgmLoop();
      }
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on unsupported devices
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /** Cozy background kalimba / music-box loop */
  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    const tick = () => {
      if (!this.bgmEnabled) {
        this.stopBgmLoop();
        return;
      }
      if (this.ctx && this.ctx.state === 'running') {
        const pair = BGM_SEQUENCE[this.bgmStep % BGM_SEQUENCE.length];
        this.bgmStep++;
        const now = this.ctx.currentTime;
        const speedBoost = this.feverMode ? 1.122 : 1.0; // +2 semitones in fever!
        this.playKalimbaNote(pair[0] * speedBoost, now, 0.038, 0.42);
        if (pair[1]) {
          this.playKalimbaNote(pair[1] * speedBoost, now, 0.025, 0.58);
        }
        if (this.feverMode && this.bgmStep % 2 === 0) {
          this.playKalimbaNote(pair[0] * 2 * speedBoost, now + 0.08, 0.018, 0.25);
        }
      }
      const intervalMs = this.feverMode ? 310 : 410;
      this.bgmTimer = window.setTimeout(tick, intervalMs);
    };
    this.bgmTimer = window.setTimeout(tick, 350);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playKalimbaNote(freq: number, startTime: number, volume: number, duration: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.18, startTime);
    overGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.45);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.02);
    overtone.stop(startTime + duration + 0.02);
  }

  /** Soft bubbly squish on tile select */
  public playSelect(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.075);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    this.vibrate(8);
  }

  /** Crisp cute UI button tap */
  public playButton(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.055);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Silky swish on tile swap */
  public playSwap(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.11);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.09);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /** Soft rubbery boing on invalid swap */
  public playInvalid(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.085].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const base = i === 0 ? 290 : 230;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + offset + 0.075);

      gain.gain.setValueAtTime(0.12, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.095);
    });
    this.vibrate([12, 35, 12]);
  }

  /** Signature rising pentatonic bubble-wrap pop symphony! */
  public playPop(comboStep: number, tileCount: number): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scaleIndex = Math.min(POP_SCALE_HZ.length - 1, Math.max(0, comboStep - 1));
    const baseFreq = POP_SCALE_HZ[scaleIndex] * (this.feverMode ? 1.122 : 1.0);
    const pops = Math.min(6, Math.max(2, tileCount));

    for (let i = 0; i < pops; i++) {
      const t = now + i * 0.026;
      const noteFreq = baseFreq * (1 + i * 0.045);

      // Bubble pop transient
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteFreq * 0.68, t);
      osc.frequency.exponentialRampToValueAtTime(noteFreq * 1.18, t + 0.032);
      osc.frequency.exponentialRampToValueAtTime(noteFreq, t + 0.13);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15 / Math.sqrt(pops * 0.55), t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);

      // Sparkle overtone on combo >= 2
      if (comboStep >= 2 && i === pops - 1) {
        this.playKalimbaNote(noteFreq * 1.5, t + 0.02, 0.08, 0.32);
      }
    }

    this.vibrate(Math.min(35, 10 + comboStep * 4));
  }

  /** Crisp satisfying wafer crack */
  public playWaferCrunch(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.09);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    // Warm crisp snap harmonic
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.055);
    oGain.gain.setValueAtTime(0.13, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Airy soft marshmallow puff */
  public playMarshmallowPuff(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + 0.13);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    this.playKalimbaNote(1318.5, now + 0.015, 0.06, 0.22);
  }

  /** Gentle pillow thud when falling tiles land */
  public playLand(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastLandSoundTime < 75) return;
    this.lastLandSoundTime = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Magical harp shimmer when a special tile is created */
  public playSpecialCreate(type: SpecialType): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes =
      type === 'rainbow'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : [659.25, 880.0, 1174.66, 1567.98];

    notes.forEach((hz, i) => {
      this.playKalimbaNote(hz, now + i * 0.04, 0.095, 0.35);
    });
  }

  /** Shimmering cream-rocket laser beam */
  public playRocket(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.22);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    // Filtered sparkle swoosh
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.24);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(3800, now + 0.22);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.12, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    this.vibrate(22);
  }

  /** Plump juicy jam-bomb boom + chime shower */
  public playBomb(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm punchy bass squish
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);

    // Sparkle scatter
    [783.99, 1046.5, 1318.5, 1567.98].forEach((hz, i) => {
      this.playKalimbaNote(hz, now + 0.03 + i * 0.035, 0.08, 0.3);
    });
    this.vibrate([25, 25, 35]);
  }

  /** Playful fluttering bee trill */
  public playBee(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    [740, 880, 1046.5, 1318.5, 1174.66, 1567.98].forEach((hz, i) => {
      this.playKalimbaNote(hz, now + i * 0.035, 0.08, 0.16);
    });
    this.vibrate(14);
  }

  /** Dreamy crystalline rainbow laser symphony */
  public playRainbow(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const gliss = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 2093];
    gliss.forEach((hz, i) => {
      this.playKalimbaNote(hz, now + i * 0.036, 0.1, 0.45);
    });
    this.vibrate([18, 25, 18, 25, 30]);
  }

  /** Fever Mode activation sparkle fanfare */
  public playFever(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    chord.forEach((hz, i) => {
      this.playKalimbaNote(hz, now + i * 0.048, 0.12, 0.55);
    });
  }

  /** Celebratory victory melody */
  public playWin(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody: Array<[number, number]> = [
      [523.25, 0],
      [659.25, 0.09],
      [783.99, 0.18],
      [1046.5, 0.28],
      [880.0, 0.42],
      [1046.5, 0.52],
      [1318.51, 0.64],
      [1567.98, 0.78],
    ];
    for (const [hz, t] of melody) {
      this.playKalimbaNote(hz, now + t, 0.13, 0.5);
    }
  }

  /** Star reward ting */
  public playStar(starIndex: number): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [880, 1174.66, 1567.98];
    const hz = freqs[Math.min(2, starIndex)] ?? 1567.98;
    this.playKalimbaNote(hz, now, 0.15, 0.55);
    this.playKalimbaNote(hz * 1.5, now + 0.04, 0.09, 0.4);
  }

  /** Gentle encouraging out-of-moves chime */
  public playLose(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 587.33, 523.25, 440].forEach((hz, i) => {
      this.playKalimbaNote(hz, now + i * 0.12, 0.1, 0.42);
    });
  }
}

export const audioEngine = new MochiAudioEngine();
