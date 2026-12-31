// Phase 31: roads, pavements, lawns and fields, laid as flat patches in one
// piece, drawn by the same light as everything else (lux.ts), with soft shade
// where walls, trees and cars meet it.
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, RGFormat } from "three";
import { LUX, type Lux } from "./lux";
import { windSquare } from "./surface";
import { chance, hillAt, riverMid, type Patch, type Tone, type TownPlan } from "./plan";
import type { Piece } from "./city";

/** Ground that isn't a picture: the shader (lux.ts) shapes it, so it never repeats. `road` has the tyre lines of whatever drives there. */
export const SOFT = { snow: 1, snowPath: 2, snowTrack: 3, snowRoad: 4, sand: 5, sandPath: 6, sandTrack: 7, alp: 8, tiles: 9, setts: 10, quay: 11, dust: 12, dustPath: 13, dustTrack: 14, reef: 15, cloud: 16, falls: 31 } as const;
// Which picture each wears (models/sheet.py), its colour, how rough, and which of SOFT it is.
export type Lay = Record<Tone, [number, number, number, number?]>;
const VILLAGE: Lay = {
  cloud: [33, 0xf4f8ff, 1, SOFT.cloud],
  grass: [9, 0x86ab58, 0.95],
  lawn: [9, 0x79ad4a, 0.95],
  meadow: [9, 0x8cb458, 0.95],
  asphalt: [6, 0x5d6168, 0.9],
  track: [23, 0xc9b48c, 0.95],
  paving: [7, 0xd5c8b2, 0.8],
  square: [21, 0xd6c6aa, 0.8],
  gravel: [23, 0xd0bd98, 0.95],
  soil: [23, 0x7d5a3e, 0.95],
  line: [33, 0xf3efe4, 0.6],
  court: [33, 0x3f86b8, 0.8],
  stone: [2, 0xddd2bd, 0.75],
  kerb: [29, 0xd9d2c4, 0.75],
  sand: [23, 0xdcc9a0, 0.95],
  field: [26, 0xd9bf62, 0.95],
};
let LAY = VILLAGE;
/** Another place's ground: which picture, colour and roughness each kind of ground has there. */
export function wearGround(own: Partial<Lay> = {}) {
  LAY = { ...VILLAGE, ...own };
  if (Object.values(own).some((l) => l[3])) LUX.uWind.value ??= windSquare();
}
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

export function layGround(patches: Patch[], lux: Lux, mat0 = lux.material("solid", null, { ground: true })): Mesh {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const C: number[] = [];
  const M: number[] = [];
  const I: number[] = [];
  const face = (a: number[], b: number[], c: number[], d: number[], n: number[], uv: (p: number[]) => [number, number], col: number[], mat: number[]) => {
    const at = P.length / 3;
    for (const p of [a, b, c, d]) {
      P.push(...p);
      N.push(...n);
      const [u, v] = uv(p);
      U.push(u / 128 + 0.5, v / 128 + 0.5);
      C.push(...col);
      M.push(...mat);
    }
    I.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  for (const p of patches) {
    const [layer, colour, rough, soft = 0] = LAY[p.tone];
    // (Tyre lines run along the longer side.)
    const way = p.z1 - p.z0 > p.x1 - p.x0 ? 16 : 0;
    const h = p.c ?? colour;
    const col = [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255), 1];
    const mat = [(layer + 0.5) / 64, rough, 0, soft ? (soft + way) / 32 : 0];
    const y = p.y + (p.h ?? 0);
    face([p.x0, y, p.z1], [p.x1, y, p.z1], [p.x1, y, p.z0], [p.x0, y, p.z0], [0, 1, 0], (q) => [q[0], -q[2]], col, mat);
    if (p.h) {
      face([p.x0, p.y, p.z1], [p.x1, p.y, p.z1], [p.x1, y, p.z1], [p.x0, y, p.z1], [0, 0, 1], (q) => [q[0], q[1]], col, mat);
      face([p.x1, p.y, p.z0], [p.x0, p.y, p.z0], [p.x0, y, p.z0], [p.x1, y, p.z0], [0, 0, -1], (q) => [q[0], q[1]], col, mat);
      face([p.x1, p.y, p.z1], [p.x1, p.y, p.z0], [p.x1, y, p.z0], [p.x1, y, p.z1], [1, 0, 0], (q) => [q[2], q[1]], col, mat);
      face([p.x0, p.y, p.z0], [p.x0, p.y, p.z1], [p.x0, y, p.z1], [p.x0, y, p.z0], [-1, 0, 0], (q) => [q[2], q[1]], col, mat);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(C), 4));
  g.setAttribute("_mat", new BufferAttribute(new Float32Array(M), 4));
  g.setIndex(I);
  const m = new Mesh(g, mat0);
  m.frustumCulled = false;
  return m;
}

/** A sheet of quads with a picture on it, for land that isn't flat. */
export class Sheet {
  private P: number[] = [];
  private N: number[] = [];
  private U: number[] = [];
  private C: number[] = [];
  private M: number[] = [];
  private I: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[], tone: Tone, colour?: number | number[], flat = true, ns?: number[][], own?: number) {
    const [layer, col0, rough, soft = 0] = LAY[tone];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    const at = this.P.length / 3;
    [a, b, c, d].forEach((p, i) => {
      this.P.push(...p);
      this.N.push(...(ns ? ns[i] : n.map((q) => q / l)));
      const h = (typeof colour === "object" ? colour[i] : colour) ?? col0;
      this.U.push(p[0] / 128 + 0.5, (flat ? -p[2] : p[1] - p[2]) / 128 + 0.5);
      this.C.push(lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255), 1);
      this.M.push(((own ? 33 : layer) + 0.5) / 64, rough, 0, (own ?? (flat ? soft : 0)) / 32);
    });
    this.I.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    for (const [k, a, n] of [["position", this.P, 3], ["normal", this.N, 3], ["uv", this.U, 2], ["color", this.C, 4], ["_mat", this.M, 4]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
    g.setIndex(this.I);
    return g;
  }
}

/** The river's bed and banks, with a walk along it; and the sheet of water in it. */
export type Bank = [number, number, Tone, number?][];
export function layRiver(w: TownPlan["water"], city: boolean, own?: Bank): { banks: BufferGeometry; water: BufferGeometry; level: number } {
  const s = new Sheet();
  const n = Math.round((w.b - w.a) / 5);
  const level = city ? -0.55 : -0.2;
  // Across it, from the far side to yours: how far from the water's edge, how high, and what it is.
  const far: Bank = own ?? (city
    ? [[-99, 0, "grass"], [-5, 0.03, "paving"], [-1.1, 0.03, "stone"], [-1.1, 0.6, "stone"], [-0.5, 0.6, "stone"], [-0.5, 0.05, "stone"], [0, 0.05, "stone", 0xc9bda6], [0, -1.5, "stone", 0x8f8672], [2.4, -1.9, "sand", 0x8c8468]]
    : [[-99, 0, "grass"], [-3, 0.03, "gravel"], [-1.3, 0.03, "meadow"], [-0.5, 0.02, "sand", 0xcdb98c], [0.1, -0.14, "sand", 0xb9a57a], [1.3, -0.62, "sand", 0x9a8a62], [2.3, -0.85, "sand", 0x7d7450]]);
  const near = far.map(([o, y, t, c]) => [-o, y, t, c] as [number, number, Tone, number?]).reverse();
  const row = (x: number) => {
    const m = riverMid(w, x);
    const e = m - w.w / 2;
    const f = m + w.w / 2;
    return [...far.map(([o, y]) => [x, y, o < -90 ? w.z - w.bend - (city ? 6 : 4) : e + o]), ...near.map(([o, y]) => [x, y, o > 90 ? w.z + w.w + w.bend + 4 : f + o])];
  };
  const tones = [...far.map(([, , t, c]) => [t, c] as const), ...near.slice(1).map(([, , t, c]) => [t, c] as const)];
  for (let i = 0; i < n; i++) {
    const xa = w.a + ((w.b - w.a) * i) / n;
    const xb = w.a + ((w.b - w.a) * (i + 1)) / n;
    const A = row(xa);
    const B = row(xb);
    for (let j = 0; j < A.length - 1; j++) s.quad(A[j + 1], B[j + 1], B[j], A[j], tones[j][0], tones[j][1], Math.abs(A[j + 1][2] - A[j][2]) > Math.abs(A[j + 1][1] - A[j][1]));
  }
  const pos: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = w.a + ((w.b - w.a) * i) / n;
    const m = riverMid(w, x);
    pos.push(x, 0, m - w.w / 2 - 0.4, x, 0, m + w.w / 2 + 0.4);
    if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  }
  const water = new BufferGeometry();
  water.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  water.setIndex(ix);
  return { banks: s.build(), water, level };
}

/** The windmill's round hill. */
export function layHill(x: number, z: number): BufferGeometry {
  const s = new Sheet();
  const R = 10;
  const A = 36;
  const at = (i: number, j: number) => {
    const r = i / R;
    const a = (j / A) * Math.PI * 2;
    return [x + Math.cos(a) * r * 34, hillAt(r) - (i === R ? 0.05 : 0), z + Math.sin(a) * r * 28];
  };
  const up = (i: number, j: number) => {
    const r = i / R;
    const a = (j / A) * Math.PI * 2;
    const slope = (7.5 * 0.5 * Math.PI * Math.sin(Math.PI * r)) / 31;
    const l = Math.hypot(1, slope);
    return [(Math.cos(a) * slope) / l, 1 / l, (Math.sin(a) * slope) / l];
  };
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) s.quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1), "meadow", undefined, true, [up(i + 1, j), up(i, j), up(i, j + 1), up(i + 1, j + 1)]);
  return s.build();
}

const SIDE = 720;
interface Stood { p: Piece; w: number; d: number; k: number; /** Its windows light the ground in front of it at night: how much. */ lit?: number }
/** Soft shade on the ground round whatever stands on it: worked out once, from above. */
export function groundShade(pieces: Stood[], x: number, z: number, wide: number): DataTexture {
  const g = shadeOf(pieces, x, z, wide);
  let s = g.next();
  while (!s.done) s = g.next();
  const t = s.value;
  useShade(t, x, z, wide);
  return t;
}
export function useShade(t: DataTexture, x: number, z: number, wide: number) {
  LUX.uBase.value = t;
  LUX.uBaseAt.value.set(x - wide / 2, z - wide / 2, 1 / wide, 1);
}
export function* shadeOf(pieces: Stood[], x: number, z: number, wide: number): Generator<void, DataTexture> {
  const n = SIDE;
  const px = n / wide;
  const a = new Float32Array(n * n);
  const a2 = new Float32Array(n * n);
  for (const { p, w, d, k, lit = 0 } of pieces) {
    const turn = Math.abs(Math.sin(p.ry ?? 0)) > 0.7;
    const [hw, hd] = turn ? [d / 2, w / 2] : [w / 2, d / 2];
    const i0 = Math.max(0, Math.floor((p.x - hw - x + wide / 2) * px));
    const i1 = Math.min(n - 1, Math.ceil((p.x + hw - x + wide / 2) * px));
    const j0 = Math.max(0, Math.floor((p.z - hd - z + wide / 2) * px));
    const j1 = Math.min(n - 1, Math.ceil((p.z + hd - z + wide / 2) * px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const at = j * n + i;
      a[at] = Math.max(a[at], k);
      if (lit > a2[at]) a2[at] = lit;
    }
  }
  yield;
  const b = new Float32Array(n * n);
  const blur = (from: Float32Array, to: Float32Array, r: number, across: boolean) => {
    const step = across ? 1 : n;
    const line = across ? n : 1;
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += from[j * line + Math.min(n - 1, Math.max(0, i)) * step];
      for (let i = 0; i < n; i++) {
        to[j * line + i * step] = s / (2 * r + 1);
        s += from[j * line + Math.min(n - 1, i + r + 1) * step] - from[j * line + Math.max(0, i - r) * step];
      }
    }
  };
  const r = Math.max(1, Math.round(px * 0.75));
  for (let q = 0; q < 2; q++) {
    blur(a, b, r, true);
    yield;
    blur(b, a, r, false);
    yield;
  }
  // The windows' light reaches further, and is as good as gone a street away.
  const far = Math.max(2, Math.round(px * 2.1));
  for (let q = 0; q < 2; q++) {
    blur(a2, b, far, true);
    yield;
    blur(b, a2, far, false);
    yield;
  }
  const out = new Uint8Array(n * n * 2);
  for (let i = 0; i < n * n; i++) {
    out[i * 2] = 255 * (1 - Math.min(1, a[i]) * 0.72);
    out[i * 2 + 1] = 255 * Math.min(1, a2[i]);
  }
  const t = new DataTexture(out, n, n, RGFormat);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Land that isn't flat: `high` gives how high it is at x, z. Squares of `step` from x0, z0 to x1, z1; where `tone` says nothing, there is none. */
/** Runs something made in small steps to its end, for whoever can't wait. */
export function atOnce<T>(g: Generator<void, T>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
export const layLand = (...a: Parameters<typeof layLandSlowly>): BufferGeometry => atOnce(layLandSlowly(...a));
/** The same in small steps: a large piece of land takes a tenth of a second, and nothing on the page may wait that long. */
export function* layLandSlowly(x0: number, z0: number, x1: number, z1: number, step: number, high: (x: number, z: number) => number, tone: (x: number, z: number, y: number, steep: number) => [Tone, number?] | null, corner?: (x: number, z: number) => number, soft?: number): Generator<void, BufferGeometry> {
  const s = new Sheet();
  const nx = Math.round((x1 - x0) / step);
  const nz = Math.round((z1 - z0) / step);
  const H = new Float32Array((nx + 3) * (nz + 3));
  const at = (i: number, j: number) => H[(j + 1) * (nx + 3) + i + 1];
  for (let j = -1; j <= nz + 1; j++) {
    for (let i = -1; i <= nx + 1; i++) H[(j + 1) * (nx + 3) + i + 1] = high(x0 + i * step, z0 + j * step);
    if (j % 4 === 3) yield;
  }
  const p = (i: number, j: number) => [x0 + i * step, at(i, j), z0 + j * step];
  const n = (i: number, j: number) => {
    const a = (at(i - 1, j) - at(i + 1, j)) / (2 * step);
    const b = (at(i, j - 1) - at(i, j + 1)) / (2 * step);
    const l = Math.hypot(a, 1, b);
    return [a / l, 1 / l, b / l];
  };
  const C = (i: number, j: number) => corner!(x0 + i * step, z0 + j * step);
  for (let j = 0; j < nz; j++) {
    if (j % 2) yield;
    for (let i = 0; i < nx; i++) {
      const m = n(i, j);
      const own = tone(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step, (at(i, j) + at(i + 1, j + 1)) / 2, 1 - m[1]);
      if (own) s.quad(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), own[0], corner ? [C(i, j + 1), C(i + 1, j + 1), C(i + 1, j), C(i, j)] : own[1], true, [n(i, j + 1), n(i + 1, j + 1), n(i + 1, j), n(i, j)], soft);
    }
  }
  return s.build();
}

/** Smooth noise without a pattern, -0.5 to 0.5; a feature is about 1 across. */
export function wild(x: number, z: number, n = 0): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - i);
  const v = s(z - j);
  return (chance(i, j, n) * (1 - u) + chance(i + 1, j, n) * u) * (1 - v) + (chance(i, j + 1, n) * (1 - u) + chance(i + 1, j + 1, n) * u) * v - 0.5;
}
/** A range far off: `ridge` says how high its crest is at x; `deep` how far its spurs come towards you. Gullies between them, like real mountains. */
export function layRange(z: number, deep: number, ridge: (x: number) => number, step: number, wear: number, own: Tone, soft: number, tint: (steep: number, y: number) => number): BufferGeometry {
  const back = deep * 0.3;
  const high = (x: number, q: number) => {
    const t = (q - z) / (q > z ? deep : back);
    const fall = Math.max(0, 1 - Math.abs(t));
    const spur = 1 - Math.abs(2 * wild(x / (deep * 0.52) + wild(x / 90, q / 60, 7) * 0.8, q / (deep * 2.2), 3));
    const cut = 1 - Math.abs(2 * wild(x / (deep * 0.2), q / (deep * 0.6), 4));
    const h = ridge(x);
    return h * fall ** 1.25 * (1 - wear * Math.sin(Math.PI * Math.min(1, Math.abs(t))) * (1.3 - 1.1 * spur)) + h * wear * 0.22 * (cut - 0.5) * Math.min(1, fall * 3) - 6 * (1 - fall);
  };
  const colour = (x: number, q: number) => {
    const e = step * 0.6;
    const [a, b] = [high(x + e, q) - high(x - e, q), high(x, q + e) - high(x, q - e)];
    return tint(1 - 1 / Math.hypot(a / (2 * e), 1, b / (2 * e)), high(x, q));
  };
  const n = Math.ceil((deep + back) / step);
  return layLand(-1150, z - back, 1150, z - back + n * step, step, high, () => [own], colour, soft);
}
