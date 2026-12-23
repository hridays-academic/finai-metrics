import { ON_PREVIEW_HOST } from "./features";
import { getSound } from "./prefs";
import { flightTimes } from "./rise";

// Phase 30: Skyline's sounds. Finished sounds by sound designers and field
// recordists, all CC0 (docs/claude/assets.md), only shortened, turned down and
// faded by scripts/skyline/sounds.py. Nothing loads until sound is turned on.
// Two layers: the wind and the propeller for as long as you are away, and one
// short sound over them. Bricks and coins may overlap, as they do in life.
export const SOUND_SETS = [
  { id: "clicks", name: "Soft clicks", note: "Small switches and a tap on glass. A steady hum in the air." },
  { id: "desk", name: "Wood and paper", note: "Cards, books and wood on a desk. An old propeller and wind in trees." },
  { id: "real", name: "Real bricks and coins", note: "Recordings of toy bricks and coins on a table. A small plane." },
] as const;
export type SoundSet = (typeof SOUND_SETS)[number]["id"];

/** One short sound for each result; the 0 is an engine that coughs and stops. */
export type SoundName = "tap" | "send" | "no" | "0" | "25" | "50" | "85" | "100" | "brick1" | "brick2" | "brick3" | "land1" | "land2" | "land3" | "coin" | "engine";
const SHORT: SoundName[] = ["tap", "send", "no", "0", "25", "50", "85", "100", "brick1", "brick2", "brick3", "land1", "land2", "land3", "coin", "engine"];
const BEDS = ["wind", "prop"] as const;
type Bed = (typeof BEDS)[number];

/** The set the site uses until Hriday picks. */
export const DEFAULT_SET: SoundSet = "real";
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
interface Playing {
  src: AudioBufferSourceNode;
  gain: GainNode;
  until: number;
}
let playing: Playing | null = null;
let beds: Playing[] = [];
/** Goes up on every hush, so a sound still loading knows it is too late. */
let turn = 0;

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function load(a: AudioContext, set: SoundSet, name: SoundName | Bed): Promise<AudioBuffer> {
  const url = `/sounds/${set}/${name}.${(BEDS as readonly string[]).includes(name) ? "mp3" : "wav"}`;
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
export function readySounds(set: SoundSet = soundSet()): Promise<unknown> {
  const a = audio();
  return a ? Promise.allSettled([...SHORT, ...BEDS].map((n) => load(a, set, n))) : Promise.resolve();
}

function fade(p: Playing, t: number, secs: number) {
  if (p.until <= t) return;
  const g = p.gain.gain;
  const v = g.value;
  g.cancelScheduledValues(t);
  g.setValueAtTime(v, t);
  g.linearRampToValueAtTime(0, t + secs);
  p.src.stop(t + secs + 0.01);
  p.until = t + secs;
}

/** Play one sound of a set, whatever the sound setting says (the sounds page asks for it). */
export async function playSound(set: SoundSet, name: SoundName, { over = false, after = 0 } = {}): Promise<void> {
  const a = audio();
  if (!a) return;
  const asked = a.currentTime;
  const mine = turn;
  let buffer: AudioBuffer;
  try {
    buffer = await load(a, set, name);
  } catch {
    return;
  }
  // Late is worse than silent.
  if (mine !== turn || a.currentTime - asked > after + 0.12) return;
  const t = Math.max(a.currentTime, asked + after);
  if (!over && playing) fade(playing, a.currentTime, 0.05);
  const src = a.createBufferSource();
  const gain = a.createGain();
  src.buffer = buffer;
  src.connect(gain).connect(a.destination);
  src.start(t);
  if (!over) playing = { src, gain, until: t + buffer.duration };
}

/** The wind and the propeller while you are away, following how far the plane is. */
async function flyBeds(set: SoundSet, tier: number): Promise<void> {
  const a = audio();
  const F = flightTimes(tier);
  if (!a) return;
  const asked = a.currentTime;
  const mine = turn;
  let two: AudioBuffer[];
  try {
    two = await Promise.all(BEDS.map((b) => load(a, set, b)));
  } catch {
    return;
  }
  if (mine !== turn || a.currentTime - asked > 0.25) return;
  const now = a.currentTime;
  const at = (s: number) => Math.max(now, asked + s);
  beds = two.map((buffer, i) => {
    const wind = i === 0;
    const src = a.createBufferSource();
    const gain = a.createGain();
    const g = gain.gain;
    src.buffer = buffer;
    src.connect(gain).connect(a.destination);
    // The propeller is near at the start and the end; the wind is loudest between them.
    const far = wind ? 1 : 0.45;
    g.setValueAtTime(0, now);
    g.linearRampToValueAtTime(wind ? 0.35 : 1, at(0.22));
    if (F.fill) {
      // A 100: up out of the air, silence while the word fills with gold, then home.
      g.linearRampToValueAtTime(far, at(F.word * 0.45));
      g.linearRampToValueAtTime(0, at(F.word));
      g.setValueAtTime(0, at(F.word + F.fill + 0.2));
      g.linearRampToValueAtTime(far, at(F.away - 0.7));
    } else g.linearRampToValueAtTime(far, at(F.away * 0.5));
    g.linearRampToValueAtTime(wind ? 0.35 : 0.8, at(F.away - 0.3));
    g.linearRampToValueAtTime(0, at(F.away + 0.25));
    src.start(now);
    src.stop(at(F.away + 0.3));
    return { src, gain, until: at(F.away + 0.3) };
  });
}

function hush() {
  turn++;
  const t = ctx?.currentTime ?? 0;
  if (playing) fade(playing, t, 0.06);
  for (const b of beds) fade(b, t, 0.12);
  playing = null;
  beds = [];
}

/** The sounds page plays the real animation with sound, whatever the setting says. */
let audition = false;
export const setAudition = (on: boolean) => {
  audition = on;
};
const on = () => audition || getSound();
const play = (name: SoundName, how?: { over?: boolean; after?: number }) => {
  if (on()) void playSound(soundSet(), name, how);
};
const RESULT: SoundName[] = ["100", "85", "50", "25"];
let brick = 0;
let coin = 0;
let nextCoin = 0;

export const SKY_SOUND = {
  ready: () => on() && void readySounds(),
  /** A key pressed in the answer box. */
  tap: () => play("tap"),
  send: () => play("send"),
  /** The answer wasn't taken. */
  no: () => play("no"),
  /** With the name on the page. A 100 waits for the gold to fill it. */
  result: (tier: number) => RESULT[tier] && play(RESULT[tier], { after: flightTimes(tier).fill }),
  /** Without the flight (reduced motion, or no 3D): just the sound. */
  still: (tier: number) => play(RESULT[tier] ?? "0"),
  /** The propeller and the wind, for as long as you are away. */
  fly: (tier: number) => on() && void flyBeds(soundSet(), tier),
  /** A tap on the parked plane. */
  engine: () => play("engine"),
  /** The propeller coughs once and stops. This is the sound of a 0. */
  cough: () => play("0"),
  brick: () => play((["brick1", "brick2", "brick3"] as const)[brick++ % 3], { over: true }),
  /** Coins landing. They come many to a frame; you hear one now and then, unevenly. */
  land() {
    const t = performance.now();
    if (t < nextCoin) return;
    nextCoin = t + [70, 115, 85, 140, 95][coin % 5];
    play((["land1", "land2", "land3"] as const)[coin++ % 3], { over: true });
  },
  /** One coin tapped. */
  coin: () => play("coin"),
  /** A tap skipped the flight: everything fades away. */
  hush,
};
