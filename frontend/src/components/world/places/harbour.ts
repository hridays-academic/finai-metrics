// Phase 36, place 2: the fishing harbour. The land lies between two waters: a
// basin in front of you, and the harbour itself right behind your building,
// with its quay, jetties and boats, open to the sea. The lighthouse stands on a
// rocky head across it. Grown, it is a port city: warehouses, tall gabled rows,
// cranes, a ferry, towers like sails.
import { Matrix4 } from "three";
import type { Kit } from "../kit";
import { S } from "../kit";
import { SOFT, Sheet } from "../ground";
import { PAT } from "../mesher";
import { BLOCK_D, chance, LANE, Plan, stroll, type Gear, type Homes, type TownPlan, type TownSize } from "../plan";
import { pose } from "./moves";
import { joined, seaSheet } from "../water";
import type { Piece } from "../city";
import type { Place } from "./place";

const PAINT = [0xc8432f, 0xe3a53a, 0xf4efe2, 0x3f7fae, 0x3f9a8c, 0xd9dcc8, 0x9c3a32, 0x7fb0c8];
const BRICKS = [0xa4523c, 0x8f4638, 0xb5694a, 0x9c5a48];
const GLASS = [0x7fb0cc, 0x9cc8c8, 0x86a8d0, 0xa8c4d4];
const HULLS = [0x2f6fae, 0xd0402e, 0x2f8f7a, 0xf0a52e, 0xf4efe2, 0x24406e];
const TOWN: Homes = {
  size: { netTower: [7, 7.4], slipHouse: [11.2, 15.8], masterHouse: [9.7, 10.2], smokeHouse: [8.2, 10.8], sailLoft: [10.6, 11.2], quayInn: [10.6, 14], stepGable: [6.5, 12], stoneCottage: [10.6, 10] },
  order: ["stepGable", "quayInn", "netTower", "sailLoft", "stoneCottage", "masterHouse", "smokeHouse", "slipHouse"],
  walls: {
    netTower: [0xffffff], slipHouse: [0x4f8f8c, 0xd8d2c0, 0x9c3a32], masterHouse: [0xffffff], smokeHouse: [0x9c5a48, 0x8f4638], sailLoft: [0xb8c4c0, 0xe3c06a, 0x7fa8b8], quayInn: [0xf0c9b4, 0xf3dcb0, 0xcfe0e6],
    stepGable: [0xa4523c, 0xb87a4c, 0x8f4638], stoneCottage: [0xc9c0b0, 0xd9cdb8],
  },
};
/** The towers, by block: to the sides, never two of a kind near each other. */
const TOWERS: Record<string, string> = { "-3,2": "towerDeck", "3,2": "towerSail", "4,4": "towerDeck", "-5,2": "towerSail", "6,3": "towerSail", "-7,3": "towerDeck", "3,6": "towerDeck", "8,2": "towerDeck", "6,6": "towerSail" };
/** How high the water lies. */
const SEA = -1.0;

/** Which row of blocks is the last before the sea, for each building. */
const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The harbour: a square of water behind your plot, open to the sea. Behind a small building it lies all along; behind a big one the city comes round its right side. */
function basin(o: TownSize) {
  const px0 = Math.min(o.foot[0] - 16, o.door.x - 27.5);
  const px1 = o.foot[2] + ([16, 16, 16, 16, 20, 25, 16, 26, 16][o.type] ?? 16);
  const pz0 = o.foot[1] - 9.5;
  const back = pz0 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - 13;
  return { x0: px0 - 135, x1: o.type < 5 ? px1 + 0.05 : px0 - LANE - 2.05, z1: pz0 - 13.6, back };
}
/** The old piers: stone fingers out into the harbour with houses along one side, their fronts to the lane on the other. */
function piers(o: TownSize) {
  const b = basin(o);
  const x = o.door.x;
  return o.type < 5
    ? [{ x0: x + 1.5, x1: x + 17, z1: b.z1, z0: b.z1 - 41, on: ["quayInn", "netTower", "smokeHouse", "stepGable"] }, { x0: x - 47, x1: x - 32, z1: b.z1, z0: b.z1 - 31, on: ["sailLoft", "netTower", "stepGable"] }]
    : [{ x0: b.x1 - 39, x1: b.x1 - 23.5, z1: b.z1, z0: b.z1 - 41, on: ["quayInn", "netTower", "smokeHouse", "stepGable"] }];
}
/** Where the back shore runs at x: its middle is `back`; to the right the sea comes nearer, to the left it draws away. */
const shoreAt = (z: number, x: number) => z + 26 * smooth(90, 240, x) + Math.sin(x * 0.045) * 4 + Math.sin(x * 0.017 + 2) * 6;

class Harbour extends Plan {
  protected instead(n: number): Partial<Piece> {
    return n % 2 ? { kind: "bayFlats", tint: PAINT[n % 8], s: 1 } : { kind: "wharfHouse", tint: BRICKS[n % 4], s: 1 };
  }
  protected river(wide: number, m1: number): TownPlan["water"] {
    // The basin: from the quay's edge to far behind you.
    return { a: -wide - 60, b: wide + 60, z: m1 + 9.4, w: 260, bend: 0, path: this.o.door.x };
  }
  protected base() {
    const z = this.out.water.z;
    // (The strip along the back shore is Sheet's, below.)
    this.patch(-1100, basin(this.o).back + 74, 1100, z, 0, "grass");
    this.patch(-1100, this.out.road[1] + 2.6, 1100, z, 0.05, "square");
    this.patch(-1100, z - 0.5, 1100, z + 0.02, 0.02, "kerb", undefined, 0.24);
  }
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    const b = basin(this.o);
    if (x0 < b.x1 && x1 > b.x0 && z1 < b.z1 + 14) return false;
    return z0 > Math.max(shoreAt(b.back, x0), shoreAt(b.back, x1)) + 9;
  }
  protected afar() {}
  protected behind(_rowZ: (j: number) => number, az: number) {
    const b = basin(this.o);
    const { type, door } = this.o;
    const q = b.z1;
    this.carve(b.x0, -2000, b.x1, q);
    // No street runs out over the sea.
    for (let x = -480; x < 480; x += 20) if (x + 20 <= b.x0 || x >= b.x1 - 20) this.carve(Math.max(x, x >= b.x1 - 20 ? b.x1 : -999), -2000, x + 20, Math.max(shoreAt(b.back, x), shoreAt(b.back, x + 20)) + 7);
    this.out.pools.push([Math.max(b.x0, -110), q - 90, b.x1, q]);
    if (b.back + 74 > q) this.patch(b.x0 - 0.02, q, b.x1 + 0.02, b.back + 74.01, 0, "grass");
    // The harbour's quay: a wide stone walk behind your back street.
    this.patch(b.x0, q, b.x1, q + 6.6, 0.052, "square");
    this.patch(b.x0, q, b.x1, q + 0.55, 0.06, "kerb", undefined, 0.24);
    const T = this.out.things;
    const P = piers(this.o);
    const on = (x: number, r = 4) => P.some((p) => x > p.x0 - r && x < p.x1 + r);
    P.forEach((p, n) => {
      this.patch(p.x0, p.z0, p.x1, q + 0.02, 0.052, "square");
      for (const [a, c, e, f] of [[p.x0, p.z0, p.x0 + 0.5, q], [p.x1 - 0.5, p.z0, p.x1, q], [p.x0 + 0.5, p.z0, p.x1 - 0.5, p.z0 + 0.5]]) this.patch(a, c, e, f, 0.06, "kerb", undefined, 0.24);
      let z = q - 0.8;
      p.on.forEach((kind, i) => {
        const [W, D] = TOWN.size[kind];
        const w = W - (kind === "smokeHouse" ? -0.3 : 0.1);
        this.put(this.out.build, kind, p.x0 + D / 2 - (kind === "quayInn" ? 2.1 : kind === "stepGable" ? 0.6 : 0.5) + 0.5, z - w / 2, { ry: Math.PI / 2, tint: TOWN.walls[kind][(i + n) % TOWN.walls[kind].length] });
        if (i % 2) this.put(T, "crates", p.x1 - 2.2, z - w / 2, { ry: Math.PI / 2, tint: HULLS[(i + n * 2) % 6] });
        z -= w;
      });
      for (let z = q - 6, i = 0; z > p.z0 + 2; z -= 7, i++) {
        this.put(T, "bollard", p.x1 - 1.0, z);
        if (i % 2 === n % 2) this.moor(i % 4 ? "dory" : "trawler", p.x1 + (i % 4 ? 1.6 : 2.3), z - 2.5, Math.PI / 2 + 0.03, i * 3 + n);
      }
      this.moor("trawler", p.x0 - 2.4, p.z0 + 9, -Math.PI / 2, n + 1);
    });
    const long = this.o.lean ? 90 : 120;
    for (let x = b.x1 - 3, i = 0; x > Math.max(b.x0 + 3, b.x1 - long); x -= 6, i++) {
      if (on(x, 1)) continue;
      this.put(T, "bollard", x, q + 1.1);
      if (on(x - 3, 1)) continue;
      const v = i % 4;
      if (v === 0) this.put(T, "crates", x - 3, q + 2.4, { tint: HULLS[(i * 5) % 6], ry: Math.PI + (i % 3) * 0.2 });
      if (v === 1) this.put(T, type < 5 ? "nets" : "bench", x - 3, q + 2.3, { ry: Math.PI + (i % 2 ? 0.1 : -0.12) });
      if (v === 2) this.put(T, "buoys", x - 3, q + 1.7, { ry: Math.PI });
    }
    // Jetties straight out from it, two boats a side.
    const gap = 30;
    const first = b.x1 - 16;
    const rows = type < 5 ? [-24, -58, -84].map((x) => door.x + x) : [0, 1, 2, 3].map((i) => first - i * gap);
    if (type < 5) for (const x of [-9, -104]) this.put(this.out.build, "stiltHuts", door.x + x, q - 4.7, { y: -1.72, tint: PAINT[x === -9 ? 4 : 1] });
    for (const [i, x] of rows.entries()) {
      const L = 2 + ((i + 1) % 3 ? 1 : 0);
      for (let k = 0; k < L; k++) this.put(T, "jetty", x, q - 4 - k * 8, { y: 0.02 });
      for (let k = 0; k < L; k++) for (const s of [-1, 1]) {
        const small = (i * 2 + k + (s > 0 ? 1 : 0)) % 3 === 0;
        this.moor(small ? "dory" : type >= 6 && i < 2 ? "yacht" : "trawler", x + s * (small ? 3.0 : 3.9), q - 6 - k * (small ? 7 : 10.6), Math.PI / 2 + (s > 0 ? 0.04 : Math.PI), i * 3 + k + s);
      }
      this.put(T, "crates", x - 0.3, q - 2, { y: 0.02, s: 0.75, ry: 1.5, tint: HULLS[(i + 2) % 6] });
    }
    // Some ride at anchor further out; in a port the ferry comes and goes, and cranes stand along the quay.
    const mid = (Math.max(b.x0, b.x1 - 150) + b.x1) / 2;
    for (let i = 0; i < 5; i++) this.moor(i % 2 ? "yacht" : type >= 5 && i === 0 ? "yacht" : "trawler", mid - 46 + i * 22 + (i % 2) * 6, q - 46 - (i % 3) * 13, 0.5 + i * 1.3, i + 2);
    if (type >= 5) {
      for (const k of [1.5, 2.5]) this.put(T, "crane", first - k * gap, q + 3.4, { ry: Math.PI });
      this.free(["crane"], first - 1.5 * gap, q + 3.4, 6);
      this.free(["crane"], first - 2.5 * gap, q + 3.4, 6);
      const cz = q - 100;
      this.out.movers.push({
        kind: "ferry",
        at: (t, m) => {
          const a = t * 0.05;
          pose(m, mid + Math.cos(a) * 40, SEA, cz + Math.sin(a) * 20, -Math.atan2(Math.cos(a) * 20, -Math.sin(a) * 40), Math.sin(t * 0.8) * 0.01);
        },
      });
    }
    // People go up and down the quay.
    if (type > 0) for (let i = 0; i < (this.o.lean ? 2 : 5); i++) this.out.walks.push(stroll(Math.max(b.x0 + 4, b.x1 - 88), b.x1 - 4, q + 4.9, q + 5.9, i, this.o.lean ? 2 : 5, 1.1));
    // The head with the lighthouse, out across the water to the left of your building.
    const { x, z } = headAt(this.o, az);
    this.put(this.out.build, "lighthouse", x, z, { y: TOP - 0.3, ry: 0.5 });
    for (let i = 0; i < 9; i++) {
      const a = 0.4 + i * 0.36;
      this.put(this.out.green, "marram", x + Math.cos(a) * 13, z + Math.sin(a) * 9.5, { y: TOP - 0.15, s: 1.3 });
    }
  }
  /** Clears small things from round a place. */
  private free(keep: string[], x: number, z: number, r: number) {
    this.out.things = this.out.things.filter((t) => keep.includes(t.kind) || t.kind === "jetty" || Math.hypot(t.x - x, t.z - z) > r);
  }
  protected backStreet(a: number, b: number, z: number, j: number) {
    const w = basin(this.o);
    if (j === 1) return super.backStreet(a, b, z, j);
    if (a < w.x0 - 8) super.backStreet(a, w.x0 - 1, z, j);
    if (b > w.x1 + 8) super.backStreet(w.x1 + 1, b, z, j);
  }

  /** The quay: bollards, nets, fish boxes, floats, and the jetties the small boats lie at. */
  protected bank() {
    const { type, door } = this.o;
    const e = this.out.water.z;
    const T = this.out.things;
    for (let x = -168, i = 0; x < 168; x += 7, i++) {
      if (Math.abs(x - door.x) < 5 || (type < 5 && Math.abs(x - this.cam[0]) < 12)) continue;
      this.put(T, "bollard", x, e - 1.0);
      const v = i % 5;
      if (v === 1) this.put(T, "crates", x + 3, e - 3.2, { tint: HULLS[(i * 3) % 6], ry: (i % 2) * 0.5 - 0.2 });
      if (v === 2 && type < 5) this.put(T, "nets", x + 3.4, e - 4.2, { ry: i % 2 ? 0.12 : -0.1 });
      if (v === 3) this.put(T, "buoys", x + 3, e - 2.4, { ry: 0.3 });
      if (v === 4 || (v === 2 && type >= 5)) {
        this.put(T, "bench", x + 3.5, e - 3.6, { ry: 0 });
        if (Math.abs(x) < 80 && i % 2) this.out.still.push({ at: [x + 3.1, 0, e - 3.6], face: 0, sit: 0.8 });
      }
    }
    if (type >= 2) for (let x = -160, i = 0; x < 160; x += 21, i++) if (Math.abs(x - door.x) > 6) this.lamp(x + 13, e - 2.4, Math.abs(x) < 90);
  }

  protected nearBank() {
    const { type, door } = this.o;
    const e = this.out.water.z;
    const T = this.out.things;
    const cam = this.cam[1];
    // Jetties, clear of your door: two or three lengths out.
    // (Not where the camera stands: a mast in front of it crosses the whole picture.)
    const at = type < 5 ? [-62, -36, 38, 62] : [-88, -52, 62, 96];
    const long = Math.min(4, Math.max(1, Math.floor((cam - e - 16) / 8)));
    at.forEach((x, i) => {
      const n = Math.max(1, Math.min(long, 2 + ((i + type) % 3)));
      for (let k = 0; k < n; k++) this.put(T, "jetty", door.x + x, e + 4 + k * 8, { y: 0.02 });
      this.put(T, "crates", door.x + x - 0.4, e + 5, { y: 0.02, s: 0.75, tint: HULLS[i], ry: 1.5 });
      for (let k = 0; k < n; k++) for (const s of [-1, 1]) this.moor(k === 0 && i % 2 ? "dory" : (i + k) % 3 === 0 ? "trawler" : (i + k + s) % 2 ? "dory" : "trawler", door.x + x + s * 4.0, e + 4.5 + k * 8.4, Math.PI / 2 + s * 0.05, i * 3 + k + s);
    });
    // Along the quay itself, and riding out in the basin.
    for (let i = 0; i < 6; i++) {
      const x = door.x + [-49, -27, 30, 50, 74, -76][i];
      this.moor(i % 2 ? "dory" : "trawler", x, e + 2.3 + (i % 2 ? -0.6 : 0.3), i % 3 ? 0.03 : Math.PI, i);
    }
    const out = Math.max(e + 13, cam * 0.62);
    for (let i = 0; i < 4; i++) this.moor(type >= 5 || i % 2 ? "yacht" : "trawler", door.x + [-78, -52, 56, 84][i], Math.min(e + 34, out) + (i % 3) * 7, 0.4 + i * 1.3, i + 2);
  }
  private moor(kind: string, x: number, z: number, ry: number, i: number) {
    const tint = HULLS[Math.abs(i * 5 + 1) % 6];
    this.out.movers.push({ kind, tint, at: (t, m) => pose(m, x + Math.sin(t * 0.17 + i) * 0.12, SEA, z, ry + Math.sin(t * 0.23 + i * 2) * 0.03, Math.sin(t * 0.9 + i * 1.3) * 0.02, Math.sin(t * 0.7 + i) * 0.008) });
  }

  /** Gulls: over the basin, round the masts, and one that sits on a post by the door. */
  protected last() {
    const e = this.out.water.z;
    const b = basin(this.o);
    const high = Math.max(9, this.o.height * 0.42);
    const n = this.o.lean ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const [cx, cz] = i % 3 ? [(i - 3) * 13 + (i % 2) * 5, e + 16] : [b.x1 - 28 - i * 13, b.z1 - 27];
      const r = 9 + (i % 4) * 4;
      const w = (i % 2 ? 1 : -1) * (0.2 + 0.03 * i);
      const y = high + (i % 3) * 3.4;
      const body = (t: number, m: Matrix4) => {
        const a = t * w + i * 2.1;
        pose(m, cx + Math.cos(a) * r, y + Math.sin(t * 0.5 + i) * 1.4, cz + Math.sin(a) * r * 0.7, -a - (w > 0 ? Math.PI / 2 : -Math.PI / 2), 0, 0.05);
        m.multiply(LEAN.makeRotationX(w > 0 ? 0.32 : -0.32));
      };
      this.out.movers.push({ kind: "gull", at: body });
      for (const side of [0, 1])
        this.out.movers.push({
          kind: "gullwing",
          at: (t, m) => {
            body(t, m);
            // A few beats, then a long glide.
            const beat = (t * 0.22 + i * 0.37) % 1;
            const flap = beat < 0.34 ? Math.sin(t * 11 + i) * 0.55 * Math.sin((beat / 0.34) * Math.PI) - 0.12 : -0.16;
            if (side) m.multiply(LEAN.makeRotationY(Math.PI));
            m.multiply(LEAN.makeRotationX(flap));
          },
        });
    }
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    // Fences, not hedges; along your own plot the hedge stays.
    if (this.at[0] === 0 && this.at[1] === 0) return super.hedge(x0, z0, x1, z1, s);
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor(L / 4);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.things, "picket", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2 });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    if (this.at[0] === 0 && this.at[1] === 0 && Math.abs(i) % 3 === 0) return super.tree(x, z, s, i);
    const own = this.at[0] === 0 && this.at[1] === 0 && z < this.out.plot[3] + 2; // (your own plot, not the bank)
    if (this.clear(x, z)) this.put(this.out.green, "shorepine", x, z, { s: s * (own ? 0.58 : 1) * (0.85 + 0.25 * chance(x, z)), ry: (chance(z, x) - 0.5) * 0.9 });
  }
  protected gear() {
    return {
      yard: [["nets", undefined, 0.15], ["crates", HULLS[0], 0.1], ["dory", HULLS[1], 1.2], ["crates", HULLS[3], 1.4]] as Gear[],
      green: [["buoys", undefined, 0.2], ["bench", undefined, Math.PI]] as Gear[],
      side: [["crates", HULLS[2], 0.4], ["buoys", undefined, 1.4]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    if (type < 3 && i === 1 && j === 1) {
      // By the water: the boat shed, and a cottage.
      this.patch(0, -d, w, 0, 0.02, "sand", 0xd9c79a);
      this.put(B, "slipHouse", 7.2, -9.6, { tint: TOWN.walls.slipHouse[0] });
      this.put(B, "stoneCottage", 21.5, -7.4, { tint: TOWN.walls.stoneCottage[0] });
      this.put(this.out.things, "nets", 30.5, -5.4, { ry: 0.3 });
      this.put(this.out.things, "crates", 14.4, -2.4, { tint: HULLS[0] });
      for (let q = 0; q < 5; q++) this.put(this.out.green, "marram", 3 + q * 7.4, -d + 3 + (q % 2) * 2, { s: 1.5, ry: q });
      return true;
    }
    if (this.far > 1.2 + type * 0.75 + (r - 0.5) * 0.7 && !(j === 0 && Math.abs(i) < 3) && !(j < 2 && i === 1)) {
      this.wild(w, d, v);
      return true;
    }
    if (j === 0 && i === -1) {
      this.fishMarket(w, d);
      return true;
    }
    this.patch(0, -d, w, 0, 0.03, type >= 2 ? "square" : "gravel");
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(B, tower, w * 0.36, -d / 2, { tint: GLASS[v % 4], s: tower === "towerSail" ? 0.92 : 1 });
      for (let q = 0; q < 4; q++) this.tree(w * 0.72 + (q % 2) * 7, -5 - q * 5, 0.9, q + v);
      return true;
    }
    if ((type >= 5 && this.far > 1.6 && r < 0.75) || (type >= 3 && this.far > 1.2 && r > 0.5)) {
      for (let q = 0; q < 2; q++) {
        const flats = (v + q) % 2;
        this.put(B, flats ? "bayFlats" : "wharfHouse", w * (0.25 + q * 0.5), -7.6, { tint: flats ? PAINT[(v + q * 3) % 8] : BRICKS[(v + q) % 4], s: 0.98 });
      }
      if (d > 24) this.quays(0.4, w - 0.4, -d + 1.2, Math.PI, v + 3);
      return true;
    }
    this.quays(0.5, w - 0.5, j === 0 ? -2.4 : -1.2, 0, i === 1 && j === 0 ? 0 : v);
    if (d > 26) this.quays(0.5, w - 0.5, -d + 1.2, Math.PI, v + 4);
    else for (let q = 0; q < 4; q++) q % 2 ? this.tree(3 + ((q + r) * (w - 5)) / 4, -d + 3.4, 0.8 + chance(q, v) * 0.35, q + v) : this.put(this.out.things, "nets", 3 + ((q + r) * (w - 5)) / 4, -d + 4);
    return true;
  }
  /** A row of the harbour's houses, and what stands in the gaps. */
  private quays(x0: number, x1: number, z: number, ry: number, n: number) {
    const f = Math.cos(ry);
    this.street(TOWN, x0, x1, z, ry, n, 0.5).forEach((h, q, all) => {
      if (q === all.length - 1) return;
      const k = Math.floor(chance(n, q, 87) * 4);
      if (k === 0) this.put(this.out.things, "crates", h.edge, z - f * 0.6, { ry: n + q, tint: HULLS[(n + q) % 6], s: 0.8 });
      else if (k === 1) this.put(this.out.things, "buoys", h.edge, z - f * 0.6, { ry });
    });
  }
  private fishMarket(w: number, d: number) {
    this.patch(0, -d, w, 0, 0.03, "square");
    this.put(this.out.build, "fishhall", w * 0.5, -d * 0.62);
    let v = 0;
    for (let q = 0; q < 6; q++) if (q !== 3) this.put(this.out.things, "stall", 3 + q * 5.6, -5.2, { tint: PAINT[(v++ * 3) % 8] });
    for (let q = 0; q < 6; q++) this.out.still.push({ at: [this.at[0] + 4 + q * 4.6, 0, this.at[1] - 1.7 - (q % 2) * 0.7], face: Math.PI + (q % 3 - 1) * 0.6, wave: q === 3 });
    for (let q = 0; q < 4; q++) this.put(this.out.things, "crates", 6 + q * 8, -d * 0.62 + 7.6, { tint: HULLS[q], ry: q });
  }
  /** Beyond the last houses: dunes, grass and bent pines. */
  private wild(w: number, d: number, v: number) {
    this.patch(0, -d, w, 0, 0.02, v % 3 ? "meadow" : "sand", v % 3 ? undefined : 0xd9c79a);
    const n = this.o.lean ? 4 : 8;
    for (let q = 0; q < n; q++) {
      const x = 2 + chance(q, v) * (w - 4);
      const z = -2 - chance(q, v, 3) * (d - 4);
      if (q % 3 === 0) this.tree(x, z, 0.8 + chance(q, v, 6) * 0.5, q + v);
      else this.put(this.out.green, "marram", x, z, { s: 1 + chance(q, v, 7) * 0.9, ry: q });
    }
    if (v % 4 === 0 && this.clear(w * 0.5, -14)) this.put(this.out.build, v % 8 ? "stoneCottage" : "slipHouse", w * 0.5, -14, { tint: v % 8 ? TOWN.walls.stoneCottage[1] : TOWN.walls.slipHouse[1], ry: 0.2 });
  }
  protected traffic() {
    super.traffic();
    // Lorries and vans for the fish, no trams.
    for (const d of this.out.drive) if (d.kind === "tram" || d.kind === "auto") d.kind = d.kind === "tram" ? "lorry" : "van";
    this.out.ground = this.out.ground.filter((g) => g.c !== 0x9aa0a6);
  }
}
const LEAN = new Matrix4();
/** The head: its middle, left of your building and across the water; and how high its top lies. */
function headAt(o: TownSize, az = (o.radius > 30 ? 17 : 28) * (Math.PI / 180)) {
  const a = az + (o.radius > 20 ? 0.3 : 0.25);
  const d = o.type < 5 ? 122 + o.dist * 0.5 : 74 + o.dist * 0.55;
  // (Clear of the streets that come round its right side.)
  return { x: Math.min(-Math.sin(a) * d, basin(o).x1 - 38), z: Math.min(-Math.cos(a) * d, basin(o).z1 - 70) };
}
const TOP = 6;
/** Rings from its middle to under the sea: how far out, how high, and what it is. The rock is broken into steps that differ all round. */
function layHead(x: number, z: number) {
  const s = new Sheet();
  const n = 34;
  const ring: [number, number, "meadow" | "stone", number?][] = [[0, TOP, "meadow"], [0.45, TOP, "meadow"], [0.66, TOP - 0.25, "meadow"], [0.72, TOP - 1.5, "stone", 0x9a988f], [0.8, 2.6, "stone", 0x7f8184], [0.84, 1.9, "stone", 0x94938c], [0.95, -0.7, "stone", 0x6c6f72], [1.12, -3.4, "stone", 0x4f5a5a]];
  const P = ring.map(([r, y], k) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const out = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7) + (k > 2 ? (chance(i, k) - 0.5) * 0.1 : 0);
      return [x + Math.cos(a) * 30 * r * out, y + (k > 2 && k < 7 ? (chance(i, k, 3) - 0.5) * 1.3 : 0), z + Math.sin(a) * 23 * r * out];
    }),
  );
  for (let k = 1; k < ring.length; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      s.quad(P[k][j], P[k][i], P[k - 1][i], P[k - 1][j], ring[k][2], ring[k][3], k < 3);
    }
  return s.build();
}

export const place: Place = {
  id: "harbour",
  base: "/models/places/harbour",
  folk: { own: ["fisher", "sailor", "netter"], town: ["plaid", "saree", "tee", "hoodie", "baker", "kurta", "denim", "granny", "schoolgirl"] },
  movers: ["trawler", "dory", "yacht", "ferry", "gull", "gullwing"],
  ground: { grass: [9, 0x93a860, 0.95], meadow: [9, 0x9db068, 0.95], square: [21, 0xc9c0ae, 0.85, SOFT.quay], paving: [7, 0xd5c8b2, 0.8, SOFT.quay], stone: [2, 0xddd2bd, 0.75, SOFT.quay], sand: [33, 0xe6d2a4, 0.95, SOFT.sand] },
  walls: { under: [0.36, 0.17, 0.11], keep: 0.7 },
  smoke: { smokeHouse: [[0.4, 9.1, 0, 1.2]], quayInn: [[3, 12.5, 0.7, 0.8]], stoneCottage: [[-4.1, 7.8, 0, 0.8]] },
  plan: Harbour,
  wet: { open: true, body: [0.018, 0.21, 0.34], shore: [0.1, 0.72, 0.66], calm: 0.075, swell: [0.24, 0.06], foam: 1, murk: 0.5, deep: 6 },
  stands: ["jetty"],
  lights: { trawler: [-0.4, 7.6, 0, 2.6], yacht: [0.7, 11.3, 0, 1.8], ferry: [0, 5, 0, 7], lighthouse: [0, 26, 0, 8] },
  floats: { trawler: [9.4, 3.3, 0], dory: [4.1, 1.5, 0], yacht: [7.2, 2.2, 0], ferry: [20.5, 6, 0.75] },
  water(p, o) {
    const s = new Sheet();
    const w = p.water;
    const { x0, x1, z1, back: b } = basin(o);
    const wall = (ax: number, az: number, bx: number, bz: number, top = 0.02, topB = top) => s.quad([ax, -3.8, az], [bx, -3.8, bz], [bx, topB, bz], [ax, top, az], "stone", 0x9b9484, false);
    // Sand lies against the foot of every wall, and falls away: pale water, then teal, then deep.
    const toe = (xa: number, xb: number, z: number, way: 1 | -1) => {
      const B = [[0, -1.6], [3.4, -1.9], [8.5, -2.5], [15, -3.6], [24.05, -5.42]];
      const T = [0xf2e6c0, 0xeedfb4, 0xd8cda4, 0xa8b094];
      for (let i = 0; i < 4; i++) {
        const [a, b] = [B[i], B[i + 1]].map(([o, y]) => [z + o * way, y]);
        const q = way > 0 ? [[xa, b[1], b[0]], [xb, b[1], b[0]], [xb, a[1], a[0]], [xa, a[1], a[0]]] : [[xa, a[1], a[0]], [xb, a[1], a[0]], [xb, b[1], b[0]], [xa, b[1], b[0]]];
        s.quad(q[0], q[1], q[2], q[3], "sand", way > 0 ? [T[Math.min(3, i + 1)], T[Math.min(3, i + 1)], T[i], T[i]] : [T[i], T[i], T[Math.min(3, i + 1)], T[Math.min(3, i + 1)]]);
      }
    };
    // The front basin's wall and floor.
    for (let x = w.a; x < w.b; x += 40) {
      wall(x, w.z, x + 40, w.z, 0.26);
      toe(x, x + 40, w.z, 1);
      s.quad([x, -5.4, w.z + w.w], [x + 40, -5.4, w.z + w.w], [x + 40, -5.4, w.z + 24], [x, -5.4, w.z + 24], "sand", 0x5f7a70);
    }
    // The back shore, on both sides of the harbour: grass, sand, and down under the sea.
    const row = (x: number) => {
      const e = shoreAt(b, x);
      return [[b + 74.5, 0], [e + 9, 0], [e + 6, -0.12], [e, SEA - 0.05], [e - 9, SEA - 1.1], [e - 30, SEA - 2.6]].map(([z, y]) => [x, y, z]);
    };
    const tones = [["grass"], ["sand"], ["sand", 0xd8c08c], ["sand", 0xb8a274], ["sand", 0x6f7f68]] as const;
    for (const [from, to] of [[-1100, x0], [x1, 1100]]) {
      const n = Math.ceil((to - from) / 10);
      for (let i = 0; i < n; i++) {
        const [A, B] = [row(from + ((to - from) * i) / n), row(from + ((to - from) * (i + 1)) / n)];
        for (let q = 0; q < 5; q++) s.quad(A[q], B[q], B[q + 1], A[q + 1], tones[q][0], tones[q][1]);
      }
    }
    // The harbour's own walls: along your quay, and down both its sides to the beach.
    for (let i = 0; i < 6; i++) wall(x0 + ((x1 - x0) * (i + 1)) / 6, z1, x0 + ((x1 - x0) * i) / 6, z1);
    for (const x of [x0, x1]) {
      const r = [[x, 0.02, z1], ...row(x).filter((p) => p[2] < z1 - 0.5)];
      for (let i = 1; i < r.length; i++) x === x0 ? wall(x, r[i - 1][2], x, r[i][2], r[i - 1][1], r[i][1]) : wall(x, r[i][2], x, r[i - 1][2], r[i][1], r[i - 1][1]);
    }
    for (const p of piers(o)) {
      wall(p.x0, p.z0, p.x0, z1);
      wall(p.x1, z1, p.x1, p.z0);
      wall(p.x1, p.z0, p.x0, p.z0);
    }
    const deep = b - 20;
    for (let i = 0; i < 6; i++) toe(x0 + ((x1 - x0) * i) / 6, x0 + ((x1 - x0) * (i + 1)) / 6, z1, -1);
    if (z1 - 24 > deep) s.quad([x0, -5.4, z1 - 24], [x1, -5.4, z1 - 24], [x1, -5.4, deep], [x0, -5.4, deep], "sand", 0x5a7670);
    for (let x = -1100; x < 1100; x += 200) s.quad([x, SEA - 2.62, b + 10], [x + 200, SEA - 2.62, b + 10], [x + 200, SEA - 2.62, -1500], [x, SEA - 2.62, -1500], "sand", 0x4a6a68);
    // (In small squares near you, so the swell can lift it. It runs a little way under the land.)
    const end = b + 40;
    const parts = [seaSheet(-1100, 1100, -1500, end), seaSheet(w.a, w.b, w.z + 0.01, w.z + w.w)];
    if (z1 > end) parts.push(seaSheet(x0 - 2, x1 + 2, end, z1 + 0.5));
    const h = headAt(o);
    return { banks: s.build(), water: joined(parts), level: SEA, shelter: [h.z - 34, h.z + 6] };
  },
  land(_p, o) {
    const { x, z } = headAt(o);
    return layHead(x, z);
  },
  farHaze: 0.72,
  far(k: Kit) {
    // Islands on the horizon, one with its own small light, and the coast running away to the right.
    // Each is a rough shore, a slope with woods on it and a broken back of rock: seen from high up it is land, never a flat oval.
    const isle = (x: number, z: number, r: number, h: number, seed: number) => {
      const n = 40;
      const R = [1.0, 0.94, 0.8, 0.55, 0.3, 0.06];
      const H = [-1.6, 0.5, 0.2, 0.52, 0.8, 1];
      const at = (q: number, i: number): [number, number, number] => {
        const a = ((i % n) / n) * Math.PI * 2;
        const out = 1 + 0.16 * Math.sin(a * 2 + seed) + 0.12 * Math.sin(a * 5 + seed * 2) + 0.09 * (chance(i % n, seed) - 0.5);
        const y = q < 2 ? H[q] : h * H[q] * (0.72 + 0.34 * Math.sin(a + seed * 1.7) ** 2 + 0.42 * (chance(i % n, q, seed) - 0.4));
        return [x + Math.cos(a) * r * R[q] * out, y, z + Math.sin(a) * r * 0.46 * R[q] * out];
      };
      for (let q = 1; q < R.length; q++)
        for (let i = 0; i < n; i++) {
          const steep = chance(i, q * 7, seed);
          const c = q === 1 ? 0xd9cfae : q === 2 ? (steep > 0.45 ? 0x8b8d86 : 0x7a9a5c) : steep > 0.78 ? 0x8f918a : [0x5f8a58, 0x6f9a60, 0x557f55][Math.floor(steep * 3.8) % 3];
          k.m.use({ c, r: 0.95, p: PAT.none }).quad(at(q - 1, i + 1), at(q - 1, i), at(q, i), at(q, i + 1));
        }
      for (let i = 0; i < 26; i++) {
        const a = chance(i, 3, seed) * 6.28;
        const u = 0.25 + 0.5 * chance(i, 4, seed);
        const [tx, tz] = [x + Math.cos(a) * r * u, z + Math.sin(a) * r * 0.46 * u];
        const s = 2.2 + chance(i, 5, seed) * 2;
        k.m.use(i % 3 ? S.leafDark : S.pine, 0.2).cyl(tx, h * (1 - u) * 0.75, tz, s, s * 2.2, 6, 0.2);
      }
    };
    isle(-330, -700, 92, 22, 1);
    isle(-205, -790, 54, 15, 2);
    isle(130, -860, 120, 19, 3);
    isle(440, -700, 165, 34, 4);
    isle(600, -560, 170, 40, 5);
    isle(-590, -640, 150, 36, 6);
    k.m.use(S.white, 0).cyl(-205, 11, -790, 2.4, 14, 12, 1.6);
    k.m.use(S.red, 0).cyl(-205, 25, -790, 2.7, 3.4, 12, 0.6);
    for (let i = 0; i < 7; i++) k.box(395 + i * 13, 9 + (i % 3) * 2, -655 + i * 5, 6, 5 + (i % 2) * 2, 5, i % 2 ? S.white : S.cream, { bev: 0 });
    // Sails far out.
    for (const [x, z] of [[-90, -420], [60, -520], [-20, -640], [210, -400]]) {
      k.box(x - 4, -1, z, 8, 1.2, 2.4, S.white, { bev: 0 });
      k.m.use({ c: 0xfaf6ea, r: 0.9, p: PAT.none }).cyl(x, 0.6, z + 1, 2.6, 9, 4, 0.05);
    }
  },
  sky: { day: [0x1c74d6, 0x63b6ef, 0xa8dcf8], dusk: [0x2f3a8c, 0xc85a86, 0xffa04a], ground: 0x8fa9a4, clouds: 7 },
  plot: { earth: [0xb99a68, 0x9a948c], path: "paving", sea: true },
  globe: { land: 0x8fa85c, sea: true },
};
