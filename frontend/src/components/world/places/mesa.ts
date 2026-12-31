// Phase 46: tables of rock. A slope of rubble at the foot, then straight cliffs
// in clear bands of colour with a ledge between them, and a flat top. The bands
// lie at the same heights in every table, as they do in a real canyon. All of it
// is cut blocks of plain colour: no picture, no noise.
import type { Tone } from "../plan";
import { chance } from "../plan";
import { Sheet } from "../ground";
import { block, tone, type P } from "./crag";

export interface Mesa {
  x: number;
  z: number;
  /** Half as wide, half as deep, how high, turned how far. */
  rx: number;
  rz: number;
  high: number;
  turn: number;
  seed: number;
  /** Its blocks are this many times as wide (far off, or a slow machine). */
  coarse: number;
  /** How much of the air's colour it has taken, 0 to 1. */
  air: number;
}
export interface Strata {
  /** From the ground up: up to what share of the full height, its colour, and how far its cliff stands back from the one below. */
  bands: [number, number, number][];
  /** The full height those shares are of. */
  full: number;
  rubble: number[];
  top: number;
  air: number;
  what: Tone;
}
export const mix = (a: number, b: number, k: number) => [16, 8, 0].reduce((v, s) => v | (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s), 0);
const TAU = Math.PI * 2;

/** How far its cliff is from its middle, each way: a rounded box with bays and noses. */
export function rimOf(m: Mesa) {
  const { rx, rz, seed, turn } = m;
  return (a: number) => {
    const b = a - turn;
    const [s, c] = [Math.abs(Math.sin(b)) / rx, Math.abs(Math.cos(b)) / rz];
    const box = 1 / (s ** 3.4 + c ** 3.4) ** (1 / 3.4);
    return box * (1 + 0.1 * Math.sin(b * 3 + seed) + 0.08 * Math.sin(b * 5 + seed * 2.3) + 0.055 * Math.sin(b * 11 + seed * 4.1) + 0.03 * Math.sin(b * 19 + seed * 1.7));
  };
}
/** Inside its cliffs (below 1), at them (1), or out on its rubble. */
export const nearTo = (m: Mesa, x: number, z: number) => Math.hypot(x - m.x, z - m.z) / rimOf(m)(Math.atan2(x - m.x, z - m.z));

/** One table, laid into the sheet. */
export function mesa(s: Sheet, m: Mesa, k: Strata) {
  const { x, z, seed, coarse, air } = m;
  const rim = rimOf(m);
  const r = (i: number, j: number, n = 0) => chance(i + seed * 5.3, j + seed, n);
  const own = (c: number) => mix(c, k.air, air);
  const at = (a: number, d: number, h: number): P => [x + Math.sin(a) * d, h, z + Math.cos(a) * d];
  // Equal steps along the cliff, not equal angles.
  const N = 240;
  const way = [0];
  for (let i = 0; i < N; i++) {
    const [a, b] = [(i / N) * TAU, ((i + 1) / N) * TAU];
    way.push(way[i] + Math.hypot(Math.sin(a) * rim(a) - Math.sin(b) * rim(b), Math.cos(a) * rim(a) - Math.cos(b) * rim(b)));
  }
  const round = way[N];
  const turnAt = (t: number) => {
    const u = (t - Math.floor(t)) * round;
    let [lo, hi] = [0, N];
    while (hi - lo > 1) {
      const c = (lo + hi) >> 1;
      if (way[c] <= u) lo = c;
      else hi = c;
    }
    return (Math.floor(t) + (lo + (u - way[lo]) / (way[lo + 1] - way[lo] || 1)) / N) * TAU;
  };
  const bands = k.bands.filter(([t], i) => i === 0 || t * k.full <= m.high * 1.001);
  const foot = bands[0][0] * k.full;
  const deep = Math.min(m.rx, m.rz) * 0.5;
  // The rubble: fans of fallen stone, their feet uneven, with blocks lying on them.
  const fans = Math.max(9, Math.round(round / (9 * coarse)));
  const spill = (i: number) => foot * (1.5 + 0.7 * r(((i % fans) + fans) % fans, 1));
  for (let i = 0; i < fans; i++) {
    const [a0, a1] = [turnAt(i / fans), turnAt((i + 1) / fans)];
    const am = turnAt((i + 0.5) / fans);
    const [e0, e1] = [(spill(i - 1) + spill(i)) / 2, (spill(i) + spill(i + 1)) / 2];
    const c = own(k.rubble[Math.floor(r(i, 2) * k.rubble.length)]);
    const h = foot * 1.06;
    const nose = at(am, rim(am) + spill(i) * 1.12, -0.3);
    const [T0, T1, B0, B1] = [at(a0, rim(a0) - 0.6, h), at(a1, rim(a1) - 0.6, h), at(a0, rim(a0) + e0 * 0.82, -0.3), at(a1, rim(a1) + e1 * 0.82, -0.3)];
    const M = at(am, rim(am) + 0.5 + spill(i) * 0.1, h * 0.97);
    const lo = own(tone(k.rubble[0], 1.12));
    s.quad(B0, nose, M, T0, k.what, [lo, lo, c, c], false);
    s.quad(nose, B1, T1, M, k.what, [lo, lo, tone(c, 0.93), tone(c, 0.93)], false);
    for (let q = 0; q < (coarse > 1.6 ? 1 : 4); q++) {
      const t = 0.12 + 0.86 * r(i, q, 3);
      const a = a0 + (a1 - a0) * r(i, q, 4);
      const [d, y] = [rim(a) + spill(i) * 0.95 * t, h * (1 - t)];
      const w = (0.7 + r(i, q, 5) ** 2 * 2.2) * Math.sqrt(coarse);
      const [ux, uz] = [Math.sin(a + r(i, q, 6)) * w, Math.cos(a + r(i, q, 6)) * w];
      const [cx, , cz] = at(a, d, 0);
      const ring = (g: number, up: number): P[] => [[cx + (ux - uz) * g, up, cz + (uz + ux) * g], [cx + (ux + uz) * g, up, cz + (uz - ux) * g], [cx + (-ux + uz) * g, up, cz + (-uz - ux) * g], [cx + (-ux - uz) * g, up, cz + (-uz + ux) * g]];
      const c2 = own(k.bands[1 + Math.floor(r(i, q, 7) * (bands.length - 1))]?.[1] ?? k.rubble[0]);
      block(s, ring(0.42, y + w * 0.8), ring(0.55, y - w * 0.7), c2, k.what, { cut: w * 0.12, all: true });
    }
  }
  // The cliffs: noses and bays that keep their line all the way up, so they read as straight walls; the bands cross them.
  const n = Math.max(12, Math.round(round / (7.5 * coarse)));
  const wide = Array.from({ length: n }, (_, i) => 0.55 + r(i, 11) * 0.9);
  const all = wide.reduce((p, q) => p + q, 0);
  let t0 = 0;
  for (let i = 0; i < n; i++) {
    const [a0, a1] = [turnAt(t0), turnAt(t0 + wide[i] / all)];
    t0 += wide[i] / all;
    const out = (r(i, 12) - 0.5) * 6.4 * Math.sqrt(coarse);
    // (Here and there the top has fallen away: a step lower, and the piece that is left stands further back.)
    const lost = r(i, 16) > 0.76 && bands.length > 3 ? 1 : 0;
    let back = 0;
    for (let b = 1; b < bands.length; b++) {
      const [share, colour, step] = bands[b];
      back += step * Math.sqrt(coarse) + (lost && b === bands.length - 1 ? 4 : 0);
      const last = b === bands.length - 1;
      const [y0, y1] = [bands[b - 1][0] * k.full - (b === 1 ? 1.5 : 0.02), share * k.full + (last ? (r(i, 13) - 0.4) * 0.9 : 0)];
      const d = (a: number, lean: number) => rim(a) + out - back + (r(i, b, 14) - 0.5) * 0.7 - lean;
      const ring = (lean: number, up: number): P[] => [at(a0, d(a0, lean), up), at(a1, d(a1, lean), up), at(a1, d(a1, lean) - 4.5 * coarse - 2, up), at(a0, d(a0, lean) - 4.5 * coarse - 2, up)];
      const c = tone(own(colour), 0.95 + 0.1 * r(i, b, 15));
      block(s, ring(0.35, y1), ring(0, y0), c, k.what, { cut: 0.35 * Math.sqrt(coarse), low: 0.86, light: 1.1, top: last ? own(k.top) : tone(c, 1.12) });
    }
  }
  // Its top, and a wall behind the blocks so that nothing shows between them.
  const total = bands.slice(1).reduce((v, [, , step]) => v + step * Math.sqrt(coarse), 0);
  const y = bands[bands.length - 1][0] * k.full;
  const cap = own(k.top);
  const m2 = Math.max(14, Math.round(n * 0.7));
  const flat = Array.from({ length: 4 }, () => [0, 1, 0]);
  for (let i = 0; i < m2; i++) {
    const [a, b] = [(i / m2) * TAU, ((i + 1) / m2) * TAU];
    const f = (q: number, g: number) => Math.max(rim(q) - total - g, deep * 0.2);
    s.quad(at(a, f(a, 3), y - 0.25), at(b, f(b, 3), y - 0.25), [x, y - 0.05, z], [x, y - 0.05, z], k.what, [cap, cap, tone(cap, 1.04), tone(cap, 1.04)], true, flat);
    const under = bands[Math.max(1, bands.length - 2)][0] * k.full;
    for (const [y0, y1, c] of [[0, under, tone(k.bands[1][1], 0.5)], [under, y - 0.3, tone(bands[bands.length - 1][1], 0.86)]]) s.quad(at(a, f(a, 3.4), y0), at(b, f(b, 3.4), y0), at(b, f(b, 3.4), y1), at(a, f(a, 3.4), y1), k.what, own(c), false);
  }
}
/** How high the top of one is. */
export const topOf = (m: Mesa, k: Strata) => Math.max(...k.bands.filter(([t], i) => i === 0 || t * k.full <= m.high * 1.001).map(([t]) => t * k.full));
