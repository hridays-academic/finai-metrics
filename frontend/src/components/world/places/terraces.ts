// Phase 46: hills cut into steps for rice. Each hill has a shape of its own, and
// every step follows it: an earth wall, a raised lip to walk on, and behind it
// fields side by side, some still under water, some just planted, some green,
// some ripe. The steps are laid by the hill's own contour lines, so they curve
// round its noses and into its hollows and never run straight.
import { Sheet } from "../ground";
import { chance, type Tone } from "../plan";
import { tone } from "./crag";

export interface Hill {
  x: number;
  z: number;
  /** How far its foot is from its middle, and how high it stands. */
  r: number;
  h: number;
  /** The level it stands on, and how high each step is. */
  base: number;
  step: number;
  seed: number;
}
type V2 = [number, number];
type P = [number, number, number];
const TAU = Math.PI * 2;
const FALL = 1.3;

/** How far out its foot is, that way: noses and hollows. */
const foot = (m: Hill, a: number) => m.r * (1 + 0.13 * Math.sin(a * 2 + m.seed) + 0.1 * Math.sin(a * 3 + m.seed * 2.1) + 0.06 * Math.sin(a * 5 + m.seed * 3.7) + 0.02 * Math.sin(a * 11 + m.seed));
const lift = (m: Hill, x: number, z: number) => {
  const [dx, dz] = [x - m.x, z - m.z];
  const q = Math.hypot(dx, dz) / foot(m, Math.atan2(dx, dz));
  return q < 1 ? m.h * (1 - q) ** FALL : -m.h * (q - 1);
};
/** Where a hill has this height, going out from its middle that way. */
export function spotOn(m: Hill, a: number, high: number): V2 {
  const q = 1 - Math.max(0, high / m.h) ** (1 / FALL);
  const d = q * foot(m, a);
  return [m.x + Math.sin(a) * d, m.z + Math.cos(a) * d];
}
/** Which hill is highest at a point, and how high it is there above its own base. */
export function hillAt(hills: Hill[], x: number, z: number): [number, number] {
  let [best, high] = [-1, -1e9];
  for (let i = 0; i < hills.length; i++) {
    const h = lift(hills[i], x, z);
    if (h > high) [best, high] = [i, h];
  }
  return [best, high];
}
/** How many steps a hill has: its top is a wood, not a field. */
export const stepsOf = (m: Hill) => Math.floor(m.h / m.step - 0.6);
/** The level you stand on at a point: its ground, or -1 when no hill is there. */
export function levelAt(hills: Hill[], x: number, z: number): number {
  const [i, h] = hillAt(hills, x, z);
  if (h <= 0) return -1;
  const m = hills[i];
  return m.base + (Math.min(stepsOf(m), Math.floor(h / m.step)) + 1) * m.step;
}

export interface Fields {
  water: number[];
  young: number[];
  green: number[];
  ripe: number[];
  lip: number;
  wall: number[];
  crown: number;
  /** Which kinds of ground those are drawn as. */
  wet: Tone;
  dry: Tone;
}
/** What grows in a field: 0 water, 1 young, 2 green, 3 ripe. */
export function cropAt(m: Hill, k: number, f: number) {
  const c = chance(k * 7 + f, m.seed * 3, 77);
  return c < 0.52 ? 0 : c < 0.72 ? 1 : c < 0.91 ? 2 : 3;
}
/** How many fields lie side by side on a step, and where the first one starts. */
function parts(m: Hill, k: number): [number, number] {
  const d = Math.max(0.12, 1 - (((k + 0.5) * m.step) / m.h) ** (1 / FALL)) * m.r;
  return [Math.max(4, Math.round((d * TAU) / (m.step * 9 + 14))), chance(k, m.seed, 78) * TAU];
}

const cut = (p: V2[], v: number[], at: number, above: boolean): [V2[], number[]] => {
  const [q, w]: [V2[], number[]] = [[], []];
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    const [a, b] = above ? [v[i] - at, v[j] - at] : [at - v[i], at - v[j]];
    if (a >= 0) q.push(p[i]), w.push(v[i]);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const t = a / (a - b);
      q.push([p[i][0] + (p[j][0] - p[i][0]) * t, p[i][1] + (p[j][1] - p[i][1]) * t]);
      w.push(at);
    }
  }
  return [q, w];
};
const UP = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];

/** All the steps of these hills. `cell`: how fine the contour lines are. Nothing below `front` (towards you) is laid. */
export function* terraces(s: Sheet, hills: Hill[], cell: number, c: Fields, front = 1e9): Generator<void, void> {
  const x0 = Math.min(...hills.map((m) => m.x - m.r * 1.3));
  const x1 = Math.max(...hills.map((m) => m.x + m.r * 1.3));
  const z0 = Math.min(...hills.map((m) => m.z - m.r * 1.3));
  const z1 = Math.min(front, Math.max(...hills.map((m) => m.z + m.r * 1.3)));
  const [nx, nz] = [Math.ceil((x1 - x0) / cell), Math.ceil((z1 - z0) / cell)];
  const H = new Float32Array((nx + 1) * (nz + 1));
  const at = (i: number, j: number): V2 => [x0 + i * cell, z0 + j * cell];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = hillAt(hills, ...at(i, j))[1];
    if (j % 6 === 5) yield;
  }
  const flat = (p: V2[], y: number, what: Tone, colour: number) => {
    // (Quads where there are four corners to take, a last three if one is left over.)
    for (let i = 1; i + 1 < p.length; i += 2) {
      const [a, b, d, e] = [p[0], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
      s.quad([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [e[0], y, e[1]], what, colour, true, UP);
    }
  };
  const uphill = (m: Hill, [x, z]: V2): V2 => {
    const e = 0.7;
    const [a, b] = [lift(m, x + e, z) - lift(m, x - e, z), lift(m, x, z + e) - lift(m, x, z - e)];
    const l = Math.hypot(a, b) || 1;
    return [a / l, b / l];
  };
  const tri = (p: V2[], v: number[]) => {
    if (v[0] <= 0 && v[1] <= 0 && v[2] <= 0) return;
    const mid: V2 = [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3];
    const m = hills[hillAt(hills, ...mid)[0]];
    const last = stepsOf(m);
    const [lo, hi] = [Math.max(0, Math.floor(Math.min(...v) / m.step)), Math.min(last, Math.floor(Math.max(...v) / m.step))];
    for (let k = lo; k <= hi; k++) {
      const [bottom, topmost] = [k * m.step, (k + 1) * m.step];
      let [q, w] = cut(p, v, bottom, true);
      if (k < last) [q, w] = cut(q, w, topmost, false);
      if (q.length < 3) continue;
      const y = m.base + topmost;
      const wide = Math.min(1.3, m.step * 0.5);
      // The wall and its lip, where this step begins.
      for (let i = 0; i < q.length; i++) {
        const j = (i + 1) % q.length;
        if (Math.abs(w[i] - bottom) > 1e-4 || Math.abs(w[j] - bottom) > 1e-4) continue;
        const [a, b] = [q[i], q[j]];
        const [na, nb] = [uphill(m, a), uphill(m, b)];
        const wall = c.wall[(k + m.seed) % c.wall.length];
        const [ya, yb] = [y - m.step - 0.3, y + wide * 0.24];
        const [A, B, C, D]: P[] = [[a[0] - na[0] * 0.3, ya, a[1] - na[1] * 0.3], [b[0] - nb[0] * 0.3, ya, b[1] - nb[1] * 0.3], [b[0], yb, b[1]], [a[0], yb, a[1]]];
        s.quad(A, B, C, D, c.dry, [tone(wall, 0.74), tone(wall, 0.74), wall, wall], false); // (flat faces: a smooth curve gathers the light into pale rays down each hill)
        const [E, F]: P[] = [[b[0] + nb[0] * wide, yb, b[1] + nb[1] * wide], [a[0] + na[0] * wide, yb, a[1] + na[1] * wide]];
        s.quad(D, C, E, F, c.dry, c.lip, true, UP);
        s.quad(F, E, [E[0], y - 0.1, E[2]], [F[0], y - 0.1, F[2]], "soil", tone(wall, 0.8), false);
      }
      if (k === last) {
        flat(q, y, c.dry, c.crown);
        continue;
      }
      // Its fields: cut where one ends and the next begins, with a low bank between them.
      const [n, off] = parts(m, k);
      const mx = q.reduce((t, e) => t + e[0], 0) / q.length - m.x;
      const mz = q.reduce((t, e) => t + e[1], 0) / q.length - m.z;
      const turn = (((Math.atan2(mx, mz) - off) / TAU) * n + n * 4) % n;
      const near = Math.round(turn);
      const ray = off + (near / n) * TAU;
      const side = q.map(([x, z]) => (x - m.x) * Math.cos(ray) - (z - m.z) * Math.sin(ray));
      const bank = wide * 0.42;
      const lay = (r: V2[], f: number) => {
        if (r.length < 3) return;
        const g = ((f % n) + n) % n;
        const crop = cropAt(m, k, g);
        const hue = Math.floor(chance(g, k, m.seed) * 3);
        flat(r, crop === 0 ? y - 0.12 : y + [0, 0.02, 0.1, 0.14][crop], crop === 0 ? c.wet : c.dry, [c.water, c.young, c.green, c.ripe][crop][hue % 3]);
      };
      const [left, right] = [cut(q, side, -bank, false)[0], cut(q, side, bank, true)[0]];
      lay(left, near - 1);
      lay(right, near);
      if (Math.min(...side) < bank && Math.max(...side) > -bank) {
        const [r, t] = cut(q, side, -bank, true);
        flat(cut(r, t, bank, false)[0], y + wide * 0.2, c.dry, c.lip);
      }
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (i % 60 === 59) yield;
    const [a, b, d, e] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    const [va, vb, vd, ve] = [H[j * (nx + 1) + i], H[j * (nx + 1) + i + 1], H[(j + 1) * (nx + 1) + i], H[(j + 1) * (nx + 1) + i + 1]];
    if (Math.max(va, vb, vd, ve) <= 0) continue;
    if ((i + j) % 2) {
      tri([d, e, b], [vd, ve, vb]);
      tri([d, b, a], [vd, vb, va]);
    } else {
      tri([d, e, a], [vd, ve, va]);
      tri([e, b, a], [ve, vb, va]);
    }
  }
}

/** Stone stairs straight up a hill's side. */
export function stairs(s: Sheet, m: Hill, a: number, half: number, from: number, colour: number, what: Tone) {
  const [ux, uz] = [Math.cos(a), -Math.sin(a)];
  for (let k = from; k <= stepsOf(m); k++) {
    const [o, i] = [spotOn(m, a, k * m.step), spotOn(m, a, Math.min(m.h * 0.98, (k + 1) * m.step))];
    const y = m.base + (k + 1) * m.step + 0.3;
    const n = 4;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    for (let q = 0; q < n; q++) {
      const [d0, y0] = [(n - q) * 0.55, y - m.step + ((q + 1) / n) * m.step];
      const p = (d: number, sgn: number, h: number): P => [o[0] + dx * d + ux * half * sgn, h, o[1] + dz * d + uz * half * sgn];
      s.quad(p(d0, -1, y0), p(d0, 1, y0), p(d0 - 0.55, 1, y0), p(d0 - 0.55, -1, y0), what, colour, true, UP);
      s.quad(p(d0, -1, y0 - m.step / n - 0.1), p(d0, 1, y0 - m.step / n - 0.1), p(d0, 1, y0), p(d0, -1, y0), what, tone(colour, 0.72), false);
      for (const g of [-1, 1]) s.quad(p(d0, g, y - m.step - 0.4), p(d0 - 0.55, g, y - m.step - 0.4), p(d0 - 0.55, g, y0), p(d0, g, y0), what, tone(colour, 0.6), false);
    }
    const e = (v: V2, sgn: number): P => [v[0] + ux * half * sgn, y, v[1] + uz * half * sgn];
    s.quad(e(o, -1), e(o, 1), e(i, 1), e(i, -1), what, colour, true, UP);
    for (const g of [-1, 1]) { const [v, w] = [e(o, g), e(i, g)]; s.quad([v[0], y - 0.6, v[2]], [w[0], y - 0.6, w[2]], w, v, what, tone(colour, 0.7), false); }
  }
}

/** Low walls of dry stone along a slope's contour lines, one every `every` metres of height: what makes a bare hillside a farmed one. */
export function* dryWalls(s: Sheet, high: (x: number, z: number) => number, [x0, z0, x1, z1]: [number, number, number, number], cell: number, every: number, wall: { tall: number; thick: number; colours: number[]; what: Tone }, clear: (x: number, z: number) => boolean): Generator<void, void> {
  const [nx, nz] = [Math.ceil((x1 - x0) / cell), Math.ceil((z1 - z0) / cell)];
  const H = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    H[j * (nx + 1) + i] = high(x0 + i * cell, z0 + j * cell);
    if (!i && j % 6 === 5) yield;
  }
  const uphill = (x: number, z: number): V2 => {
    const e = cell * 0.4;
    const [a, b] = [high(x + e, z) - high(x - e, z), high(x, z + e) - high(x, z - e)];
    const l = Math.hypot(a, b) || 1;
    return [a / l, b / l];
  };
  const { tall, thick, colours, what } = wall;
  const tri = (p: V2[], v: number[]) => {
    for (let k = Math.max(1, Math.ceil(Math.min(...v) / every)); k * every < Math.max(...v); k++) {
      const L = k * every;
      const q: V2[] = [];
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3;
        if (v[i] < L === v[j] < L) continue;
        const t = (L - v[i]) / (v[j] - v[i]);
        q.push([p[i][0] + (p[j][0] - p[i][0]) * t, p[i][1] + (p[j][1] - p[i][1]) * t]);
      }
      if (q.length < 2 || !clear((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2)) continue;
      let [a, b] = q;
      let [na, nb] = [uphill(...a), uphill(...b)];
      // (Seen from below, it runs from left to right.)
      if ((b[0] - a[0]) * -na[1] + (b[1] - a[1]) * na[0] < 0) [a, b, na, nb] = [b, a, nb, na];
      const c = tone(colours[Math.floor(chance(Math.round(a[0] / 3), Math.round(a[1] / 3), k) * colours.length)], 1);
      const y = L + tall;
      const at = (m: V2, n: V2, d: number, h: number): P => [m[0] + n[0] * d, h, m[1] + n[1] * d];
      s.quad(at(a, na, 0, L - every * 0.35), at(b, nb, 0, L - every * 0.35), at(b, nb, 0.06, y), at(a, na, 0.06, y), what, [tone(c, 0.8), tone(c, 0.8), c, c], false);
      s.quad(at(a, na, 0.06, y), at(b, nb, 0.06, y), at(b, nb, thick, y), at(a, na, thick, y), what, tone(c, 1.1), true, UP);
      s.quad(at(b, nb, thick, L - 0.1), at(a, na, thick, L - 0.1), at(a, na, thick, y), at(b, nb, thick, y), what, tone(c, 0.85), false);
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!i && j % 4 === 3) yield;
    const at = (a: number, b: number): V2 => [x0 + (i + a) * cell, z0 + (j + b) * cell];
    const h = (a: number, b: number) => H[(j + b) * (nx + 1) + i + a];
    const all = [h(0, 0), h(1, 0), h(0, 1), h(1, 1)];
    if (Math.floor(Math.min(...all) / every) === Math.floor(Math.max(...all) / every)) continue;
    tri([at(0, 1), at(1, 1), at(1, 0)], [h(0, 1), h(1, 1), h(1, 0)]);
    tri([at(0, 1), at(1, 0), at(0, 0)], [h(0, 1), h(1, 0), h(0, 0)]);
  }
}
