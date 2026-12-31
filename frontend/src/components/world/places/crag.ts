// Phase 46: land that floats. Turf that hangs over its edge, a band of earth,
// then rock in heavy upright blocks, course under course, each narrower than the
// one above, ending in several points. Built from a seed: no two are alike.
import { Sheet } from "../ground";
import { chance, type Tone } from "../plan";
import { insideOf, type Inside } from "./shore";

export interface Isle {
  cx: number;
  cz: number;
  y: number;
  /** How far its edge is, each way from its middle. */
  rim: (a: number) => number;
  /** About how far that is. */
  size: number;
  /** How far down its longest point hangs. */
  deep: number;
  seed: number;
  inside: Inside;
}
export const isleOf = (cx: number, cz: number, y: number, rim: (a: number) => number, seed: number, deep = 1.5): Isle => {
  let sum = 0;
  for (let i = 0; i < 24; i++) sum += rim((i / 24) * Math.PI * 2);
  return { cx, cz, y, rim, size: sum / 24, deep: (sum / 24) * deep, seed, inside: insideOf(cx, cz, rim) };
};
/** An edge through these corners, rounded: x, z round a middle, in order. */
export function through(cx: number, cz: number, points: [number, number][], rough = 0.4, seed = 1) {
  const n = 720;
  const table = new Float32Array(n);
  const line: [number, number][] = [];
  const k = points.length;
  for (let i = 0; i < k; i++) for (let q = 0; q < 40; q++) {
    const [a, b, c, d] = [points[(i + k - 1) % k], points[i], points[(i + 1) % k], points[(i + 2) % k]];
    const t = q / 40;
    const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
    const [x, z] = [f(0) - cx, f(1) - cz];
    line.push([Math.atan2(x, z), Math.hypot(x, z)]);
  }
  line.sort((p, q) => p[0] - q[0]);
  for (let i = 0, j = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI;
    while (j < line.length && line[j][0] < a) j++;
    const [p, q] = [line[(j + line.length - 1) % line.length], line[j % line.length]];
    const gap = (q[0] - p[0] + Math.PI * 4) % (Math.PI * 2) || 1;
    table[i] = p[1] + (q[1] - p[1]) * (((a - p[0] + Math.PI * 4) % (Math.PI * 2)) / gap);
  }
  return (a: number) => {
    const t = ((((a + Math.PI) / (Math.PI * 2)) % 1) + 1) % 1;
    const i = Math.floor(t * n) % n;
    return table[i] + (table[(i + 1) % n] - table[i]) * (t * n - Math.floor(t * n)) + rough * (Math.sin(a * 17 + seed) * 0.6 + Math.sin(a * 29 + seed * 2) * 0.4);
  };
}

export const tone = (h: number, k: number) => [16, 8, 0].reduce((v, s) => v | (Math.min(255, Math.max(0, Math.round(((h >> s) & 255) * k))) << s), 0);
export type P = [number, number, number];
/** A block between two outlines (outer left, outer right, inner right, inner left), its upper edge cut off at a slant. */
export function block(s: Sheet, T: P[], B: P[], c: number, what: Tone, o: { cut?: number; light?: number; low?: number; top?: number; under?: boolean; /** Its back as well. */ all?: boolean } = {}) {
  const { cut = 0.22, light = 1.22, low = 0.62, top = c } = o;
  const mid = [0, 1, 2].map((q) => (T[0][q] + T[1][q] + T[2][q] + T[3][q]) / 4) as P;
  const wide = Math.hypot(T[1][0] - T[0][0], T[1][2] - T[0][2]) || 1;
  const k = Math.min(0.24, cut / wide);
  const E = T.map((p) => [p[0], p[1] - cut, p[2]] as P);
  const I = T.map((p) => [p[0] + (mid[0] - p[0]) * k * 1.6, p[1], p[2] + (mid[2] - p[2]) * k * 1.6] as P);
  const [hi, lo, edge] = [c, tone(c, low), tone(top, light)];
  for (const [i, j] of o.all ? [[0, 1], [1, 2], [2, 3], [3, 0]] : [[0, 1], [1, 2], [3, 0]]) {
    s.quad(B[i], B[j], E[j], E[i], what, [lo, lo, hi, hi], false);
    s.quad(E[i], E[j], I[j], I[i], what, edge, false);
  }
  s.quad(I[0], I[1], I[2], I[3], what, top, true);
  if (o.under) s.quad(B[3], B[2], B[1], B[0], what, tone(c, 0.42), true);
}

export interface Rocks { rock: number[]; earth: number[]; turf: [number, number]; moss: number }
const ROCKS: Rocks = { rock: [0xa08c84, 0x927e7c, 0xad9a8c, 0x8c8290, 0xa58c78, 0x9a8f98, 0xb3a090], earth: [0x8a6244, 0x7a5439, 0x9a7150], turf: [0xa4d466, 0x5f9a42], moss: 0x7fae52 };

/** Its turf, its earth, its rock. `fine` 0.5: half as many blocks (far off, or a slow machine). */
export function crag(s: Sheet, I: Isle, fine = 1, own: Partial<Rocks> = {}) {
  const { rock, earth, turf, moss } = { ...ROCKS, ...own };
  const { cx, cz, y, rim, size, deep, seed } = I;
  const TAU = Math.PI * 2;
  const r = (i: number, j: number, n = 0) => chance(i + seed * 3.7, j + seed, n);
  const at = (a: number, d: number, h: number): P => [cx + Math.sin(a) * d, y + h, cz + Math.cos(a) * d];
  const round = Math.round((size * TAU) / 1.6);
  // The top: grass to the edge, a little lighter there.
  for (let i = 0; i < round; i++) {
    const [a, b] = [(i / round) * TAU, ((i + 1) / round) * TAU];
    s.quad(at(a, rim(a) - 0.5, 0), at(b, rim(b) - 0.5, 0), at(b, rim(b) * 0.55, 0), at(a, rim(a) * 0.55, 0), "grass");
    s.quad(at(a, rim(a) * 0.55, 0), at(b, rim(b) * 0.55, 0), [cx, y, cz], [cx, y, cz], "grass", undefined, true, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  }
  // Equal steps along the edge, not equal angles: a long island would have slabs at its ends.
  const way = [0];
  const N = 240;
  for (let i = 0; i < N; i++) {
    const [a, b] = [(i / N) * TAU, ((i + 1) / N) * TAU];
    way.push(way[i] + Math.hypot(Math.sin(a) * rim(a) - Math.sin(b) * rim(b), Math.cos(a) * rim(a) - Math.cos(b) * rim(b)));
  }
  const turn = (t: number) => {
    const u = (t - Math.floor(t)) * way[N];
    let [lo, hi] = [0, N];
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (way[m] <= u) lo = m;
      else hi = m;
    }
    return (Math.floor(t) + (lo + (u - way[lo]) / (way[lo + 1] - way[lo] || 1)) / N) * TAU;
  };
  /** One ring of blocks: how many, how far out above and below (of the edge), from which height to which, in how many layers. */
  const ring = (n: number, k: number, out: (a: number) => number, h0: number, h1: number, wild: number, layers: number, c: number[], what: "field" | "grass", thin = 0.84, cap?: number, back = 0) => {
    let a = r(k, 1) * 0.05;
    const wide = Array.from({ length: n }, (_, i) => 0.62 + r(i, k, 2) * 0.8);
    const all = wide.reduce((p, q) => p + q, 0);
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [turn(a), turn(a + wide[i] / all)];
      a += wide[i] / all;
      const m = (a0 + a1) / 2;
      const far = 1 + (r(i, k, 3) - 0.5) * wild;
      const end = h1 + (h1 - h0) * (r(i, k, 4) - 0.4) * 0.8;
      for (let q = 0; q < layers; q++) {
        const [t0, t1] = [q / layers, (q + 1) / layers];
        const shift = 1 + (r(i, k * 5 + q, 5) - 0.5) * wild * 0.55;
        const w = (t: number) => (1 - (1 - thin) * t ** 1.4) * 0.985;
        const d = (t: number) => far * shift * (1 - (1 - thin) * (what === "field" && cap !== undefined ? 0.42 : 0.75) * t * t);
        const p = (t: number, up: number): P[] => {
          const [b0, b1] = [m + (a0 - m) * w(t), m + (a1 - m) * w(t)];
          return [at(b0, out(b0) * d(t), up), at(b1, out(b1) * d(t), up), at(b1, back ? out(b1) - back : out(b1) * d(t) * 0.55, up), at(b0, back ? out(b0) - back : out(b0) * d(t) * 0.55, up)];
        };
        const colour = c[Math.floor(r(i, k + q * 7, 6) * c.length)];
        const [u0, u1] = [h0 + (end - h0) * t0, h0 + (end - h0) * t1];
        const mossy = what === "field" && !q && cap !== undefined && r(i, k, 8) > 0.42;
        block(s, p(t0, u0), p(t1, u1 - 0.06), tone(colour, 1 - q * 0.05), what, { cut: what === "grass" ? 0.16 : 0.3, top: mossy ? cap : colour, light: mossy ? 1.05 : 1.2, under: q === layers - 1 });
      }
    }
  };
  const edge = (a: number) => rim(a) + 0.35;
  ring(Math.max(12, Math.round(((size * TAU) / 2.1) * fine)), 1, edge, 0.03, -0.8, 0.9 / size, 1, [turf[0], tone(turf[0], 0.93), tone(turf[0], 1.05)].map((c) => tone(c, 0.86)), "grass", 0.97, undefined, 1.1);
  const w = Math.min(5.6, Math.max(2, size / 7)) / fine;
  const count = (f: number) => Math.max(6, Math.round((size * f * TAU) / w));
  ring(count(1.15), 2, (a) => rim(a) - 0.12, -0.45, -deep * 0.13 - 0.9, 1.4 / size, 1, earth, "field", 0.96, undefined, 3);
  const steps: [number, number, number, number][] = [[0.965, 0.09, 0.4, 2], [0.85, 0.24, 0.58, 2], [0.68, 0.42, 0.75, 1], [0.48, 0.58, 0.9, 1]];
  steps.forEach(([f, h0, h1, n], k) => ring(count(f * (1 - k * 0.06)), 3 + k, (a) => rim(a) * f + (size * f - rim(a) * f) * k * 0.18, -deep * h0, -deep * h1, 0.2 + k * 0.05, fine < 0.7 ? 1 : n, rock, "field", 0.6 - k * 0.04, moss));
  // Its points: a few great wedges, the longest near the middle.
  const n = 6 + Math.round(size / 8);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(i, 40);
    const d = i ? size * (0.12 + 0.4 * Math.sqrt(i / n)) : 0;
    const [px, pz] = [Math.sin(a) * d, Math.cos(a) * d];
    const R = size * (0.21 - 0.08 * (i / n)) * (0.8 + r(i, 41) * 0.4);
    const [y0, y1] = [-deep * 0.5, -deep * (1.12 - 0.36 * (i / n)) * (0.84 + r(i, 42) * 0.3)];
    const c = rock[i % rock.length];
    const five = (t: number, k: number) => Array.from({ length: 6 }, (_, q) => {
      const b = (q / 6) * TAU + i;
      return [cx + px + Math.sin(b) * R * k * (0.86 + 0.24 * r(q, i, 43)), y + y0 + (y1 - y0) * t, cz + pz + Math.cos(b) * R * k] as P;
    });
    const cuts: [number, number, number][] = [[0, 0.5, 1], [0.5, 0.82, 0.78], [0.82, 1, 0.48]];
    for (const [t0, t1, k] of cuts) {
      const [A, B] = [five(t0, k), five(t1, k * (t1 === 1 ? 0.22 : 0.76))];
      for (let q = 0; q < 6; q++) {
        const j = (q + 1) % 6;
        const v = tone(c, 0.86 + 0.2 * r(q, i, 44));
        s.quad(B[q], B[j], A[j], A[q], "field", [tone(v, 0.66), tone(v, 0.66), v, v], false);
        s.quad(A[q], A[j], [cx + px, A[q][1], cz + pz], [cx + px, A[q][1], cz + pz], "field", tone(v, 1.15), true, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
        s.quad(B[j], B[q], [cx + px, B[q][1], cz + pz], [cx + px, B[q][1], cz + pz], "field", tone(v, 0.45), true, [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]]);
      }
    }
  }
  // What shows between the blocks is dark rock, not sky.
  const core: [number, number][] = [[0.9, -0.75], [0.8, -deep * 0.3], [0.64, -deep * 0.48], [0.44, -deep * 0.64], [0.24, -deep * 0.8], [0.02, -deep * 0.82]];
  const m = Math.max(16, Math.round(round / 3));
  for (let k = 1; k < core.length; k++) for (let i = 0; i < m; i++) {
    const [a, b] = [(i / m) * TAU, ((i + 1) / m) * TAU];
    const [[f0, h0], [f1, h1]] = [core[k - 1], core[k]];
    const d = (g: number, f: number, e: number) => rim(g) * f + (size - rim(g)) * f * Math.min(0.54, e * 0.18);
    s.quad(at(a, d(a, f1, k), h1), at(b, d(b, f1, k), h1), at(b, d(b, f0, k - 1), h0), at(a, d(a, f0, k - 1), h0), "field", 0x453d49, false);
  }
}

/** A bridge of planks on ropes from one edge to another, whatever their heights. Gives the way over it. */
export function ropeBridge(s: Sheet, a: P, b: P, wide = 2.2): P[] {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const [ux, uz] = [(b[0] - a[0]) / L, (b[2] - a[2]) / L];
  const [nx, nz] = [uz, -ux]; // (to the right of someone walking over)
  const y = (t: number) => a[1] + (b[1] - a[1]) * t - Math.min(1.7, L * 0.055) * 4 * t * (1 - t);
  const at = (t: number, q: number, up: number): P => [a[0] + ux * L * t + nx * q, y(t) + up, a[2] + uz * L * t + nz * q];
  const n = Math.round(L / 0.62);
  const wood = [0xb98e60, 0xa67a4e, 0xc49a6c, 0x9a7048];
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [(i + 0.06) / n, (i + 0.94) / n];
    const c = wood[Math.floor(chance(i, 7) * 4)];
    const h = wide / 2 + chance(i, 3) * 0.12;
    const [A, B, C, D] = [at(t0, h, 0.06), at(t0, -h, 0.06), at(t1, -h, 0.06), at(t1, h, 0.06)];
    s.quad(A, B, C, D, "track", c, true);
    const low = (p: P): P => [p[0], p[1] - 0.14, p[2]];
    s.quad(low(D), low(A), A, D, "track", tone(c, 0.8), false);
    s.quad(low(B), low(C), C, B, "track", tone(c, 0.8), false);
    s.quad(low(A), low(B), B, A, "track", tone(c, 0.7), false);
    s.quad(low(C), low(D), D, C, "track", tone(c, 0.7), false);
    s.quad(low(A), low(D), low(C), low(B), "track", tone(c, 0.5), true);
  }
  const rod = (p: P, q: P, r: number, c: number, what: "track" | "stone" = "track") => {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(...d) || 1;
    const flat = Math.abs(d[1]) / l > 0.9;
    const e1 = flat ? [1, 0, 0] : [uz, 0, -ux];
    const e2 = flat ? [0, 0, -Math.sign(d[1])] : [0, 1, 0];
    const f = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [0, 1, 2].map((k) => (e1[k] * i + e2[k] * j) * r));
    const P_ = (o: P, k: number): P => [o[0] + f[k][0], o[1] + f[k][1], o[2] + f[k][2]];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      const [A, B, C, D] = [P_(p, k), P_(p, j), P_(q, j), P_(q, k)];
      s.quad(A, B, C, D, what, c, false);
      s.quad(D, C, B, A, what, c, false);
    }
  };
  const m = Math.max(8, Math.round(L / 1.7));
  for (const q of [wide / 2 + 0.05, -wide / 2 - 0.05]) {
    const up = (t: number) => 1.12 + 0.5 * (2 * t - 1) ** 4;
    for (let i = 0; i < m; i++) {
      const [t0, t1] = [i / m, (i + 1) / m];
      rod(at(t0, q, up(t0)), at(t1, q, up(t1)), 0.055, 0xe2cfa4);
      rod(at(t0, q, 0.02), at(t1, q, 0.02), 0.07, 0xcdb88c);
      if (i) rod(at(t0, q, 0), at(t0, q, up(t0)), 0.028, 0xe2cfa4);
    }
    for (const t of [0, 1]) {
      const p = at(t, q * 1.06, 0);
      const g = (d: number, h: number): P[] => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => [p[0] + i * d, h, p[2] + j * d] as P);
      for (const [d0, h0, d1, h1, c] of [[0.24, p[1] + 1.95, 0.27, p[1] - 0.8, 0x7a5236], [0.32, p[1] + 2.12, 0.32, p[1] + 1.92, 0x5a3c28]] as const) {
        const [T, B] = [g(d0, h1 < h0 ? h0 : h1), g(d1, h1)];
        for (let i = 0; i < 4; i++) s.quad(B[i], B[(i + 1) % 4], T[(i + 1) % 4], T[i], "track", c, false);
        s.quad(T[0], T[1], T[2], T[3], "track", tone(c, 1.15), true);
      }
    }
  }
  return Array.from({ length: 9 }, (_, i) => at(i / 8, 0, 0.07));
}

/** A road bridge of stone, on one arch or three, a wall at each side. */
export function stoneBridge(s: Sheet, a: P, b: P, wide = 6): P[] {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const [ux, uz] = [(b[0] - a[0]) / L, (b[2] - a[2]) / L];
  const [nx, nz] = [uz, -ux];
  const rise = Math.min(1.6, L * 0.04);
  const y = (t: number) => a[1] + (b[1] - a[1]) * t + rise * 4 * t * (1 - t);
  const at = (t: number, q: number, up: number): P => [a[0] + ux * L * t + nx * q, y(t) + up, a[2] + uz * L * t + nz * q];
  const n = Math.max(10, Math.round(L / 1.5));
  const low = (t: number) => -1.1 - (L * 0.2) * Math.abs(2 * t - 1) ** 2.6;
  const [h, wall] = [wide / 2, 0.42];
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [i / n, (i + 1) / n];
    const c = [0xa49cac, 0x988f9f, 0xb0a7b2][Math.floor(chance(i, 9) * 3)];
    s.quad(at(t0, wall - h, 0.03), at(t1, wall - h, 0.03), at(t1, h - wall, 0.03), at(t0, h - wall, 0.03), "square", undefined, true);
    for (const q of [1, -1]) {
      const f = (A: P, B: P, C: P, D: P, k: number) => (q < 0 ? s.quad(A, B, C, D, "stone", k, false) : s.quad(B, A, D, C, "stone", k, false));
      f(at(t0, q * h, low(t0)), at(t1, q * h, low(t1)), at(t1, q * h, 0.95), at(t0, q * h, 0.95), c);
      f(at(t1, q * (h - wall), 0), at(t0, q * (h - wall), 0), at(t0, q * (h - wall), 0.95), at(t1, q * (h - wall), 0.95), tone(c, 0.94));
      const e = q * (h + 0.1), g = q * (h - wall - 0.1);
      f(at(t0, e, 1.12), at(t1, e, 1.12), at(t1, g, 1.12), at(t0, g, 1.12), 0xe9e2d6);
      f(at(t0, e, 0.93), at(t1, e, 0.93), at(t1, e, 1.12), at(t0, e, 1.12), 0xd8d0c4);
      f(at(t1, g, 0.93), at(t0, g, 0.93), at(t0, g, 1.12), at(t1, g, 1.12), 0xd8d0c4);
    }
    s.quad(at(t0, h, low(t0)), at(t1, h, low(t1)), at(t1, -h, low(t1)), at(t0, -h, low(t0)), "stone", 0x6d6676, true);
  }
  // (The two walls are closed at their ends.)
  for (const [t, turn] of [[0, 1], [1, -1]]) for (const q of [1, -1]) {
    const [g, e] = [q * (h - wall - 0.1), q * (h + 0.1)].sort((m, k) => (k - m) * turn);
    s.quad(at(t, g, -0.6), at(t, e, -0.6), at(t, e, 1.12), at(t, g, 1.12), "stone", 0xc9c0c6, false);
  }
  return Array.from({ length: 9 }, (_, i) => at(i / 8, 0, 0.05));
}
