import { useSyncExternalStore } from "react";
// Day and night (phase 24). Light mode is day, dark mode is night; this
// keeps one number, p (0 = day, 1 = night), that the garden and the 3D
// building both read, so the sky, the light on the building and the windows
// all change together.
//
// - A switch runs for about 1.6 s. Tapping again part-way turns the same
//   path round from where it is: no jump and no queue.
// - The path is chosen when a switch starts from rest: going to night, the
//   sun sets in the west (left) and the moon rises in the east (right);
//   going to day, the moon sets in the west and the sun rises in the east.
// - Reduced motion or "Still background": no sweep, the new light at once
//   (the garden fades between the two).
// - It follows <html data-mode>, which useTheme sets, so every way of
//   changing the mode (the top bar's button, Settings, the device) is the
//   same switch.

export type Path = "toNight" | "toDay";
export interface Daylight {
  p: number; // 0 day .. 1 night
  target: 0 | 1;
  path: Path;
  moving: boolean;
}

const DURATION = 1600;
type Listener = (d: Daylight) => void;

const listeners = new Set<Listener>();
let state: Daylight = { p: modeNow(), target: modeNow() as 0 | 1, path: "toNight", moving: false };
let raf = 0;
let last = 0;
let observer: MutationObserver | null = null;

function modeNow(): 0 | 1 {
  if (typeof document === "undefined") return 1;
  return document.documentElement.getAttribute("data-mode") === "light" ? 0 : 1;
}

function emit() {
  for (const l of listeners) l(state);
}

export function calm(): boolean {
  if (typeof document === "undefined") return true;
  const root = document.documentElement;
  if (root.getAttribute("data-motion") === "reduced" || root.getAttribute("data-still-bg") === "on") return true;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function tick(now: number) {
  raf = 0;
  const dt = last ? Math.min(64, now - last) : 16;
  last = now;
  const dir = state.target === 1 ? 1 : -1;
  const p = Math.min(1, Math.max(0, state.p + (dir * dt) / DURATION));
  const done = p === state.target;
  state = { ...state, p, moving: !done };
  emit();
  if (!done) raf = requestAnimationFrame(tick);
  else last = 0;
}

/** Turn towards day (0) or night (1). */
export function setDaylightTarget(target: 0 | 1) {
  if (target === state.target && (state.moving || state.p === target)) return;
  if (calm()) {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    state = { p: target, target, path: target === 1 ? "toNight" : "toDay", moving: false };
    emit();
    return;
  }
  // From rest a new path starts; part-way, the same path turns round.
  const atRest = !state.moving;
  state = { ...state, target, path: atRest ? (target === 1 ? "toNight" : "toDay") : state.path, moving: true };
  emit();
  if (!raf) raf = requestAnimationFrame(tick);
}

export function getDaylight(): Daylight {
  return state;
}

export function onDaylight(l: Listener): () => void {
  listeners.add(l);
  if (!observer && typeof MutationObserver !== "undefined") {
    state = { ...state, p: state.moving ? state.p : modeNow(), target: modeNow() };
    observer = new MutationObserver(() => setDaylightTarget(modeNow()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  }
  return () => {
    listeners.delete(l);
    if (!listeners.size && observer) {
      observer.disconnect();
      observer = null;
    }
  };
}

// ---------- Where the sun and moon are (fractions of the sky) ----------
// x from 0 (west, left) to 1 (east, right); y from 0 (top) to 1 (the
// horizon; above 1 is behind the hills). Day: the sun high, a little right
// of centre. Night: the moon high on the right.
const SUN_HIGH: [number, number] = [0.5, 0.16];
const MOON_HIGH: [number, number] = [0.4, 0.15];

function arc(from: [number, number], to: [number, number], k: number): [number, number] {
  // A low arc: x moves evenly, y follows a curve so the body rises or sets steeply near the horizon.
  const x = from[0] + (to[0] - from[0]) * k;
  const y = from[1] + (to[1] - from[1]) * (from[1] < to[1] ? k * k : 1 - (1 - k) * (1 - k));
  return [x, y];
}

export function bodies(d: Daylight): { sun: [number, number]; moon: [number, number] } {
  const p = d.p;
  if (d.path === "toNight") {
    // p 0..1: the sun sets in the west; the moon rises in the east.
    return { sun: arc(SUN_HIGH, [0.1, 1.35], clamp(p / 0.75)), moon: arc([0.95, 1.35], MOON_HIGH, clamp((p - 0.3) / 0.7)) };
  }
  // toDay, p 1..0: the moon sets in the west; the sun rises in the east.
  const k = 1 - p;
  return { moon: arc(MOON_HIGH, [0.08, 1.35], clamp(k / 0.75)), sun: arc([0.94, 1.35], SUN_HIGH, clamp((k - 0.3) / 0.7)) };
}

function clamp(t: number) {
  return Math.min(1, Math.max(0, t));
}

/** How much of the dusk or dawn colour shows (0 at rest, 1 half-way). */
export function dusk(p: number): number {
  return Math.sin(Math.PI * p) ** 1.4;
}

/** True when the mode is night (the target, so pictures change at once). */
export function useNight(): boolean {
  return useSyncExternalStore(
    (f) => onDaylight(f),
    () => getDaylight().target === 1,
    () => true
  );
}
