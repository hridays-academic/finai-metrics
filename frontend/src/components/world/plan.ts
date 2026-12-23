// Phase 31: where everything in town stands, as plain numbers. Nothing is
// drawn here: city.ts copies the models, ground.ts lays the ground.
//
// The land is a grid of blocks around your plot: columns run left to right (0
// is yours), rows run away from the road. How far a block is from yours, and
// how far the company has come, decide what stands on it. The same building
// always gets the same town, and what was there before stays where it was.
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
export type Tone = "grass" | "lawn" | "meadow" | "asphalt" | "track" | "paving" | "square" | "gravel" | "soil" | "line" | "court" | "stone" | "kerb" | "sand" | "field";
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
}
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
}

export const ROAD = 7;
export const LANE = 5;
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
const TREES = ["round", "birch", "pine", "blossom", "round"];

export const chance = (i: number, j: number, n = 0) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export function townPlan(o: TownSize): TownPlan {
  return new Plan(o).out;
}

class Plan {
  readonly out: TownPlan;
  private at: [number, number] = [0, 0];
  private cam: [number, number];
  private far = 0;

  constructor(private o: TownSize) {
    const { type, foot, door, radius: R, dist } = o;
    const [x0, z0, x1, z1] = foot;
    const F = Math.max(z1, door.z);
    const city = type >= 5;
    const az = (R > 30 ? 17 : 28) * (Math.PI / 180);
    this.cam = [Math.sin(az) * dist, Math.cos(az) * dist];
    const px0 = x0 - 13;
    const px1 = x1 + 14;
    const pz0 = z0 - 7;
    const m0 = F + (R > 30 ? 15 : 10.5);
    const m1 = m0 + ROAD;
    const wide = Math.min(560, Math.max(190, dist * 1.7));
    this.out = { build: [], green: [], things: [], parked: [], ground: [], lamps: [], lanes: [], walks: [], water: { a: -wide, b: wide, z: m1 + (city ? 15 : 10), w: city ? 34 : type >= 3 ? 12 : 8, bend: city ? 2 : 3.2, path: door.x }, road: [m0, m1], plot: [px0, pz0, px1, m0 - 2.6], wide, rails: null };
    const colX = (i: number) => (i > 0 ? px1 + LANE + 2 + (i - 1) * (BLOCK_W + ROAD) : px0 - LANE - 2 - BLOCK_W + (i + 1) * (BLOCK_W + ROAD));
    const rowZ = (j: number) => pz0 - LANE - 2 - (j - 1) * (BLOCK_D + LANE);
    this.patch(-1100, -1100, 1100, 620, 0, "grass");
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
          if (!this.inView(left + w / 2, z - d / 2, az, dist)) continue;
          this.at = [left, z];
          this.far = Math.hypot(Math.abs(i) * 0.94, jj * 0.94);
          this.block(i, jj, w, d);
          this.at = [0, 0];
          if (s) this.patch(left - 2, z + 0.5, left + w + 2, z + LANE - 0.5, 0.045, "asphalt");
        }
      }
    }
    this.crossStreets(nx, colX, rowZ, m0, px0, px1);
    this.bank(m1);
    if (type >= 4) this.out.rails = { z: rowZ(3) - BLOCK_D - 2.5, h: type >= 6 ? 6.5 : 3.6 };
    for (const dir of [1, -1] as const) this.out.lanes.push({ z: m0 + (dir > 0 ? 1.85 : ROAD - 1.85), dir, from: -wide * 0.9, to: wide * 0.9 });
    this.passersBy(px0, px1, m0);
  }

  private inView(x: number, z: number, az: number, dist: number) {
    const dx = x - this.cam[0];
    const dz = z - this.cam[1];
    const depth = -(dx * Math.sin(az) + dz * Math.cos(az));
    const side = dx * Math.cos(az) - dz * Math.sin(az);
    return depth > dist * 0.25 && Math.abs(side) < depth * 0.72 + 46 && depth < Math.max(420, dist * 2.9);
  }
  /** Tall things stay out of the space between you and your building. */
  private clear(x: number, z: number) {
    x += this.at[0];
    z += this.at[1];
    const { foot, radius } = this.o;
    if (z < foot[1]) return true;
    const d = Math.hypot(...this.cam);
    const [ux, uz] = [this.cam[0] / d, this.cam[1] / d];
    return x * ux + z * uz < d * 0.45 && Math.abs(x * uz - z * ux) > radius * (z > foot[3] ? 1.15 : 1);
  }

  // ---------- Setting things down (inside the block being filled) ----------

  private patch(x0: number, z0: number, x1: number, z1: number, y: number, tone: Tone, c?: number, h?: number) {
    const [a, b] = this.at;
    this.out.ground.push({ x0: x0 + a, z0: z0 + b, x1: x1 + a, z1: z1 + b, y, tone, c, h });
  }
  private put(to: Piece[], kind: string, x: number, z: number, more: Partial<Piece> = {}) {
    to.push({ kind, x: x + this.at[0], z: z + this.at[1], ...more });
  }
  private tree(x: number, z: number, s: number, i: number) {
    if (this.clear(x, z)) this.put(this.out.green, TREES[Math.abs(i) % 5], x, z, { s: s * (0.9 + 0.2 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  /** A hedge from one corner to another, in lengths of about four. */
  private hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / (4 * s)));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.green, "hedge", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2, s });
    }
  }

  // ---------- Roads ----------

  private mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    const { type, door } = this.o;
    this.patch(a, z0 - 2.6, b, z0, 0.06, "paving");
    this.patch(a, z1, b, z1 + 2.6, 0.06, "paving");
    this.patch(a, z0, b, z1, 0.04, "asphalt");
    this.patch(a, z0 - 0.3, b, z0, 0, "kerb", undefined, 0.17);
    this.patch(a, z1, b, z1 + 0.3, 0, "kerb", undefined, 0.17);
    const mid = (z0 + z1) / 2;
    for (let x = a; x < b; x += 5) if (Math.abs(x + 1.2 - door.x) > 4) this.patch(x, mid - 0.09, x + 2.4, mid + 0.09, 0.07, "line");
    for (let i = 0; i < 6; i++) this.patch(door.x - 2.4, z0 + 0.55 + i * 1.04, door.x + 2.4, z0 + 1.1 + i * 1.04, 0.07, "line");
    if (type < 2) return;
    const step = type >= 3 ? 19 : 21;
    for (let x = px1 + LANE + 3.4; x < Math.min(b, 230); x += step) this.lamp(x, z0 - 1.6, x < px1 + 90);
    for (let x = px0 - LANE - 3.4; x > Math.max(a, -230); x -= step) this.lamp(x, z0 - 1.6, x > px0 - 90);
  }
  private lamp(x: number, z: number, near: boolean) {
    this.put(this.out.things, "lamp", x, z);
    if (near) this.out.lamps.push({ x, y: 7.2, z: z + 0.9 });
  }
  private crossStreets(nx: number, colX: (i: number) => number, rowZ: (j: number) => number, m0: number, px0: number, px1: number) {
    const { type } = this.o;
    const reach = REACH[type];
    const back = rowZ(Math.min(13, Math.ceil(reach) + 1)) + LANE;
    const one = (a: number, b: number) => {
      this.patch(a + 0.8, back, b - 0.8, m0 - 2.6, 0.028, type >= 2 ? "asphalt" : "track");
      if (type < 2) return;
      this.patch(a, back, a + 0.8, m0 - 2.6, 0.04, "paving");
      this.patch(b - 0.8, back, b, m0 - 2.6, 0.04, "paving");
      const mid = (a + b) / 2;
      for (let z = m0 - 6; z > back; z -= 6) this.patch(mid - 0.08, z - 2.4, mid + 0.08, z, 0.038, "line");
    };
    one(px1, px1 + LANE + 2);
    one(px0 - LANE - 2, px0);
    for (let i = 1; i < Math.min(nx, reach); i++) {
      one(colX(i) + BLOCK_W, colX(i) + BLOCK_W + ROAD);
      one(colX(-i) - ROAD, colX(-i));
    }
  }
  private backStreet(a: number, b: number, z: number, j: number) {
    const { type } = this.o;
    this.patch(a, z + 0.6, b, z + LANE + 0.8, 0.045, type >= 2 ? "asphalt" : "track");
    if (type >= 2) {
      this.patch(a, z - 0.6, b, z + 0.6, 0.05, "paving");
      if (j < 5) for (let x = a; x < b; x += 6) this.patch(x, z + 3.1, x + 2.4, z + 3.24, 0.06, "line");
    }
    if (type >= 3 && j < 8) for (let x = a + 8, i = 0; x < b; x += 11 + chance(i, 3) * 16, i++) this.put(this.out.parked, "hatch", x, z + 1.7, { ry: i % 3 ? 0 : Math.PI, tint: PAINTS[(i * 5 + j) % PAINTS.length], y: 0.04 });
  }

  // ---------- The river's banks ----------

  private bank(m1: number) {
    const { type, door } = this.o;
    const { a, b, z, w } = this.out.water;
    this.patch(a, z - 3.4, b, z - 1.4, 0.05, type >= 5 ? "paving" : "gravel");
    for (let x = Math.max(a, -170), i = 0; x < Math.min(b, 170); x += 15, i++) {
      if (Math.abs(x + 4 - door.x) < 7) continue;
      this.hedge(x, m1 + 4, x + 7.5, m1 + 4, 0.7);
      if (i % 2) this.put(this.out.things, "bench", x + 11, m1 + 4.8, { ry: Math.PI });
      else for (let q = 0; q < 3; q++) this.put(this.out.green, "bush", x + 9.6 + q * 1.5, m1 + 4.2, { s: 0.6, ry: q * 2 });
    }
    const L = Math.hypot(...this.cam);
    for (let x = Math.max(a, -200), i = 0; x < Math.min(b, 200); x += type >= 5 ? 13 : 17, i++) {
      const q = z + w + 5 + chance(i, 1) * 5;
      if (L > 120 && Math.hypot(x - this.cam[0], q - this.cam[1]) > L * 0.7) this.tree(x, q, 0.8 + chance(i, 4) * 0.4, i);
    }
  }

  // ---------- Blocks ----------

  private block(i: number, j: number, w: number, d: number) {
    const { type } = this.o;
    const away = this.far;
    const r = chance(i, j);
    const v = Math.floor(chance(i, j, 5) * 97);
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

  private homes(w: number, d: number, r: number, v: number) {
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
      if (this.far < 5) for (const s of [-1, 1]) this.put(this.out.green, "bush", x + s * 3.4 - 0.4, -4.2, { s: 0.7, ry: k });
      this.tree(q * lot + 2, -14.4, 0.62 + chance(k, 2) * 0.3, k);
    }
    if (d > 20) {
      this.patch(0, -d, w, -17, 0.02, "meadow");
      for (let q = 0; q < 4; q++) this.tree(3 + ((q + r) * (w - 5)) / 4, -d + 4, 0.8 + chance(q, v) * 0.35, q + v);
    }
  }

  private shops(w: number, d: number, v: number) {
    const { type } = this.o;
    this.patch(0, -d, w, 0, 0.03, "paving");
    const n = 5;
    const sw = (w - 1) / n;
    for (let q = 0; q < n; q++) this.put(this.out.build, ["shopA", "shopB", "shopC"][(v + q * 2) % 3], 0.5 + (q + 0.5) * sw, -6.4, { tint: (v + q) % 2 ? BRICK[(v + q * 5) % 6] : PLASTER[(v + q * 3) % 8] });
    if (d <= 19) return;
    for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 2.6, 0.7, q + v);
    if (type >= 3) for (const x of [w * 0.27, w * 0.73]) this.put(this.out.build, v % 2 ? "flatsA" : "flatsB", x, -d + 9.4, { tint: PLASTER[(v + Math.round(x)) % 8] });
  }

  private flats(w: number, d: number, v: number) {
    const near = this.far < 1.7;
    const tall = this.o.height * 0.42;
    this.patch(0, -d, w, 0, 0.03, "paving");
    for (let q = 0; q < 2; q++) this.put(this.out.build, near && tall < 16 ? "shopRow" : ["flatsA", "flatsB", "flatsC"][(v + q * 2) % (near && tall < 24 ? 2 : 3)], w * (0.26 + q * 0.48), -7, { tint: PLASTER[(v + q * 5) % 8] });
    this.patch(1, -d + 1, w - 1, -13.4, 0.045, "lawn");
    for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 6, 0.75 + (q % 2) * 0.2, q + v);
    if (this.far < 4) for (let q = 0; q < 3; q++) this.tree(4.5 + q * ((w - 9) / 2), -1, 0.5, q + v + 1);
    if (this.far < 3) this.hedge(2, -13.8, w - 2, -13.8, 0.8);
  }

  private towers(i: number, j: number, w: number, d: number, v: number) {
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

  private market(w: number, d: number) {
    this.patch(0, -d, w, 0, 0.03, "square");
    this.put(this.out.build, "clock", w * 0.52, -d * 0.5);
    let v = 0;
    for (const z of [-5, -d + 9.5]) for (let q = 0; q < 6; q++) if (q !== 3 || z < -8) this.put(this.out.things, "stall", 3 + q * 5.6, z, { tint: PAINTS[(v++ * 3) % 8] });
    this.put(this.out.build, "hall", w * 0.5, -d + 4);
    for (const x of [w * 0.22, w * 0.82]) this.tree(x, -d * 0.52, 0.7, 0);
  }

  private park(w: number, d: number) {
    this.patch(0, -d, w, 0, 0.03, "lawn");
    this.patch(0, -d * 0.52, w, -d * 0.52 + 2, 0.05, "gravel");
    this.patch(w * 0.5 - 1, -d, w * 0.5 + 1, 0, 0.052, "gravel");
    this.put(this.out.things, "bandstand", w * 0.5, -d * 0.52 + 1);
    for (const [x, z, ry] of [[w * 0.24, -d * 0.52 - 1, 0], [w * 0.76, -d * 0.52 - 1, 0], [w * 0.27, -d * 0.52 + 3.2, Math.PI]]) this.put(this.out.things, "bench", x, z, { ry });
    for (const [x, z] of [[w * 0.2, -d * 0.24], [w * 0.8, -d * 0.24], [w * 0.8, -d * 0.8]]) for (let q = 0; q < 5; q++) this.put(this.out.green, "bush", x + Math.cos(q * 1.26) * 1.5, z + Math.sin(q * 1.26) * 1.5, { s: 0.75, ry: q });
    this.put(this.out.things, "swings", w * 0.16, -d * 0.78);
    for (let i = 0; i < 7; i++) this.tree(2.5 + (i * (w - 5)) / 6, -d + 2.4, 0.85 + chance(i, 9) * 0.3, i);
    this.tree(3, -3.4, 0.8, 3);
    this.hedge(0.4, -0.4, w * 0.5 - 1.6, -0.4, 0.9);
    this.hedge(w * 0.5 + 1.6, -0.4, w - 0.4, -0.4, 0.9);
  }

  private pond(w: number, d: number, v: number) {
    this.patch(0, -d, w, 0, 0.03, "lawn");
    this.put(this.out.things, "pond", w * 0.5, -d * 0.45);
    this.put(this.out.things, "bench", w * 0.24, -2.2);
    for (let q = 0; q < 5; q++) this.tree(2 + (q * (w - 4)) / 4, -d + 2.4, 0.9 + chance(q, v) * 0.3, q % 2);
  }

  private country(w: number, d: number, r: number, v: number) {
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

  private passersBy(px0: number, px1: number, z0: number) {
    const n = Math.min(this.o.lean ? 5 : 14, 4 + this.o.type * 2);
    const z = z0 - 1.7;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const a = s < 0 ? px0 - 44 : px1 + 3;
      const b = s < 0 ? px0 - 3 : px1 + 44;
      const far = i % 4 > 1 ? ROAD + 3.2 : 0;
      this.out.walks.push({ path: [[a, 0, z + far], [b, 0, z + far], [b, 0, z + far + 0.7], [a, 0, z + far + 0.7]], speed: 1.3 + (i % 3) * 0.2, start: (i * 0.37) % 1 });
    }
  }
}
