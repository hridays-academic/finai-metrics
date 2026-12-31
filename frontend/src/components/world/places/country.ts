// Phase 46: the country behind a town. Every place needs three clear layers
// before the sky begins: near country with real things in it, a middle of its
// own shapes, and a clean edge far off. The edge is always something that
// stands (a wood, a ridge), never a pale band where the ground stops.
import { BufferAttribute, BufferGeometry } from "three";
import { Sheet, wild } from "../ground";
import { chance, type Tone, type TownSize } from "../plan";
import { backOf, sideOf, streamOf } from "./upland";

/** One ring of woods round the town. */
export interface Ring {
  /** How far outside the town it stands; "rim": along the very edge of the ground. */
  away: number | "rim";
  /** What stands in it: neighbours are mostly alike, so it changes in long runs. */
  kinds: string[];
  /** How much of it is open, 0 to 1. */
  open: number;
  /** How large each piece is. */
  s: number;
  /** How far apart, at size 1. */
  step?: number;
}
const EDGE = { x: 1075, z0: -975, z1: 600 };

/** Woods in rings, each ring further off, larger and less broken than the one before, the last one closed: a tree line against the sky. */
export function* woods(o: TownSize, rings: Ring[], cam: [number, number]): Generator<{ kind: string; x: number; z: number; ry: number; s: number; away: number }> {
  const side = sideOf(o);
  const back = backOf(o);
  const { z, w } = streamOf(o);
  const front = Math.max(z + w + 60, cam[1] + 70);
  for (const [r, ring] of rings.entries()) {
    const rim = ring.away === "rim";
    const d = rim ? 0 : (ring.away as number);
    const X = rim ? EDGE.x : Math.min(side + d, EDGE.x - 40);
    const z0 = rim ? EDGE.z0 : Math.max(back - d, EDGE.z0 + 40);
    const z1 = rim ? EDGE.z1 : Math.min(front + d * 0.6, EDGE.z1 - 30);
    const c = rim ? 0 : Math.min(d, X, (z1 - z0) / 2) * 0.9; // (round corners)
    const step = (ring.step ?? 25) * ring.s;
    const sides: [number, number, number, number, number][] = [[-X + c, z0, X - c, z0, 0], [X, z0 + c, X, z1 - c, Math.PI / 2], [X - c, z1, -X + c, z1, 0], [-X, z1 - c, -X, z0 + c, Math.PI / 2]];
    const mids: [number, number, number][] = [[X - c, z0 + c, -Math.PI / 2], [X - c, z1 - c, 0], [-X + c, z1 - c, Math.PI / 2], [-X + c, z0 + c, Math.PI]];
    const at: [number, number, number][] = [];
    sides.forEach(([ax, az, bx, bz, ry], i) => {
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(L / step));
      for (let k = 0; k < n; k++) at.push([ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n, ry]);
      const m = c > 1 ? Math.max(1, Math.round((c * Math.PI) / 2 / step)) : 0;
      for (let k = 0; k < m; k++) {
        const a = mids[i][2] + ((k + 0.5) / m) * (Math.PI / 2);
        at.push([mids[i][0] + Math.cos(a) * c, mids[i][1] + Math.sin(a) * c, Math.PI / 2 - a]);
      }
    });
    for (const [i, [x0, z00, ry]] of at.entries()) {
      const j = rim ? 5 : 8 + d * 0.09;
      const x = x0 + (chance(i, r, 41) - 0.5) * 2 * j;
      const q = z00 + (chance(i, r, 42) - 0.5) * 2 * j;
      const n = wild(x / 95, q / 95, 31 + r) + 0.5;
      if (n < ring.open && !rim) continue;
      if (rim && chance(i, 44) < ring.open) continue;
      const kind = ring.kinds[Math.floor((wild(x / 120, q / 120, 51) + 0.5 + (chance(i, r, 45) - 0.5) * 0.34) * 0.999 * ring.kinds.length + ring.kinds.length) % ring.kinds.length];
      yield { kind, x, z: q, ry: ry + (chance(i, r, 43) - 0.5) * 0.5 + (chance(i, r, 47) < 0.5 ? Math.PI : 0), s: ring.s * (0.86 + 0.3 * chance(i, r, 46)), away: rim ? 900 : d };
    }
  }
}

/** Where a line runs: its middle at x. */
export type Course = (x: number) => number;

/** A second stream, out in the country, from x0 to x1 along `at`: grass banks with stones, a bed, and the sheet of water in it. */
export function brook(at: Course, x0: number, x1: number, half: number, level: number, tones: { bank: [Tone, number?]; edge: [Tone, number?]; bed: [Tone, number?] }) {
  const s = new Sheet();
  const rows: [number, number, [Tone, number?]][] = [[-half - 7, -0.02, tones.bank], [-half - 1.2, 0.05, tones.edge], [-half, 0.05, tones.edge], [-half + 0.5, level - 0.15, tones.bed], [0, level - 0.8, tones.bed], [half - 0.5, level - 0.15, tones.edge], [half, 0.05, tones.edge], [half + 1.2, 0.05, tones.bank], [half + 7, -0.02, tones.bank]];
  const n = Math.round((x1 - x0) / 7);
  const line = (x: number) => {
    const e = 0.5;
    const t = (at(x + e) - at(x - e)) / (2 * e);
    const l = Math.hypot(1, t);
    return rows.map(([q, y]) => [x - (t / l) * q, y, at(x) + q / l]);
  };
  const pos: number[] = [];
  const ix: number[] = [];
  let A = line(x0);
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const B = line(x);
    if (i) for (let j = 0; j < rows.length - 1; j++) s.quad(A[j + 1], B[j + 1], B[j], A[j], rows[j][2][0], rows[j][2][1]);
    pos.push(B[2][0], 0, B[2][2], B[6][0], 0, B[6][2]);
    if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
    A = B;
  }
  const water = new BufferGeometry();
  water.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  water.setIndex(ix);
  return { banks: s.build(), water };
}

/** A path on the ground: x at each z, from z0 to z1. */
export function lane(at: Course, z0: number, z1: number, half: number, y: number, tone: Tone, colour?: number, skip?: (z: number) => boolean) {
  const s = new Sheet();
  const n = Math.max(1, Math.round(Math.abs(z1 - z0) / 6));
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => z0 + ((z1 - z0) * k) / n);
    const [f, g] = a > b ? [a, b] : [b, a];
    if (skip?.((f + g) / 2)) continue;
    s.quad([at(f) - half, y, f], [at(f) + half, y, f], [at(g) + half, y, g], [at(g) - half, y, g], tone, colour);
  }
  return s.build();
}
