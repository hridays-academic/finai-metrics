import { getSound } from "./prefs";

// Ripple's chiptune blips (phase 18): a square wave for a few milliseconds.
// Silent unless Settings > Sound is On (off by default). Made in the browser,
// no sound files.
let ctx: AudioContext | null = null;

export function blip(freq: number, ms = 70, volume = 0.05): void {
  if (!getSound()) return;
  try {
    ctx ??= new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain).connect(ctx.destination);
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.start(t);
    osc.stop(t + ms / 1000);
  } catch {
    // no audio here: silence
  }
}

export const SOUND = {
  clue: () => blip(660, 60),
  sink: () => { blip(220, 90); setTimeout(() => blip(165, 120), 90); },
  splash: () => { blip(523, 60); setTimeout(() => blip(784, 80), 70); },
  hit: () => blip(988, 90),
  tick: () => blip(440, 25, 0.03),
};
