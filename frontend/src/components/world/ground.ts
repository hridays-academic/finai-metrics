// Phase 31: roads, pavements, lawns and fields, laid as flat patches in one
// piece, drawn by the same light as everything else (lux.ts), with soft shade
// where walls, trees and cars meet it.
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, RedFormat } from "three";
import { LUX, type Lux } from "./lux";
import type { Patch, Tone } from "./plan";
import type { Piece } from "./city";

// Which picture each wears (models/sheet.py), its colour, how rough.
const LAY: Record<Tone, [number, number, number]> = {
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
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

export function layGround(patches: Patch[], lux: Lux): Mesh {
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
    const [layer, colour, rough] = LAY[p.tone];
    const h = p.c ?? colour;
    const col = [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255), 1];
    const mat = [(layer + 0.5) / 64, rough, 0, 0];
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
  const m = new Mesh(g, lux.material("solid", null, { ground: true }));
  m.frustumCulled = false;
  return m;
}

const SIDE = 1024;
/** Soft shade on the ground round whatever stands on it: worked out once, from above. */
export function groundShade(pieces: { p: Piece; w: number; d: number; k: number }[], x: number, z: number, wide: number): DataTexture {
  const n = SIDE;
  const px = n / wide;
  const a = new Float32Array(n * n);
  for (const { p, w, d, k } of pieces) {
    const turn = Math.abs(Math.sin(p.ry ?? 0)) > 0.7;
    const [hw, hd] = turn ? [d / 2, w / 2] : [w / 2, d / 2];
    const i0 = Math.max(0, Math.floor((p.x - hw - x + wide / 2) * px));
    const i1 = Math.min(n - 1, Math.ceil((p.x + hw - x + wide / 2) * px));
    const j0 = Math.max(0, Math.floor((p.z - hd - z + wide / 2) * px));
    const j1 = Math.min(n - 1, Math.ceil((p.z + hd - z + wide / 2) * px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) a[j * n + i] = Math.max(a[j * n + i], k);
  }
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
    blur(b, a, r, false);
  }
  const out = new Uint8Array(n * n);
  for (let i = 0; i < out.length; i++) out[i] = 255 * (1 - Math.min(1, a[i]) * 0.72);
  const t = new DataTexture(out, n, n, RedFormat);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  LUX.uBase.value = t;
  LUX.uBaseAt.value.set(x - wide / 2, z - wide / 2, 1 / wide, 1);
  return t;
}
