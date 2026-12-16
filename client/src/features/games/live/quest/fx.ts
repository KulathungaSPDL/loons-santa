/** Tiny Web Audio sound kit for the quest. No audio files: everything is synthesised. */
let audio: AudioContext | null = null;
function ctx() {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume(); return audio; } catch { return null; }
}

function tone(f: number, { at = 0, dur = 1.1, type = 'sine' as OscillatorType, vol = 0.16, slide = 0 } = {}) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ at = 0, dur = 0.25, vol = 0.2, freq = 2500, q = 1, type = 'bandpass' as BiquadFilterType } = {}) {
  const a = ctx();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(a.currentTime + at);
}

export const sfx = {
  /** Ice cracking open. */
  crack() { noise({ dur: 0.18, freq: 4200, q: 0.7, vol: 0.35 }); tone(1800, { dur: 0.12, type: 'triangle', vol: 0.05, slide: -900 }); },
  /** Ice freezing over again. */
  freeze() { noise({ dur: 0.5, freq: 7000, q: 2, vol: 0.12 }); tone(600, { dur: 0.4, type: 'sine', vol: 0.05, slide: -300 }); },
  match() { [784, 988, 1319].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.9, vol: 0.12 })); },
  combo(n: number) { [659, 784, 988, 1175, 1319, 1568].slice(0, Math.min(6, n + 2)).forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.5, type: 'triangle', vol: 0.08 })); },
  solved() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.09, dur: 1.4, vol: 0.13 })); noise({ at: 0.3, dur: 0.8, freq: 8000, q: 0.5, vol: 0.05 }); },
  tick() { noise({ dur: 0.03, freq: 3000, q: 8, vol: 0.25 }); },
  clunk() { tone(140, { dur: 0.18, type: 'square', vol: 0.06, slide: -60 }); noise({ dur: 0.08, freq: 800, vol: 0.2 }); },
  wrong() { tone(150, { dur: 0.35, type: 'sawtooth', vol: 0.07, slide: -60 }); tone(155, { dur: 0.35, type: 'sawtooth', vol: 0.05, slide: -60 }); },
  whoosh() { noise({ dur: 0.45, freq: 900, q: 0.6, vol: 0.18, type: 'lowpass' }); },
  splash() { noise({ dur: 0.6, freq: 1500, q: 0.4, vol: 0.18 }); tone(420, { at: 0.05, dur: 0.25, vol: 0.04, slide: 400 }); },
  bell(i: number) {
    const f = [392, 523.25, 659.25, 783.99][i] ?? 523.25;
    tone(f, { dur: 2.2, vol: 0.16 }); tone(f * 2.76, { dur: 0.9, vol: 0.05 }); tone(f * 5.4, { dur: 0.4, vol: 0.025 });
  },
  lantern(on: boolean) { tone(on ? 880 : 440, { dur: 0.35, type: 'triangle', vol: 0.06, slide: on ? 300 : -150 }); },
  jingle() { [1568, 1760, 1568, 2093].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.3, type: 'triangle', vol: 0.05 })); },
  alarm() { [0, 0.25].forEach((at) => tone(520, { at, dur: 0.2, type: 'square', vol: 0.05, slide: -200 })); },
  /** Snare-style roll for big reveals. */
  drumroll(sec = 2.2) { for (let t = 0; t < sec; t += 0.045) noise({ at: t, dur: 0.05, freq: 1800, q: 0.8, vol: 0.05 + (t / sec) * 0.12 }); },
  /** Reveal sting: triumphant or "dun dun dun". */
  sting(good: boolean) {
    if (good) [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.08, dur: 1, type: 'triangle', vol: 0.12 }));
    else [311, 294, 277].forEach((f, i) => tone(f, { at: i * 0.32, dur: i === 2 ? 1.2 : 0.3, type: 'sawtooth', vol: 0.06 }));
  },
  pop() { tone(660, { dur: 0.12, type: 'sine', vol: 0.1, slide: 500 }); },
  vaultOpen() { tone(80, { dur: 1.6, type: 'sawtooth', vol: 0.05, slide: 40 }); this.solved(); },
};
