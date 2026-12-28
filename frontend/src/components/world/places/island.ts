// Phase 41, group A: the tropical island. The land ends on every side: a white
// beach in front of your building, a lagoon you can see the bottom of all
// round, huts on posts out over it, and the island's great hall on a round of
// coral. Beyond the lagoon the sea turns deep blue. Sand tracks, no cars, until
// it grows into an island city: terraces, a curved hotel, towers of cane.
import { BufferGeometry, Matrix4 } from "three";
import type { Kit } from "../kit";
import { S } from "../kit";
import { PAT } from "../mesher";
import { SOFT, Sheet } from "../ground";
import { BLOCK_D, chance, LANE, Plan, stroll, type Gear, type Homes, type TownPlan, type TownSize } from "../plan";
import { seaSheet } from "../water";
import type { Piece } from "../city";
import { pose } from "./moves";
import type { Place } from "./place";
import { cutOff, insideOf, layIsle, squarish } from "./shore";

const PAINT = [0x7fd0c4, 0xf7b7a2, 0xf6dd8c, 0xfaf4e4, 0x9cc8ec, 0xf29a8a, 0xb9e0a8, 0xf4c85a];
const WARM = [0xfaf2e2, 0xf6dcc0, 0xf3c9b4, 0xe6efe0];
const SAILS = [0xf6f1e6, 0xf0633c, 0xf4b73a, 0x1fa6a0, 0xe8577a, 0x2f7fd0];
const GLASS = [0x8fd0d0, 0xa8dcd4, 0x86b8d8];
const TOWN: Homes = {
  size: { roundHut: [11, 10.8], stiltLodge: [9.4, 12.8], paintHouse: [10.6, 12], boardShop: [11.4, 8.8], canoeHall: [10.2, 17.2], coralHouse: [11.8, 12.2], caneHouse: [9.6, 12], lookout: [6.6, 8], nutBarn: [13.6, 9.8] },
  order: ["paintHouse", "roundHut", "coralHouse", "boardShop", "stiltLodge", "caneHouse", "lookout", "nutBarn", "canoeHall"],
  walls: {
    roundHut: [0xfaf4e4, 0xf7c9a8, 0x9fd8d0], stiltLodge: [0xe6c48c, 0xd9b078], paintHouse: [0x5fc4ba, 0xf7a58f, 0xf4cf68, 0x8fc0ea], boardShop: [0xf6f1e6, 0xf4cf68], canoeHall: [0xffffff], coralHouse: [0xf7a58f, 0x8fd0c8, 0xf6dd8c],
    caneHouse: [0xe6c48c, 0xdcb880], lookout: [0xf0633c, 0x5fc4ba, 0xf4cf68], nutBarn: [0x8fc0ea, 0xf29a8a],
  },
  aside: { nutBarn: 1.8, boardShop: -0.5 },
};
const TOWERS: Record<string, string> = { "-3,2": "caneTower", "3,2": "shellTower", "4,4": "leafTower", "-5,3": "shellTower", "6,3": "caneTower", "-7,3": "leafTower", "2,5": "caneTower", "-4,5": "leafTower", "7,5": "shellTower", "-2,4": "shellTower" };
/** The lagoon's level. */
const SEA = -1.0;
const ROWS = [1, 1, 1, 2, 2, 3, 4, 5, 6];
const HALF = [76, 80, 88, 104, 120, 205, 235, 300, 360];

/** The island: its middle and how far the shore is, each way. */
function isle(o: TownSize) {
  const front = Math.max(o.foot[3], o.door.z) + 15 + 7 + 11;
  const back = o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 20;
  const [cx, cz] = [(o.foot[2] - 8) / 2 + o.door.x * 0.3, (front + back) / 2];
  const base = squarish(HALF[o.type], (front - back) / 2, 3.2);
  // (Bays and points: more of them where the shore is far from your door.)
  const rim = (a: number) => {
    const away = 1 - Math.exp(-(((Math.abs(((a + Math.PI) % (2 * Math.PI)) - Math.PI) / 0.35) ** 2)));
    return base(a) + (Math.sin(a * 3 + 1.1) * 5 + Math.sin(a * 7 + 0.4) * 3.2 + Math.sin(a * 13 + 2) * 1.6) * (0.25 + 0.75 * away);
  };
  return { cx, cz, front, back, rim, inside: insideOf(cx, cz, rim) };
}
/** The hall's own round of coral, out in the lagoon to the left behind your building. */
function hallAt(o: TownSize) {
  const i = isle(o);
  const az = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + (o.radius > 20 ? 0.24 : 0.2);
  const d = -(i.back - 34) / Math.cos(az);
  return { x: -Math.sin(az) * d - (o.type >= 5 ? 10 : 0), z: i.back - 34 };
}

class Island extends Plan {
  protected instead(n: number): Partial<Piece> {
    return n % 2 ? { kind: "terraceFlats", tint: WARM[n % 4], s: 1 } : { kind: "breezeFlats", tint: PAINT[n % 8], s: 1 };
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    return { a: -wide - 60, b: wide + 60, z: isle(this.o).front, w: 260, bend: 0, path: this.o.door.x };
  }
  protected base() {} // (the island's own shape is laid with its water, below)
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    const { inside } = isle(this.o);
    return Math.min(inside(x0, z0), inside(x1, z0), inside(x0, z1), inside(x1, z1)) > -6 && inside((x0 + x1) / 2, (z0 + z1) / 2) > 12;
  }
  protected afar() {}
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    if (this.o.type >= 5) return super.mainRoad(a, b, z0, z1, px0, px1);
    // A track of trodden sand, torches along it.
    this.patch(a, z0 + 0.6, b, z1 - 0.6, 0.04, "track");
    for (const [from, to, step] of [[px1 + 4, 120, 13], [px0 - 4, -120, -13]]) for (let x = from; step > 0 ? x < to : x > to; x += step) this.put(this.out.things, "torch", x, z0 - 0.62);
  }
  protected bank() {
    // The beach along the front: shades and chairs, boards, hammocks, heaps of nuts, boats drawn up.
    const { type, door } = this.o;
    const e = isle(this.o).front;
    const T = this.out.things;
    const kinds = ["sunshade", "hammocks", "nuts", "sunshade", "boardrack", "torch"];
    for (let x = -150, i = 0; x < 150; x += 7.5, i++) {
      if (Math.abs(x - door.x) < 6 || (type < 5 && Math.abs(x - this.cam[0]) < 9)) continue;
      const k = kinds[(i * 5) % 6];
      this.put(T, k, x, e - 5.6 + chance(i, 3) * 1.4, { ry: k === "sunshade" ? (chance(i, 5) - 0.5) * 0.7 : (chance(i, 5) - 0.5) * 0.5 });
      if (i % 3 === 0) this.put(this.out.green, "dunegrass", x + 3.4, e - 7.4, { s: 0.8 + chance(i, 7) * 0.5, ry: i });
    }
  }
  protected nearBank() {
    const { type, door, lean } = this.o;
    const e = isle(this.o).front;
    const T = this.out.things;
    const cam = this.cam[1];
    // Boardwalks out from the beach, boats at them.
    const at = type < 5 ? [-46, 34] : [-88, -46, 58, 100];
    const long = Math.min(4, Math.max(1, Math.floor((cam - e - 14) / 8)));
    at.forEach((x, i) => {
      const n = Math.max(1, Math.min(long, 2 + (i % 2)));
      for (let k = 0; k < n; k++) this.put(T, "jettyi", door.x + x, e + 1 + k * 8, { y: 0.02 });
      for (let k = 0; k < n; k++) this.moor(door.x + x + (k % 2 ? 2.4 : -4.2), e + 5 + k * 7.4, Math.PI / 2, i * 3 + k);
    });
    for (let i = 0; i < (lean ? 2 : 5); i++) this.moor(door.x + [-27, 21, 62, -70, 88][i], e + 5 + (i % 3) * 5, 0.4 + i * 1.1, i + 5);
  }
  private moor(x: number, z: number, ry: number, i: number) {
    this.out.movers.push({ kind: "proa", tint: SAILS[Math.abs(i * 5 + 1) % 6], at: (t, m) => pose(m, x + Math.sin(t * 0.17 + i) * 0.14, SEA, z, ry + Math.sin(t * 0.23 + i * 2) * 0.05, Math.sin(t * 0.9 + i * 1.3) * 0.035, Math.sin(t * 0.7 + i) * 0.012) });
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    const L = isle(o);
    cutOff(this.out, L.inside, 7, 11);
    if (type < 5) this.out.ground = this.out.ground.filter((g) => g.tone !== "line").map((g) => (g.tone === "asphalt" ? { ...g, tone: "track" } : g));
    else {
      // The road goes on across the lagoon, on a causeway of coral, to the next island.
      const [r0, r1] = this.out.road;
      for (const [a, b] of [[-this.out.wide, L.cx - HALF[type] + 14], [L.cx + HALF[type] - 14, this.out.wide]]) if (b > a) {
        this.patch(a, r0 - 1.6, b, r1 + 1.6, -4, "stone", 0xe9dfc8, 4.02);
        this.patch(a, r0, b, r1, 0.04, "asphalt");
        this.patch(a, r0 - 1.6, b, r0 - 1.2, 0.02, "stone", 0xf4ecd8, 0.5);
        this.patch(a, r1 + 1.2, b, r1 + 1.6, 0.02, "stone", 0xf4ecd8, 0.5);
      }
    }
    // The hall, and the boardwalk to it; huts on posts to both sides of the way.
    const h = hallAt(o);
    const T = this.out.things;
    this.put(this.out.build, "shellHall", h.x, h.z - (type < 5 ? 16 : 22), { y: -0.3, ry: 0.25 });
    let z = L.back + 12;
    while (L.inside(h.x, z) > 4) z -= 1;
    const end = h.z - (type < 5 ? 16 : 22) + 14.6;
    for (let q = z - 3; q > end + 1; q -= 8) this.put(T, "jettyi", h.x, q, { y: 0.02 });
    // A curve of huts along the lagoon, each at the end of its own little walk.
    const arc = type < 5 ? 5 : 8;
    for (let i = 0; i < arc; i++) {
      const x = h.x + (i < 2 ? -22 - i * 15 : 23 + (i - 2) * 15);
      const zz = L.back - 15 - Math.sin(i * 1.3) * 4 - (i > 3 ? 3 : 0);
      let s = zz + 9;
      while (L.inside(x, s) < 2 && s < zz + 60) s += 1;
      if (s >= zz + 60) continue; // (no shore behind it)
      for (let q = zz + 8.4; q < s + 1; q += 8) this.put(T, "jettyi", x, q, { y: 0.02 });
      this.put(this.out.build, "waterHut", x, zz, { y: 0.02, ry: Math.PI + (chance(i, 4) - 0.5) * 0.3, tint: [0xe6c48c, 0xd9b078, 0xf0dcb0][i % 3] });
    }
    // Palms all along the shore, leaning out over the sand.
    const n = lean ? 34 : 84;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.6 * chance(i, 2)) / n) * Math.PI * 2;
      const r = L.rim(a) - 6 - chance(i, 8) * 5;
      const [x, zz] = [L.cx + Math.sin(a) * r, L.cz + Math.cos(a) * r];
      if (Math.cos(a) > 0.2 && Math.abs(x - o.door.x) < (type < 5 ? 34 : 60)) continue; // (nothing between you and your building)
      if (zz > this.out.road[0] - 1.5 && zz < this.out.road[1] + 1.5) continue;
      if (T.some((t) => t.kind === "jettyi" && Math.abs(t.x - x) < 2.4 && Math.abs(t.z - zz) < 6) || this.out.build.some((b) => Math.hypot(b.x - x, b.z - zz) < 7.6)) continue;
      const out = Math.atan2(-Math.cos(a), Math.sin(a)); // (the way its trunk leans: out to sea)
      this.put(this.out.green, i % 5 === 3 ? "cocolow" : "coco", x, zz, { y: -0.05, ry: out + (chance(i, 9) - 0.5) * 1.1, s: 0.82 + chance(i, 6) * 0.4 });
      if (i % 3 === 0 && type < 7 && Math.abs(zz - this.out.road[0] - 3.5) > 6) this.put(this.out.green, "dunegrass", x + 1.6, zz + 0.8, { s: 0.8, ry: i });
    }
    // Small sandbanks with a few palms, out where the lagoon ends.
    for (const [dx, dz, k] of BANKS) {
      const [x, zz] = [L.cx + dx * (1 + HALF[type] / 260), L.back + dz * (1 + type * 0.05)];
      for (let i = 0; i < k; i++) this.put(this.out.green, i % 3 ? "coco" : "cocolow", x + Math.cos(i * 2.4) * 5.5, zz + Math.sin(i * 2.4) * 3.4, { y: -0.35, ry: i * 2.1, s: 0.9 + (i % 3) * 0.15 });
    }
    // Sails crossing the lagoon, and turtles under the clear water.
    for (let i = 0; i < (lean ? 2 : 4); i++) {
      const [cx, cz, rx, rz] = i % 2 ? [L.cx + 40, L.back - 74, 70, 16] : [L.cx - 60, L.back - 96, 90, 20];
      const w = (i % 2 ? -1 : 1) * 0.045;
      this.out.movers.push({
        kind: "proa", tint: SAILS[(i * 2 + 1) % 6],
        at: (t, m) => {
          const a = t * w + i * 1.7;
          pose(m, cx + Math.cos(a) * rx, SEA, cz + Math.sin(a) * rz, Math.atan2(-Math.cos(a) * rz * w, -Math.sin(a) * rx * w), Math.sin(t * 0.8 + i) * 0.05 - 0.06, Math.sin(t * 0.6 + i) * 0.015);
        },
      });
    }
    const e = L.front;
    for (let i = 0; i < (lean ? 2 : 5); i++) {
      const [cx, cz, r] = [o.door.x + [-14, 12, -34, 40, 4][i], e + 9 + (i % 3) * 3.4, 4 + (i % 3) * 1.6];
      const w = (i % 2 ? 1 : -1) * (0.11 + 0.02 * i);
      const body = (t: number, m: Matrix4) => {
        const a = t * w + i * 2;
        pose(m, cx + Math.cos(a) * r, SEA - 0.42 + Math.sin(t * 0.3 + i) * 0.06, cz + Math.sin(a) * r * 0.7, Math.atan2(-Math.cos(a) * 0.7 * w, -Math.sin(a) * w), Math.sin(t * 0.7 + i) * 0.08);
      };
      this.out.movers.push({ kind: "turtle", at: body });
      for (const side of [1, -1]) this.out.movers.push({
        kind: "turtlefin",
        at: (t, m) => {
          body(t, m);
          m.multiply(TURN.makeTranslation(0.5, 0, side * 0.42));
          if (side < 0) m.multiply(TURN.makeScale(1, 1, -1));
          m.multiply(TURN.makeRotationX(Math.sin(t * 1.5 + i) * 0.5));
        },
      });
    }
    if (type > 0) for (let i = 0; i < (lean ? 2 : 4); i++) this.out.walks.push(stroll(o.door.x - 58, o.door.x - 12, e - 3.3, e - 2.4, i, lean ? 2 : 4, 1.0));
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    // Flowering bushes, not clipped hedges.
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / 2.3));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.green, "hibiscus", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: i * 2.1 + x0, s: 0.62 * s * (0.85 + 0.3 * chance(i, x0)) });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    const mine = this.at[0] === 0 && this.at[1] === 0;
    if (!this.clear(x, z)) return;
    const k = Math.abs(i) % 5;
    this.put(this.out.green, mine ? (k === 1 ? "banana" : "cocolow") : k === 0 ? "banana" : k === 3 ? "cocolow" : "coco", x, z, { s: s * (0.9 + 0.2 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  protected gear() {
    return {
      yard: [["hammocks", undefined, 0.2], ["boardrack", undefined, 0.1], ["nuts", undefined, 0.6], ["torch"]] as Gear[],
      green: [["sunshade", undefined, 0.15], ["hammocks", undefined, 0.1]] as Gear[],
      side: [["torch"], ["boardrack", undefined, 1.4]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    this.patch(0, -d, w, 0, 0.02, type >= 5 && this.far < 5 ? "square" : "sand");
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(B, tower, w * 0.38, -d / 2, { tint: GLASS[v % 3], s: type === 5 ? 0.62 : type < 8 ? 0.8 : 1 }); // (a young city's are no taller than yours)
      for (let q = 0; q < 6; q++) this.tree(w * 0.74 + (q % 2) * 5.4, -3 - q * 4, 0.9, q + v);
      return true;
    }
    if (type >= 5 && j === 2 && i === -1) {
      this.put(B, "lagoonHotel", w * 0.5, -d * 0.62, { tint: GLASS[0] });
      return true;
    }
    if ((type >= 5 && this.far > 1.5 && r < 0.72) || (type >= 3 && this.far > 1.2 && r > 0.6)) {
      for (let q = 0; q < 2; q++) {
        const t = (v + q) % 2;
        this.put(B, t ? "terraceFlats" : "breezeFlats", w * (0.25 + q * 0.5), -7.6, { tint: t ? WARM[(v + q) % 4] : PAINT[(v + q * 3) % 8], s: 0.96 });
      }
      for (let q = 0; q < 5; q++) this.tree(3 + q * ((w - 6) / 4), -d + 4 + (q % 2) * 3, 0.85, q + v);
      return true;
    }
    if (j === 0 && i === -1) {
      this.beachGreen(w, d);
      return true;
    }
    this.lane(0.6, w - 0.6, j === 0 ? -3 : -1.4, v);
    // Gardens behind: palms, bananas, a hammock between them.
    if (d > 22) for (let q = 0; q < 6; q++) {
      const x = 2.5 + (q * (w - 5)) / 5 + (chance(q, v) - 0.5) * 2;
      const z = -d + 3 + chance(q, v, 2) * 4;
      if (q % 3 === 1) this.put(this.out.things, ["hammocks", "nuts", "boardrack"][(q + v) % 3], x, z, { ry: q });
      else this.tree(x, z, 0.8 + chance(q, v, 4) * 0.35, q + v);
    }
    return true;
  }
  private lane(x0: number, x1: number, z: number, n: number) {
    this.street(TOWN, x0, x1, z, 0, n, 1.4).forEach((h, q, all) => {
      this.patch(h.x - 0.8, z, h.x + 0.8, 0, 0.035, "gravel");
      if (q === all.length - 1) return;
      const k = Math.floor(chance(n, q, 87) * 4);
      if (k === 0) this.tree(h.edge, z - 1.5, 0.72, 2);
      else if (k === 1) this.put(this.out.green, "hibiscus", h.edge, z - 0.8, { s: 0.75, ry: q });
      else if (k === 2) this.put(this.out.things, "nuts", h.edge, z - 0.8, { ry: q, s: 0.7 });
    });
  }
  /** The green by the beach: palms in a ring, hammocks between them, stalls under shades. */
  private beachGreen(w: number, d: number) {
    const [cx, cz] = [w * 0.5, -d * 0.5];
    this.patch(1.5, -d + 1.5, w - 1.5, -2, 0.035, "lawn");
    for (let q = 0; q < 9; q++) {
      const a = (q / 9) * Math.PI * 2 + 0.3;
      this.tree(cx + Math.cos(a) * w * 0.38, cz + Math.sin(a) * d * 0.36, 1, q % 3 ? 2 : 3);
      if (q % 3 === 0) this.put(this.out.things, "hammocks", cx + Math.cos(a + 0.35) * w * 0.33, cz + Math.sin(a + 0.35) * d * 0.3, { ry: a });
    }
    for (let q = 0; q < 4; q++) this.put(this.out.things, "stall", 6 + q * ((w - 12) / 3), -5.2, { tint: SAILS[(q * 2 + 1) % 6] });
    for (let q = 0; q < 4; q++) this.out.still.push({ at: [this.at[0] + 6.5 + q * ((w - 12) / 3), 0, this.at[1] - 1.8 - (q % 2) * 0.6], face: Math.PI + (q % 3 - 1) * 0.5, wave: q === 2 });
    this.put(this.out.things, "torch", cx, cz);
  }
  protected yard(x: number, z: number, n: number, i: number) {
    this.patch(x - 2.3, z - 2.1, x + 2.3, z + 2.1, 0.05, "lawn");
    if (n < 0.5) this.tree(x, z, 0.75 + n * 0.4, i);
    else if (n < 0.75) this.put(this.out.green, "hibiscus", x, z, { ry: i });
    else if (n < 0.85) this.put(this.out.things, "hammocks", x, z, { ry: i % 2 ? 0.2 : 1.4 });
  }
  protected keep() {
    return {
      ...TOWN, size: { ...TOWN.size, canoeHall: [12, 19] as [number, number], stall: [3.8, 3.2] as [number, number] },
      round: { coco: 0.9, cocolow: 2.2, banana: 1.8, hibiscus: 1, hammocks: 2, nuts: 1.2, boardrack: 1.6, dunegrass: 1, sunshade: 1.8 }, under: ["coco"],
    };
  }
  protected traffic() {
    if (this.o.type < 5) return void (this.out.drive = []); // (people walk here)
    super.traffic();
    for (const d of this.out.drive) if (d.kind === "tram" || d.kind === "lorry") d.kind = "bus";
    else if (d.kind === "saloon") d.kind = "jeep";
    this.out.ground = this.out.ground.filter((g) => g.c !== 0x9aa0a6);
  }
}
const TURN = new Matrix4();
/** Sandbanks: how far to the side, how far behind the back shore, how many palms. */
const BANKS: [number, number, number][] = [[-150, -128, 4], [38, -150, 5], [176, -96, 3]];

export const place: Place = {
  id: "island",
  base: "/models/places/island",
  folk: { own: ["beachshirt", "paddler", "sundress"], town: ["tee", "saree", "denim", "kurta"] },
  movers: ["proa", "turtle", "turtlefin"],
  stirs: ["coco", "cocolow", "banana", "dunegrass"],
  ground: {
    grass: [9, 0x8cc05a, 0.95],
    lawn: [9, 0x84bc50, 0.95],
    meadow: [9, 0x9cc862, 0.95],
    sand: [33, 0xf3e4bc, 0.95, SOFT.sand],
    track: [33, 0xe6d09c, 0.95, SOFT.sandTrack],
    gravel: [33, 0xecdcae, 0.95, SOFT.sandPath],
    soil: [23, 0x8a6242, 0.95],
    square: [21, 0xf0e4c8, 0.85],
    paving: [7, 0xf0e6cf, 0.8],
    asphalt: [6, 0x7d7f80, 0.9],
    stone: [2, 0xf4ecd8, 0.8],
  },
  plan: Island,
  wet: { open: true, body: [0.01, 0.2, 0.42], shore: [0.04, 0.8, 0.78], calm: 0.05, swell: [0.2, 0.03], foam: 0.8, murk: 0.42, deep: 7 },
  stands: ["jettyi", "waterHut", "shellHall"],
  floats: { proa: [6.4, 0.9, 0] },
  lights: { shellHall: [0, 5, 0, 9], waterHut: [0, 1.6, 3, 2.4] },
  glows: ["torch", "shellHall", "waterHut"],
  water(_p, o) {
    const s = new Sheet();
    const L = isle(o);
    layIsle(s, L.cx, L.cz, L.rim, [[-46, -0.02, "grass"], [-17, -0.02, "grass"], [-12, -0.03, "sand", 0xeadcae], [-6, -0.12, "sand"], [-2, -0.7, "sand"], [0, SEA, "sand", 0xe2cf9c], [5, SEA - 0.55, "sand", 0xe9dcb4], [18, SEA - 1.2, "sand", 0xe6dcb8], [48, SEA - 1.9, "sand", 0xdcd8b4], [76, SEA - 2.4, "sand", 0xc4d0b0], [92, SEA - 4.6, "sand", 0x8fb0a0], [130, SEA - 8, "sand", 0x4f7a80]], 150);
    // Sandbanks.
    for (const [dx, dz] of BANKS) {
      const [x, z] = [L.cx + dx * (1 + HALF[o.type] / 260), L.back + dz * (1 + o.type * 0.05)];
      layIsle(s, x, z, (a) => 11 + Math.sin(a * 2 + dx) * 2.4 + Math.sin(a * 5) * 1, [[-7, -0.3, "sand"], [-3, -0.5, "sand"], [0, SEA, "sand", 0xe2cf9c], [6, SEA - 0.7, "sand", 0xe9dcb4], [18, SEA - 1.9, "sand", 0xdcd8b4], [30, SEA - 5, "sand", 0x8fb0a0]], 36);
    }
    const y = SEA - 8.05;
    for (let x = -1200; x < 1200; x += 300) for (let z = -1500; z < 600; z += 300) s.quad([x, y, z + 300], [x + 300, y, z + 300], [x + 300, y, z], [x, y, z], "sand", 0x3f6a78);
    // (The sea lies under the whole island: only where the land dips below it does it show.)
    return { banks: s.build() as BufferGeometry, water: seaSheet(-1150, 1150, -1500, 520), level: SEA, shelter: [L.back - 130, L.back - 70] };
  },
  farHaze: 0.72,
  far(k: Kit) {
    // Two low green islands and a few sails: the rest is sea and sky.
    for (const [x, z, r, h, seed] of [[-380, -820, 120, 20, 1], [430, -900, 160, 26, 4]]) {
      const n = 36;
      const R = [1.0, 0.92, 0.72, 0.4, 0.08];
      const at = (q: number, i: number): [number, number, number] => {
        const a = ((i % n) / n) * Math.PI * 2;
        const out = 1 + 0.15 * Math.sin(a * 2 + seed) + 0.08 * Math.sin(a * 5 + seed);
        return [x + Math.cos(a) * r * R[q] * out, [-1.4, 1, h * 0.5, h * 0.85, h][q] * (q === 2 ? 0.85 + 0.2 * Math.sin(a * 2 + seed) : 1), z + Math.sin(a) * r * 0.4 * R[q] * out];
      };
      for (let q = 1; q < R.length; q++) for (let i = 0; i < n; i++) k.m.use({ c: q === 1 ? 0xf0e2ba : [0x5fa060, 0x6cae66, 0x559458][(i * 7 + q) % 3], r: 0.95, p: PAT.none }).quad(at(q - 1, i + 1), at(q - 1, i), at(q, i), at(q, i + 1));
    }
    for (const [x, z] of [[-90, -470], [70, -560], [230, -430]]) {
      k.box(x - 4, -1, z, 8, 1.2, 2.4, S.white, { bev: 0 });
      k.m.use({ c: 0xfaf6ea, r: 0.9, p: PAT.none }).cyl(x, 0.6, z + 1, 2.6, 9, 4, 0.05);
    }
  },
  sky: { day: [0x0f7ae0, 0x4fbcf4, 0xb4ecf8], dusk: [0x3a2f8c, 0xf0607a, 0xffb04a], ground: 0xb8d8b0, clouds: 6 },
  plot: { earth: [0xd9bc84, 0xb8a88c], path: "gravel", sea: true },
  globe: { land: 0x8fc060, sea: true },
};
