import { getSound } from "./prefs";

// Phase 26: Skyline's result sounds, made in the browser (no files, nothing
// to license). Silent unless sound is on (off by default; the switch on the
// game screen and Settings > Sound are the same setting).
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!getSound()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(a: AudioContext, freq: number, at: number, ms: number, vol: number, type: OscillatorType = "sine", slideTo?: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + ms / 1000);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
  o.connect(g).connect(a.destination);
  o.start(at);
  o.stop(at + ms / 1000 + 0.02);
}

function noise(a: AudioContext, at: number, ms: number, vol: number, filter: BiquadFilterType, freq: number) {
  const n = Math.max(1, Math.floor((a.sampleRate * ms) / 1000));
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  let s = 7;
  for (let i = 0; i < n; i++) {
    s = (s * 16807) % 2147483647;
    d[i] = (s / 2147483647) * 2 - 1;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
  src.connect(f).connect(g).connect(a.destination);
  src.start(at);
}

const clinks = (a: AudioContext, at: number, n: number) => {
  for (let i = 0; i < n; i++) tone(a, 2400 + ((i * 397) % 1300), at + i * 0.06 + ((i * 13) % 5) * 0.01, 120, 0.03, "triangle");
};

export const SKY_SOUND = {
  /** By tier. */
  result(tier: number) {
    if (tier === 0 || tier === 1) this.chord();
    else if (tier === 2) this.pop();
    else this.small();
  },
  /** 25: a click and a small bell. */
  small() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    noise(a, t, 30, 0.08, "highpass", 3000);
    tone(a, 1320, t + 0.05, 600, 0.05);
    tone(a, 2640, t + 0.05, 300, 0.015);
  },
  /** 50: a cheerful pop. */
  pop() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    tone(a, 620, t, 140, 0.1, "sine", 240);
    noise(a, t, 40, 0.05, "bandpass", 1200);
  },
  /** 85: a warm chord. */
  chord() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    for (const [f, v] of [[261.6, 0.05], [329.6, 0.04], [392, 0.04], [523.3, 0.02]] as const) {
      tone(a, f, t, 1100, v, "triangle");
    }
  },
  /** Coins landing on the pile, for as long as they pour. */
  coins(n: number, ms: number) {
    const a = audio();
    if (!a) return;
    for (let i = 0; i < n; i++) tone(a, 2300 + ((i * 397) % 1500), a.currentTime + ((i + ((i * 7) % 5) * 0.12) * ms) / n / 1000, 110, 0.026, "triangle");
  },
  /** Something heavy lands; k is how heavy (0 to 1). On the same frame as the hit. */
  thud(k: number) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    tone(a, 78 + 60 * (1 - k), t, 220 + 700 * k, 0.09 + 0.2 * k, "sine", 34 + 20 * (1 - k));
    noise(a, t, 90 + 380 * k, 0.05 + 0.11 * k, "lowpass", 260 + 500 * (1 - k));
  },
  /** One firework: a soft crack and a shimmer. */
  firework(i: number) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    noise(a, t, 260, 0.05, "bandpass", 700 + ((i * 311) % 600));
    noise(a, t + 0.12, 700, 0.018, "highpass", 4200);
  },
  /** The crowd: a warm rising breath of voices, and a bright chord. */
  cheer() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    for (const f of [420, 610, 860, 1150]) noise(a, t + (f % 7) * 0.02, 1700, 0.02, "bandpass", f);
    for (const [f, v] of [[261.6, 0.045], [329.6, 0.04], [392, 0.04], [523.3, 0.035], [659.3, 0.025]] as const) tone(a, f, t + 0.05, 2200, v, "triangle");
  },
  /** A bicycle bell. */
  bell() {
    const a = audio();
    if (!a) return;
    for (const d of [0, 0.13]) {
      tone(a, 2093, a.currentTime + d, 420, 0.035);
      tone(a, 3520, a.currentTime + d, 260, 0.014);
    }
  },
  /** 0: a slow fly, then a flat "pfft". */
  fly() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    const o = a.createOscillator();
    const lfo = a.createOscillator();
    const lg = a.createGain();
    const g = a.createGain();
    o.type = "sawtooth";
    o.frequency.value = 190;
    lfo.frequency.value = 23;
    lg.gain.value = 18;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.025, t + 0.1);
    g.gain.setValueAtTime(0.025, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    o.connect(g).connect(a.destination);
    o.start(t);
    lfo.start(t);
    o.stop(t + 1.05);
    lfo.stop(t + 1.05);
    noise(a, t + 1.15, 160, 0.06, "bandpass", 700);
  },
  /** A supercar: two chirps as the lights flash, then the engine revs twice (timed to its little show). */
  rev() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    for (const d of [0.07, 0.5]) tone(a, 1760, t + d, 90, 0.03, "square");
    const f = a.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t + 1.4);
    for (const [at, v] of [[1.55, 0.07], [1.95, 0.03], [2.15, 0.1], [2.7, 0.02], [3.0, 0.0001]]) g.gain.exponentialRampToValueAtTime(v, t + at);
    f.connect(g).connect(a.destination);
    for (const [k, type] of [[1, "sawtooth"], [2.01, "sawtooth"], [0.5, "square"]] as const) {
      const o = a.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(52 * k, t + 1.4);
      for (const [at, hz] of [[1.62, 150], [1.95, 78], [2.3, 215], [2.75, 70], [3.0, 55]]) o.frequency.exponentialRampToValueAtTime(hz * k, t + at);
      o.connect(f);
      o.start(t + 1.4);
      o.stop(t + 3.05);
    }
  },
  /** One letter of the name (i of n): a soft note that climbs, and a warm chord for the last. */
  letter(i: number, n: number) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    const scale = [0, 2, 4, 7, 9];
    const top = i >= n - 1;
    // Climb about an octave and a half, however long the name is.
    const step = n > 1 ? Math.round((i / (n - 1)) * 7) : 7;
    const f = 392 * Math.pow(2, (scale[step % 5] + 12 * Math.floor(step / 5)) / 12);
    tone(a, f, t, top ? 1500 : 480, 0.05);
    tone(a, f * 2, t, top ? 900 : 260, 0.014);
    if (top) for (const [k, v] of [[0.5, 0.045], [0.75, 0.035], [1.25, 0.03]] as const) tone(a, f * k, t, 1800, v, "triangle");
  },
  /** The cloth drops and light rolls over the city. */
  unveil() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    noise(a, t, 420, 0.05, "lowpass", 700);
    noise(a, t + 0.3, 1400, 0.022, "highpass", 3600);
    for (const [f, v] of [[196, 0.05], [293.7, 0.035], [392, 0.03]] as const) tone(a, f, t + 0.3, 1900, v, "triangle");
  },
  /** A tapped coin. */
  clink() {
    const a = audio();
    if (!a) return;
    clinks(a, a.currentTime, 1);
  },
};
