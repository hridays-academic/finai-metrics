// Phase 43: a bigger town takes a smaller one's place. It grows; it never switches.
//
// One clock runs all of it. From -1 to 0 your new plot is cleared (while your own building goes up): what stood on it
// folds away, and cars and people step aside. It waits at 0 until your building is finished. From 0 on a wave rolls
// out from your plot: the old things go just ahead of it, the new ones come up out of the ground behind it, nearest
// first. By GROWN everything stands.
export type Rect = [number, number, number, number];

export const GROWN = 2.5; // seconds
const ROLL = 1.8; // the wave has reached the last thing you can see
const FAR = 420;
const SLOW = 70; // how fast it sets off: slow where you see every house, fast far away
const out = (u: number) => SLOW * u + (FAR - SLOW) * u ** 3.4;

export const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** How far a place is from the plot; below zero inside it. (lux.ts has the same for the ground.) */
export function apart([x0, z0, x1, z1]: Rect, x: number, z: number) {
  const a = Math.max(x0 - x, x - x1);
  const b = Math.max(z0 - z, z - z1);
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
}

/** How far out the ground is the new town's at a moment. */
export function reach(t: number, plot: Rect) {
  const deep = Math.min(plot[2] - plot[0], plot[3] - plot[1]) / 2 + 2;
  if (t < 0) return -deep * (1 - smooth(span(t, -1, -0.35))) - 0.01;
  const u = t / ROLL;
  return u < 1 ? out(u) : FAR + (t - ROLL) * 4000;
}
/** When the wave gets to a place that far from the plot. */
export function when(d: number) {
  if (d <= 0) return 0;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (out(m) < d) lo = m;
    else hi = m;
  }
  return hi * ROLL;
}

const LEAVE = 0.3;
/** From when to when something of the old town folds away; `half` is how far it reaches sideways. */
export function goes(d: number, half: number, seed: number): [number, number] {
  if (d - half < 0) return [-1 + 0.25 * seed, -0.6 + 0.25 * seed];
  const at = Math.max(LEAVE, when(d - half * 0.5));
  return [at - LEAVE, at];
}
/** And from when to when something of the new one comes up. Taller things take longer. */
export function comes(d: number, tall: number, seed: number): [number, number] {
  const at = Math.max(0.05, when(Math.max(0, d))) + 0.07 * seed;
  return [at, Math.min(GROWN - 0.02, at + 0.34 + Math.min(0.4, tall * 0.014))];
}

/** Cars, boats and people: away while the plot is cleared, back once the streets are there. */
export const BACK = 1.75;
export const about = (t: number) => (t < BACK ? 1 - smooth(span(t, -1, -0.65)) : smooth(span(t, BACK, GROWN)));
