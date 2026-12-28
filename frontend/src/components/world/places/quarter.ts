// Phase 41: how a town fills its blocks, the same for every place of groups B
// to D: rows of its own houses, flats and towers as it grows, its hall, gardens
// behind. A place says which (spec) and adds what makes it itself: its green,
// its banks, the land behind it.
import { chance, type Gear, type Homes, type Tone } from "../plan";
import { Upland } from "./upland";

export interface Spec {
  town: Homes;
  /** Three towers, and the colours of their glass. */
  towers: string[];
  glass: number[];
  /** Two kinds of flats, and their colours. */
  flats: [string, string];
  walls: number[];
  /** Its great hall, on the block left behind yours (from a town on). */
  hall?: [string, number?];
  /** Its trees, five, drawn by turns. */
  trees: string[];
  /** What a hedge is made of here: a kind, how far apart, how large; "things" when it doesn't stir or isn't green. */
  hedge: [string, number, number, "green" | "things"];
  /** Small things: between houses, and in the gardens behind them. */
  small: string[];
  behind: string[];
  /** On your own plot: four in the yard, two on the green, two at the side. */
  yard: Gear[];
  green: Gear[];
  side: Gear[];
  round: Record<string, number>;
  swap: Record<string, string | null>;
  /** How large what stands in for a flower bed is. */
  bed?: number;
  /** The ground a grown city stands on, and a path to a door. */
  floor?: Tone;
  path?: Tone;
  /** Cars from this size on (9: never), and which of the shared ones become which. */
  cars?: number;
  carsAs?: Record<string, string>;
}

const AT: Record<string, number> = { "-3,2": 0, "4,2": 1, "3,4": 2, "-5,4": 1, "6,4": 0, "-2,5": 2, "-7,3": 1, "8,3": 2, "2,6": 0, "-4,7": 2 };
const REACH = [1.25, 1.35, 1.6, 2.1, 2.8, 4.2, 5.2, 7.5, 30];

export abstract class Quarter extends Upland {
  protected abstract get spec(): Spec;
  protected get swap() {
    return this.spec.swap;
  }
  protected get bed() {
    return this.spec.bed ?? 1;
  }
  protected keep() {
    const { town, hall, round } = this.spec;
    return { ...town, size: hall ? { ...town.size, [hall[0]]: [31, 20] as [number, number] } : town.size, round };
  }
  protected gear() {
    const { yard, green, side } = this.spec;
    return { yard, green, side };
  }
  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    const [kind, step, size, list] = this.spec.hedge;
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / step));
    const long = step > 2.6; // (a rail or a trough lies along the line; bushes are turned any way)
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out[list], kind, x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: long ? (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2) : i * 2.1 + x0, s: long ? size : size * s * (0.9 + 0.2 * chance(i, x0)) });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    const [X, Z] = [this.at[0] + x, this.at[1] + z];
    const close = this.out.green.slice(-14).some((g) => this.spec.trees.includes(g.kind) && Math.hypot(g.x - X, g.z - Z) < 2.4);
    if (!close && this.clear(x, z)) this.put(this.out.green, this.spec.trees[Math.abs(i) % this.spec.trees.length], x, z, { s: s * (0.85 + 0.25 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  /** The block to the left of yours: each place's own green, square or yard. */
  protected abstract commons(w: number, d: number): void;
  /** A block beyond the houses. */
  protected outer(w: number, d: number, v: number) {
    for (let q = 0; q < 6; q++) this.tree(4 + chance(q, v) * (w - 8), -4 - chance(q, v, 3) * (d - 8), 1, q + v);
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const p = this.spec;
    const B = this.out.build;
    const near = p.path ?? "gravel";
    if (type >= 5 && this.far < 5) this.patch(0, -d, w, 0, 0.03, p.floor ?? "square");
    const tower = type >= 5 ? AT[`${i},${j}`] : undefined;
    if (tower !== undefined) {
      this.put(B, p.towers[tower], w * 0.4, -d / 2, { s: type === 5 ? 0.62 : type < 8 ? 0.8 : 1, tint: p.glass[v % p.glass.length] }); // (a young city's are no taller than yours)
      for (let q = 0; q < 4; q++) this.tree(w * 0.8, -4 - q * 6, 0.9, q);
      return true;
    }
    if (i === -1 && j === 0) {
      this.commons(w, d);
      return true;
    }
    if (p.hall && type >= 4 && i === -1 && j === 1) {
      this.patch(1, -d + 1, w - 1, -1, 0.035, near);
      this.put(B, p.hall[0], w * 0.5, -d * 0.52, { tint: p.hall[1] });
      return true;
    }
    if (this.far > REACH[type] + (r - 0.5) * 0.7) {
      this.outer(w, d, v);
      return true;
    }
    if ((type >= 5 && this.far > 1.5 && r < 0.72) || (type >= 3 && this.far > 1.2 && r > 0.6)) {
      for (let q = 0; q < 2; q++) {
        const k = (v + q) % 2;
        this.put(B, p.flats[k], w * (0.26 + q * 0.48), -7.8, { tint: p.walls[(v + q * 3) % p.walls.length], s: 0.94 });
      }
      for (let q = 0; q < 5; q++) this.tree(4 + q * ((w - 8) / 4), -d + 4, 0.8, q + v);
      return true;
    }
    const z = j === 0 ? -2.6 : -1.4;
    this.street(p.town, 0.6, w - 0.6, z, 0, v, 1.2).forEach((h, q, all) => {
      this.patch(h.x - 0.9, z, h.x + 0.9, 0, 0.035, near);
      const k = Math.floor(chance(v, q, 87) * (p.small.length + 1));
      if (q < all.length - 1 && k < p.small.length) this.put(this.out.things, p.small[k], h.edge, -2.4, { ry: q, s: 0.8 });
    });
    if (d > 22) for (let q = 0; q < 6; q++) {
      const x = 3 + (q * (w - 6)) / 5 + (chance(q, v) - 0.5) * 2;
      const zz = -d + 3.6 + chance(q, v, 2) * 3;
      const k = (q + v) % (3 + p.behind.length);
      if (k < 3) this.tree(x, zz, 0.85, q + v);
      else this.put(this.out.things, p.behind[k - 3], x, zz, { ry: q });
    }
    return true;
  }
  protected yard(x: number, z: number, n: number, i: number) {
    const { small, behind } = this.spec;
    if (n < 0.5) this.tree(x, z, 0.8, i);
    else if (n < 0.68) this.put(this.out.things, small[i % small.length], x, z, { ry: i });
    else if (n < 0.8) this.put(this.out.things, behind[i % behind.length], x, z, { ry: i, s: 0.9 });
  }
  protected traffic() {
    const { cars = 3, carsAs = {} } = this.spec;
    if (this.o.type < cars) {
      this.out.drive = [];
      this.out.parked = [];
      return;
    }
    super.traffic();
    for (const c of [...this.out.drive, ...this.out.parked]) c.kind = carsAs[c.kind] ?? c.kind;
  }
  /** Left out: whatever a line of small things would put in front of your door. */
  protected along(from: number, to: number, step: number, fn: (x: number, i: number) => void, free = 6) {
    for (let x = from, i = 0; x < to; x += step, i++) if (Math.abs(x - this.o.door.x) > free) fn(x, i);
  }
}
