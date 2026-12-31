// Procedural Web Audio engine: loud, rich full-game Lo-Fi/City-Pop BGM, cutscene theme, rain, traffic/PKL ambient, scooter, & SFX.
type MusicMood = 'intro' | 'morning' | 'rain' | 'night' | 'spooky';
type MusicContextMode = 'intro' | 'playing' | 'menu';

interface ChordBar {
  bass: number;
  notes: number[];
  melody: (number | null)[];
}

// 4-bar progressions with 8 eighth-note melody slots per bar for lively, memorable full-game soundtrack!
const SOUNDTRACK_SCORES: Record<Exclude<MusicMood, 'spooky'>, { bpm: number; bars: ChordBar[] }> = {
  // Warm, heartfelt cinematic morning prologue theme (Cmaj9 -> G6/B -> Am9 -> Fmaj9).
  intro: {
    bpm: 78,
    bars: [
      {
        bass: 130.81,
        notes: [261.63, 329.63, 392.0, 493.88, 587.33],
        melody: [523.25, null, 587.33, 659.25, null, 783.99, 659.25, null],
      },
      {
        bass: 123.47,
        notes: [246.94, 293.66, 392.0, 440.0],
        melody: [587.33, null, 493.88, 523.25, null, 587.33, null, 493.88],
      },
      {
        bass: 110.0,
        notes: [220.0, 261.63, 329.63, 392.0, 493.88],
        melody: [523.25, null, 659.25, 587.33, 523.25, null, 440.0, null],
      },
      {
        bass: 87.31,
        notes: [174.61, 220.0, 261.63, 329.63, 392.0],
        melody: [440.0, null, 523.25, null, 587.33, 659.25, 587.33, null],
      },
    ],
  },
  // Upbeat Indonesian city-stroll groove (Cmaj7 -> Am7 -> Dm9 -> G13).
  morning: {
    bpm: 94,
    bars: [
      {
        bass: 130.81,
        notes: [261.63, 329.63, 392.0, 493.88],
        melody: [659.25, null, 783.99, 659.25, null, 587.33, 523.25, null],
      },
      {
        bass: 110.0,
        notes: [220.0, 261.63, 329.63, 392.0],
        melody: [523.25, null, 659.25, 587.33, 523.25, null, 440.0, 523.25],
      },
      {
        bass: 146.83,
        notes: [261.63, 293.66, 349.23, 440.0],
        melody: [587.33, null, 659.25, 698.46, null, 659.25, 587.33, null],
      },
      {
        bass: 98.0,
        notes: [196.0, 246.94, 329.63, 349.23],
        melody: [587.33, 659.25, null, 783.99, null, 659.25, 587.33, null],
      },
    ],
  },
  // Warm rainy afternoon jazzy Lo-Fi (Dm9 -> G13 -> Cmaj9 -> A7sus4).
  rain: {
    bpm: 78,
    bars: [
      {
        bass: 146.83,
        notes: [261.63, 329.63, 349.23, 440.0],
        melody: [659.25, null, 587.33, 523.25, null, 440.0, 523.25, null],
      },
      {
        bass: 98.0,
        notes: [246.94, 329.63, 349.23, 440.0],
        melody: [587.33, null, 659.25, null, 523.25, 493.88, null, 440.0],
      },
      {
        bass: 130.81,
        notes: [246.94, 293.66, 329.63, 392.0],
        melody: [523.25, null, 587.33, 659.25, null, 783.99, 659.25, null],
      },
      {
        bass: 110.0,
        notes: [220.0, 293.66, 329.63, 392.0],
        melody: [587.33, null, 523.25, 440.0, null, 392.0, 440.0, null],
      },
    ],
  },
  // Smooth neon midnight cruise Lo-Fi (Em9 -> Cmaj7 -> Am9 -> B7sus4).
  night: {
    bpm: 84,
    bars: [
      {
        bass: 82.41,
        notes: [196.0, 246.94, 293.66, 369.99],
        melody: [493.88, null, 587.33, 659.25, null, 587.33, 493.88, null],
      },
      {
        bass: 130.81,
        notes: [246.94, 329.63, 392.0, 493.88],
        melody: [523.25, null, 659.25, null, 587.33, 523.25, 493.88, null],
      },
      {
        bass: 110.0,
        notes: [246.94, 261.63, 329.63, 392.0],
        melody: [440.0, null, 523.25, 587.33, null, 523.25, 440.0, null],
      },
      {
        bass: 123.47,
        notes: [246.94, 293.66, 329.63, 369.99],
        melody: [493.88, null, 587.33, null, 493.88, 440.0, 392.0, null],
      },
    ],
  },
};

class CozyMusicEngine {
  private ctx: AudioContext;
  private bus: GainNode;
  private lpf: BiquadFilterNode;
  private noiseBuffer: AudioBuffer;
  private stepTimer = 0.03;
  private chordIdx = 0;
  private eighthStep = 0;
  private lastGainTarget = 0;
  private lastMood: MusicMood = 'morning';

  constructor(ctx: AudioContext, dest: AudioNode) {
    this.ctx = ctx;
    this.lpf = ctx.createBiquadFilter();
    this.lpf.type = 'lowpass';
    this.lpf.frequency.value = 3400;
    this.lpf.Q.value = 0.65;

    this.bus = ctx.createGain();
    this.bus.gain.value = 0.001;

    this.lpf.connect(this.bus);
    this.bus.connect(dest);

    // Pre-bake reusable crisp noise buffer for lo-fi snare/shaker/hi-hat hits (zero GC!).
    const len = Math.floor(ctx.sampleRate * 0.25);
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  public restartForIntro(): void {
    this.chordIdx = 0;
    this.eighthStep = 0;
    this.stepTimer = 0.02;
  }

  public getDebugState(): { targetGain: number; mood: MusicMood; bar: number } {
    return { targetGain: this.lastGainTarget, mood: this.lastMood, bar: this.chordIdx };
  }

  public update(
    dt: number,
    active: boolean,
    muted: boolean,
    volume: number,
    mood: MusicMood,
    sheltered: boolean,
    contextMode: MusicContextMode
  ): void {
    const now = this.ctx.currentTime;
    this.lastMood = mood;
    const isSilent = !active || muted || volume <= 0.01 || mood === 'spooky';
    const contextBoost =
      contextMode === 'intro' ? 0.8 : contextMode === 'playing' ? (sheltered ? 0.38 : 0.33) : 0.3;
    const targetGain = isSilent ? 0 : Math.min(0.92, volume * contextBoost);
    this.lastGainTarget = targetGain;
    const fadeConst = mood === 'spooky' ? 0.75 : contextMode === 'intro' ? 0.14 : 0.22;
    this.bus.gain.setTargetAtTime(targetGain, now, fadeConst);

    const targetCutoff =
      mood === 'intro'
        ? 4400
        : mood === 'morning'
          ? 4100
          : mood === 'rain'
            ? sheltered
              ? 2400
              : 2800
            : 2600;
    this.lpf.frequency.setTargetAtTime(targetCutoff, now, 0.28);

    if (isSilent) return;

    const score = SOUNDTRACK_SCORES[mood];
    const eighthSec = 60 / score.bpm / 2;

    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      const bar = score.bars[this.chordIdx % score.bars.length];
      const s = this.eighthStep;

      // Layer 1: Warm electric piano / Rhodes chords + subtle pad swell on downbeat.
      if (s === 0) {
        this.triggerRhodesChord(bar.notes, eighthSec * 6.8, mood === 'intro' ? 1.05 : 0.92);
        this.triggerWarmPad(bar.notes.slice(0, 3), eighthSec * 7.6, mood === 'intro' ? 0.13 : 0.075);
      } else if (s === 5 && mood !== 'intro') {
        this.triggerRhodesChord(bar.notes.slice(1), eighthSec * 2.2, 0.45);
      }

      // Layer 2: Punchy warm melodic bassline (audible on laptop speakers via sine + triangle harmonic!).
      if (s === 0) {
        this.triggerBass(bar.bass, eighthSec * 3.1, mood === 'intro' ? 0.32 : 0.34);
      } else if (s === 3 && mood !== 'intro') {
        this.triggerBass(bar.bass * 1.122, eighthSec * 1.1, 0.2);
      } else if (s === 4) {
        this.triggerBass(
          mood === 'intro' ? bar.bass * 1.498 : bar.bass * 1.0,
          eighthSec * 2.8,
          mood === 'intro' ? 0.24 : 0.28
        );
      } else if (s === 6 && mood === 'morning') {
        this.triggerBass(bar.bass * 1.498, eighthSec * 1.4, 0.24);
      }

      // Layer 3: Foreground catchy lead melody (singable electric piano / kalimba voice).
      const leadHz = bar.melody[s];
      if (leadHz) {
        this.triggerLeadNote(
          leadHz,
          eighthSec * (mood === 'intro' ? 2.6 : 1.9),
          mood === 'intro' ? 0.26 : 0.22
        );
      }

      // Layer 4: Crisp Lo-Fi / City-Pop drum groove (warm gentle pulse so it never overwhelms SFX).
      if (mood === 'intro') {
        if (s === 0) this.triggerKick(0.22);
        if (s === 4) this.triggerSnare(0.095, true);
        if (s % 2 === 0) this.triggerHiHat(0.038);
      } else if (mood === 'morning') {
        if (s === 0 || s === 3 || s === 4) this.triggerKick(s === 3 ? 0.16 : 0.24);
        if (s === 2 || s === 6) this.triggerSnare(0.125, false);
        this.triggerHiHat(s % 2 === 0 ? 0.052 : 0.032);
      } else if (mood === 'rain') {
        if (s === 0 || s === 5) this.triggerKick(0.2);
        if (s === 2 || s === 6) this.triggerSnare(0.1, true);
        if (s % 2 === 0) this.triggerHiHat(0.04);
      } else {
        if (s === 0 || s === 3) this.triggerKick(0.22);
        if (s === 2 || s === 6) this.triggerSnare(0.11, false);
        this.triggerHiHat(s % 2 === 0 ? 0.048 : 0.03);
      }

      this.eighthStep = (this.eighthStep + 1) % 8;
      if (this.eighthStep === 0) this.chordIdx = (this.chordIdx + 1) % score.bars.length;
      this.stepTimer = eighthSec;
    }
  }

  private triggerRhodesChord(notes: number[], dur: number, level: number): void {
    const now = this.ctx.currentTime;
    const perNote = (0.19 * level) / Math.max(1.5, notes.length * 0.6);

    notes.forEach((hz, idx) => {
      const start = now + idx * 0.022;
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.value = hz;
      oscB.frequency.value = hz * 2.001;

      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.value = 0.26;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(perNote, start + 0.025);
      env.gain.exponentialRampToValueAtTime(perNote * 0.48, start + dur * 0.42);
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      oscA.connect(env);
      oscB.connect(overtoneGain);
      overtoneGain.connect(env);
      env.connect(this.lpf);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + dur + 0.04);
      oscB.stop(start + dur + 0.04);
    });
  }

  private triggerWarmPad(notes: number[], dur: number, level: number): void {
    const now = this.ctx.currentTime;
    const perVoice = level / Math.max(1, notes.length);
    for (const hz of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;

      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 950;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(perVoice, now + dur * 0.35);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(padFilter);
      padFilter.connect(env);
      env.connect(this.lpf);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }

  private triggerBass(bassHz: number, dur: number, level: number): void {
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const punch = this.ctx.createOscillator();
    sub.type = 'sine';
    punch.type = 'triangle';
    sub.frequency.value = bassHz;
    punch.frequency.value = bassHz * 2;

    const punchGain = this.ctx.createGain();
    punchGain.gain.value = 0.38;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(level, now + 0.018);
    env.gain.exponentialRampToValueAtTime(level * 0.52, now + dur * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    sub.connect(env);
    punch.connect(punchGain);
    punchGain.connect(env);
    env.connect(this.lpf);
    sub.start(now);
    punch.start(now);
    sub.stop(now + dur + 0.04);
    punch.stop(now + dur + 0.04);
  }

  private triggerLeadNote(hz: number, dur: number, level: number): void {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const chime = this.ctx.createOscillator();
    osc.type = 'triangle';
    chime.type = 'sine';
    osc.frequency.value = hz;
    chime.frequency.value = hz * 2;

    const chimeGain = this.ctx.createGain();
    chimeGain.gain.setValueAtTime(0.28, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.02, now + 0.14);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(level, now + 0.014);
    env.gain.exponentialRampToValueAtTime(level * 0.45, now + dur * 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(env);
    chime.connect(chimeGain);
    chimeGain.connect(env);
    env.connect(this.lpf);
    osc.start(now);
    chime.start(now);
    osc.stop(now + dur + 0.04);
    chime.stop(now + dur + 0.04);
  }

  private triggerKick(level: number): void {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.09);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(level, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    osc.connect(env);
    env.connect(this.bus);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  private triggerSnare(level: number, brush: boolean): void {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = brush ? 2200 : 1800;
    bpf.Q.value = brush ? 0.9 : 1.3;

    const env = this.ctx.createGain();
    const dur = brush ? 0.13 : 0.09;
    env.gain.setValueAtTime(level, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bpf);
    bpf.connect(env);
    env.connect(this.bus);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  private triggerHiHat(level: number): void {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 6500;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(level, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    src.connect(hpf);
    hpf.connect(env);
    env.connect(this.bus);
    src.start(now);
    src.stop(now + 0.055);
  }
}

export class BandungAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private trafficGain: GainNode | null = null;
  private pklGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private lastExhaustLevel = -1;
  private prevEngineRatio = 0;
  private popCooldown = 0;
  private musicEngine: CozyMusicEngine | null = null;

  private muted = false;
  private musicVolume = 0.65;
  private sfxVolume = 0.78;
  private initialized = false;
  private distantHornTimer = 4.2;
  private sputterTimer = 1.6;
  private currentTrafficLevel = 0;
  private lastJamHornMs = 0;
  private jamHornsTriggered = 0;

  public startIntroMusic(): void {
    this.unlock();
    this.musicEngine?.restartForIntro();
  }

  public getMusicDebugState(): {
    initialized: boolean;
    ctxState: string;
    muted: boolean;
    musicVolume: number;
    targetGain: number;
    mood: string;
  } {
    const m = this.musicEngine?.getDebugState();
    return {
      initialized: this.initialized,
      ctxState: this.ctx?.state ?? 'uninitialized',
      muted: this.muted,
      musicVolume: this.musicVolume,
      targetGain: m?.targetGain ?? 0,
      mood: m?.mood ?? 'none',
    };
  }

  public getJamHornsTriggered(): number {
    return this.jamHornsTriggered;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncVolumes();
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.syncVolumes();
  }

  private syncVolumes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.98, now, 0.04);
    }
    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      void this.ctx.resume();
    }
  }

  public dispose(): void {
    if (!this.ctx) return;
    try {
      this.engineOsc?.stop();
    } catch {
      // Oscillator already stopped.
    }
    try {
      this.engineSubOsc?.stop();
    } catch {
      // Oscillator already stopped.
    }
    const ctx = this.ctx;
    this.ctx = null;
    this.initialized = false;
    this.musicEngine = null;
    this.masterGain = null;
    this.sfxBus = null;
    this.rainGain = null;
    this.trafficGain = null;
    this.pklGain = null;
    this.engineGain = null;
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineSubGain = null;
    this.engineFilter = null;
    void ctx.close();
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 8;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.98;
      limiter.connect(master);
      master.connect(ctx.destination);
      this.masterGain = master;

      const sfx = ctx.createGain();
      sfx.gain.value = this.muted ? 0 : this.sfxVolume;
      sfx.connect(limiter);
      this.sfxBus = sfx;

      this.musicEngine = new CozyMusicEngine(ctx, limiter);
      this.setupRainLoop(ctx, sfx);
      this.setupTrafficJamLoop(ctx, sfx);
      this.setupPklAmbientLoop(ctx, sfx);
      this.setupScooterEngine(ctx, sfx);
      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  private setupRainLoop(ctx: AudioContext, dest: AudioNode): void {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.12) * 0.65;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start();
    this.rainGain = gain;
  }

  private setupPklAmbientLoop(ctx: AudioContext, dest: AudioNode): void {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = 1850;
    bpf.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(bpf);
    bpf.connect(gain);
    gain.connect(dest);
    src.start();
    this.pklGain = gain;
  }

  private setupTrafficJamLoop(ctx: AudioContext, dest: AudioNode): void {
    const gain = ctx.createGain();
    gain.gain.value = 0;

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 150;
    lpf.Q.value = 1.2;

    const freqs = [48, 63, 79];
    for (const baseFreq of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = baseFreq;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.22 + (baseFreq % 7) * 0.05;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 3.2;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const mix = ctx.createGain();
      mix.gain.value = 0.085;
      osc.connect(mix);
      mix.connect(lpf);

      osc.start();
      lfo.start();
    }

    lpf.connect(gain);
    gain.connect(dest);
    this.trafficGain = gain;
  }

  private setupScooterEngine(ctx: AudioContext, dest: AudioNode): void {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 27;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 230;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.45;

    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start();
    sub.start();

    this.engineOsc = osc;
    this.engineSubOsc = sub;
    this.engineSubGain = subGain;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  // Distinct audible exhaust rev preview when installing or testing Knalpot upgrades (Lv0..3)!
  public playExhaustRev(level: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const lv = Math.max(0, Math.min(3, Math.floor(level)));
    const wave: OscillatorType = lv >= 2 ? 'square' : 'sawtooth';
    const baseHz = lv === 0 ? 58 : lv === 1 ? 48 : lv === 2 ? 44 : 52;
    const peakHz = lv === 0 ? 115 : lv === 1 ? 102 : lv === 2 ? 128 : 168;
    const cutoff = lv === 0 ? 320 : lv === 1 ? 460 : lv === 2 ? 780 : 1280;
    const vol = lv === 0 ? 0.08 : lv === 1 ? 0.11 : lv === 2 ? 0.135 : 0.16;

    for (const offset of [0, 0.34]) {
      const t = now + offset;
      const dur = offset === 0 ? 0.28 : 0.44;
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      oscA.type = wave;
      oscB.type = lv >= 3 ? 'sawtooth' : 'triangle';
      oscA.frequency.setValueAtTime(baseHz, t);
      oscA.frequency.exponentialRampToValueAtTime(peakHz, t + dur * 0.45);
      oscA.frequency.exponentialRampToValueAtTime(baseHz * 0.92, t + dur);

      oscB.frequency.setValueAtTime(baseHz * (lv >= 3 ? 1.5 : 0.5), t);
      oscB.frequency.exponentialRampToValueAtTime(peakHz * (lv >= 3 ? 1.52 : 0.5), t + dur * 0.45);
      oscB.frequency.exponentialRampToValueAtTime(baseHz * (lv >= 3 ? 1.48 : 0.5), t + dur);

      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(cutoff * 0.55, t);
      lpf.frequency.linearRampToValueAtTime(cutoff, t + dur * 0.45);
      lpf.frequency.linearRampToValueAtTime(cutoff * 0.45, t + dur);
      lpf.Q.value = lv >= 2 ? 3.2 : 1.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.04);
      g.gain.setValueAtTime(vol * 0.85, t + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      oscA.connect(lpf);
      oscB.connect(lpf);
      lpf.connect(g);
      g.connect(this.sfxBus);
      oscA.start(t);
      oscB.start(t);
      oscA.stop(t + dur + 0.03);
      oscB.stop(t + dur + 0.03);
    }

    // Crisp exhaust backfire pop on Lv2 Racing Bass & Lv3 Brong Sport!
    if (lv >= 2) {
      this.playExhaustPop(0.76, lv);
    }
  }

  private playExhaustPop(delaySec: number, level: number): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(level >= 3 ? 165 : 120, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.085);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level >= 3 ? 0.14 : 0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public updateContinuous(
    dt: number,
    params: {
      active: boolean;
      musicActive?: boolean;
      musicContext?: MusicContextMode;
      speed: number;
      maxSpeed: number;
      onFoot: boolean;
      pushingBike?: boolean;
      lowDurability?: boolean;
      rainIntensity: number;
      sheltered?: boolean;
      trafficIntensity: number;
      pklIntensity?: number;
      exhaustLevel: number;
      currentHour?: number;
      spookyNear?: boolean;
    }
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    const hour = params.currentHour ?? 10;
    const musicContext: MusicContextMode = params.musicContext ?? (params.active ? 'playing' : 'menu');
    let mood: MusicMood = 'morning';
    if (musicContext === 'intro') mood = 'intro';
    else if (params.spookyNear) mood = 'spooky';
    else if (hour >= 18.5) mood = 'night';
    else if (params.rainIntensity > 0.25 || hour >= 15.0) mood = 'rain';

    this.musicEngine?.update(
      dt,
      params.musicActive ?? true,
      this.muted,
      this.musicVolume,
      mood,
      Boolean(params.sheltered),
      musicContext
    );

    if (!params.active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.12);
      this.trafficGain?.gain.setTargetAtTime(0, now, 0.12);
      this.pklGain?.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const rainTarget = Math.max(0, Math.min(1, params.rainIntensity)) * (params.sheltered ? 0.19 : 0.24);
    this.rainGain?.gain.setTargetAtTime(rainTarget, now, 0.2);

    const pklTarget = Math.max(0, Math.min(1, params.pklIntensity ?? 0)) * 0.075;
    this.pklGain?.gain.setTargetAtTime(pklTarget, now, 0.22);

    this.currentTrafficLevel = Math.max(0, Math.min(1, params.trafficIntensity));
    const trafficTarget = this.currentTrafficLevel * 0.24;
    this.trafficGain?.gain.setTargetAtTime(trafficTarget, now, 0.25);

    if (this.currentTrafficLevel > 0.28 && !this.muted) {
      this.distantHornTimer -= dt;
      if (this.distantHornTimer <= 0) {
        this.playDistantTrafficHorn(this.currentTrafficLevel);
        this.distantHornTimer =
          this.currentTrafficLevel > 0.55
            ? 1.5 + Math.random() * 2.2
            : 3.0 + Math.random() * 4.5;
      }
    }

    if (params.onFoot || params.pushingBike) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.prevEngineRatio = 0;
    } else {
      const lv = Math.max(0, Math.min(3, Math.floor(params.exhaustLevel)));
      const ratio = Math.min(1.25, Math.abs(params.speed) / Math.max(1, params.maxSpeed));
      if (lv !== this.lastExhaustLevel && this.engineOsc && this.engineSubOsc && this.engineFilter && this.engineSubGain) {
        this.lastExhaustLevel = lv;
        // 4 genuinely distinct exhaust voices: Lv0 Standar -> Lv1 Bobokan -> Lv2 Racing Bass -> Lv3 Brong Sport!
        this.engineOsc.type = lv >= 2 ? 'square' : 'sawtooth';
        this.engineSubOsc.type = lv === 3 ? 'sawtooth' : 'triangle';
        this.engineSubGain.gain.setTargetAtTime(lv === 0 ? 0.42 : lv === 1 ? 0.72 : lv === 2 ? 0.85 : 0.62, now, 0.05);
        this.engineFilter.Q.setTargetAtTime(lv === 0 ? 1.3 : lv === 1 ? 2.0 : lv === 2 ? 3.2 : 4.1, now, 0.05);
      }

      const baseHz =
        lv === 0
          ? 52 + ratio * 54
          : lv === 1
            ? 43 + ratio * 50
            : lv === 2
              ? 39 + ratio * 66
              : 48 + ratio * 92;
      const subMult = lv === 3 ? 1.505 : 0.5;
      const cutoffHz =
        lv === 0
          ? 200 + ratio * 380
          : lv === 1
            ? 240 + ratio * 480
            : lv === 2
              ? 320 + ratio * 660
              : 440 + ratio * 960;
      const volBase = lv === 0 ? 0.045 : lv === 1 ? 0.062 : lv === 2 ? 0.078 : 0.095;
      const volSpan = lv === 0 ? 0.065 : lv === 1 ? 0.082 : lv === 2 ? 0.1 : 0.12;

      this.engineOsc?.frequency.setTargetAtTime(baseHz, now, 0.05);
      this.engineSubOsc?.frequency.setTargetAtTime(baseHz * subMult, now, 0.05);
      this.engineFilter?.frequency.setTargetAtTime(cutoffHz, now, 0.06);
      this.engineGain?.gain.setTargetAtTime(volBase + ratio * volSpan, now, 0.05);

      // Subtle authentic decel exhaust crackle/pop when letting off throttle with Racing / Brong Knalpot!
      if (this.popCooldown > 0) this.popCooldown -= dt;
      if (lv >= 2 && this.prevEngineRatio > 0.65 && ratio < this.prevEngineRatio - 0.12 && this.popCooldown <= 0) {
        this.playExhaustPop(0.04, lv);
        this.popCooldown = 1.6;
      }
      this.prevEngineRatio = ratio;

      if (params.lowDurability && ratio > 0.25 && !this.muted) {
        this.sputterTimer -= dt;
        if (this.sputterTimer <= 0) {
          this.playEngineSputter();
          this.sputterTimer = 1.4 + Math.random() * 1.4;
        }
      }
    }
  }

  public playTrafficJamHorn(
    variant: 'car_short' | 'car_long' | 'angkot' | 'motor',
    distance: number
  ): void {
    const nowMs = performance.now();
    if (nowMs - this.lastJamHornMs < 340) return;
    this.lastJamHornMs = nowMs;
    this.jamHornsTriggered += 1;

    if (!this.ctx || !this.sfxBus || this.muted) return;
    const atten = Math.max(0.18, Math.min(1, 1 - distance / 28));
    const now = this.ctx.currentTime;

    const triggerTone = (
      startOffset: number,
      dur: number,
      f1: number,
      f2: number,
      peak: number,
      wave: OscillatorType = 'sawtooth'
    ) => {
      if (!this.ctx || !this.sfxBus) return;
      const t = now + startOffset;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = wave;
      osc2.type = 'triangle';
      osc1.frequency.value = f1;
      osc2.frequency.value = f2;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = (f1 + f2) * 1.15;
      filter.Q.value = 1.25;

      const env = this.ctx.createGain();
      const vol = peak * atten;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(vol, t + 0.018);
      env.gain.setValueAtTime(vol * 0.92, t + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.sfxBus);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    };

    const jitter = 0.96 + Math.random() * 0.08;
    if (variant === 'car_short') {
      // Classic crisp Indonesian car double-honk: "TIN-TIN!"
      triggerTone(0, 0.12, 392 * jitter, 494 * jitter, 0.13);
      triggerTone(0.16, 0.14, 392 * jitter, 494 * jitter, 0.125);
    } else if (variant === 'car_long') {
      // Impatient sustained jam horn: "TOOOOOT!"
      triggerTone(0, 0.42, 345 * jitter, 434 * jitter, 0.135);
    } else if (variant === 'angkot') {
      // Punchy dual-tap Angkot horn: "TIIIT-TIIIT!"
      triggerTone(0, 0.18, 308 * jitter, 386 * jitter, 0.14, 'square');
      triggerTone(0.24, 0.22, 308 * jitter, 386 * jitter, 0.13, 'square');
    } else {
      // Sharp scooter horn: "TIIN-TIIN!"
      triggerTone(0, 0.09, 555 * jitter, 695 * jitter, 0.105, 'square');
      triggerTone(0.13, 0.1, 555 * jitter, 695 * jitter, 0.1, 'square');
    }
  }

  private playDistantTrafficHorn(intensity: number): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const isCar = Math.random() > 0.38;
    const baseFreq = isCar ? 335 + Math.random() * 70 : 515 + Math.random() * 85;
    const taps = intensity > 0.55 && Math.random() > 0.4 ? [0, 0.17] : [0];
    const duration = isCar ? 0.18 + Math.random() * 0.18 : 0.11;

    for (const off of taps) {
      const t = now + off;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.value = baseFreq;
      osc2.frequency.value = baseFreq * 1.25;

      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 840;
      band.Q.value = 1.3;

      const env = this.ctx.createGain();
      const peak = 0.075 * intensity;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.02);
      env.gain.setValueAtTime(peak, t + duration * 0.72);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc1.connect(band);
      osc2.connect(band);
      band.connect(env);
      env.connect(this.sfxBus);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + duration + 0.02);
      osc2.stop(t + duration + 0.02);
    }
  }

  public playCourierHorn(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    for (const offset of [0, 0.14]) {
      const start = now + offset;
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscB.type = 'square';
      oscA.frequency.value = 460;
      oscB.frequency.value = 580;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1650;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
      gain.gain.setValueAtTime(0.1, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.115);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + 0.13);
      oscB.stop(start + 0.13);
    }
  }

  public playOrderPing(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const t = now + idx * 0.07;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playFuelPump(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [280, 340, 420, 520].forEach((freq, idx) => {
      const t = now + idx * 0.08;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 1.15, t + 0.07);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  public playEatMunch(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.14, 0.28].forEach((offset) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.09);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  public playEngineSputter(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, now);
    osc.frequency.linearRampToValueAtTime(42, now + 0.14);
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 280;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playMutualCrash(): void {
    this.playCrash();
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t = this.ctx.currentTime + 0.12;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playGhostVanish(): void {
    this.playGhostWhisper();
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 1.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  public playPlotTwistChord(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [329.63, 311.13, 293.66, 220.0].forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playFootstep(wet: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(wet ? 190 : 125, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.06);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCrash(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    thud.connect(thudGain);
    thudGain.connect(this.sfxBus);
    thud.start(now);
    thud.stop(now + 0.28);

    const len = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = 620;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    noise.connect(bpf);
    bpf.connect(nGain);
    nGain.connect(this.sfxBus);
    noise.start(now);
  }

  public playBump(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playParkirWhistle(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 2150;

    const trill = this.ctx.createOscillator();
    trill.frequency.value = 28;
    const trillGain = this.ctx.createGain();
    trillGain.gain.value = 95;
    trill.connect(trillGain);
    trillGain.connect(osc.frequency);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.085, now + 0.025);
    env.gain.setValueAtTime(0.08, now + 0.26);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    trill.start(now);
    osc.stop(now + 0.36);
    trill.stop(now + 0.36);
  }

  public playDeliverySuccess(fastBonus: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = fastBonus ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playAngryGrumble(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [240, 210, 260, 185, 165].forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.82, t + 0.065);

      const lpf = this.ctx!.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 640;

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);

      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.075);
    });
  }

  public playMountToggle(mounting: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = mounting ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(mounting ? 95 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(mounting ? 175 : 95, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCatMeow(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(860, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playUpgradeBuy(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 587.33, 880].forEach((freq, idx) => {
      const t = now + idx * 0.07;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playPickupChime(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 659.25].forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playRivalSteal(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [390, 290].forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const lpf = this.ctx!.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 900;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playBegalAlert(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.2].forEach((offset) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(310, t + 0.16);
      const lpf = this.ctx!.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 820;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playGhostWhisper(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.95);

    const vib = this.ctx.createOscillator();
    vib.frequency.value = 7.5;
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = 26;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);

    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    vib.start(now);
    osc.stop(now + 1.05);
    vib.stop(now + 1.05);
  }

  public playPoliceWhistle(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.24].forEach((offset) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 2680;
      const trill = this.ctx!.createOscillator();
      trill.frequency.value = 34;
      const trillG = this.ctx!.createGain();
      trillG.gain.value = 140;
      trill.connect(trillG);
      trillG.connect(osc.frequency);
      const env = this.ctx!.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.11, t + 0.02);
      env.gain.setValueAtTime(0.1, t + 0.16);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      osc.connect(env);
      env.connect(this.sfxBus!);
      osc.start(t);
      trill.start(t);
      osc.stop(t + 0.22);
      trill.stop(t + 0.22);
    });
  }

  public playCoffeeSip(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }
}
