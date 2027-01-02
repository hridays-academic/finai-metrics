// Skyline (phase 22): small helpers shared by the game, Home and Me.
import { useSyncExternalStore } from "react";

// Phase 30: each score's name and colour, the same for every company, every
// day. The name always shows with the colour. (The colours are --t-* in
// styles/step.css, one set for white and one for navy.)
export const TIER_NAMES = ["Skyline", "Soaring", "Airborne", "Lift-off", "Grounded"] as const;
/** For pictures and light: gold, violet, sky blue, coral, grey. */
export const TIER_COLOURS = ["#ffd23f", "#b79bff", "#6fc3ff", "#ff8f7a", "#a9b3cc"] as const;
export const TIER_POINTS = [100, 85, 50, 25, 0] as const;
export const TIER_ICON = ["star", "sun", "half", "dot", "shut"] as const;
// Phase 27: the hidden level (0 to 25) picks one of nine buildings. Mirrors
// the server's BUILDINGS (services/skyline.py); players see the name only.
// The one line that says what the game is (Hriday's words, phase 27): Home,
// the page title, link previews (vite.config.ts repeats it) and the footer.
export const SKYLINE_LINE = "Build an enterprise. The better your choices, the bigger your skyline.";

/** Phase 41, DRAFT: Home's one headline and one line. */
export const HOME_TITLE = "Play the daily Skyline";
export const HOME_LINE = "Answer five quick business questions and grow a shed into a city.";

/** Phase 33, DRAFT: the small line in link previews (vite.config.ts repeats it) and in shared text. */
export const IDEAS_LINE = "Five quick questions on business and economics, every day.";

export const LEVEL_MOVE = [5, 3, 2, 1, 0] as const; // by tier: 100, 85, 50, 25, 0
export const LEVEL_MAX = 25;
export const BUILDING_LOW = [0, 1, 3, 5, 8, 11, 14, 18, 22] as const;
/** DRAFT names (vault: Phase 27 prompt, Part F). */
export const BUILDING_NAMES = ["Shed", "Market stall", "Corner shop", "Store", "Factory", "Office tower", "Mansion", "Skyscraper", "The skyline"] as const;

export function buildingFor(level: number): number {
  const l = Math.max(0, Math.min(LEVEL_MAX, level));
  let b = 0;
  BUILDING_LOW.forEach((low, i) => {
    if (l >= low) b = i;
  });
  return b;
}

/** How far the next building is, when an answer left yours as it was: "2 steps to the Factory". Nothing once you have the last one. DRAFT. */
export function stepsTo(before: number, after: number): string | null {
  const b = buildingFor(after);
  if (buildingFor(before) !== b || b === BUILDING_NAMES.length - 1) return null;
  const n = BUILDING_LOW[b + 1] - after;
  return `${n} ${n === 1 ? "step" : "steps"} to the ${BUILDING_NAMES[b + 1].replace("The skyline", "Skyline")}`;
}

/** A place's name on its own: "the fishing harbour" becomes "Fishing harbour". */
export const placeTitle = (name: string) => {
  const s = name.replace(/^the /, "");
  return s[0].toUpperCase() + s.slice(1);
};

/** The level after each turn: it never goes down and never passes 25. */
export function levelsFor(tiers: number[]): number[] {
  let level = 0;
  return tiers.map((t) => (level = Math.min(LEVEL_MAX, level + (LEVEL_MOVE[t] ?? 0))));
}

// Phase 26: five turns of 100; naming the company is gone (the sign is covered until the end).
export const MAX_DAY = 500;

// Share text: one square per turn (emojis only in share text, voice.md).
const SQUARE = ["🟨", "🟪", "🟦", "🟧", "⬛"];
export function shareText(number: number, tiers: number[], total: number, ideas = false): string {
  return [`Stackly Skyline #${number}`, tiers.map((t) => SQUARE[t] ?? "⬛").join(""), `${total} / ${MAX_DAY}`, ...(ideas ? [IDEAS_LINE] : []), "stackslymetrics.com"].join("\n");
}

// "Play without the clock" (Settings): same points, no 30 seconds.
const NO_CLOCK = "stackly-skyline-noclock";
const listeners = new Set<() => void>();
export function getNoClock(): boolean {
  try {
    return localStorage.getItem(NO_CLOCK) === "on";
  } catch {
    return false;
  }
}
export function setNoClock(on: boolean): void {
  try {
    if (on) localStorage.setItem(NO_CLOCK, "on");
    else localStorage.removeItem(NO_CLOCK);
  } catch {
    /* private mode: this visit only */
  }
  listeners.forEach((f) => f());
}
export function useNoClock(): boolean {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    getNoClock,
    getNoClock
  );
}

// Still pictures instead of the 3D scene (weak devices, no WebGL, or the test tools).
const STILLS = "stackly-skyline-stills";
export function forcedStills(): boolean {
  try {
    return sessionStorage.getItem(STILLS) === "on";
  } catch {
    return false;
  }
}
export function setForcedStills(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(STILLS, "on");
    else sessionStorage.removeItem(STILLS);
  } catch {
    /* ignore */
  }
}

// Phase 24: stills on a clear background, lit by day or by night.
export function stillUrl(trade: string, stage: number, grand: boolean, night?: boolean): string {
  const n = night ?? (typeof document === "undefined" || document.documentElement.getAttribute("data-mode") !== "light");
  return `/skyline/stills/${trade}-${stage}-${grand ? "g" : "p"}-${n ? "night" : "day"}.png`;
}

// Phase 26: a day part-way through is kept in this tab, so a refresh carries on. Opening it from a list of days starts again.
export const runKey = (n: number) => `stackly-skyline-run-${n}`;
export function forgetRun(n: number): void {
  try {
    sessionStorage.removeItem(runKey(n));
  } catch {
    /* no storage here: nothing was kept */
  }
}

// Signed out, a day is kept as played in this browser only (nothing is sent).
const PLAYED = "stackly-skyline-played";
export function playedHere(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYED) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  } catch {
    return [];
  }
}
export function markPlayedHere(n: number): void {
  try {
    localStorage.setItem(PLAYED, JSON.stringify([...new Set([...playedHere(), n])].slice(-60)));
  } catch {
    /* private mode */
  }
}

/** The Ready button counts down from here, then the 30 seconds start by themselves. */
export const READY = 5;
export const readyLeft = (seenAt: number, now = Date.now()): number => Math.min(READY, Math.max(0, Math.ceil((seenAt + READY * 1000 - now) / 1000)));

/** Milliseconds left in a turn, or null when the clock must not be read: an answer is being checked, or was just scored
 *  (a slow device can tick once more before the clock stops, and that tick once turned a 100 into "no answer in time"). */
export const clockLeft = (deadline: number | null, checking: boolean, now = Date.now()): number | null => (deadline === null || checking ? null : deadline - now);
