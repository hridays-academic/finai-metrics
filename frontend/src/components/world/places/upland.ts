// Phase 41: a town with a small stream before it and land that rises behind it.
// The town stands on level ground (side and back say how far it reaches); past
// that everything is one piece of land with a shape of its own. The blossom town,
// the autumn hills, the canyon and the savannah are all this, each with its own
// shape, houses and plants.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BufferGeometry } from "three";
import { layLand, Sheet } from "../ground";
import { BLOCK_D, chance, LANE, Plan, ROAD, type Tone, type TownPlan, type TownSize } from "../plan";
import type { Piece } from "../city";

export const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Where the town ends behind, and to each side. */
export const backOf = (o: TownSize) => o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 8;
export const sideOf = (o: TownSize) => [96, 100, 108, 124, 150, 210, 260, 330, 430][o.type];
/** The stream before the town (it widens to a river with the city): z of its near edge, and how wide. */
export const streamOf = (o: TownSize, small = 10) => {
  const m1 = Math.max(o.foot[3], o.door.z) + 15 + ROAD;
  return o.type >= 5 ? { z: m1 + 15, w: 34 } : { z: m1 + 10, w: o.type >= 3 ? Math.max(12, small) : small };
};
/** Where the place's landmark stands: behind the town, just left of your building as you see it. */
export function markOf(o: TownSize, behind = [34, 56]) {
  const a = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + (o.type < 5 ? 0.24 : 0.2);
  const z = backOf(o) - behind[o.type < 5 ? 0 : 1];
  return { x: z * Math.tan(a), z };
}
/** 0 in the town, then how far outside it a point is. */
export const outside = (o: TownSize, x: number, z: number) => Math.max(0, backOf(o) - z, Math.abs(x) - sideOf(o));

export class Upland extends Plan {
  /** What a shared thing is here: another name, or null for not at all. */
  protected get swap(): Record<string, string | null> {
    return {};
  }
  /** How large what stands in for a flower bed is: a wide bush would reach over the pavement. */
  protected get bed() {
    return 1;
  }
  /** Where the town ends behind. */
  protected back() {
    return backOf(this.o);
  }
  /** And to each side. */
  protected side() {
    return sideOf(this.o);
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    const { z, w } = streamOf(this.o);
    return { a: -wide, b: wide, z, w, bend: this.o.type >= 5 ? 1.6 : 1.8, path: this.o.door.x };
  }
  protected base() {
    const { z, w, bend } = this.out.water;
    const o = this.o;
    const s = this.side() + 6;
    const gap = o.type >= 5 ? 6 : 4;
    this.patch(-s, this.back() - 6, s, z - bend - gap, 0, "grass");
    this.patch(-1100, z + w + bend + 4, 1100, 620, 0, "grass"); // (the near bank ends here in every size: ground.ts)
    for (const q of [-1, 1]) this.patch(q < 0 ? -1100 : s, this.back() - 6, q < 0 ? -s : 1100, z - bend - gap, -0.02, "grass");
  }
  protected dry(x0: number, z0: number, x1: number, _z1: number) {
    return z0 > this.back() && Math.max(Math.abs(x0), Math.abs(x1)) < this.side() + 4;
  }
  protected afar() {}
  protected put(to: Piece[], kind: string, x: number, z: number, more: Partial<Piece> = {}) {
    const as = this.swap[kind];
    if (as !== null) super.put(to, as ?? kind, x, z, kind === "bed" && this.bed !== 1 ? { ...more, s: (more.s ?? 1) * this.bed } : more);
  }
  /** Nothing of the town's runs out over the open land. */
  protected trim() {
    const back = this.back();
    const s = this.side();
    const road = this.out.road[0] - 4;
    this.out.ground = this.out.ground.flatMap((g) => (g.z1 > road || g.tone === "grass" ? [g] : g.z1 <= back - 5 || g.x0 >= s + 5 || g.x1 <= -s - 5 ? [] : [{ ...g, x0: Math.max(g.x0, -s - 5.9), x1: Math.min(g.x1, s + 5.9), z0: Math.max(g.z0, back - 5.9) }]));
    for (const k of ["build", "green", "things", "parked", "lamps"] as const) (this.out[k] as { x: number; z: number }[]) = (this.out[k] as { x: number; z: number }[]).filter((q) => q.z > road || (q.z > back - 2 && Math.abs(q.x) < s + 3));
  }
}

/**
 * The land behind and beside the town: `high` says how high it lies (0 near the town), `tone` its colour where the quad's
 * own should differ. Beyond it, level ground to the horizon.
 */
export function layUpland(o: TownSize, high: (x: number, z: number) => number, tone: (x: number, z: number, y: number, steep: number) => [Tone, number?] | null, corner?: (x: number, z: number) => number, more: BufferGeometry[] = [], reach = 330, flat: [Tone, number?, ((x: number, z: number) => number)?] = ["grass"], fine = 7): BufferGeometry {
  const step = o.lean ? 11 : fine;
  const s = sideOf(o);
  const back = backOf(o);
  const wide = Math.ceil((s + 230) / step) * step;
  const z1 = back + step * 2;
  const n = Math.ceil((reach + step * 2) / step);
  const z0 = z1 - n * step;
  const front = Math.ceil((streamOf(o).z - 8 - z1) / step) * step + z1;
  const edge = (x: number, z: number) => smooth(0, 60, Math.min(wide - Math.abs(x), z - z0));
  const h = (x: number, z: number) => high(x, z) * edge(x, z) - 0.05;
  const inside = (x: number, z: number) => z > back + step && Math.abs(x) < s - step;
  const land = layLand(-wide, z0, wide, Math.min(front, streamOf(o).z - 7), step, h, (x, z, y, steep) => (inside(x, z) || (y < 0 && Math.abs(x) > s && z > back) ? null : tone(x, z, y, steep)), corner);
  const m = new Sheet();
  for (const [a, b, c, d] of [[-1100, -1000, 1100, z0], [-1100, z0, -wide, back], [wide, z0, 1100, back]]) {
    const own = flat[2];
    if (!own) {
      m.quad([a, -0.05, d], [c, -0.05, d], [c, -0.05, b], [a, -0.05, b], flat[0], flat[1]);
      continue;
    }
    // Fields to the horizon, each its own colour, row by row, no two rows in step.
    const rows = Math.max(1, Math.round((d - b) / 64));
    for (let j = 0; j < rows; j++) {
      const [q0, q1] = [b + ((d - b) * j) / rows, b + ((d - b) * (j + 1)) / rows];
      for (let x = a, i = 0; x < c - 0.01; i++) {
        const e = Math.min(c, x + 46 + chance(i, j, a) * 74);
        const to = c - e < 40 ? c : e;
        m.quad([x, -0.05, q1], [to, -0.05, q1], [to, -0.05, q0], [x, -0.05, q0], flat[0], own((x + to) / 2, (q0 + q1) / 2));
        x = to;
      }
    }
  }
  return mergeGeometries([land, m.build(), ...more]);
}
