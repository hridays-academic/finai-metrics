// Phase 41, group B: the northern fjord. A small level piece of land with deep,
// still water on three sides of it, and on both sides of the water walls of rock
// that go straight up, green on their shoulders and white on top. Red houses
// under roofs of growing grass; from the cliff beside the town a walk of timber
// sweeps out over the water, and a red cable car goes up to it. A ferry comes
// and goes. At night there are northern lights.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BufferGeometry } from "three";
import { layLand, Sheet, SOFT, wild } from "../ground";
import { chance } from "../plan";
import type { TownPlan, TownSize } from "../plan";
import { seaSheet } from "../water";
import { pose, reach, track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { cutOff, insideOf, layIsle, squarish, type Ring } from "./shore";
import { backOf, sideOf, smooth } from "./upland";

const PAINT = [0xb23a2c, 0xf4efe4, 0xe0a63a, 0x4a7fa8, 0xb23a2c, 0x5f8f6a];
const BOATS = [0xf4efe4, 0xb23a2c, 0x4a7fa8, 0xe0a63a, 0x3f7a6a];
const SEA = -1.3;
const SPEC: Spec = {
  town: {
    size: { turfHouse: [13.6, 10], loftHouse: [9.8, 9.8], boatShed: [10, 12.6], gableShop: [9.2, 11.6], twinHouse: [14.6, 10.4], netLoft: [15, 9], bakeHouse: [13.4, 10], saunaHut: [11.2, 8], lampKeeper: [10.2, 10] },
    order: ["turfHouse", "gableShop", "loftHouse", "twinHouse", "bakeHouse", "lampKeeper", "boatShed", "saunaHut", "netLoft"],
    walls: { turfHouse: [0xffffff, 0xf6e6c8], loftHouse: [0xffffff], boatShed: [0xffffff], gableShop: PAINT, twinHouse: [0xffffff], netLoft: PAINT, bakeHouse: [0xffffff, 0xf6e6c8], saunaHut: [0xffffff], lampKeeper: [0xffffff] },
    aside: { netLoft: 0.5 },
  },
  towers: ["birchTower", "sailTower", "crestTower"],
  glass: [0xc4dce6, 0xd8e8ee, 0xb4ccd8],
  flats: ["pierFlats", "stepFlats"],
  walls: [0xffffff, 0xf4ead8, 0xe6eef0],
  hall: ["hullHall", 0xffffff],
  trees: ["birch", "sprucen", "birchgold", "rowan", "birch"],
  hedge: ["heather", 1.8, 0.95, "green"],
  small: ["woodstack", "fernbank", "heather"],
  behind: ["woodstack", "dryrack", "fernbank"],
  yard: [["bucketseat", undefined, 0.2], ["woodstack", undefined, 0.1], ["lampn"], ["fernbank", undefined, 0.6]],
  green: [["bucketseat", undefined, 0.15], ["lampn"]],
  side: [["lampn"], ["woodstack", undefined, 1.4]],
  round: { birch: 1.7, birchgold: 1.6, sprucen: 1.7, rowan: 1.6, heather: 0.9, fernbank: 1, dryrack: 3, lampn: 0.6, bucketseat: 1.2, woodstack: 1.5 },
  swap: { bed: "heather", topiary: "rowan", bush: "heather", lamp: "lampn", roadlight: "lampn", pole: "lampn", bench: "bucketseat", table: "bucketseat", pump: "woodstack", fence: "slatfence", veg: "heather" },
  floor: "square",
  path: "gravel",
  cars: 4,
  carsAs: { tram: "bus" },
};

/** The land the town stands on: its middle, and how far the shore is each way. */
function shelf(o: TownSize) {
  const front = Math.max(o.foot[3], o.door.z) + 15 + 7 + 11;
  const back = backOf(o) + 2;
  const [cx, cz] = [o.door.x * 0.3, (front + back) / 2];
  const half = sideOf(o) - 8;
  const base = squarish(half, (front - back) / 2, 4);
  const rim = (a: number) => {
    const away = 1 - Math.exp(-((Math.abs(((a + Math.PI) % (2 * Math.PI)) - Math.PI) / 0.4) ** 2));
    return base(a) + (Math.sin(a * 3 + 0.7) * 4 + Math.sin(a * 8 + 1) * 2.4 + Math.sin(a * 17) * 1) * (0.2 + 0.8 * away);
  };
  return { cx, cz, front, back, half, rim, inside: insideOf(cx, cz, rim) };
}
/** The cliff with the lookout, behind the town to the left: the edge of its flat top, how high that is, how wide it is. */
function cliff(o: TownSize) {
  const L = shelf(o);
  const k = [0.6, 0.62, 0.66, 0.74, 0.84, 1.5, 1.5, 1.6, 1.7][o.type];
  const z = L.back - 44 * k;
  const a = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + 0.3;
  return { x: z * Math.tan(a) - 4 * k, z, k, top: 38 * k, r: 21 * k };
}
/** The walls beside the water, nearer than the horizon's own (models/peaks.py): how high the land is, below the water between them. */
function walls(o: TownSize, x: number, z: number) {
  const L = shelf(o);
  // (Behind the town the water runs away past your building's shoulder, so there is sky behind it.)
  const back = L.back - 20;
  const mid = z > back ? 0 : (o.radius > 30 ? 0.36 : 0.46) * (z - back);
  const side = Math.abs(x - mid) - L.half - 66 - wild(x > mid ? 3.3 : 8.1, z / 80, 2) * 50 - Math.max(0, back - z) * 0.1;
  const t = side + wild(x / 38, z / 38, 5) * 26;
  return -10 + 14 * smooth(-10, 3, t) + 54 * smooth(4, 20, t) + 9 * smooth(20, 46, t) + 46 * smooth(46, 62, t) + 10 * smooth(62, 92, t) + 50 * smooth(92, 110, t) + (wild(x / 17, z / 17, 7) + 0.1) * 5 * smooth(0, 16, t);
}
/** A cliff that stands in the water by itself, its top level: rings from the sea to its edge, and the top. */
function stack(s: Sheet, x: number, z: number, y0: number, y1: number, r: number) {
  const n = 64;
  const R = [[0, 1.34], [0.07, 1.2], [0.16, 1.12], [0.3, 1.1], [0.34, 1.03], [0.52, 1.02], [0.66, 1.0], [0.7, 0.95], [0.86, 0.94], [0.95, 0.92], [0.985, 0.88], [1, 0.8], [1, 0.01]];
  const at = (k: number, i: number) => {
    const a = ((i % n) / n) * Math.PI * 2;
    const [h, w] = R[k];
    const q = 1 + (0.13 * Math.sin(a * 2 + 1) + 0.08 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 9 + h * 2) + (chance(i % n, 3) - 0.5) * 0.09) * Math.min(1, w * 1.4);
    return [x + Math.sin(a) * r * w * q, y0 + (y1 - y0) * h, z + Math.cos(a) * r * w * q * 0.86];
  };
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) s.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), "field", undefined, true);
}

class Fjord extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected side() {
    return shelf(this.o).half + 4;
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    return { a: -wide - 60, b: wide + 60, z: shelf(this.o).front, w: 260, bend: 0, path: this.o.door.x };
  }
  protected base() {}
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    const { inside } = shelf(this.o);
    return Math.min(inside(x0, z0), inside(x1, z0), inside(x0, z1), inside(x1, z1)) > -6 && inside((x0 + x1) / 2, (z0 + z1) / 2) > 12;
  }
  protected bank() {
    // Along the quay: racks of fish, benches, birches, boats at piers of timber.
    const { door } = this.o;
    const e = shelf(this.o).front;
    this.along(-150, 150, 7.2, (x, i) => {
      const q = e - 5 + chance(i, 5) * 0.8;
      const k = i % 6;
      if (k === 0) this.put(this.out.things, "bucketseat", x, q, { ry: Math.PI });
      else if (k === 2 && Math.abs(x - door.x) > 20) this.put(this.out.things, "dryrack", x, q - 0.4, { ry: 0.1 });
      else if (k === 3) this.put(this.out.things, "lampn", x, q + 0.6);
      else if (k === 5 && Math.abs(x - door.x) > 26) this.put(this.out.green, "birch", x, q - 0.6, { ry: i, s: 0.9 });
      else this.put(this.out.green, "heather", x, q, { ry: i, s: 1.2 });
    }, 6);
  }
  protected nearBank() {
    const { type, door, lean } = this.o;
    const e = shelf(this.o).front;
    const T = this.out.things;
    const at = type < 5 ? [-40, 30] : [-84, -44, 54, 96];
    const long = Math.min(3, Math.max(1, Math.floor((this.cam[1] - e - 14) / 8)));
    at.forEach((x, i) => {
      const n = Math.max(1, Math.min(long, 2 + (i % 2)));
      for (let k = 0; k < n; k++) this.put(T, "pierwood", door.x + x, e + 1.4 + k * 8, { y: 0.02 });
      for (let k = 0; k < n; k++) this.moor(door.x + x + (k % 2 ? 3.6 : -3.6), e + 5 + k * 7.4, Math.PI / 2, i * 3 + k);
    });
    for (let i = 0; i < (lean ? 2 : 4); i++) this.moor(door.x + [-22, 17, 58, -66][i], e + 6 + (i % 3) * 5, 0.3 + i * 1.3, i + 5);
  }
  private moor(x: number, z: number, ry: number, i: number) {
    this.out.movers.push({ kind: "rowboat", tint: BOATS[Math.abs(i) % 5], at: (t, m) => pose(m, x + Math.sin(t * 0.15 + i) * 0.1, SEA, z, ry + Math.sin(t * 0.2 + i * 2) * 0.04, Math.sin(t * 0.8 + i * 1.3) * 0.03, Math.sin(t * 0.6 + i) * 0.012) });
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    const L = shelf(o);
    cutOff(this.out, L.inside, 6, 10);
    this.out.boats = [];
    if (type >= 4) {
      // The road goes on over the water on both sides, on stone.
      const [r0, r1] = this.out.road;
      for (const [a, b] of [[-this.out.wide, L.cx - L.half + 14], [L.cx + L.half - 14, this.out.wide]]) if (b > a) {
        this.patch(a, r0 - 1.6, b, r1 + 1.6, -4, "stone", 0xb4b6b4, 4.02);
        this.patch(a, r0, b, r1, 0.04, "asphalt");
        for (const z of [r0 - 1.6, r1 + 1.2]) this.patch(a, z, b, z + 0.4, 0.02, "stone", 0xd8dad6, 0.5);
      }
    }
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    // The cliff, the walk out from it, the ropes and the red car.
    const c = cliff(o);
    const top = c.top;
    this.put(B, "lookout", c.x, c.z + 3 * c.k, { y: top + 0.05, ry: -0.42, s: c.k });
    const foot: [number, number, number] = [Math.max(L.cx - L.half + 26, c.x + 30 * c.k), 9, L.back + 16];
    const peak: [number, number, number] = [c.x - 9 * c.k, top + 5, c.z + 9 * c.k];
    for (const [x, y, z] of [foot, peak]) this.put(B, "ropemast", x, z, { y: y - 9, ry: Math.atan2(peak[0] - foot[0], peak[2] - foot[2]) });
    M.push({ kind: "carrope", at: (_t, m) => reach(m, foot, peak) });
    M.push({
      kind: "cablecar",
      at: (t, m) => {
        const u = 0.03 + 0.94 * (0.5 - 0.5 * Math.cos(t * 0.09));
        pose(m, foot[0] + (peak[0] - foot[0]) * u, foot[1] + (peak[1] - foot[1]) * u, foot[2] + (peak[2] - foot[2]) * u, Math.atan2(-(peak[2] - foot[2]), peak[0] - foot[0]));
      },
    });
    for (let i = 0; i < 7; i++) this.put(G, i % 3 ? "sprucen" : "birch", c.x - c.r * (0.75 + 0.42 * Math.cos(i * 2.4)), c.z - c.r * 0.12 + c.r * 0.42 * Math.sin(i * 2.4), { y: top - 0.1, ry: i, s: 0.8 });
    // The ferry: out and round, and back, on the water behind the town; small boats further off.
    const zb = L.back;
    const way = track([[L.cx - 20, SEA, zb - 34], [L.cx + 70, SEA, zb - 40], [L.cx + 118, SEA, zb - 70], [L.cx + 100, SEA, zb - 130], [L.cx + 50, SEA, zb - 180], [L.cx - 20, SEA, zb - 170], [L.cx - 60, SEA, zb - 120], [L.cx - 64, SEA, zb - 66]], true);
    M.push({
      kind: "ferry",
      at: (t, m) => {
        const [x, y, z] = way.at(t * 2.1);
        const [x2, , z2] = way.at(t * 2.1 + 9);
        pose(m, x, y, z, Math.atan2(-(z2 - z), x2 - x), Math.sin(t * 0.5) * 0.008);
      },
    });
    for (let i = 0; i < (lean ? 2 : 5); i++) this.moor(L.cx + [30, -40, 96, 8, -90][i] * (1 + L.half / 300), zb - [16, 20, 24, 62, 34][i], i * 1.1, i + 11);
    // Trees along the shore, and on the walls wherever something can stand.
    const n = lean ? 30 : 76;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.6 * chance(i, 2)) / n) * Math.PI * 2;
      const r = L.rim(a) - 6 - chance(i, 8) * 4;
      const [x, z] = [L.cx + Math.sin(a) * r, L.cz + Math.cos(a) * r];
      if (Math.cos(a) > 0.1 || (z > this.out.road[0] - 3 && z < this.out.road[1] + 3) || Math.hypot(x - foot[0], z - foot[2]) < 7 || B.some((b) => Math.hypot(b.x - x, b.z - z) < 8) || G.some((g) => Math.hypot(g.x - x, g.z - z) < 3)) continue;
      this.put(G, ["birch", "sprucen", "birchgold", "birch", "rowan"][i % 5], x, z, { y: -0.05, ry: i, s: 0.9 + chance(i, 6) * 0.35 });
      if (i % 2) this.put(T, i % 4 === 1 ? "fernbank" : "woodstack", x + 2.6, z + 0.8, { ry: i });
    }
    for (let i = 0; i < (lean ? 70 : 260); i++) {
      const x = (chance(i, 31) < 0.5 ? -1 : 1) * (L.half + 50 + chance(i, 32) ** 1.4 * 190);
      const z = 70 - chance(i, 34) * 420;
      const y = walls(o, x, z);
      const steep = Math.hypot(walls(o, x + 3, z) - y, walls(o, x, z + 3) - y) / 3;
      if (y < 1 || steep > 1.05 || (z > this.out.road[0] - 5 && z < this.out.road[1] + 5) || Math.hypot(x - c.x + 14 * c.k, z - c.z) < 34 * c.k) continue;
      if (G.some((g) => Math.abs(g.x - x) < 2.6 && Math.abs(g.z - z) < 2.6)) continue;
      this.put(G, i % 4 === 3 ? "birch" : "sprucen", x, z, { y: y - 0.4, ry: i, s: 1.1 + chance(i, 33) * 0.7 });
    }
  }
  /** The green: a fire of birch logs is stacked for midsummer, benches round it, rowans at the corners. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    const [cx, cz] = [w * 0.5, -d * 0.5];
    for (let q = 0; q < 4; q++) this.put(this.out.things, "woodstack", cx + (q - 1.5) * 3.2, cz - 5, { ry: 0 });
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * Math.PI * 2;
      this.put(q % 2 ? this.out.things : this.out.green, q % 2 ? "bucketseat" : "heather", cx + Math.cos(a) * 7.2, cz + Math.sin(a) * 5 + 2, { ry: Math.PI / 2 - a + Math.PI });
    }
    for (const x of [0.12, 0.88]) for (const z of [-0.2, -0.85]) this.put(this.out.things, "lampn", w * x, d * z);
    for (let q = 0; q < 4; q++) this.tree(w * (0.08 + q * 0.28), -d + 3.4, 1, q + (q === 1 ? 2 : 0));
    this.put(this.out.green, "rowan", 3.4, -4.6);
    this.put(this.out.green, "birch", w - 3.6, -5);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + cx + (q - 1) * 1.8, 0, Z + cz + 2 - (q % 2)], face: Math.PI + (q - 1) * -0.8, wave: q === 1 });
  }
}

const RINGS: Ring[] = [[-46, -0.02, "grass"], [-9, -0.02, "grass"], [-5, -0.04, "gravel"], [-2.6, -0.06, "gravel"], [-2.4, 0.0, "stone", 0xc4c8c6], [-1.2, 0.0, "stone", 0xc4c8c6], [-0.9, -0.5, "stone", 0x8a9294], [0.2, -1.7, "stone", 0x6a7476], [1.6, -2.6, "stone", 0x4a565a], [6, -6, "stone", 0x2c3c44]];

export const place: Place = {
  id: "fjord",
  base: "/models/places/fjord",
  folk: { own: ["knitjumper", "ferryhand", "meadowdress"], town: ["tee", "denim", "hoodie"] },
  movers: ["rowboat", "ferry", "cablecar", "carrope"],
  stirs: ["birch", "birchgold"],
  ground: {
    grass: [9, 0x7fae58, 0.95],
    lawn: [9, 0x74a64c, 0.95],
    meadow: [9, 0x8ab860, 0.95],
    gravel: [23, 0xd0cdc2, 0.95],
    soil: [23, 0x6e5a48, 0.95],
    square: [21, 0xccd0ce, 0.85],
    paving: [7, 0xcfd4d2, 0.8],
    asphalt: [6, 0x666c74, 0.9],
    stone: [2, 0xc8ccca, 0.8],
    kerb: [29, 0xccd0ce, 0.75],
    field: [33, 0xffbc00, 0.9, SOFT.alp], // (rock and green, drawn as the far walls are: range.ts)
  },
  plan: Fjord,
  wet: { open: true, swell: [0.03, 0.02], body: [0.006, 0.09, 0.12], shore: [0.03, 0.26, 0.26], calm: 0.022, foam: 0.2, murk: 0.9, deep: 5 },
  stands: ["pierwood"],
  floats: { rowboat: [5.4, 1.5, 0], ferry: [20, 5.2, 0.35] },
  lights: { lookout: [30, 2, 0, 8] },
  glows: ["lampn", "bakeHouse", "saunaHut", "lookout", "lampKeeper"],
  smoke: { bakeHouse: [[4.4, 7.4, 0, 0.8]] },
  water(_p, o) {
    const s = new Sheet();
    const L = shelf(o);
    layIsle(s, L.cx, L.cz, L.rim, RINGS, 140);
    for (let x = -1200; x < 1200; x += 300) for (let z = -1500; z < 600; z += 300) s.quad([x, -10, z + 300], [x + 300, -10, z + 300], [x + 300, -10, z], [x, -10, z], "stone", 0x16242c);
    return { banks: s.build() as BufferGeometry, water: seaSheet(-1150, 1150, -1500, 520), level: SEA };
  },
  land(_p, o) {
    const step = o.lean ? 11 : 6.5;
    const L = shelf(o);
    const w = L.half + 250;
    const n = Math.ceil((2 * w) / step);
    const lay = layLand((-n * step) / 2, L.back - 300, (n * step) / 2, L.back - 300 + Math.ceil((420 - L.back) / step) * step, step, (x, z) => {
      const edge = smooth(0, 40, z - L.back + 300);
      const h = walls(o, x, z);
      return h * edge - 12 * (1 - edge);
    }, (_x, _z, y) => (y < -8 ? null : ["field"]));
    const c = cliff(o);
    const s = new Sheet();
    stack(s, c.x - c.r * 0.7, c.z, -9, c.top, c.r);
    return mergeGeometries([lay, s.build()]);
  },
  range: { rock: [0x4c5560, 0x98a0a4], cover: [0x5c8a48, 0x86a458], holds: 0.02, line: 172, trees: { colours: [0x2c5a40, 0x36684a] } },
  far() {},
  farHaze: 0.8,
  sky: { day: [0x2a78cc, 0x74b8ec, 0xcfe6f2], dusk: [0x33408e, 0xc87a9e, 0xffc48a], night: [0x040a22, 0x0a1c48, 0x1c4468], ground: 0xa8c0a8, clouds: 5, lift: 1.15, past: 2.5, haze: 0.6, aurora: true },
  plot: { earth: [0x6e5a48, 0x7c848a], path: "gravel" },
  globe: { land: 0x6f9a5a, sea: true },
};
