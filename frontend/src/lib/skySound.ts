import { ON_PREVIEW_HOST } from "./features";
import { getSound } from "./prefs";

// Phase 28: Skyline's eight sounds. Real recordings from one open library
// (CC0; docs/claude/assets.md), cut by scripts/skyline/sounds.py in three
// sets. Nothing loads until sound is turned on, and only one plays at a time:
// the next one fades the last away. A 0 has no sound.
export const SOUND_SETS = [
  { id: "wood", name: "Wooden bars" },
  { id: "thumb", name: "Thumb piano" },
  { id: "soft", name: "Soft bells" },
] as const;
export type SoundSet = (typeof SOUND_SETS)[number]["id"];

/** The files. A 100 is two: the climb, then the bell above the clouds. */
export type SoundName = "tap" | "send" | "no" | "25" | "50" | "85" | "100" | "bell" | "coin";
const NAMES: SoundName[] = ["tap", "send", "no", "25", "50", "85", "100", "bell", "coin"];

/** The set the site uses until Hriday picks. */
export const DEFAULT_SET: SoundSet = "wood";
const SET_KEY = "stackly-preview-sounds";

/** Previews can wear another set (from #/sounds), for this tab only. */
export function soundSet(): SoundSet {
  if (!ON_PREVIEW_HOST) return DEFAULT_SET;
  try {
    const kept = sessionStorage.getItem(SET_KEY);
    return SOUND_SETS.find((s) => s.id === kept)?.id ?? DEFAULT_SET;
  } catch {
    return DEFAULT_SET;
  }
}
export function wearSet(set: SoundSet): void {
  try {
    sessionStorage.setItem(SET_KEY, set);
  } catch {
    // no storage here: the default stays
  }
}

let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();
let playing: { src: AudioBufferSourceNode; gain: GainNode; until: number } | null = null;

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function load(a: AudioContext, set: SoundSet, name: SoundName): Promise<AudioBuffer> {
  const url = `/sounds/${set}/${name}.mp3`;
  let b = buffers.get(url);
  if (!b) {
    b = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url))))
      .then((d) => a.decodeAudioData(d));
    b.catch(() => buffers.delete(url)); // try again next time
    buffers.set(url, b);
  }
  return b;
}

/** Fetch a set ahead of time, so the first sound isn't late. */
export function readySounds(set: SoundSet = soundSet()): void {
  const a = audio();
  if (a) for (const n of NAMES) void load(a, set, n).catch(() => undefined);
}

/** Play one sound of a set now, whatever the sound setting says (the sounds page asks for it). */
export async function playSound(set: SoundSet, name: SoundName): Promise<void> {
  const a = audio();
  if (!a) return;
  const asked = performance.now();
  let buffer: AudioBuffer;
  try {
    buffer = await load(a, set, name);
  } catch {
    return;
  }
  // Late is worse than silent.
  if (performance.now() - asked > 400) return;
  const t = a.currentTime;
  if (playing && playing.until > t) {
    playing.gain.gain.setValueAtTime(1, t);
    playing.gain.gain.linearRampToValueAtTime(0, t + 0.07);
    playing.src.stop(t + 0.08);
  }
  const src = a.createBufferSource();
  const gain = a.createGain();
  src.buffer = buffer;
  src.connect(gain).connect(a.destination);
  src.start(t);
  playing = { src, gain, until: t + buffer.duration };
}

const play = (name: SoundName) => {
  if (getSound()) void playSound(soundSet(), name);
};
const RESULT: SoundName[] = ["100", "85", "50", "25"];

export const SKY_SOUND = {
  ready: () => getSound() && readySounds(),
  /** A key pressed in the answer box. */
  tap: () => play("tap"),
  send: () => play("send"),
  /** The answer wasn't taken. */
  no: () => play("no"),
  /** By tier: the same note, an octave higher each time. A 0 is silent. */
  result: (tier: number) => RESULT[tier] && play(RESULT[tier]),
  /** The propeller and the wind, for as long as you are away. */
  fly: (_tier: number, _seconds: number) => undefined,
  /** A tap on the parked plane. */
  engine: () => undefined,
  /** The propeller coughs once and stops. */
  cough: () => undefined,
  brick: () => undefined,
  /** Coins landing. */
  land: () => undefined,
  /** The pile settling, or one coin tapped. */
  coin: () => play("coin"),
};
