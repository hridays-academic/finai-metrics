// The green village: the world as it is when no place is named (day 8). Its
// houses and streets are in plan.ts; this is only the country round them.
// Phase 46: fields, then downs with hedged fields and woods on them, then a
// line of trees all along the edge. No mountains: only the snowy town has them.
import type { BufferGeometry } from "three";
import { layLand, wild } from "../ground";
import { chance, Plan, type TownSize } from "../plan";
import { woods, type Ring } from "./country";
import { smooth } from "./upland";

/** Where the flat fields end and the downs begin. */
const FOOT = -452;
const EDGE = -990;
const FIELD = [70, 56];

/** How high the downs lie: long backs that run across, with hollows between them. */
function high(x: number, z: number) {
  const k = smooth(FOOT, FOOT - 120, z);
  if (k <= 0) return 0;
  const back = 1 - Math.abs(2 * wild(x / 300 + z / 700, z / 210, 6));
  return k * (5 + 30 * back * (0.6 + wild(x / 260, 4.4, 2)) + 9 * smooth(FOOT - 60, EDGE, z));
}
const CROPS = [0x86b354, 0x9cc25c, 0xc9b65e, 0x78a84c, 0xb0c264, 0x8dba58, 0xd3bf68, 0x6fa04a];

/** Woods that grow longer and closer the further off they stand, the last one closed. */
const WOODS: Ring[] = [
  { away: 330, kinds: ["leaf", "pine", "leaf"], open: 0.5, s: 1.5 },
  { away: 420, kinds: ["pine", "leaf", "leaf"], open: 0.42, s: 1.8 },
  { away: 530, kinds: ["leaf", "leaf", "pine"], open: 0.36, s: 2.1 },
  { away: 680, kinds: ["pine", "leaf", "leaf"], open: 0.3, s: 2.4 },
  { away: "rim", kinds: ["leaf", "pine", "leaf"], open: 0, s: 2.8 },
];

export class Village extends Plan {
  protected afar(z: number) {
    super.afar(z);
    const { lean } = this.o;
    const G = this.out.green;
    const [r0, r1] = this.out.road;
    const { z: wz, w } = this.out.water;
    const put = (kind: string, x: number, q: number, s: number, i: number) => {
      if (q > FOOT - 8 && q < wz + w + 40 && Math.abs(x) < 940) return; // (the fields and the town have this ground)
      if (q > r0 - 12 && q < r1 + 12) return;
      this.put(G, kind, x, q, { y: high(x, q) - 0.2, s, ry: i });
    };
    // Along the edges of the fields on the downs: hedges with trees in them.
    if (!lean) for (let i = 0; i < 170; i++) {
      const [a, b] = [Math.floor((chance(i, 11) - 0.5) * 28), Math.floor(chance(i, 12) * 6)];
      const [x, q] = [(a + chance(i, 13)) * FIELD[0], FOOT - 26 - b * FIELD[1]];
      put(i % 5 === 4 ? "birch" : "round", x, q, 1.5 + chance(i, 14) * 0.8, i);
    }
    for (const g of woods(this.o, lean ? WOODS.filter((_, i) => i % 2 === 0) : WOODS, [0, wz + w + 60])) {
      const n = lean ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * (27 / n) * g.s + (chance(i, g.x, 7) - 0.5) * 3 * g.s;
        const v = (chance(i, g.z, 8) - 0.5) * 9 * g.s;
        const [c, d] = [Math.cos(g.ry), Math.sin(g.ry)];
        const k = chance(i, g.x, g.z);
        put(g.kind === "pine" ? (k < 0.7 ? "pine" : "round") : k < 0.62 ? "round" : k < 0.82 ? "birch" : "pine", g.x + u * c + v * d, g.z - u * d + v * c, g.s * (0.95 + chance(i, g.z, 9) * 0.4), i);
      }
    }
  }
}

/** The downs behind the fields. */
export function downs(o: TownSize): BufferGeometry {
  const step = o.lean ? 28 : 14;
  const n = Math.ceil((FOOT + 14 - EDGE) / step);
  const wide = Math.ceil(1100 / step) * step;
  // (A hair under the fields where they meet.)
  return layLand(-wide, FOOT + 14 - n * step, wide, FOOT + 14, step, (x, z) => high(x, z) - 0.06, (x, z) => {
    const j = Math.floor((FOOT - z) / FIELD[1]);
    const i = Math.floor(x / FIELD[0] + (chance(j, 5) - 0.5));
    return z > FOOT ? null : ["field", CROPS[Math.floor(chance(i, j, 21) * CROPS.length)]];
  });
}
export const VILLAGE_HAZE = 0.35;
