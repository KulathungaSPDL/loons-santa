/**
 * Tiny WebAudio engine: synthesised music-box bells + UI chimes.
 * No audio files, nothing plays until the user explicitly turns sound on.
 */
type Note = [midi: number | null, beats: number];

// Original gentle music-box melody (C major, 3/4 feel). null = rest.
const MELODY: Note[] = [
  [76, 1], [79, 1], [84, 1], [83, 2], [79, 1],
  [81, 1], [79, 1], [76, 1], [74, 3],
  [72, 1], [76, 1], [79, 1], [81, 2], [79, 1],
  [77, 1], [76, 1], [74, 1], [76, 3],
  [76, 1], [79, 1], [84, 1], [86, 2], [84, 1],
  [83, 1], [81, 1], [79, 1], [81, 3],
  [79, 1], [77, 1], [76, 1], [74, 1], [72, 1], [74, 1],
  [72, 3], [null, 3],
];
const BASS: number[] = [48, 45, 41, 43, 48, 45, 41, 43, 48, 41, 43, 48];

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private bar = 0;
  private beatInBar = 0;
  private readonly bpm = 92;

  private ensure() {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0;
    this.sfxBus.connect(this.master);
    return this.ctx;
  }

  private bell(dest: AudioNode, freq: number, when: number, vol: number, decay = 1.6) {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, when);
    out.gain.exponentialRampToValueAtTime(vol, when + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    out.connect(dest);
    // Bell partials
    [1, 2.01, 3.98, 5.2].forEach((ratio, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      g.gain.value = [1, 0.35, 0.12, 0.05][i];
      o.connect(g).connect(out);
      o.start(when);
      o.stop(when + decay + 0.05);
    });
  }

  private shimmer(dest: AudioNode, when: number, vol: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(hp).connect(g).connect(dest);
    src.start(when);
  }

  private schedule = () => {
    const ctx = this.ctx!;
    const beat = 60 / this.bpm;
    while (this.nextTime < ctx.currentTime + 0.25) {
      const [midi, beats] = MELODY[this.step];
      if (midi !== null) this.bell(this.musicBus!, midiToHz(midi), this.nextTime, 0.16, 1.4 + beats * 0.4);
      // bass + sleigh-bell shimmer on each beat inside the note
      for (let b = 0; b < beats; b++) {
        const t = this.nextTime + b * beat;
        if (this.beatInBar === 0) {
          this.bell(this.musicBus!, midiToHz(BASS[this.bar % BASS.length]), t, 0.09, 2.4);
        }
        this.shimmer(this.musicBus!, t, this.beatInBar === 0 ? 0.05 : 0.025);
        this.beatInBar = (this.beatInBar + 1) % 3;
        if (this.beatInBar === 0) this.bar++;
      }
      this.nextTime += beats * beat;
      this.step = (this.step + 1) % MELODY.length;
    }
  };

  async setMusic(on: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') await ctx.resume();
    const now = ctx.currentTime;
    this.musicBus!.gain.cancelScheduledValues(now);
    this.musicBus!.gain.setTargetAtTime(on ? 0.9 : 0, now, 0.4);
    if (on && this.timer === null) {
      this.nextTime = now + 0.1;
      this.timer = window.setInterval(this.schedule, 60);
    } else if (!on && this.timer !== null) {
      const id = this.timer;
      this.timer = null;
      window.setTimeout(() => window.clearInterval(id), 50);
    }
  }

  async setSfx(on: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') await ctx.resume();
    this.sfxBus!.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05);
  }

  /** Short UI sounds. Silent unless effects are on. */
  play(kind: 'hover' | 'click' | 'enter' | 'magic') {
    if (!this.ctx || !this.sfxBus || this.sfxBus.gain.value < 0.01) return;
    const t = this.ctx.currentTime + 0.01;
    switch (kind) {
      case 'hover':
        this.bell(this.sfxBus, midiToHz(96), t, 0.04, 0.4);
        break;
      case 'click':
        this.bell(this.sfxBus, midiToHz(88), t, 0.08, 0.6);
        this.bell(this.sfxBus, midiToHz(95), t + 0.06, 0.06, 0.6);
        break;
      case 'enter':
      case 'magic':
        [84, 88, 91, 96, 100].forEach((m, i) => this.bell(this.sfxBus!, midiToHz(m), t + i * 0.07, 0.08, 1.2));
        this.shimmer(this.sfxBus, t, 0.08);
        this.shimmer(this.sfxBus, t + 0.2, 0.06);
        break;
    }
  }
}

export const audioEngine = new AudioEngine();
