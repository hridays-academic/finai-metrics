// Phase 41, group D: the backwaters. Flat land, red earth and still green water:
// the town stands on one long bank, and behind it lie others, narrow, each with
// its row of leaning palms and a few red roofs. Houseboats under woven cane go
// by between them; left of your building a row of lift nets forty metres high,
// all poles and ropes, dip into the water and rise again, one after another.
import type { BufferGeometry } from "three";
import { layLand, Sheet, wild } from "../ground";
import { BLOCK_D, chance, LANE, type Tone, type TownPlan, type TownSize } from "../plan";
import { seaSheet } from "../water";
import { pose, track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { cutOff, insideOf, layIsle, squarish, type Ring } from "./shore";
import { sideOf, smooth } from "./upland";

const WASH = [0xffffff, 0xf6dca0, 0xf4c8a8, 0xffffff, 0xcfe4d8, 0xf0b890];
const SEA = -1.1;
const SPEC: Spec = {
  town: {
    size: { tileHouse: [11.6, 11.6], courtHouse: [13.4, 11], boatBarn: [9.6, 12.6], spiceShop: [10.2, 9.8], teaStall: [8.8, 7.6], jettyHouse: [9.8, 11.4], schoolHouse: [14, 10] },
    order: ["tileHouse", "spiceShop", "courtHouse", "jettyHouse", "teaStall", "boatBarn", "tileHouse", "schoolHouse"],
    walls: { tileHouse: WASH, courtHouse: WASH, boatBarn: [0xffffff], spiceShop: WASH, teaStall: [0xffffff], jettyHouse: [0xe8c89a, 0xb8d8c8, 0xe8b08a], schoolHouse: [0xf8dc90, 0xffffff] },
  },
  towers: ["oarTower", "leafSpire", "lampTower"],
  glass: [0xb8dcd0, 0xd8e8cc, 0xa8ccc0],
  flats: ["verandaFlats", "tierFlats"],
  walls: [0xffffff, 0xf6e4bc, 0xf4d4bc],
  hall: ["boatHall", 0xe8f0e0],
  trees: ["palmyra", "mango", "palmlow", "bananab", "palmyra"],
  hedge: ["ixora", 1.7, 0.85, "green"],
  small: ["jars", "coirheap", "swingbench"],
  behind: ["coirheap", "jars", "swingbench"],
  yard: [["swingbench", undefined, 0.2], ["jars", undefined, 0.1], ["canelamp"], ["coirheap", undefined, 0.6]],
  green: [["swingbench", undefined, 0.15], ["canelamp"]],
  side: [["canelamp"], ["coirheap", undefined, 1.4]],
  round: { palmyra: 0.9, palmlow: 0.9, mango: 2.2, bananab: 1.5, ixora: 0.9, canelamp: 0.6, swingbench: 1.5, coirheap: 1.1, jars: 0.8 },
  swap: { bed: "ixora", topiary: "bananab", bush: "ixora", lamp: "canelamp", roadlight: "canelamp", pole: "canelamp", bench: "swingbench", table: "swingbench", pump: "jars", fence: "canescreen", veg: "ixora" },
  bed: 0.72,
  floor: "square",
  path: "gravel",
  cars: 4,
  carsAs: { tram: "bus" },
};

/** How many rows of blocks stand behind yours: few, so the water is never far. */
const ROWS = [1, 1, 1, 1, 2, 3, 4, 5, 6];
const INLET = -2.02;
/** The bank the town stands on. */
function shelf(o: TownSize) {
  const front = Math.max(o.foot[3], o.door.z) + 15 + 7 + 11;
  const back = o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 12;
  const [cx, cz] = [o.door.x * 0.3, (front + back) / 2];
  const half = sideOf(o) - 8;
  const base = squarish(half, (front - back) / 2, 4);
  const rim = (a: number) => {
    const away = 1 - Math.exp(-((Math.abs(((a + Math.PI) % (2 * Math.PI)) - Math.PI) / 0.4) ** 2));
    // (Until it is a city, the water comes in close, to the left behind your building.)
    const inlet = o.type < 5 ? 1 - 0.6 * Math.exp(-((Math.atan2(Math.sin(a - INLET), Math.cos(a - INLET)) / 0.46) ** 4)) : 1;
    return base(a) * inlet + (Math.sin(a * 3 + 2.1) * 4.6 + Math.sin(a * 7 + 0.3) * 2.6 + Math.sin(a * 15) * 1) * (0.2 + 0.8 * away);
  };
  return { cx, cz, front, back, half, rim, inside: insideOf(cx, cz, rim) };
}
/** The narrow banks behind: middle, half as long, half as wide, how it is turned. */
function bunds(o: TownSize): [number, number, number, number, number][] {
  const { back, half } = shelf(o);
  const k = o.type < 5 ? 1 : 1.5;
  const w = half * 1.25 + 60;
  return [
    [30 * k, back - 66 * k, w * 0.5, 9.5, 0.05],
    [-w * 0.95, back - 104 * k, w * 0.5, 8, -0.1],
    [w * 0.9, back - 124 * k, w * 0.52, 9, 0.12],
    [-w * 0.1, back - 176 * k, w * 0.66, 8, -0.04],
    [-w * 1.3, back - 250 * k, w * 0.8, 10, 0.06],
    [w * 1.2, back - 270 * k, w * 0.9, 10, -0.05],
    [0, back - 380 * k, w * 1.5, 12, 0.02],
  ];
}
/** The far shore, all round behind: how far inland a point is (below 0: out on the water). */
const SIDE = 905;
const farZ = (o: TownSize) => Math.max(-985, shelf(o).back - (o.type < 5 ? 470 : 630));
const inland = (o: TownSize, x: number, z: number) => Math.max(farZ(o) - z, Math.abs(x) - SIDE) + wild(x / 110, z / 110, 8) * 74 + wild(x / 37, z / 37, 3) * 14;
/** Low land: a red bank, then ground that rises a little, so each row of palms shows over the one before it. */
const lie = (t: number) => (t < 0 ? SEA - 0.4 + t * 0.12 : SEA - 0.4 + 1.6 * smooth(0, 9, t) + 13 * smooth(20, 190, t));
const RINGS: Ring[] = [[-46, -0.02, "grass"], [-7, -0.02, "grass"], [-3.6, -0.03, "grass"], [-3.0, -0.05, "soil"], [-1.4, -0.12, "soil"], [-0.7, -0.45, "soil", 0x9a5236], [0.2, SEA - 0.1, "soil", 0x7c4630], [1.6, SEA - 0.9, "soil", 0x5a4a34], [6, -4.6, "soil", 0x2c3c2c]];

class Backwaters extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected side() {
    return shelf(this.o).half + 4;
  }
  protected back() {
    return shelf(this.o).back - 2;
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    return { a: -wide - 60, b: wide + 60, z: shelf(this.o).front, w: 260, bend: 0, path: this.o.door.x };
  }
  protected base() {}
  protected bridges() {}
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    const { inside } = shelf(this.o);
    return Math.min(inside(x0, z0), inside(x1, z0), inside(x0, z1), inside(x1, z1)) > -6 && inside((x0 + x1) / 2, (z0 + z1) / 2) > 12;
  }
  protected bank() {
    // Along the water: palms that lean out over it, swings, lanterns, coconuts in heaps.
    const { door } = this.o;
    const e = shelf(this.o).front;
    this.along(-150, 150, 6.6, (x, i) => {
      const q = e - 5 + chance(i, 5) * 0.6;
      const k = i % 7;
      if (k === 0) this.put(this.out.things, "swingbench", x, q, { ry: Math.PI });
      else if (k === 2 || k === 5) Math.abs(x - door.x) > 18 && this.put(this.out.green, k === 2 ? "palmyra" : "palmlow", x, q + 0.8, { ry: -Math.PI / 2 + (chance(i, 9) - 0.5) * 0.9, s: 0.9 + chance(i, 2) * 0.2 });
      else if (k === 3) this.put(this.out.things, "canelamp", x, q + 0.5);
      else if (k === 4) this.put(this.out.things, "coirheap", x, q, { ry: i });
      else this.put(this.out.green, "ixora", x, q, { ry: i, s: 0.95 });
    }, 6);
  }
  protected nearBank() {
    const { type, door } = this.o;
    const e = shelf(this.o).front;
    const near = this.cam[1] - 13;
    // Steps down to the water, beds of lotus, boats tied up.
    for (const x of type < 5 ? [-27, 41] : [-62, 30, 84]) this.put(this.out.things, "ghat", door.x + x, e - 1.4);
    for (let i = 0; i < 16; i++) {
      const x = door.x + (i % 2 ? 1 : -1) * (9 + chance(i, 21) * 80);
      const z = e + 4.4 + (i % 3) * 3.4 + chance(i, 22) * 2;
      if (z < near + 6 && ![-27, 41, -62, 30, 84].some((g) => Math.abs(x - door.x - g) < 8)) this.put(this.out.green, "lotusbed", x, z, { y: SEA + 0.03, ry: i * 1.3, s: 0.9 + chance(i, 23) * 0.4 });
    }
    for (let i = 0; i < 4; i++) {
      const [x, z] = [door.x + [-19.5, 33, 58, -49][i], e + 3.4 + (i % 2) * 1.2];
      this.out.movers.push({ kind: "canoeb", at: (t, m) => pose(m, x + Math.sin(t * 0.15 + i) * 0.12, SEA, z, 0.1 + i * 0.5 + Math.sin(t * 0.2 + i) * 0.04, Math.sin(t * 0.8 + i * 1.3) * 0.03) });
    }
    if (e + 12 < near) this.out.movers.push({ kind: "houseboat", at: (t, m) => pose(m, door.x - 44 + Math.sin(t * 0.1) * 0.3, SEA, e + 9, 0.06 + Math.sin(t * 0.13) * 0.015, Math.sin(t * 0.6) * 0.012) });
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    const L = shelf(o);
    cutOff(this.out, L.inside, 6, 10);
    this.out.boats = [];
    if (type < 5) {
      // In the inlet: a houseboat at rest, lotus along its shore, a slim boat.
      const r = L.rim(INLET);
      const at = (a: number, d: number): [number, number] => [L.cx + Math.sin(INLET + a) * (r + d), L.cz + Math.cos(INLET + a) * (r + d)];
      const [hx, hz] = at(0.06, 15);
      this.out.movers.push({ kind: "houseboat", at: (t, m) => pose(m, hx + Math.sin(t * 0.1) * 0.3, SEA, hz, 0.5 + Math.sin(t * 0.13) * 0.02, Math.sin(t * 0.6) * 0.012) });
      const [bx, bz] = at(-0.22, 7);
      this.out.movers.push({ kind: "canoeb", at: (t, m) => pose(m, bx, SEA, bz, 1.1 + Math.sin(t * 0.2) * 0.05, Math.sin(t * 0.8) * 0.03) });
      for (let i = 0; i < 12; i++) {
        const [x, z] = at((i - 5.5) * 0.085, 3.4 + (i % 3) * 3);
        if (Math.hypot(x - hx, z - hz) > 9.5 && Math.hypot(x - bx, z - bz) > 5.5) this.out.green.push({ kind: "lotusbed", x, z, y: SEA + 0.03, ry: i, s: 0.9 + chance(i, 51) * 0.4 });
      }
    }
    if (type < 4) this.out.ground = this.out.ground.filter((g) => g.tone !== "line").map((g) => (g.tone === "asphalt" ? { ...g, tone: "track" } : g));
    else {
      const [r0, r1] = this.out.road;
      for (const [a, b] of [[-this.out.wide, L.cx - L.half + 14], [L.cx + L.half - 14, this.out.wide]]) if (b > a) {
        this.patch(a, r0 - 1.6, b, r1 + 1.6, -4, "stone", 0xc88a6c, 4.02);
        this.patch(a, r0, b, r1, 0.04, "asphalt");
        for (const z of [r0 - 1.6, r1 + 1.2]) this.patch(a, z, b, z + 0.4, 0.02, "stone", 0xf4ead4, 0.5);
      }
    }
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    // The nets, in a row, each a little later than the one before it.
    const k = type < 3 ? 0.72 : type < 5 ? 0.86 : 1.25;
    const mz = L.back - (type < 5 ? 26 : 40);
    const mark = { x: mz * Math.tan((o.radius > 30 ? 17 : 28) * (Math.PI / 180) + 0.16), z: mz };
    const nets = lean ? 3 : 5;
    for (let i = 0; i < nets; i++) {
      const [x, z] = [mark.x + 13 * k - i * 25 * k, mark.z - 6 - i * 5 * k];
      this.put(B, "netfoot", x, z, { y: SEA, s: k });
      M.push({
        kind: "netarm",
        at: (t, m) => {
          const u = 0.5 - 0.5 * Math.cos(t * 0.22 + i * 1.15);
          pose(m, x, SEA + 14 * k, z, 0, 0.02 + 0.6 * u * u * (3 - 2 * u));
          for (let q = 0; q < 11; q++) if (q % 4 < 3) m.elements[q] *= k;
        },
      });
    }
    // Palms along every bank, a few red roofs among them.
    const free = (x: number, z: number, r: number) => ![...B, ...G].some((g) => Math.hypot(g.x - x, g.z - z) < (B.includes(g) ? r + 6 : r));
    bunds(o).forEach(([cx, cz, half, w, ry], b) => {
      const at = (u: number, v: number): [number, number] => [cx + Math.cos(ry) * u + Math.sin(ry) * v, cz - Math.sin(ry) * u + Math.cos(ry) * v];
      if (b < 4) for (let u = -half + 20; u < half - 14; u += 30 + chance(b, u) * 26) {
        const [x, z] = at(u, -0.6);
        this.put(B, ["tileHouse", "jettyHouse", "courtHouse"][Math.floor(chance(b, u, 3) * 3)], x, z, { y: -0.05, ry, tint: WASH[Math.floor(chance(b, u, 4) * 6)], s: 0.92 });
      }
      const step = (lean ? 13 : 5.6) + b * 1.1;
      for (let u = -half + 3, i = 0; u < half - 3; u += step * (0.7 + 0.6 * chance(b, i, 7)), i++) {
        const v = (i % 2 ? 1 : -1) * (w - 2.8 - chance(b, i, 8) * 1.4);
        const [x, z] = at(u, v);
        if (free(x, z, 2.4)) this.put(G, ["palmyra", "palmyra", "palmlow", b < 3 ? "mango" : "palmyra", "palmyra", "bananab"][Math.floor(chance(b, i, 9) * 6)], x, z, { y: -0.1, ry: ry + (v > 0 ? -Math.PI / 2 : Math.PI / 2) + (chance(b, i, 5) - 0.5), s: 0.95 + chance(b, i, 6) * 0.4 });
      }
    });
    // The far shore: palms along the water, and more of them behind on the rising ground.
    for (const [row, t] of (lean ? [16, 90] : [16, 58, 120]).entries()) {
      const s = 1.5 + row * 0.3;
      const line = (x: number, z: number, ry: number, dx: number, dz: number, i: number) => {
        for (let q = 0; q < 5; q++) { const off = t - inland(o, x, z); x += dx * off * 0.8; z += dz * off * 0.8; }
        if (Math.abs(x) > 1085 || z < -1090) return;
        this.put(G, "palmshore", x, z, { y: lie(inland(o, x, z)) - 0.2, ry: ry + (chance(i, row, 61) - 0.5) * 0.3 + (i % 2 ? Math.PI : 0), s: s * (0.88 + 0.3 * chance(i, row, 62)) });
      };
      const step = 27 * s;
      const z0 = farZ(o);
      for (let x = -SIDE - 60, i = 0; x < SIDE + 60; x += step, i++) line(x, z0 - t, 0, 0, -1, i);
      for (const q of [-1, 1]) for (let z = z0, i = 90; z < 330; z += step, i++) line(q * (SIDE + t), z, Math.PI / 2, q, 0, i);
    }
    // Round the town's own bank as well.
    const n = lean ? 26 : 64;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.6 * chance(i, 2)) / n) * Math.PI * 2;
      const r = L.rim(a) - 4.6 - chance(i, 8) * 2.5;
      const [x, z] = [L.cx + Math.sin(a) * r, L.cz + Math.cos(a) * r];
      if (Math.cos(a) > 0.1 || (z > this.out.road[0] - 3 && z < this.out.road[1] + 3) || !free(x, z, 3)) continue;
      this.put(G, ["palmyra", "palmlow", "mango", "palmyra", "bananab"][i % 5], x, z, { y: -0.05, ry: -a + Math.PI / 2 + (chance(i, 4) - 0.5), s: 0.9 + chance(i, 6) * 0.3 });
      if (i % 2) this.put(T, i % 4 === 1 ? "coirheap" : "jars", x + 2.4, z + 0.6, { ry: i });
    }
    // Houseboats between the banks, slim boats, kingfishers.
    const f = type < 5 ? 1 : 1.5;
    const ways: [number, number, number, number][] = [[-10, L.back - 33 * f, L.half * 0.62, 9 * f], [L.half * 0.5, L.back - 96 * f, L.half * 0.4 + 24, 8 * f], [-20, L.back - 142 * f, L.half * 0.6 + 40, 9 * f]];
    ways.slice(0, lean ? 2 : 3).forEach(([cx, cz, rx, rz], i) => {
      // (The first stays to the right of the nets.)
      if (i === 0) [cx, rx] = [(mark.x + 40 * k + L.half) / 2, Math.max(16, (L.half - mark.x - 40 * k) / 2 - 8)];
      const way = track(Array.from({ length: 28 }, (_, q) => { const a = (q / 28) * Math.PI * 2; return [cx + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * rx, SEA, cz - Math.sin(a) * rz] as [number, number, number]; }), true);
      for (let q = 0; q < 2; q++) M.push({
        kind: q ? "canoeb" : "houseboat",
        at: (t, m) => {
          const d = t * 1.5 + q * way.long * 0.5 + i * 30;
          const [x, y, z] = way.at(d - 4);
          const [x2, , z2] = way.at(d + 4);
          pose(m, (x + x2) / 2, y, (z + z2) / 2, Math.atan2(-(z2 - z), x2 - x), Math.sin(t * 0.6 + i) * 0.01);
        },
      });
    });
    for (let i = 0; i < (lean ? 2 : 6); i++) {
      const [cx, cz, r, h] = [o.door.x - 40 + i * 19, L.front - 4 - i * 11, 14 + (i % 3) * 6, 5 + (i % 3) * 2.4];
      const w = i % 2 ? 0.3 : -0.26;
      M.push({ kind: "halcyon", at: (t, m) => { const a = t * w + i * 2; pose(m, cx + Math.cos(a) * r, h + Math.sin(t * 0.9 + i) * 0.8, cz - Math.sin(a) * r * 0.6, a + (w > 0 ? Math.PI / 2 : -Math.PI / 2), w > 0 ? -0.3 : 0.3); } });
    }
  }
  /** The square: a great mango with a seat round it, a tea stall, the boatbuilder's. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "gravel");
    this.put(this.out.build, "boatBarn", w * 0.28, -d + 7.2, { ry: 0 });
    this.put(this.out.build, "teaStall", w * 0.76, -d + 5.4);
    this.put(this.out.green, "mango", w * 0.55, -d * 0.4, { s: 1.35 });
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * Math.PI * 2 + 0.3;
      this.put(this.out.things, q % 2 ? "swingbench" : "jars", w * 0.55 + Math.sin(a) * 5.4, -d * 0.4 + Math.cos(a) * 4.4, { ry: a });
    }
    for (const [x, z] of [[0.08, -0.14], [0.92, -0.14], [0.94, -0.6]]) this.put(this.out.things, "canelamp", w * x, d * z);
    this.put(this.out.green, "bananab", w * 0.1, -5.4);
    this.put(this.out.green, "palmlow", w * 0.93, -7.4, { ry: 1 });
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.24 + q * 0.05), 0, Z - 4.5 - (q % 2) * 1.6], face: Math.PI + (q - 1) * 0.7, wave: q === 1 });
  }
}

/** A narrow bank: rings round a line, grass on top, red earth down into the water. */
function bund(s: Sheet, cx: number, cz: number, half: number, w: number, ry: number) {
  const R: [number, number, Tone, number?][] = [[0, 0.0, "grass"], [w - 1.6, -0.02, "grass"], [w - 0.9, -0.12, "soil"], [w - 0.4, -0.5, "soil", 0x9a5236], [w + 0.2, SEA - 0.1, "soil", 0x7c4630], [w + 1.5, SEA - 1, "soil", 0x5a4a34], [w + 6, -4.6, "soil", 0x2c3c2c]];
  const P: [number, number, number][] = [];
  const m = Math.ceil(half / 5);
  for (let i = 0; i <= m; i++) P.push([-half + (i / m) * half * 2, 0, 1]);
  for (let i = 1; i < 9; i++) P.push([half, Math.sin((i / 9) * Math.PI), Math.cos((i / 9) * Math.PI)]);
  for (let i = 0; i <= m; i++) P.push([half - (i / m) * half * 2, 0, -1]);
  for (let i = 1; i < 9; i++) P.push([-half, -Math.sin((i / 9) * Math.PI), -Math.cos((i / 9) * Math.PI)]);
  const at = (k: number, i: number) => {
    const [u, nx, nz] = P[i % P.length];
    const r = R[k][0] + (k ? 1.3 * Math.sin(u / 9 + cx) + 0.8 * Math.sin(u / 4.1) : 0);
    const [a, b] = [u + nx * r, nz * r];
    return [cx + Math.cos(ry) * a + Math.sin(ry) * b, R[k][1], cz - Math.sin(ry) * a + Math.cos(ry) * b];
  };
  for (let k = 1; k < R.length; k++) for (let i = 0; i < P.length; i++) s.quad(at(k, i), at(k, i + 1), at(k - 1, i + 1), at(k - 1, i), R[k][2], R[k][3], k < 3);
}

export const place: Place = {
  id: "backwaters",
  base: "/models/places/backwaters",
  folk: { own: ["boatpoler", "lotusseller", "netfisher"], town: ["saree", "kurta", "tee"] },
  movers: ["houseboat", "canoeb", "halcyon", "netarm"],
  stirs: ["palmyra"],
  ground: {
    grass: [9, 0x74b244, 0.95],
    lawn: [9, 0x6cac3e, 0.95],
    meadow: [9, 0x88bc50, 0.95],
    gravel: [23, 0xcc7e58, 0.95],
    soil: [23, 0xb8623e, 0.95],
    track: [23, 0xc8744c, 0.95],
    square: [21, 0xe4bc98, 0.85],
    paving: [7, 0xe2a888, 0.82],
    asphalt: [6, 0x76706c, 0.9],
    stone: [2, 0xe0b496, 0.8],
    kerb: [29, 0xf4ead4, 0.75],
  },
  plan: Backwaters,
  wet: { open: true, swell: [0.02, 0.012], body: [0.03, 0.2, 0.12], shore: [0.09, 0.3, 0.15], calm: 0.016, foam: 0.1, murk: 1.0, deep: 4 },
  stands: ["ghat", "netfoot", "lotusbed"],
  floats: { houseboat: [16.6, 3.9, 0.2], canoeb: [6.4, 1.1, 0] },
  lights: { netfoot: [5.4, 4.6, 0.6, 4], houseboat: [6.35, 2.75, 0, 2.4] },
  glows: ["canelamp", "teaStall", "houseboat", "netfoot"],
  smoke: { teaStall: [[-1.6, 1.9, 1.4, 0.4]] },
  water(_p, o) {
    const s = new Sheet();
    const L = shelf(o);
    layIsle(s, L.cx, L.cz, L.rim, RINGS, 140);
    for (const b of bunds(o)) bund(s, ...b);
    for (let x = -1200; x < 1200; x += 300) for (let z = -1500; z < 600; z += 300) s.quad([x, -4.7, z + 300], [x + 300, -4.7, z + 300], [x + 300, -4.7, z], [x, -4.7, z], "soil", 0x24341f);
    return { banks: s.build() as BufferGeometry, water: seaSheet(-1150, 1150, -1500, 520), level: SEA };
  },
  land(_p, o) {
    const step = o.lean ? 26 : 13;
    const n = Math.ceil(2280 / step);
    const x0 = (-n * step) / 2;
    const z0 = farZ(o) - 190;
    return layLand(x0, z0, -x0, z0 + Math.ceil((360 - z0) / step) * step, step, (x, z) => lie(inland(o, x, z)), (x, z) => {
      const t = inland(o, x, z);
      return t < -16 ? null : t < 7 ? ["soil"] : ["grass", [0x5f9a3c, 0x6ca844, 0x7cb44a][Math.floor((wild(x / 60, z / 60, 2) + 0.5) * 2.99)]];
    });
  },
  far() {},
  farHaze: 0.3,
  sky: { day: [0x3492d4, 0x86cbe8, 0xf4efd4], dusk: [0x50408e, 0xf08a5c, 0xffd478], night: [0x07122c, 0x142c4e, 0x2e4c64], ground: 0xb4cc90, clouds: 5, lift: 0.4, past: 2.4, haze: 0.55 },
  plot: { earth: [0xb8623e, 0x8a4a34], path: "gravel" },
  globe: { land: 0x74a84c, sea: true },
};
