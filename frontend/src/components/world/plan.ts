// Phase 31: where everything in town stands, as plain numbers. Nothing is
// drawn here: city.ts copies the models, ground.ts lays the ground.
//
// The land is a grid of blocks around your plot: columns run left to right (0
// is yours), rows run away from the road. How far a block is from yours, and
// how far the company has come, decide what stands on it. The same building
// always gets the same town, and what was there before stays where it was.
import type { Matrix4 } from "three";
import type { Piece } from "./city";

export interface TownSize {
  type: number; // 0 (shed) to 8 (the skyline)
  foot: [number, number, number, number];
  door: { x: number; z: number };
  radius: number;
  height: number;
  dist: number; // how far back the camera stands
  lean: boolean; // slow machines: fewer things
}
export type Tone = "grass" | "lawn" | "meadow" | "asphalt" | "track" | "paving" | "square" | "gravel" | "soil" | "line" | "court" | "stone" | "kerb" | "sand" | "field" | "cloud";
export interface Patch {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  tone: Tone;
  c?: number; // its own colour
  h?: number; // stands up this high (kerbs, walls)
}
export interface Lane {
  z: number;
  dir: 1 | -1;
  from: number;
  to: number;
}
export interface Walk {
  path: [number, number, number][];
  speed: number;
  start: number;
  /** How far ahead of or behind their place they wander: never enough to reach the next one. */
  drift?: number;
}
/** One small thing: its kind, colour, how far it is turned, its size. */
export type Gear = [string, number?, number?, number?];
export interface TownPlan {
  build: Piece[];
  green: Piece[];
  things: Piece[];
  parked: Piece[];
  ground: Patch[];
  lamps: { x: number; y: number; z: number }[];
  lanes: Lane[];
  walks: Walk[];
  water: { a: number; b: number; z: number; w: number; bend: number; path: number };
  road: [number, number]; // the main road's two kerbs
  plot: [number, number, number, number];
  wide: number;
  rails: { z: number; h: number } | null;
  /** Tables under parasols, until an upgrade needs the space. */
  spare: Piece[];
  /** Trees near enough to tap. */
  trees: { x: number; z: number; s: number }[];
  mill: { x: number; z: number } | null;
  boats: { x: number; z: number; ry: number; tint: number }[];
  /** What drives past, lane by lane. */
  drive: { kind: string; lane: number; at: number; tint: number }[];
  /** Water beside the river, as squares (x0, z0, x1, z1): close to one, it mirrors the scene. */
  pools: [number, number, number, number][];
  /** Where whoever comes to see you walks, when not along the road's pavement: from x to x, and their two lines (z). */
  front?: [number, number, number, number];
  /** A place's own moving things (places/): where each one is at a moment. */
  movers: Mover[];
  /** People who stay where they are: on benches, at stalls. */
  still: { at: [number, number, number]; face: number; sit?: number; wave?: boolean }[];
}

/** Something of a place's own that moves by itself: a gull, a sleigh, a cable car. `at` gives where it is after t seconds. */
export interface Mover {
  kind: string;
  tint?: number;
  at: (t: number, out: Matrix4) => void;
}

/** The middle of the river at x: it bends, and runs straight where the bridge is. */
export function riverMid(w: TownPlan["water"], x: number) {
  const k = Math.min(1, Math.max(0, (Math.abs(x - w.path) - 6) / 16));
  return w.z + w.w / 2 + Math.sin(x * 0.035 + 1) * w.bend * (k * k * (3 - 2 * k));
}

/** From a building's front to the kerb. */
export const FRONT = 15;
export const ROAD = 7;
export const LANE = 5;
/** The two ways along each pavement, measured from its kerb. The lamps and poles stand by the kerb, out of the way. */
export const NEAR_SIDE = [-2.35, -1.5];
const POST = 0.62;
export const FAR_SIDE = [0.75, 2.2];
/** Someone going round a pavement: up one side and back down the other, all one way round, so nobody meets anybody. */
export function stroll(a: number, b: number, z0: number, z1: number, i: number, n: number, speed: number): Walk {
  return { path: [[a, 0, z0], [b, 0, z0], [b, 0, z1], [a, 0, z1]], speed, start: (i + 0.15 * Math.sin(i * 2.4)) / n, drift: Math.min(1.5, (0.24 * (b - a)) / n) };
}
/** The houses that stand near you in a place: how wide and deep each is, in which order they come, the colours each may have. */
export interface Homes {
  size: Record<string, [number, number]>;
  order: string[];
  walls: Record<string, number[]>;
  /** Some need room on their right (a stair, an awning): how far they stand to the left of their ground's middle. */
  aside?: Record<string, number>;
}
export const BLOCK_W = 36;
export const BLOCK_D = 27;
/** How many blocks out the built-up part reaches, for each building. */
const REACH = [1.25, 1.35, 1.6, 2.1, 2.8, 4.2, 5.2, 7.5, 30];
/** How many blocks out the tall offices reach. */
const TALL = [0, 0, 0, 0, 0, 1.7, 2.4, 5.2, 11];

export const BRICK = [0xb5563c, 0xc97a4e, 0xa8483a, 0xd9a06a, 0x9c5a48, 0xe0b88a];
export const PLASTER = [0xf2dcb4, 0xe8a87c, 0x9cc4c0, 0xf0c25a, 0xe89a8c, 0xc9d3a4, 0xb9c8e0, 0xf5ead2];
export const PALE = [0xe9dcc2, 0xf0e8d8, 0xd9c7a6, 0xdfe0da, 0xe6cdb0];
export const GLASSES = [0x86b4c8, 0x9cc0b4, 0xb8c4d4, 0x7fa3c4, 0xc4b79a, 0x8fb8b0];
export const PAINTS = [0xe2492f, 0xf0a52e, 0x2f7fd0, 0xf6f1e6, 0x2f9a78, 0x3a4450, 0x8fb8d8, 0xb03a5a];
const PARKED = ["hatch", "saloon", "jeep", "hatch", "van", "saloon", "hatch"];
const TREES = ["round", "birch", "pine", "blossom", "round"];

/** The windmill's hill, from 0 in its middle to 1 at its foot. */
export const hillAt = (r: number) => (r >= 1 ? 0 : 7.5 * (0.5 + 0.5 * Math.cos(Math.PI * r)));

export const chance = (i: number, j: number, n = 0) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One sheet lies on another with a real gap between them (about a centimetre): less, and the two flicker from far away. */
const GAP = 0.016;
export function settle(ground: Patch[]) {
  const flat = ground.filter((p) => !p.h).sort((a, b) => a.y - b.y);
  // (Looked up by squares of the town, so a city of patches takes a moment, not a second.)
  const S = 48;
  const squares = new Map<number, Patch[]>();
  for (const p of flat) {
    const key: number[] = [];
    for (let i = Math.floor(Math.max(p.x0, -600) / S); i <= Math.floor(Math.min(p.x1, 600) / S); i++) for (let j = Math.floor(Math.max(p.z0, -900) / S); j <= Math.floor(Math.min(p.z1, 300) / S); j++) key.push(i * 1000 + j);
    let y = p.y;
    for (const k of key) for (const q of squares.get(k) ?? []) if (q.y + GAP > y && (q.tone !== p.tone || q.c !== p.c) && q.x0 < p.x1 - 1e-6 && q.x1 > p.x0 + 1e-6 && q.z0 < p.z1 - 1e-6 && q.z1 > p.z0 + 1e-6) y = q.y + GAP;
    p.y = y;
    for (const k of key) (squares.get(k) ?? squares.set(k, []).get(k)!).push(p);
  }
}

/** The top of the ground's paving here. */
export function groundAt(ground: Patch[], x: number, z: number) {
  let y = 0;
  for (const p of ground) if (!p.h && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.y > y) y = p.y;
  return y;
}

export function townPlan(o: TownSize, as: typeof Plan = Plan): TownPlan {
  return new as(o).out;
}

/** The green village's plan. Other places (places/) change its parts: they must keep no fields of their own, since all of it runs while it is made. */
export class Plan {
  readonly out: TownPlan;
  protected at: [number, number] = [0, 0];
  protected cam: [number, number];
  protected far = 0;
  private lots: { x0: number; z0: number; x1: number; z1: number; far: number }[] = [];

  constructor(protected o: TownSize) {
    const { type, foot, door, radius: R, dist } = o;
    const [x0, z0, x1, z1] = foot;
    const F = Math.max(z1, door.z);
    const city = type >= 5;
    const az = (R > 30 ? 17 : 28) * (Math.PI / 180);
    this.cam = [Math.sin(az) * dist, Math.cos(az) * dist];
    // Room on the left for an answer's yard (question 2) behind another's gates or garden (question 5), on the right for its works (3).
    const px0 = Math.min(x0 - 16, door.x - 27.5);
    // (And for the coins, a hill of them beside the taller buildings: engine.ts placePile.)
    const px1 = x1 + ([16, 16, 16, 16, 20, 25, 16, 26, 16][type] ?? 16);
    const pz0 = z0 - 9.5;
    const m0 = F + FRONT;
    const m1 = m0 + ROAD;
    const wide = Math.min(560, Math.max(190, dist * 1.7));
    this.out = { build: [], green: [], things: [], parked: [], ground: [], lamps: [], lanes: [], walks: [], water: this.river(wide, m1), road: [m0, m1], plot: [px0, pz0, px1, m0 - 2.6], wide, rails: null, spare: [], trees: [], mill: null, boats: [], drive: [], still: [], movers: [], pools: [] };
    const colX = (i: number) => (i > 0 ? px1 + LANE + 2 + (i - 1) * (BLOCK_W + ROAD) : px0 - LANE - 2 - BLOCK_W + (i + 1) * (BLOCK_W + ROAD));
    const rowZ = (j: number) => pz0 - LANE - 2 - (j - 1) * (BLOCK_D + LANE);
    // (The river's own banks are laid by ground.ts: there the grass stops.)
    this.base(rowZ);
    this.mainRoad(-wide, wide, m0, m1, px0, px1);
    const nx = Math.ceil((wide * (type < 5 ? 0.92 : 1)) / (BLOCK_W + ROAD));
    const nz = Math.min(o.lean ? 9 : 13, Math.ceil((dist * 0.9 + 170) / (BLOCK_D + LANE)));
    const side = Math.min(wide, (REACH[type] + 0.6) * (BLOCK_W + ROAD) + px1);
    for (let j = 0; j <= nz; j++) {
      const street = j > 0 ? rowZ(j) : 0;
      if (j > 0 && j <= Math.max(1, REACH[type])) this.backStreet(-side, side, street, j);
      for (let i = -nx; i <= nx; i++) {
        if (i === 0 && j === 0) continue;
        const w = i === 0 ? px1 - px0 : BLOCK_W;
        const left = i === 0 ? px0 : colX(i);
        const front = j === 0 ? m0 - 3 : street;
        const deep = j === 0 ? m0 - 3 - pz0 : BLOCK_D;
        const parts = j === 0 ? Math.max(1, Math.round(deep / 36)) : 1;
        const d = (deep - (parts - 1) * LANE) / parts;
        for (let s = 0; s < parts; s++) {
          const jj = j + s * 0.55;
          const z = front - s * (d + LANE);
          if (!this.inView(left + w / 2, z - d / 2, az, dist) || !this.dry(left, z - d, left + w, z)) continue;
          this.at = [left, z];
          this.far = Math.hypot(Math.abs(i) * 0.94, jj * 0.94);
          this.block(i, jj, w, d);
          this.laid.push([left - 3, z - d - 3, left + w + 3, z + 3]);
          if (city && this.far > 1.2) this.lots.push({ x0: left, z0: z - d, x1: left + w, z1: z, far: this.far });
          this.at = [0, 0];
          if (s) this.patch(left - 2, z + 0.5, left + w + 2, z + LANE - 0.5, 0.045, "asphalt");
        }
      }
    }
    this.crossStreets(nx, colX, rowZ, m0, px0, px1);
    this.bank(m1);
    this.plot(px0, px1, pz0, m0 - 2.6);
    this.nearBank();
    if (city) this.bridges([px0 - LANE / 2 - 1, colX(-4) - ROAD / 2 - 8]);
    this.behind(rowZ, az, wide);
    this.afar(rowZ(Math.min(nz, Math.ceil(REACH[type]) + 1)) - BLOCK_D - LANE);
    for (const dir of [1, -1] as const) this.out.lanes.push({ z: m0 + (dir > 0 ? 1.85 : ROAD - 1.85), dir, from: -wide * 0.9, to: wide * 0.9 });
    this.passersBy(px0, px1, m0);
    this.traffic();
    this.last(px0, px1, m0);
    if (city) {
      this.stepBack();
      this.yards();
    }
    this.tidy();
    settle(this.out.ground);
    const near = (this.o.radius + 34) ** 2;
    this.out.trees = this.out.green.filter((g) => g.kind !== "bush" && g.kind !== "hedge" && g.x * g.x + g.z * g.z < near).map((g) => ({ x: g.x, z: g.z, s: g.s ?? 1 }));
  }

  /** A place's own: its houses, and how far its trees and small things reach round their middle at full size. */
  protected keep(): { size: Record<string, [number, number]>; aside?: Record<string, number>; round: Record<string, number>; /** Trees people walk under: only the trunk is in the way. */ under?: string[] } | null {
    return null; // (a method: the town is laid out before a place's own fields are filled in)
  }
  /** Nothing grows or stands into a wall: what would reach into a house is made smaller, or left out when it would be tiny. */
  protected tidy() {
    const keep = this.keep();
    if (!keep) return;
    const { size, aside, round } = keep;
    const homes = this.out.build.concat(this.out.things).filter((b) => size[b.kind]);
    for (const list of [this.out.green, this.out.things]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        const r = round[p.kind];
        if (!r) continue;
        let room = Infinity;
        for (const h of homes) {
          const [dx, dz] = [p.x - h.x, p.z - h.z];
          if (h === p || dx * dx + dz * dz > 400) continue;
          const [c, s, k] = [Math.cos(h.ry ?? 0), Math.sin(h.ry ?? 0), h.s ?? 1];
          const [w, d] = size[h.kind];
          const x = Math.abs(dx * c - dz * s - (aside?.[h.kind] ?? 0) * k) - (w / 2) * k;
          const z = Math.abs(dx * s + dz * c) - (d / 2) * k;
          room = Math.min(room, Math.hypot(Math.max(0, x), Math.max(0, z)) - 0.12);
        }
        const now = p.s ?? 1;
        if (r * now <= room) continue;
        if (room / r < now * 0.55) list.splice(i, 1);
        else p.s = room / r;
      }
    }
    this.apart(round);
    this.clearWays(round, keep.under ?? []);
  }
  /** No small thing grows through another: of two different ones too close together the green one goes. */
  private apart(round: Record<string, number>) {
    const cell = (v: number) => Math.floor(v / 6);
    const kept = new Map<string, Piece[]>();
    for (const k of ["things", "green"] as const) this.out[k] = this.out[k].filter((p) => {
      const r = (round[p.kind] ?? 0) * (p.s ?? 1);
      if (!r) return true;
      const [i, j] = [cell(p.x), cell(p.z)];
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++)
        for (const q of kept.get(`${a},${b}`) ?? [])
          if (q.kind !== p.kind && Math.abs((q.y ?? 0) - (p.y ?? 0)) < 1.5 && Math.hypot(q.x - p.x, q.z - p.z) < 0.72 * (r + round[q.kind] * (q.s ?? 1))) return false;
      const at = `${i},${j}`;
      if (!kept.has(at)) kept.set(at, []);
      kept.get(at)!.push(p);
      return true;
    });
  }
  /** Nothing small stands where people walk, and nobody waits on a road bridge. */
  private clearWays(round: Record<string, number>, under: string[]) {
    const legs = this.out.walks.flatMap(({ path }) => path.map((a, i) => [a, path[(i + 1) % path.length]] as const));
    const inWay = (x: number, z: number, r: number) =>
      legs.some(([a, b]) => {
        const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
        const k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - a[0] - k * dx, z - a[2] - k * dz) < r;
      });
    for (const k of ["green", "things"] as const) this.out[k] = this.out[k].filter((p) => !round[p.kind] || !inWay(p.x, p.z, (under.includes(p.kind) ? 0.45 : round[p.kind] * (p.s ?? 1)) + 0.5));
    // (Whoever stands about stands beside things, and out of the others' way.)
    const by = [...this.out.things, ...this.out.green].filter((p) => round[p.kind]);
    this.out.still = this.out.still.filter(({ at: [x, , z] }) => !inWay(x, z, 0.9) && !by.some((p) => Math.hypot(p.x - x, p.z - z) < (under.includes(p.kind) ? 0.6 : round[p.kind] * (p.s ?? 1) * 0.8 + 0.3)));
    const over = this.out.things.filter((t) => t.kind === "bridgeL");
    if (over.length) this.out.still = this.out.still.filter((s) => !over.some((b) => Math.abs(s.at[0] - b.x) < 6 && Math.abs(s.at[2] - b.z) < this.out.water.w / 2 + 15));
  }

  /** The water before you. */
  protected river(wide: number, m1: number): TownPlan["water"] {
    const { type, door } = this.o;
    const city = type >= 5;
    return { a: -wide, b: wide, z: m1 + (city ? 15 : 10), w: city ? 34 : type >= 3 ? 12 : 8, bend: city ? 1.6 : 1.8, path: door.x };
  }
  /** The bare ground under everything. */
  protected base(_rowZ: (j: number) => number) {
    const { z, w, bend } = this.out.water;
    this.patch(-1100, -1100, 1100, z - bend - (this.o.type >= 5 ? 6 : 4), 0, "grass");
    this.patch(-1100, z + w + bend + 4, 1100, 620, 0, "grass");
  }
  /** Whether a block may stand here at all. */
  protected dry(_x0: number, _z0: number, _x1: number, _z1: number) {
    return true;
  }
  /** What lies between the last row and the hills, as seen from the air: a patchwork of fields, hedges between them, and woods. */
  private laid: [number, number, number, number][] = [];
  protected afar(z: number) {
    const crops = [0xd9bf62, 0x8fb84e, 0xc79f58, 0xe6d27a, 0x6fae4c, 0xb9c763, 0x9cc254];
    const { lean } = this.o;
    for (let j = 0; z > -470; j++) {
      const deep = 27 + chance(j, 1, 91) * 20;
      for (let x = -900 + chance(j, 2, 91) * 40, i = 0; x < 420; i++) {
        const w = 30 + chance(i, j, 92) * 42;
        if (this.laid.some(([x0, z0, x1, z1]) => x < x1 && x + w > x0 && z - deep < z1 && z > z0)) {
          x += 7; // (the town has this ground)
          continue;
        }
        const kind = chance(i, j, 93);
        const bend = (chance(i, j, 94) - 0.5) * 3;
        if (kind < 0.7) {
          this.patch(x, z - deep, x + w - 2, z - 2, 0.03, "field", crops[Math.floor(chance(i, j, 95) * 7)]);
          this.patch(x + w - 1.6, z - deep - bend, x + w - 0.5, z - 1.4, 0.03, "field", 0x4d8a3f, 1.5);
          this.patch(x, z - 1.5, x + w - 1.6, z - 0.5, 0.03, "field", 0x4d8a3f, 1.3);
          if (chance(i, j, 96) > 0.35) this.put(this.out.green, "round", x + w - 1, z - deep * chance(i, j, 97), { s: 1 + chance(i, j, 98) * 0.5, ry: i });
        } else {
          // (A wood, close together in its middle.)
          const n = lean ? 4 : kind > 0.86 ? 13 : 6;
          for (let q = 0; q < n; q++) this.put(this.out.green, q % 3 ? "pine" : "round", x + w * (0.12 + 0.76 * chance(q, i, j + 40)), z - deep * (0.12 + 0.76 * chance(q, j, i + 60)), { s: 1.1 + chance(q, i, 99) * 0.6, ry: q });
        }
        x += w;
      }
      z -= deep + 1;
      // (A lane now and then.)
      if (j % 3 === 1) this.patch(-900, z - 4, 420, z - 0.6, 0.035, "gravel"), (z -= 5);
    }
  }
  /** What closes the view behind the town. */
  protected behind(rowZ: (j: number) => number, az: number, wide: number) {
    const { type } = this.o;
    if (type >= 4) this.rails(rowZ(3) - BLOCK_D - 2.5, type >= 6 ? 6.5 : 3.6, wide);
    else this.hill(az);
  }
  /** What stands in a tower's place where a tower would crowd yours. The village's towers are already laid out round it. */
  protected instead(_n: number): Partial<Piece> | null {
    return null;
  }
  /** How far to each side of your building (as you see it, in radians) nothing tall stands, and how much further things only get slowly taller. */
  protected room(): [number, number] {
    return [0.05, 0.05];
  }
  /** Yours is the first thing the eye goes to: no tower right behind it, and lower ones on both sides. */
  private stepBack() {
    const [cx, cz] = this.cam;
    const own = Math.min(this.o.radius, 13) / Math.hypot(cx, cz);
    const [bare, slope] = this.room();
    this.out.build.forEach((b, n) => {
      if (!/^tower(?!House)/.test(b.kind)) return;
      const [dx, dz] = [b.x - cx, b.z - cz];
      const away = Math.hypot(dx, dz);
      const turn = Math.abs(Math.atan2(dx, -dz) - Math.atan2(-cx, cz)) - (8.5 * (b.s ?? 1)) / away - own;
      if (turn > bare + slope) return;
      const low = this.instead(n);
      if (low && turn < bare) Object.assign(b, low);
      else if (low) b.s = (b.s ?? 1) * (0.56 + (0.44 * (turn - bare)) / slope);
    });
  }
  /** Between and behind the city's buildings: gardens and trees, not bare paving. */
  private yards() {
    const { build, green, things, still, ground } = this.out;
    const half = (k: string) => (/^tower(?!House)/.test(k) ? [8.7, 8.4] : /gate|mahal|fort|palace|fishhall|hall/.test(k) ? [11, 9] : /quay[AB]|gasse|hav|cottage|mud|chalet|house|shop[ABC]$/.test(k) ? [5.2, 5.2] : [8, 6]);
    for (const l of this.lots) {
      if (l.far > (this.o.lean ? 2.4 : 6.4) || Math.max(Math.abs(l.x0), Math.abs(l.x1)) > 320) continue;
      // (As while the block was filled: a place's trees keep to your own plot when no block is.)
      this.at = [l.x0, l.z1];
      const within = (p: { x: number; z: number }) => p.x > l.x0 - 12 && p.x < l.x1 + 12 && p.z > l.z0 - 12 && p.z < l.z1 + 12;
      const B = build.filter(within);
      const T = [...green, ...things, ...still.map((s) => ({ kind: "", x: s.at[0], z: s.at[2] }))].filter(within);
      const G = ground.filter((g) => !g.h && g.y > 0.005 && g.x1 > l.x0 && g.x0 < l.x1 && g.z1 > l.z0 && g.z0 < l.z1 && /square|paving|meadow|lawn/.test(g.tone));
      for (let z = l.z0 + 2.6, j = 0; z < l.z1 - 2.6; z += 4.2, j++)
        for (let x = l.x0 + 3, i = 0; x < l.x1 - 2.6; x += 4.6, i++) {
          const on = (q: number, w: number) => G.some((g) => g.x0 <= q - 2 && g.x1 >= q + 2 && g.z0 <= w - 1.8 && g.z1 >= w + 1.8);
          if (!on(x, z) || B.some((b) => {
            const [w, d] = half(b.kind);
            const turned = Math.abs(Math.sin(b.ry ?? 0)) > 0.7;
            const s = b.s ?? 1;
            return Math.abs(b.x - x) < (turned ? d : w) * s + 2.5 && Math.abs(b.z - z) < (turned ? w : d) * s + 2.3;
          }) || T.some((t) => Math.abs(t.x - x) < 3.3 && Math.abs(t.z - z) < 3.1)) continue;
          // (Never in rows: some places stay empty, the rest shift a little.)
          if (chance(x, z, 93) < 0.3) continue;
          this.yard(x - l.x0 + (chance(x, z, 94) - 0.5) * 1.5, z - l.z1 + (chance(x, z, 95) - 0.5) * 1.4, chance(x, z, 91), i + j * 7);
        }
    }
    this.at = [0, 0];
  }
  /** One small piece of such a garden, about four across. n: 0 to 1, by chance. */
  protected yard(x: number, z: number, n: number, i: number) {
    this.patch(x - 2.3, z - 2.1, x + 2.3, z + 2.1, 0.05, "lawn");
    if (n < 0.52) this.tree(x, z, 0.62 + n * 0.5, i);
    else if (n < 0.64) this.put(this.out.things, "bench", x, z, { ry: i % 2 ? Math.PI : 0 });
    else if (n < 0.84) this.put(this.out.things, "bed", x, z, { s: 1.15 });
  }
  /** A place's own finishing touches. */
  protected last(_px0: number, _px1: number, _m0: number) {}

  protected inView(x: number, z: number, az: number, dist: number) {
    const dx = x - this.cam[0];
    const dz = z - this.cam[1];
    const depth = -(dx * Math.sin(az) + dz * Math.cos(az));
    const side = dx * Math.cos(az) - dz * Math.sin(az);
    return depth > dist * 0.25 && Math.abs(side) < depth * 0.72 + 46 && depth < Math.max(420, dist * 2.9);
  }
  /** Tall things stay out of the space between you and your building. */
  protected clear(x: number, z: number) {
    x += this.at[0];
    z += this.at[1];
    const { foot, radius } = this.o;
    if (z < foot[1]) return true;
    const d = Math.hypot(...this.cam);
    const [ux, uz] = [this.cam[0] / d, this.cam[1] / d];
    return x * ux + z * uz < d * 0.45 && Math.abs(x * uz - z * ux) > radius * (z > foot[3] ? 1.15 : 1);
  }

  /** Takes a square out of the ground, for water or a drop, and whatever stood there. */
  protected carve(x0: number, z0: number, x1: number, z1: number) {
    const o = this.out;
    o.ground = o.ground.flatMap((p) => {
      if (p.x0 >= x1 || p.x1 <= x0 || p.z0 >= z1 || p.z1 <= z0) return [p];
      const [a, b] = [Math.max(p.x0, x0), Math.min(p.x1, x1)];
      const left: Patch[] = [];
      if (p.x0 < x0) left.push({ ...p, x1: x0 });
      if (p.x1 > x1) left.push({ ...p, x0: x1 });
      if (p.z0 < z0) left.push({ ...p, x0: a, x1: b, z1: z0 });
      if (p.z1 > z1) left.push({ ...p, x0: a, x1: b, z0: z1 });
      return left;
    });
    const dry = (q: { x: number; z: number }) => q.x < x0 - 1 || q.x > x1 + 1 || q.z < z0 - 1 || q.z > z1 + 1;
    for (const k of ["build", "green", "things", "parked", "lamps"] as const) (o[k] as { x: number; z: number }[]) = (o[k] as { x: number; z: number }[]).filter(dry);
  }

  // ---------- Setting things down (inside the block being filled) ----------

  protected patch(x0: number, z0: number, x1: number, z1: number, y: number, tone: Tone, c?: number, h?: number) {
    const [a, b] = this.at;
    this.out.ground.push({ x0: x0 + a, z0: z0 + b, x1: x1 + a, z1: z1 + b, y, tone, c, h });
  }
  protected put(to: Piece[], kind: string, x: number, z: number, more: Partial<Piece> = {}) {
    to.push({ kind, x: x + this.at[0], z: z + this.at[1], ...more });
  }
  protected tree(x: number, z: number, s: number, i: number) {
    if (this.clear(x, z)) this.put(this.out.green, TREES[Math.abs(i) % 5], x, z, { s: s * (0.9 + 0.2 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  /** A hedge from one corner to another, in lengths of about four. */
  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / (4 * s)));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.green, "hedge", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2, s: i % 2 ? s : s * 0.97 }); // (no two in a row the same height: their tops overlap)
    }
  }

  // ---------- Roads ----------

  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    const { type, door } = this.o;
    this.patch(a, z0 - 2.6, b, z0, 0.06, "paving");
    this.patch(a, z1, b, z1 + 2.6, 0.06, "paving");
    this.patch(a, z0, b, z1, 0.04, "asphalt");
    this.patch(a, z0 - 0.3, b, z0, 0, "kerb", undefined, 0.17);
    this.patch(a, z1, b, z1 + 0.3, 0, "kerb", undefined, 0.17);
    const mid = (z0 + z1) / 2;
    for (let x = a; x < b; x += 5) if (Math.abs(x + 1.2 - door.x) > 4) this.patch(x, mid - 0.09, x + 2.4, mid + 0.09, 0.07, "line");
    for (let i = 0; i < 6; i++) this.patch(door.x - 2.4, z0 + 0.55 + i * 1.04, door.x + 2.4, z0 + 1.1 + i * 1.04, 0.07, "line");
    if (type < 2) {
      // A village has telephone wires instead of street lamps.
      for (let x = px1 + 5; x < 150; x += 14) this.put(this.out.things, "pole", x, z0 - POST);
      for (let x = px0 - 19; x > -150; x -= 14) this.put(this.out.things, "pole", x, z0 - POST);
      return;
    }
    const step = type >= 3 ? 19 : 21;
    for (let x = px1 + LANE + 3.4; x < Math.min(b, 230); x += step) this.lamp(x, z0 - POST, x < px1 + 90);
    for (let x = px0 - LANE - 3.4; x > Math.max(a, -230); x -= step) this.lamp(x, z0 - POST, x > px0 - 90);
  }
  protected lamp(x: number, z: number, near: boolean) {
    this.put(this.out.things, "lamp", x, z);
    if (near) this.out.lamps.push({ x, y: 7.2, z });
  }
  protected crossStreets(nx: number, colX: (i: number) => number, rowZ: (j: number) => number, m0: number, px0: number, px1: number) {
    const { type } = this.o;
    const reach = REACH[type];
    const back = rowZ(Math.min(13, Math.ceil(reach) + 1)) + LANE;
    const one = (a: number, b: number) => {
      // (Nobody parks on a crossing.)
      this.out.parked = this.out.parked.filter((c) => c.x + 3.6 < a || c.x - 3.6 > b);
      this.patch(a + 0.8, back, b - 0.8, m0 - 2.6, 0.028, type >= 2 ? "asphalt" : "track");
      if (type < 2) return;
      this.patch(a, back, a + 0.8, m0 - 2.6, 0.04, "paving");
      this.patch(b - 0.8, back, b, m0 - 2.6, 0.04, "paving");
      const mid = (a + b) / 2;
      for (let z = m0 - 6; z > back; z -= 6) this.patch(mid - 0.08, z - 2.4, mid + 0.08, z, 0.038, "line");
      if (type >= 4 && Math.abs(mid) < 170) for (let z = m0 - 13, i = 0; z > Math.max(back, -170); z -= 17, i++) this.put(this.out.things, "roadlight", i % 2 ? a + 0.7 : b - 0.7, z, { ry: i % 2 ? Math.PI / 2 : -Math.PI / 2 });
    };
    one(px1, px1 + LANE + 2);
    one(px0 - LANE - 2, px0);
    for (let i = 1; i < Math.min(nx, reach); i++) {
      one(colX(i) + BLOCK_W, colX(i) + BLOCK_W + ROAD);
      one(colX(-i) - ROAD, colX(-i));
    }
  }
  protected backStreet(a: number, b: number, z: number, j: number) {
    const { type } = this.o;
    this.patch(a, z + 0.6, b, z + LANE + 0.8, 0.045, type >= 2 ? "asphalt" : "track");
    if (type >= 2) {
      this.patch(a, z - 0.6, b, z + 0.6, 0.05, "paving");
      if (j < 5) for (let x = a; x < b; x += 6) this.patch(x, z + 3.1, x + 2.4, z + 3.24, 0.06, "line");
    }
    if (type >= 3 && j < 8) for (let x = a + 8, i = 0; x < b; x += 11 + chance(i, 3) * 16, i++) this.put(this.out.parked, PARKED[(i * 7 + j * 3) % PARKED.length], x, z + 2.1, { ry: i % 3 ? 0 : Math.PI, tint: PAINTS[(i * 5 + j) % PAINTS.length], y: 0.04 });
  }

  // ---------- The river's banks ----------

  protected bank(m1: number) {
    const { type, door } = this.o;
    const { a, b, z, w } = this.out.water;
    for (let x = Math.max(a, -170), i = 0; x < Math.min(b, 170); x += 15, i++) {
      if (Math.abs(x + 4 - door.x) < 7) continue;
      this.hedge(x, m1 + 4, x + 7.5, m1 + 4, 0.7);
      if (i % 2) {
        this.put(this.out.things, "bench", x + 11, m1 + 4.8, { ry: Math.PI });
        if (i % 4 === 1 && Math.abs(x) < 70) this.out.still.push({ at: [x + 10.6 + (i % 3) * 0.4, 0, m1 + 4.75], face: Math.PI, sit: 0.8 });
      } else for (let q = 0; q < 3; q++) this.put(this.out.green, "bush", x + 9.6 + q * 1.5, m1 + 4.2, { s: 0.6, ry: q * 2 });
    }
    const L = Math.hypot(...this.cam);
    for (let x = Math.max(a, -200), i = 0; x < Math.min(b, 200); x += type >= 5 ? 13 : 17, i++) {
      const q = z + w + 5 + chance(i, 1) * 5;
      if (L > 120 && Math.hypot(x - this.cam[0], q - this.cam[1]) > L * 0.7) this.tree(x, q, 0.8 + chance(i, 4) * 0.4, i);
    }
  }

  /** Round your own building: paths, beds, a kitchen garden, tables, and a hedge round the edge. */
  protected plot(px0: number, px1: number, pz0: number, front: number) {
    const { foot, door, type, radius } = this.o;
    const [x0, z0, x1, z1] = foot;
    const grand = type === 6 || type === 8;
    const pathW = type === 0 ? 1.4 : type < 4 ? 1.9 : 3;
    const T = this.out.things;
    const bush = (x: number, z: number, s: number) => this.put(this.out.green, "bush", x, z, { s, ry: x });
    if (type >= 4 && !grand) {
      this.patch(px0, pz0, px1, front, 0.022, "paving");
      const lawn = (a: number, b: number, c: number, d: number) => {
        if (b - a < 3 || d - c < 2) return;
        this.patch(a, c, b, d, 0.04, "lawn");
        this.hedge(a, d + 0.2, b, d + 0.2, 0.7);
      };
      lawn(x1 + 2, px1 - 1.5, z1 + 0.5, front - 2.8);
      lawn(px0 + 1.5, door.x - 12, z1 + 5, front - 2.8);
    } else if (!grand) {
      this.patch(px0, pz0, px1, front, 0.012, "lawn");
      this.patch(px0 + 0.8, z0 - 3, x0 - 0.8, z1 + 0.5, 0.022, "gravel");
      this.patch(x0 - 0.7, z0 - 0.7, x1 + 0.7, z1 + 0.7, 0.024, type < 1 ? "gravel" : "stone");
      if (type < 2) {
        this.patch(x1 + 1.2, z0 + 0.5, px1 - 1.2, z1 + 0.2, 0.022, "soil");
        const rows = Math.floor((px1 - x1 - 3.4) / 1.7);
        for (let i = 0; i < rows; i++) for (let z = z0 + 2.7; z < z1 - 1.4; z += 4.3) this.put(T, "veg", x1 + 2.4 + i * 1.7, z);
      } else this.patch(x1 + 1, z0 + 0.5, px1 - 1.2, z1 - 0.2, 0.022, "paving");
    }
    if (!grand) {
      this.patch(door.x - pathW, door.z - 0.4, door.x + pathW, front + 0.1, 0.05, type >= 4 ? "stone" : "gravel");
      for (const s of [-1, 1]) {
        const a = s < 0 ? Math.max(px0 + 2, door.x - pathW - 9) : door.x + pathW + 1.2;
        const n = Math.floor(Math.min(8, s < 0 ? door.x - pathW - 1.2 - a : px1 - a - 2) / 2);
        for (let i = 0; i < n; i++) this.put(T, "bed", a + 1 + i * 2, front - 1);
      }
    }
    if (type < 4) {
      this.put(T, "pump", px1 - 5, z1 + 2.8);
      for (let i = 0; i < 4; i++) this.patch(x1 + 2.9 + i * 1.9, z1 + 1.7 + (i % 2) * 0.5, x1 + 4 + i * 1.9, z1 + 2.7 + (i % 2) * 0.5, 0.05, "stone");
      bush(px1 - 2.2, front - 3, 0.9);
      bush(x1 + 2.6, front - 3.2, 0.7);
      bush(px0 + 2.4, front - 3.4, 0.9);
      bush(px0 + 5.2, z1 + 1.6, 0.7);
    }
    if (!grand && type >= 2) {
      const cx = x1 + 7.5;
      const cz = Math.min(z0 + 6, -2);
      for (const [dx, dz, c] of [[-2.6, -1.6, 0xd8432f], [2.4, 0.6, 0xf0a52e], [-1.6, 3.4, 0x2f9a78]]) this.put(this.out.spare, "table", cx + dx, cz + dz, { tint: c, ry: dx });
    }
    if (!grand && type >= 2) this.furnish(px0, px1, front);
    if (!grand) {
      this.hedge(px0 + 0.65, pz0, px0 + 0.65, z1 - 2, 1);
      this.hedge(px1 - 0.65, pz0, px1 - 0.65, z1 - 2, 1);
      if (type < 2) for (let x = px0 + 3.6; x < px1 - 2.6; x += 4) this.put(T, "fence", x, pz0 + 0.6);
      else this.hedge(px0 + 1, pz0 + 0.4, px1 - 1, pz0 + 0.4, 1);
    } else this.estate(px0, px1, pz0, front);
    const n = grand ? 7 : 5;
    for (let i = 0; i < n; i++) this.tree(px0 + 2.5 + ((i + 0.5) * (px1 - px0 - 5)) / n + (chance(i, type) - 0.5) * 3, pz0 + 3 + chance(i, 7) * 1.4, (0.85 + chance(i, 2) * 0.35) * (radius > 30 ? 1.3 : 1), i * 2 + type);
    this.tree(px0 + 3, z0 + 0.5, grand ? 1.3 : 0.95, type + 1);
    this.tree(px1 - 2.6, z0 - 1.5, grand ? 1.3 : 0.95, type);
  }

  /** What stands about on your plot, in the yard to the left and on the lawn or paving to the right: small, and gone where an upgrade needs the space. */
  private furnish(px0: number, px1: number, front: number) {
    const { foot, door, type } = this.o;
    const [x0, z0, x1, z1] = foot;
    const { yard, green, side } = this.gear();
    const put = (g: Gear | undefined, x: number, z: number) => g && this.put(this.out.things, g[0], x, z, { ry: g[2] ?? 0, tint: g[1], s: g[3] ?? 1 });
    const w = x0 - px0 - 3.6;
    const spots: [number, number][] = [[0.24, 0.12], [0.76, 0.1], [0.24, 0.5], [0.78, 0.46]];
    spots.forEach(([u, v], i) => put(yard[i], px0 + 2 + w * u, z0 + 2 + (z1 - z0 - 5) * v));
    const mid = Math.min(front - 3.2, z1 + 3.4);
    const right = Math.max(door.x + 7, x1 - 6);
    [right, Math.min(px1 - 5.4, right + 7.5)].forEach((x, i) => (type < 4 || i) && put(green[i], x, mid));
    put(side[0], px1 - 3.6, z0 + 3.4);
    put(side[1], x1 + 3.4, z1 - 3.2);
  }
  /** Which things those are: [kind, colour, turned, size]. */
  protected gear(): { yard: Gear[]; green: Gear[]; side: Gear[] } {
    return {
      yard: [["stall", 0xd8432f, 0.12], ["stall", 0x2f7fc0, -0.08], ["bench", undefined, Math.PI / 2], ["topiary"]],
      green: [["bed", undefined, 0, 1.4], ["bench", undefined, Math.PI]],
      side: [["topiary"], ["bed", undefined, Math.PI / 2, 1.2]],
    };
  }

  protected estate(px0: number, px1: number, pz0: number, front: number) {
    const [, , , z1] = this.o.foot;
    this.patch(px0, pz0, px1, front, 0.015, "lawn");
    this.patch(px0 + 1.4, z1 + 0.6, px1 - 1.4, front, 0.035, "paving");
    for (const x of [px0 + 0.95, px1 - 0.95]) this.hedge(x, pz0, x, front - 1, 1.4);
    if (this.o.type === 8) {
      this.patch(-24, pz0 + 6, 24, -22, 0.03, "square");
      this.court(32, -40, false);
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) this.tree(s * (s > 0 ? 44 : 34 + (i % 2) * 8), pz0 + 12 + i * 8, 1 + (i % 3) * 0.15, i + 1);
    }
    for (const a of [px0 + 3, px1 - 11]) {
      const z0 = a > 0 ? 9 : pz0 + 8;
      this.patch(a + 2.4, z0, a + 5.6, front - 1.5, 0.03, "gravel");
      for (let z = z0 + 5, i = 0; z < z1 - 5; z += 5.6, i++) for (const q of [a + 0.6, a + 7.4]) this.put(this.out.things, i % 2 ? "topiary" : "bed", q, z, { s: i % 2 ? 1.25 : 1, ry: i % 2 ? 0 : Math.PI / 2 });
    }
  }
  /** A tennis court: long across, or long away from you. */
  protected court(x: number, z: number, across: boolean) {
    const at = (a: number, b: number, c: number, d: number, y: number, tone: Tone) => (across ? this.patch(x + a, z + b, x + c, z + d, y, tone) : this.patch(x + b, z + a, x + d, z + c, y, tone));
    at(-13, -7, 13, 7, 0.05, "court");
    for (const q of [-5.4, 5.2]) at(-11, q, 11, q + 0.2, 0.07, "line");
    for (const q of [-11, -5.5, 5.3, 10.8]) at(q, -5.4, q + 0.2, 5.4, 0.07, "line");
    at(-5.5, -0.1, 5.5, 0.1, 0.07, "line");
    this.put(this.out.things, "net", x, z, { ry: across ? Math.PI / 2 : 0 });
  }

  /** The bank closest to you: low crops and flowers, or a riverside garden. Nothing tall, so it never blocks the view. */
  protected nearBank() {
    const { type, lean } = this.o;
    const { z: wz, w: ww, bend, path } = this.out.water;
    const z = wz + ww + bend + 2.4;
    const crops = [0x9cc254, 0xd9bf62, 0x6fae4c, 0xe6d27a, 0x8fbe62];
    const city = type >= 5;
    const w = city ? 26 : 15;
    const d = city ? 20 : 12;
    const T = this.out.things;
    if (!city) this.patch(path - 1.6, wz + ww, path + 1.6, wz + ww + 60, 0.045, "gravel");
    for (let j = 0; j < (lean ? 3 : 5); j++)
      for (let i = -6; i <= 5; i++) {
        const x = path + 2.4 + i * w + (i < 0 ? -2.8 : 0);
        const q = z + j * (d + 2.2);
        const v = Math.floor(chance(i, j, 21) * 5);
        if (Math.abs(x + w / 2 - path) / (30 + j * 14 + (city ? 90 : 0)) > 1.6) continue;
        if (!city) {
          const r = x + w - 1.4;
          if (v === 4) this.patch(x, q + 1, r, q + d, 0.03, "meadow");
          else this.patch(x, q + 1, r, q + d, 0.03, "field", crops[v]);
          this.hedge(x, q + d + 0.6, r, q + d + 0.6, 0.7);
          if (v === 4 || j === 0) for (let a = 0; a < 5; a++) this.put(T, "bed", x + 1.4 + a * 2.6, q + 1.8 + (v === 4 ? (a % 3) * 2.6 : 0));
          if (v === 1) for (let h = 0; h < 3; h++) this.put(T, "hay", x + 3 + h * 4, q + 5 + (h % 2) * 2.6, { ry: 0.4 + h });
          if (v === 2) for (let h = 0; h < 5; h++) for (const b of [3.6, 8.2]) this.put(T, "veg", x + 1.8 + h * 2.6, q + b);
        } else {
          this.patch(x - 1.4, q - 1.2, x + w - 1.4, q + d + 1, 0.05, "paving");
          this.patch(x, q + 0.6, x + w - 2.8, q + d - 1, 0.066, "lawn");
          const cx = x + w / 2 - 1.4;
          const cz = q + d / 2;
          if (v === 0) this.court(cx, cz, true);
          else {
            for (let a = 0; a < 8; a++) this.put(T, "bed", cx + Math.cos(a * 0.785) * 3.4, cz + Math.sin(a * 0.785) * 3.4, { ry: -a * 0.785 + Math.PI / 2, s: 1.15 });
            for (const s of [-1, 1]) for (const b of [cz - 5.5, cz + 5.5]) this.hedge(cx + s * 8.6 - 1.8, b, cx + s * 8.6 + 1.8, b, 0.8);
            this.put(T, "bench", cx, cz - 6.6);
          }
        }
      }
    if (!city) this.put(T, type >= 3 ? "bridgeM" : "bridgeS", path, wz + ww / 2);
    else for (let i = 0; i < 4; i++) this.out.boats.push({ x: path - 64 + i * 41, z: wz + ww * (0.35 + (i % 2) * 0.3), ry: i % 2 ? 0.12 : Math.PI - 0.1, tint: PAINTS[i * 2] });
  }

  /** Two road bridges on cables; nothing else stands on the way over. */
  protected bridges(at: number[]) {
    const { z, w } = this.out.water;
    for (const x of at) {
      for (const list of [this.out.green, this.out.things]) for (let i = list.length - 1; i >= 0; i--) if (Math.abs(list[i].x - x) < 6.5 && list[i].z > z - 13) list.splice(i, 1);
      this.put(this.out.things, "bridgeL", x, z + w / 2);
      this.patch(x - 3.4, z + w + 13.8, x + 3.4, z + w + 150, 0.075, "asphalt");
      for (let q = z + w + 17; q < z + w + 140; q += 6) this.patch(x - 0.08, q, x + 0.08, q + 2.4, 0.085, "line");
    }
  }

  protected rails(z: number, h: number, wide: number) {
    this.out.rails = { z, h };
    const most = Math.min(wide, 400);
    for (let x = -most; x < most; x += 9) this.put(this.out.things, "arch", x, z, { y: h });
    this.put(this.out.things, "station", 58, z + 2.6, { y: h - 1.1 });
  }
  /** The windmill on its hill, to the left of your building as you look at it. */
  protected hill(az: number) {
    const a = az + (this.o.radius > 20 ? 0.3 : 0.24);
    const d = 74 + this.o.dist * 0.55;
    const [x, z] = [-Math.sin(a) * d, -Math.cos(a) * d];
    this.out.mill = { x, z };
    for (const list of [this.out.build, this.out.green, this.out.things]) for (let i = list.length - 1; i >= 0; i--) if (Math.hypot(list[i].x - x, (list[i].z - z) * 1.2) < 35) list.splice(i, 1);
    for (let i = 0; i < 9; i++) {
      const u = i * 0.7 + 0.3;
      this.put(this.out.green, TREES[i % 5], x + Math.cos(u) * 24, z + Math.sin(u) * 19, { s: 0.7 + chance(i, 5) * 0.4, y: this.rise(Math.cos(u) * 24, Math.sin(u) * 19) });
    }
    this.put(this.out.things, "mill", x, z, { y: this.rise(0, 0) - 0.5, ry: 0.35 });
  }
  /** How high the windmill's hill is, this far from its middle. */
  protected rise(x: number, z: number) {
    return hillAt(Math.hypot(x / 34, z / 28));
  }

  protected traffic() {
    const { type, lean } = this.o;
    const n = Math.min(lean ? 6 : 14, 3 + type * 2);
    const kinds = type < 3 ? ["hatch", "auto", "saloon", "van", "jeep", "auto", "hatch", "lorry", "saloon"] : ["hatch", "bus", "auto", "saloon", "van", "jeep", "lorry", "auto", "hatch", "saloon", "bus", "jeep", "auto", "van"];
    const per = Math.ceil(n / 2);
    if (type >= 6) {
      // The city's trams share the road, one each way, on rails.
      kinds[1] = kinds[10] = "tram";
      const { road, wide } = this.out;
      for (const z of [road[0] + 1.85, road[1] - 1.85]) for (const q of [-0.8, 0.8]) this.patch(-wide, z + q - 0.07, wide, z + q + 0.07, 0.066, "stone", 0x9aa0a6);
    }
    for (let i = 0; i < n; i++) this.out.drive.push({ kind: kinds[i % kinds.length], lane: i % 2, at: ((i >> 1) + 0.25 + (i % 2) * 0.4 + (chance(i, type) - 0.5) * 0.4) / per, tint: PAINTS[(i * 3 + 1) % 8] });
  }

  // ---------- Blocks ----------

  /** The last row laid that faces you: the block it is in, and how far back each of its houses reaches. */
  declare private row?: { at: [number, number]; homes: { x0: number; x1: number; z: number }[] };
  /**
   * Houses side by side from x0 to x1, fronts at z, facing `ry` (0 or half a turn): as many as fit, never two of a kind next
   * to each other, at least `gap` between them and what is left over shared out as alleys. ok: whether the ground is free.
   */
  protected street(H: Homes, x0: number, x1: number, z: number, ry: number, n: number, gap = 0, ok: (x: number, z: number) => boolean = () => true) {
    const deep = [1, 5, 9].map((q) => this.at[1] + z - Math.cos(ry) * q);
    const clear = (x: number) => deep.every((q) => ok(this.at[0] + x, q));
    while (x0 < x1 && !clear(x0)) x0 += 0.5;
    while (x1 > x0 && !clear(x1)) x1 -= 0.5;
    for (let x = x0; x < x1; x += 0.5) if (!clear(x)) x1 = x;
    const got: string[] = [];
    const m = H.order.length;
    let w = 0;
    // A row that looks away from you backs on to the one before it, so its houses are no deeper than the ground behind those.
    const behind = ry && this.row?.at === this.at ? this.row.homes : [];
    for (let k = n; got.length < 12; k += 1 + (got.length % 3 === 2 ? 1 : 0)) {
      const last = got[got.length - 1];
      const room = (q: string) => behind.every((b) => b.x1 < x0 + w - 1.5 || b.x0 > x0 + w + H.size[q][0] + 3 || z + H.size[q][1] + 0.35 + gap * 0.5 < b.z);
      const fits = (q: string) => q !== last && w + H.size[q][0] + gap <= x1 - x0 && room(q);
      let kind = H.order[k % m];
      if (!fits(kind)) kind = H.order.find((q) => !got.includes(q) && fits(q)) ?? "";
      if (!kind) break;
      got.push(kind);
      w += H.size[kind][0] + gap;
    }
    const each = gap + (x1 - x0 - w) / Math.max(1, got.length);
    let s = x0;
    const homes: { x0: number; x1: number; z: number }[] = [];
    if (!ry) this.row = { at: this.at, homes };
    return got.map((kind, i) => {
      const [W, D] = H.size[kind];
      const back = D / 2 + (i % 3 === 1 ? 0.35 + gap * 0.5 : 0);
      const x = s + each / 2 + W / 2;
      this.put(this.out.build, kind, x - Math.cos(ry) * (H.aside?.[kind] ?? 0), z - Math.cos(ry) * back, { ry, tint: H.walls[kind][Math.floor(chance(n, i, 81) * H.walls[kind].length)] });
      s += W + each;
      homes.push({ x0: x - W / 2, x1: x + W / 2, z: z - back - D / 2 });
      return { kind, x, edge: s, w: W, d: D };
    });
  }

  protected block(i: number, j: number, w: number, d: number) {
    const { type } = this.o;
    const away = this.far;
    const r = chance(i, j);
    const v = Math.floor(chance(i, j, 5) * 97);
    if (this.own(i, j, w, d, r, v)) return;
    if (away > REACH[type] + (r - 0.5) * 0.7) return this.country(w, d, r, v);
    if (i === -1 && j === 0) return this.park(w, d);
    if (i === -1 && j === 1) return type >= 3 ? this.market(w, d) : this.pond(w, d, v);
    if (away < TALL[type]) return this.towers(i, j, w, d, v);
    if (i === 1 && j === 0) return this.shops(w, d, v);
    if (type >= 5 || (type >= 3 && r > 0.45)) return this.flats(w, d, v);
    if (type >= 2 && r > 0.62) return this.shops(w, d, v);
    if (r < 0.12) return this.park(w, d);
    this.homes(w, d, r, v);
  }

  /** A place's own way of filling this block; false leaves it to the usual rules. */
  protected own(_i: number, _j: number, _w: number, _d: number, _r: number, _v: number): boolean {
    return false;
  }

  protected homes(w: number, d: number, r: number, v: number) {
    const n = Math.max(2, Math.round(w / 13));
    const lot = w / n;
    this.patch(0, -Math.min(d, 17), w, 0, 0.02, "lawn");
    for (let q = 0; q < n; q++) {
      const k = v + q * 3;
      const x = (q + 0.5) * lot;
      this.put(this.out.build, ["houseA", "houseB", "houseC"][k % 3], x, -8.4, { tint: k % 3 === 0 ? BRICK[k % 6] : PLASTER[k % 8] });
      this.patch(x - 1.9, -5, x - 0.4, 0, 0.05, "gravel");
      this.hedge(q * lot + 0.4, -0.6, x - 2.2, -0.6, 0.8);
      this.hedge(x, -0.6, (q + 1) * lot - 0.4, -0.6, 0.8);
      this.hedge((q + 1) * lot - 0.3, -1, (q + 1) * lot - 0.3, -15, 0.9);
      if (this.far < 5) for (const s of [-1, 1]) this.put(this.out.green, "bush", x + s * 3.4 - 0.4, -2.6, { s: 0.7, ry: k });
      this.tree(q * lot + 2, -14.4, 0.62 + chance(k, 2) * 0.3, k);
    }
    if (d > 20) {
      this.patch(0, -d, w, -17, 0.02, "meadow");
      for (let q = 0; q < 4; q++) this.tree(3 + ((q + r) * (w - 5)) / 4, -d + 4, 0.8 + chance(q, v) * 0.35, q + v);
    }
  }

  protected shops(w: number, d: number, v: number) {
    const { type } = this.o;
    this.patch(0, -d, w, 0, 0.03, "paving");
    const n = 5;
    const sw = (w - 1) / n;
    for (let q = 0; q < n; q++) this.put(this.out.build, ["shopA", "shopB", "shopC"][(v + q * 2) % 3], 0.5 + (q + 0.5) * sw, -6.4, { tint: (v + q) % 2 ? BRICK[(v + q * 5) % 6] : PLASTER[(v + q * 3) % 8] });
    if (d <= 19) return;
    for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 1.6, 0.6, q + v);
    if (type >= 3) for (const x of [w * 0.27, w * 0.73]) this.put(this.out.build, v % 2 ? "flatsA" : "flatsB", x, -d + 9.4, { tint: PLASTER[(v + Math.round(x)) % 8] });
  }

  protected flats(w: number, d: number, v: number) {
    const near = this.far < 1.7;
    const tall = this.o.height * 0.42;
    this.patch(0, -d, w, 0, 0.03, "paving");
    for (let q = 0; q < 2; q++) this.put(this.out.build, near && tall < 16 ? "shopRow" : ["flatsA", "flatsB", "flatsC"][(v + q * 2) % (near && tall < 24 ? 2 : 3)], w * (0.26 + q * 0.48), -7, { tint: PLASTER[(v + q * 5) % 8] });
    this.patch(1, -d + 1, w - 1, -13.4, 0.045, "lawn");
    for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 6, 0.75 + (q % 2) * 0.2, q + v);
    if (this.far < 4) for (let q = 0; q < 3; q++) this.tree(4.5 + q * ((w - 9) / 2), -1, 0.5, q + v + 1);
    if (this.far < 3) this.hedge(2, -13.8, w - 2, -13.8, 0.8);
  }

  protected towers(i: number, j: number, w: number, d: number, v: number) {
    const { type, lean } = this.o;
    this.patch(0, -d, w, 0, 0.03, "square");
    // Highest a few blocks behind you; beside you they stay low, so yours is the hero.
    const peak = type >= 8 ? 4.6 : 3;
    const ridge = Math.max(0, 1 - Math.abs(this.far - peak) / (type >= 8 ? 8 : 4));
    const beside = j === 0 || (Math.abs(i) <= 1 && j <= 1.2);
    for (let q = 0; q < 2; q++) {
      const r = chance(i * 3 + q, j, 8);
      const h = beside ? 0 : ridge * (0.35 + 0.65 * r);
      const kind = h < 0.22 ? ["officeA", "officeB", "flatsC"][(v + q) % 3] : h < 0.5 ? ["towerB", "officeB", "towerC"][(v + q) % 3] : ["towerA", "towerD", "towerC", "towerA"][(v + q) % 4];
      this.put(this.out.build, kind, w * (0.26 + q * 0.48), -9.4 - chance(q, i + j) * 2, { tint: /tower[AD]|officeB/.test(kind) ? GLASSES[(v + q * 5) % 6] : PALE[(v + q * 2) % 5], ry: 0 });
    }
    const n = lean ? 2 : 4;
    if (this.far < 7) for (let q = 0; q < n; q++) this.tree(3 + q * ((w - 6) / (n - 1)), -1.4, 0.55, q + v);
    if (this.far < 3) for (let q = 0; q < 3; q++) this.tree(5 + q * ((w - 10) / 2), -d + 2.6, 0.75, q + v);
  }

  protected market(w: number, d: number) {
    this.patch(0, -d, w, 0, 0.03, "square");
    this.put(this.out.build, "clock", w * 0.52, -d * 0.5);
    let v = 0;
    for (const z of [-5, -d + 9.5]) for (let q = 0; q < 6; q++) if (q !== 3 || z < -8) this.put(this.out.things, "stall", 3 + q * 5.6, z, { tint: PAINTS[(v++ * 3) % 8] });
    for (let q = 0; q < 7; q++) this.out.still.push({ at: [this.at[0] + 4 + q * 4.4, 0, this.at[1] - 1.9 - (q % 2) * 0.9], face: Math.PI + (q % 3 - 1) * 0.6, wave: q === 3 });
    this.put(this.out.build, "hall", w * 0.5, -d + 4);
    for (const x of [w * 0.22, w * 0.82]) this.tree(x, -d * 0.52, 0.7, 0);
  }

  protected park(w: number, d: number) {
    this.patch(0, -d, w, 0, 0.03, "lawn");
    this.patch(0, -d * 0.52, w, -d * 0.52 + 2, 0.05, "gravel");
    this.patch(w * 0.5 - 1, -d, w * 0.5 + 1, 0, 0.052, "gravel");
    this.put(this.out.things, "bandstand", w * 0.5, -d * 0.52 + 1);
    for (const [x, z, ry] of [[w * 0.24, -d * 0.52 - 1, 0], [w * 0.76, -d * 0.52 - 1, 0], [w * 0.27, -d * 0.52 + 3.2, Math.PI]]) {
      this.put(this.out.things, "bench", x, z, { ry });
      this.out.still.push({ at: [this.at[0] + x - 0.5, 0, this.at[1] + z + (ry ? 0.05 : -0.05)], face: ry, sit: 0.8 });
    }
    for (const [x, z] of [[w * 0.2, -d * 0.24], [w * 0.8, -d * 0.24], [w * 0.8, -d * 0.8]]) for (let q = 0; q < 5; q++) this.put(this.out.green, "bush", x + Math.cos(q * 1.26) * 1.5, z + Math.sin(q * 1.26) * 1.5, { s: 0.75, ry: q });
    this.put(this.out.things, "swings", w * 0.16, -d * 0.78);
    for (let i = 0; i < 7; i++) this.tree(2.5 + (i * (w - 5)) / 6, -d + 2.4, 0.85 + chance(i, 9) * 0.3, i);
    this.tree(3, -3.4, 0.8, 3);
    this.hedge(0.4, -0.9, w * 0.5 - 1.6, -0.9, 0.9);
    this.hedge(w * 0.5 + 1.6, -0.9, w - 0.4, -0.9, 0.9);
  }

  protected pond(w: number, d: number, v: number) {
    this.patch(0, -d, w, 0, 0.03, "lawn");
    this.put(this.out.things, "pond", w * 0.5, -d * 0.45);
    this.put(this.out.things, "bench", w * 0.24, -2.2);
    for (let q = 0; q < 5; q++) this.tree(2 + (q * (w - 4)) / 4, -d + 2.4, 0.9 + chance(q, v) * 0.3, q % 2);
  }

  protected country(w: number, d: number, r: number, v: number) {
    const crops = [0xd9bf62, 0x9cc254, 0xb98d52, 0xe6d27a, 0x6fae4c, 0xc7cf66];
    if (r < 0.62) {
      const n = 1 + (v % 3);
      for (let q = 0; q < n; q++) this.patch((q * w) / n + 0.4, -d + 0.4, ((q + 1) * w) / n - 0.4, -0.4, 0.03, "field", crops[(v + q * 2) % 6]);
      this.hedge(0, -0.3, w, -0.3, 1.1);
      this.hedge(0.3, -1, 0.3, -d, 1.1);
      this.tree(w * 0.8, -d * 0.9, 1, v);
      if (v % 3 === 0) this.tree(3, -d + 3, 1.1, 0);
    } else if (r < 0.76) {
      this.patch(0, -d, w, 0, 0.03, "meadow");
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) this.tree(3 + (a * (w - 6)) / 4, -4 - (b * (d - 8)) / 2, 0.66, v % 2 ? 3 : 0);
    } else if (r < 0.9) {
      this.patch(0, -d, w, 0, 0.03, "meadow");
      this.patch(5, -13, 29, -3, 0.05, "gravel");
      if (this.clear(12, -14)) {
        this.put(this.out.build, "barn", 11.5, -16);
        this.put(this.out.build, ["houseA", "houseB", "houseC"][v % 3], 27, -14, { tint: PLASTER[v % 8] });
      }
      this.hedge(0, -0.3, w, -0.3, 1);
    } else {
      this.patch(0, -d, w, 0, 0.03, "meadow");
      const n = this.o.lean ? 8 : 14;
      for (let q = 0; q < n; q++) this.tree(2 + chance(q, v) * (w - 4), -2 - chance(q, v, 3) * (d - 4), 0.85 + chance(q, v, 6) * 0.5, q * 3 + v);
    }
  }

  protected passersBy(px0: number, px1: number, z0: number) {
    const n = Math.min(this.o.lean ? 5 : 14, 4 + this.o.type * 2);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const q = i % 4;
      const those = Math.ceil((n - q) / 4);
      const [a, b] = q === 2 && this.o.type >= 5 ? [px0 - 52, px0 - 11] : s < 0 ? [px0 - 44, px0 - 3] : [px1 + 3, px1 + 44]; // (clear of the bridge's foot)
      const [near, off] = q > 1 ? FAR_SIDE.map((k) => z0 + ROAD + k) : NEAR_SIDE.map((k) => z0 + k);
      this.out.walks.push(stroll(a, b, near, off, i >> 2, those, 1.25 + q * 0.12));
    }
  }
}
