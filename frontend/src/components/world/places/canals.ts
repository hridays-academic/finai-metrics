// Phase 41, group A: the canal city. It stands in a lagoon: one sheet of still
// jade-green water lies under all of it and shows wherever the ground is cut.
// Canals run where other towns have back streets, with small stepped bridges
// over them; no cars, only boats. Tall narrow houses in rose and apricot, their
// arched windows in white stone. Behind, across an open reach, a bridge that is
// itself a street of shops joins two islands; past them, over more open water,
// the far shore: the same city further away, house by house (phase 44).
import type { BufferGeometry } from "three";
import { Sheet, SOFT } from "../ground";
import { BLOCK_D, BLOCK_W, chance, LANE, ROAD, stroll, type Gear, type Homes, type TownPlan, type TownSize } from "../plan";
import { seaSheet } from "../water";
import { lap, pose } from "./moves";
import type { Place } from "./place";
import { backOf, sideOf, Upland } from "./upland";

const WALLS = [0xf4b48c, 0xf0a4a0, 0xf6dcae, 0xe88a78, 0xf4e6cc, 0xf2c078, 0xdca0a8];
const TOWN: Homes = {
  size: { palace: [11.6, 9.6], tallHouse: [6.6, 8.6], deckHouse: [9, 8.8], cafeHouse: [10.8, 9], boatShed: [14.2, 11], gardenHouse: [11.6, 11], glassShop: [9.6, 9.2], clockHouse: [9.8, 9], hoistHouse: [9.2, 10] },
  order: ["palace", "tallHouse", "cafeHouse", "deckHouse", "clockHouse", "tallHouse", "glassShop", "gardenHouse", "hoistHouse", "boatShed"],
  walls: {
    palace: [0xf4b48c, 0xf0a4a0, 0xf6dcae], tallHouse: WALLS, deckHouse: [0xf0a4a0, 0xf4b48c, 0xf2c078], cafeHouse: [0xf6dcae, 0xf4b48c, 0xf4e6cc], boatShed: [0xb8866a, 0xa87a5c], gardenHouse: [0xf4e6cc, 0xf6dcae], glassShop: [0xf4e6cc, 0xb8d8cc], clockHouse: [0xf2c078, 0xf4b48c], hoistHouse: [0xf0a4a0, 0xf6dcae],
  },
  aside: { boatShed: 0 },
};
const TOWERS: Record<string, string> = { "-3,2": "vaseTower", "4,2": "archTower", "3,4": "oarTower", "-5,4": "archTower", "6,4": "vaseTower", "-2,5": "oarTower", "-7,3": "archTower", "8,3": "oarTower", "2,6": "vaseTower", "-4,7": "oarTower" };
const GLASS = [0x9fd8cc, 0xb4e0dc, 0xa4cce0];
const CLOTH = [0xd8432f, 0x2f8f7f, 0xf0b040, 0xf4ead6, 0x3a6fb0, 0xe8879a];
/** The lagoon's level, and its floor. */
const WET = -0.75;
const BED = -2.7;
const COPE = 0xf4ece0;

/** While the city is young your quarter is one island, and the open lagoon lies right behind your building. */
const shore = (o: TownSize) => (o.type < 3 ? o.foot[1] - 10.4 : o.type < 5 ? o.foot[1] - 9.5 - LANE - 2 - BLOCK_D - 2 : backOf(o));

/** How far it reaches to each side: at first only as far as its houses do. */
const wideOf = (o: TownSize) => [78, 80, 84][o.type] ?? sideOf(o);
type Cut = { x0: number; x1: number; z0: number; z1: number };
type Cutted = TownPlan & { cuts?: Cut[]; isles?: Cut[] };
const grand = (o: TownSize) => {
  const m1 = Math.max(o.foot[3], o.door.z) + 15 + ROAD;
  return o.type >= 5 ? { z: m1 + 6, w: 42 } : { z: m1 + 3.4, w: o.type >= 3 ? 20 : 17 };
};
/** The two islands behind the town, and the bridge between them. */
function isles(o: TownSize) {
  const big = o.type >= 5;
  const a = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + (big ? 0.2 : 0.22);
  const z1 = shore(o) - (big ? 30 : 25);
  const deep = big ? 46 : 34;
  const mid = z1 - 9;
  const x = mid * Math.tan(a) - (big ? 6 : 0);
  const half = 17;
  const far = Math.min(wideOf(o) + 60, 360);
  return { x, mid, left: { x0: -far - 20, x1: x - half, z0: z1 - deep, z1 }, right: { x0: x + half, x1: far, z0: z1 - deep, z1 } };
}

/** The far shore: islands side by side with canals running in between, each with its own front line. */
function shores(o: TownSize) {
  const z = isles(o).left.z0 - (o.type >= 5 ? 96 : 62);
  const end = Math.min(wideOf(o) + 150, 430);
  const out: Cut[] = [];
  for (let x = -end, i = 0; x < end - 20; i++) {
    const w = 46 + chance(i, 21) * 44;
    const z1 = z + (chance(i, 22) - 0.5) * 22;
    out.push({ x0: x, x1: Math.min(end, x + w), z0: z1 - 52, z1 });
    x += w + 9 + chance(i, 23) * 9;
  }
  return out;
}

class Canals extends Upland {
  protected get swap() {
    return HERE;
  }
  protected back() {
    return shore(this.o);
  }
  protected side() {
    return wideOf(this.o);
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    const { z, w } = grand(this.o);
    return { a: -wide, b: wide, z, w, bend: 0, path: this.o.door.x };
  }
  protected base() {
    const s = wideOf(this.o) + 6;
    const { z, w } = this.out.water;
    this.patch(-s, this.back(), s, z, 0, "square");
    this.patch(-760, z + w, 760, z + w + 260, 0, "square");
  }
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    // The quay along the grand canal: pale slabs, a darker line, rose lamps.
    const s = wideOf(this.o) + 6;
    this.patch(Math.max(a, -s), z0 - 2.6, Math.min(b, s), this.out.water.z, 0.03, "paving");
    for (const z of [z0 - 2.6, z1 + 1.2]) this.patch(Math.max(a, -s), z, Math.min(b, s), z + 0.35, 0.045, "stone");
    const e = this.out.water.z - 1.1;
    for (const [from, to, step] of [[px1 - 2, s - 4, 15], [px0 + 2, -s + 4, -15]]) for (let x = from; step > 0 ? x < to : x > to; x += step) {
      this.put(this.out.things, "pinklamp", x, e);
      if (Math.abs(x) < 90) this.out.lamps.push({ x, y: 3.9, z: e });
    }
  }
  protected crossStreets(nx: number, colX: (i: number) => number, rowZ: (j: number) => number, m0: number, px0: number, px1: number) {
    const { type } = this.o;
    const back = this.back();
    const reach = [1.3, 1.4, 1.6, 2, 3, 5, 6, 8, 10][type];
    const cuts = this.cuts();
    const way = (a: number, b: number) => this.patch(a, back, b, m0 - 2.6, 0.03, "paving");
    way(px1, px1 + LANE + 2);
    way(px0 - LANE - 2, px0);
    // Every other street between the blocks is a canal too, and runs out under the quay into the grand canal.
    for (let i = 1; i < Math.min(nx, reach + 1); i++) for (const [a, k] of [[colX(i) + BLOCK_W, i], [colX(-i) - ROAD, i + 1]]) {
      if (Math.abs(a) > wideOf(this.o) - 10) continue;
      if (k % 2) cuts.push({ x0: a + 0.6, x1: a + ROAD - 0.6, z0: back - 1, z1: m0 - 3.2 });
      else way(a, a + ROAD);
    }
    // (The canals across, cut now that both kinds are known: bridges where a way meets one.)
    const ways: number[] = [px1 + LANE / 2 + 1, px0 - LANE / 2 - 1];
    for (let i = 1; i < Math.min(nx, reach + 1); i++) for (const [a, k] of [[colX(i) + BLOCK_W, i], [colX(-i) - ROAD, i + 1]]) if (!(k % 2)) ways.push(a + ROAD / 2);
    this.ways = ways;
    void rowZ;
  }
  declare private ways: number[];
  private cuts() {
    const o = this.out as Cutted;
    return (o.cuts ??= []);
  }
  protected backStreet(_a: number, _b: number, z: number, j: number) {
    const s = wideOf(this.o) + 7;
    if (z < this.back()) return;
    // (The town grows round its canals: the first is there from the start.)
    void j;
    this.cuts().push({ x0: -s, x1: s, z0: z - 0.1, z1: z + LANE + 0.3 });
  }
  protected bank() {
    // Along the quay's edge: striped poles in the water, boats at them, tables, flowers, a white rail here and there.
    const { door, type } = this.o;
    const { z, w } = this.out.water;
    const T = this.out.things;
    const s = Math.min(wideOf(this.o), 150);
    for (let x = -s, i = 0; x < s; x += 6.4, i++) {
      if (Math.abs(x - door.x) < 5) continue;
      const k = i % 6;
      const e = z - 1.2;
      if (k === 1) this.put(T, "flowertub", x, e);
      else if (k === 2) this.put(T, "walllow", x, z - 0.45);
      else if (k === 4) this.put(T, "cafetable", x, e - 1.4, { tint: CLOTH[(i * 5) % 6], ry: i });
      else if (k === 5) this.put(T, "orange", x, e);
      if (k === 0 || k === 3) {
        for (let q = 0; q < 3; q++) this.put(T, "stripepole", x + q * 2.7 - 2.7, z + 0.9, { y: WET, tint: CLOTH[(i + q) % 2 ? 4 : 0] });
        if (Math.abs(x) < 120) this.moor("slimboat", x + 0.6, z + 1.9, 0.02, i);
        if (Math.abs(x) < 70) this.moor("slimboat", x - 0.2, z + 3.7, -0.03, i + 3);
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = door.x + [-17, 16, -31][i];
      this.out.still.push({ at: [x, 0, z - 2.4], face: i === 1 ? 0.3 : Math.PI * 0.8, wave: i === 1 });
    }
    void w;
    void type;
  }
  private moor(kind: string, x: number, z: number, ry: number, i: number) {
    this.out.movers.push({ kind, tint: CLOTH[(i * 5 + 1) % 6], at: (t, m) => pose(m, x + Math.sin(t * 0.21 + i) * 0.08, WET, z + Math.sin(t * 0.17 + i * 2) * 0.05, ry, Math.sin(t * 0.9 + i * 1.3) * 0.03, Math.sin(t * 0.7 + i) * 0.01) });
  }
  protected nearBank() {
    // The quay on this side: low, open, and nothing in your way.
    const { door, type, lean } = this.o;
    const { z, w } = this.out.water;
    const f = z + w;
    const T = this.out.things;
    this.patch(-760, f, 760, f + 6, 0.03, "paving");
    for (let i = 0; i < (type >= 5 ? 16 : 12); i++) {
      const x = door.x + (i - (type >= 5 ? 7.5 : 5.5)) * (type >= 5 ? 14 : 8.6) + 3;
      const k = i % 4;
      if (Math.hypot(x - this.cam[0], f + 1.4 - this.cam[1]) < 9) continue;
      if (k === 0) this.put(T, "flowertub", x, f + 1.3);
      else if (k === 1) this.put(T, "walllow", x, f + 0.45);
      else if (k === 2) for (let q = 0; q < 3; q++) this.put(T, "stripepole", x + q * 2.7 - 2.7, f - 0.9, { y: WET, tint: CLOTH[q % 2 ? 4 : 0] });
      else this.put(T, "orange", x, f + 2.4, { s: 0.8 });
    }
    // Boats on the grand canal: slim ones rowed, one with fruit, and the water bus.
    const s = Math.min(wideOf(this.o) - 8, 170);
    const n = lean ? 3 : type >= 5 ? 7 : 5;
    const [near, far] = type >= 5 ? [z + 9, f - 8] : [z + 6.2, f - 4.2];
    for (let i = 0; i < n; i++) {
      const L = 4 * s + Math.PI * (far - near);
      const at = (t: number, m: import("three").Matrix4) => {
        lap(m, t * 1.15 + (i / n) * L, s, near, far, t * 0.4 + i, 0.5, WET - 0.01, door.x);
      };
      const kind = i % 4 === 3 ? "cargoboat" : "slimboat";
      this.out.movers.push({ kind, tint: CLOTH[(i * 2 + 1) % 6], at });
      if (kind === "slimboat") this.out.movers.push({ kind: "slimrower", at });
    }
    if (type >= 3) {
      const m0 = (near + far) / 2;
      const r = (far - near) * 0.2;
      this.out.movers.push({ kind: "waterbus", at: (t, m) => lap(m, t * 2.6 + 40, s + 20, m0 - r, m0 + r, t * 0.4, 0.4, WET, door.x) });
    }
  }
  protected bridges() {}
  protected behind() {
    const o = this.o;
    const back = shore(o);
    const side = wideOf(o) + 6;
    // Nothing of the town's past its own walls.
    this.trim();
    this.out.ground = this.out.ground.map((g) => (g.z1 > back && g.z0 < back && g.z1 < this.out.water.z ? { ...g, z0: back } : g)).filter((g) => g.z1 > back);
    const cuts = this.cuts().map((c) => ({ ...c, z0: Math.max(c.z0, back - 1) }));
    (this.out as Cutted).cuts = cuts;
    for (const c of cuts) this.carve(c.x0, c.z0, c.x1, c.z1);
    // White edges to every canal, and bridges where a way crosses one.
    const across = cuts.filter((c) => c.x1 - c.x0 > c.z1 - c.z0);
    const along = cuts.filter((c) => c.x1 - c.x0 <= c.z1 - c.z0);
    const T = this.out.things;
    for (const c of across) {
      for (const x of this.ways) if (Math.abs(x) < side - 8) this.put(T, "stepbridge", x, (c.z0 + c.z1) / 2, { y: 0.02 });
      gaps(-side, side, along.map((q) => [q.x0, q.x1])).forEach(([a, b]) => {
        this.patch(a, c.z0 - 0.34, b, c.z0, 0.02, "stone", COPE, 0.1);
        this.patch(a, c.z1, b, c.z1 + 0.34, 0.02, "stone", COPE, 0.1);
      });
    }
    for (const c of along) gaps(back, c.z1, across.map((q) => [q.z0, q.z1])).forEach(([a, b]) => {
      this.patch(c.x0 - 0.34, a, c.x0, b, 0.02, "stone", COPE, 0.1);
      this.patch(c.x1, a, c.x1 + 0.34, b, 0.02, "stone", COPE, 0.1);
    });
    // Boats moored along the canals, some with their poles.
    let k = 0;
    const most = o.lean ? 6 : 16;
    for (const c of across) for (let x = -Math.min(side - 12, 90); x < Math.min(side - 12, 90) && k < most; x += 13 + chance(k, 3) * 9) {
      if (along.some((q) => x > q.x0 - 5 && x < q.x1 + 5) || this.ways.some((w) => Math.abs(w - x) < 6)) continue;
      this.moor(k % 3 === 2 ? "cargoboat" : "slimboat", x, c.z0 + 1.1, 0, k++);
      this.put(T, "stripepole", x - 4.4, c.z0 + 0.5, { y: WET, tint: CLOTH[k % 2 ? 0 : 4] });
    }
    // The two islands, their houses and trees, and the bridge of shops.
    const I = isles(o);
    (this.out as Cutted).isles = [I.left, I.right];
    const B = this.out.build;
    for (const q of [I.left, I.right]) {
      this.patch(q.x0, q.z0, q.x1, q.z1, 0, "square");
      this.patch(q.x0, q.z1 - 0.4, q.x1, q.z1, 0.02, "stone", COPE, 0.1);
      this.patch(q === I.left ? q.x1 - 0.4 : q.x0, q.z0, q === I.left ? q.x1 : q.x0 + 0.4, q.z1 - 0.4, 0.02, "stone", COPE, 0.1);
      const out = q === I.left ? -1 : 1;
      let x = (out < 0 ? q.x1 : q.x0) + out * 14;
      const order = ["palace", "clockHouse", "tallHouse", "deckHouse", "hoistHouse", "tallHouse", "glassShop", "palace", "deckHouse"];
      for (let i = 0; Math.abs(x) < Math.max(Math.abs(q.x0), Math.abs(q.x1)) - 8 && i < (o.lean ? 9 : o.type >= 7 ? 34 : 44); i++) {
        const kind = order[(i * 2 + (out > 0 ? 3 : 0)) % 9];
        const w = TOWN.size[kind][0];
        x += out * (w / 2);
        if (i % 4 === 3) {
          this.put(this.out.green, "cypress", x, q.z1 - 7, { ry: i, s: 1.1 });
          this.put(this.out.green, "cypress", x + out * 3, q.z1 - 9, { ry: i + 1, s: 0.9 });
          x += out * 5;
        } else {
          this.put(B, kind, x, q.z1 - 8.4, { tint: TOWN.walls[kind][i % TOWN.walls[kind].length] });
          if (o.type >= 3 && i % 3 === 0) this.put(B, "arcadeFlats", x, q.z1 - 24, { tint: WALLS[i % 7] });
          x += out * (w / 2 + 0.6);
        }
      }
      for (let i = 0; i < 5; i++) this.put(this.out.green, "cypress", (out < 0 ? q.x1 : q.x0) + out * (3 + (i % 3) * 2.6), q.z1 - 20 - i * 2.8, { ry: i, s: 0.9 + chance(i, 5) * 0.3 });
      for (let i = 0; i < 4; i++) this.put(T, i % 2 ? "orange" : "pinklamp", (out < 0 ? q.x1 : q.x0) + out * (6.4 + i * 2.6), q.z1 - 1.6);
    }
    this.put(B, "shopBridge", I.x, I.mid, { y: 0.02 });
    this.farShore();
    // Slim boats crossing the open water behind the town.
    for (let i = 0; i < (o.lean ? 1 : 3); i++) {
      const s = Math.min(side - 20, 120);
      const [za, zb] = [I.left.z1 + 5, back - 5];
      this.out.movers.push({ kind: i % 2 ? "cargoboat" : "slimboat", tint: CLOTH[i + 2], at: (t, m) => lap(m, t * 1.2 + i * 1.3 * s, s, za, zb, t * 0.4 + i, 0.5, WET - 0.01) });
    }
    void stroll;
  }
  /** Houses of every kind close along the water, uneven, taller ones and a dome or a tower behind; stairs, poles and boats before them. */
  private farShore() {
    const o = this.o;
    const [B, T, G] = [this.out.build, this.out.things, this.out.green];
    const all = shores(o);
    (this.out as Cutted).isles!.push(...all);
    const front = ["palace", "tallHouse", "clockHouse", "deckHouse", "cafeHouse", "tallHouse", "hoistHouse", "gardenHouse", "glassShop", "palace", "boatShed"];
    const boats = o.lean ? 3 : 9;
    all.forEach((q, i) => {
      this.patch(q.x0, q.z0, q.x1, q.z1, 0, "square");
      this.patch(q.x0, q.z1 - 0.5, q.x1, q.z1, 0.02, "stone", COPE, 0.1);
      const mid = Math.abs(q.x0 + q.x1) / 2;
      let n = i * 3;
      for (let x = q.x0 + 1.5; ; n++) {
        const kind = front[n % front.length];
        const s = 1 + chance(n, 24) * 0.34;
        const w = TOWN.size[kind][0] * s;
        if (x + w > q.x1 - 1) break;
        const deep = 6.4 * s + chance(n, 25) * 4;
        if (chance(n, 26) < 0.1) this.put(G, "cypress", x + 2, q.z1 - deep, { ry: n, s: 1.3 });
        else this.put(B, kind, x + w / 2, q.z1 - deep, { s, tint: TOWN.walls[kind][n % TOWN.walls[kind].length] });
        x += (chance(n, 26) < 0.1 ? 4 : w) + (chance(n, 27) < 0.2 ? 2.4 : 0.3);
      }
      // Behind them, higher: long houses, and on some islands a dome or a bell tower.
      if (o.lean) return;
      const row = q.z1 - 26;
      if (i % 4 === 1 && q.x1 - q.x0 > 44) this.put(B, "operaHall", (q.x0 + q.x1) / 2, row - 6, { s: 1.15, tint: 0xf6dcae });
      else for (let x = q.x0 + 9; x < q.x1 - 8; x += 17 + chance(x, i) * 9) {
        const k = Math.floor(chance(x, i, 28) * 5);
        const kind = ["clockHouse", "arcadeFlats", "palace", "tallHouse", "arcadeFlats"][k];
        this.put(B, kind, x, row - chance(x, i, 29) * 5, { s: [1.75, 1.05, 1.5, 1.8, 1.2][k], tint: WALLS[Math.floor(chance(x, i, 30) * 7)] });
      }
      if (mid < 240) for (let k = 0; k < 2; k++) {
        const x = q.x0 + 8 + chance(i, k, 31) * (q.x1 - q.x0 - 16);
        for (const d of [-2.4, 0, 2.4]) this.put(T, "stripepole", x + d, q.z1 + 1, { y: WET, tint: CLOTH[(i + k) % 2 ? 4 : 0] });
        if (i * 2 + k < boats + 4) this.moor(k ? "cargoboat" : "slimboat", x + 0.8, q.z1 + 2.3, 0.02, i + k);
      }
    });
    // Two or three boats out on the reach between.
    const z = all[0].z1 + 30;
    const s = Math.min(wideOf(o), 150);
    for (let i = 0; i < (o.lean ? 1 : 3); i++) this.out.movers.push({ kind: i === 1 ? "waterbus" : "cargoboat", tint: CLOTH[(i * 2 + 1) % 6], at: (t, m) => lap(m, t * 1.6 + i * 1.4 * s, s, z - 12, z + 8, t * 0.4 + i, 0.5, WET - 0.01) });
    // Once you stand high enough to see over it all: boats on their way across the lagoon beyond, each drawing its line on the water.
    if (o.type < 5 || o.lean) return;
    this.lagoon(all[0].z0);
    const out = all[0].z0 - 26;
    for (let i = 0; i < 6; i++) {
      const [r, near] = [110 + (i % 3) * 46, out - i * 27];
      this.out.movers.push({ kind: i % 3 === 1 ? "waterbus" : "cargoboat", tint: CLOTH[(i * 2) % 6], at: (t, m) => lap(m, t * (2.2 + (i % 2)) + i * 1.7 * r, r, near - 22, near, t * 0.35 + i, 0.5, WET - 0.01, (i % 2 ? 70 : -70)) });
    }
  }

  /** Small islands out in the lagoon, each a village with its bell tower: the last thing before the sky is roofs and trees, not bare water (phase 46). */
  private lagoon(from: number) {
    const [B, G] = [this.out.build, this.out.green];
    for (let i = 0; i < 11; i++) {
      const [x, z] = [(i - 5) * 92 + (chance(i, 61) - 0.5) * 50, from - 215 - (i % 3) * 92 - chance(i, 62) * 30];
      const half = 17 + chance(i, 63) * 17;
      const q = { x0: x - half, x1: x + half, z0: z - 24, z1: z };
      (this.out as Cutted).isles!.push(q);
      this.patch(q.x0, q.z0, q.x1, q.z1, 0, i % 3 ? "square" : "grass");
      this.patch(q.x0, q.z1 - 0.7, q.x1, q.z1, 0.02, "stone", COPE, 0.1);
      const tall = i % 2 ? 0 : 1;
      let n = i * 5;
      for (let at = q.x0 + 1; ; n++) {
        const kind = n % 5 === 2 + tall ? "clockHouse" : ["tallHouse", "gardenHouse", "palace", "cafeHouse"][n % 4];
        const s = kind === "clockHouse" ? 2.1 : 1.35;
        const w = TOWN.size[kind][0] * s;
        if (at + w > q.x1 - 5) break;
        this.put(B, kind, at + w / 2, z - 9 * s, { s, tint: TOWN.walls[kind][n % TOWN.walls[kind].length] });
        at += w + (chance(n, 64) < 0.4 ? 4 : 0.6);
      }
      for (let k = 0; k < 5; k++) this.put(G, "cypress", k < 3 ? q.x1 - 1.5 - k * 1.5 : q.x0 + 1.5 + (k - 3) * 2, z - 14 - k * 2, { s: 1.7 + chance(i, k, 65) * 0.7, ry: k });
    }
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number) {
    // Troughs of flowers, with gaps to walk through.
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / 3.4));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.things, "flowertub", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2 });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    if (!this.clear(x, z)) return;
    this.put(this.out.green, Math.abs(i) % 3 ? "cypress" : "orange", x, z, { s: s * (0.85 + 0.25 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  protected gear() {
    return {
      yard: [["cafetable", CLOTH[0], 0.2], ["wellhead"], ["cafetable", CLOTH[1], 0.9], ["orange"]] as Gear[],
      green: [["cafetable", CLOTH[2], 0.15], ["flowertub"]] as Gear[],
      side: [["orange"], ["flowertub", undefined, 1.57]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    const T = this.out.things;
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(B, tower, w * 0.4, -d / 2, { s: type === 5 ? 0.62 : type < 8 ? 0.8 : 1, tint: tower === "archTower" ? WALLS[v % 7] : GLASS[v % 3] });
      for (let q = 0; q < 4; q++) this.tree(w * 0.8, -4 - q * 6, 0.9, q);
      return true;
    }
    if (i === -1 && j === 0) {
      this.square(w, d);
      return true;
    }
    if (type >= 4 && i === -1 && j === 1) {
      this.put(B, "operaHall", w * 0.5, -d * 0.52, { tint: 0xf6dcae });
      return true;
    }
    if ((type >= 5 && this.far > 1.5 && r < 0.72) || (type >= 3 && this.far > 1.2 && r > 0.6)) {
      for (let q = 0; q < 2; q++) this.put(B, (v + q) % 2 ? "arcadeFlats" : "bowFlats", w * (0.26 + q * 0.49), -7.6, { tint: (v + q) % 2 ? WALLS[(v + q * 3) % 7] : GLASS[(v + q) % 3], s: 0.94 });
      for (let q = 0; q < 5; q++) this.tree(4 + q * ((w - 8) / 4), -d + 4, 0.8, q + v);
      return true;
    }
    this.street(TOWN, 0.4, w - 0.4, j === 0 ? -2.6 : -2.2, 0, v, 0.5).forEach((h, q, all) => {
      if (q < all.length - 1 && chance(v, q, 87) < 0.3) this.put(T, "flowertub", h.edge, -1.2);
    });
    // Courts behind: a well, oranges, cypresses against the water.
    if (d > 22) for (let q = 0; q < 6; q++) {
      const x = 3 + (q * (w - 6)) / 5 + (chance(q, v) - 0.5) * 2;
      const z = -d + 3.4 + chance(q, v, 2) * 4;
      const k = (q + v) % 6;
      if (k < 3) this.tree(x, z, 0.9, k);
      else this.put(T, ["wellhead", "cafetable", "flowertub"][k - 3], x, z, { tint: CLOTH[(q + v) % 6] });
    }
    return true;
  }
  /** The square: a well in the middle, tables under parasols, oranges round it, a market by the water. */
  private square(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "paving");
    for (let q = 0; q < 4; q++) this.patch(4 + q * ((w - 8) / 4), -d + 3, 4 + q * ((w - 8) / 4) + 0.4, -3, 0.05, "stone");
    this.put(this.out.things, "wellhead", w * 0.5, -d * 0.45);
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * Math.PI * 2 + 0.4;
      this.put(this.out.things, q % 2 ? "cafetable" : "orange", w * 0.5 + Math.cos(a) * w * 0.34, -d * 0.45 + Math.sin(a) * d * 0.28, { tint: CLOTH[q % 6], ry: a });
    }
    for (let q = 0; q < 4; q++) this.put(this.out.things, "stall", 6 + q * ((w - 12) / 3), -4.6, { tint: CLOTH[(q * 2 + 1) % 6] });
    for (let q = 0; q < 4; q++) this.out.still.push({ at: [X + 6.5 + q * ((w - 12) / 3), 0, Z - 1.6 - (q % 2) * 0.6], face: Math.PI + ((q % 3) - 1) * 0.5, wave: q === 2 });
    for (let q = 0; q < 3; q++) this.put(this.out.build, ["tallHouse", "palace", "tallHouse"][q], w * [0.16, 0.5, 0.84][q], -d + 5.4, { tint: WALLS[q * 2] });
  }
  protected yard(x: number, z: number, n: number, i: number) {
    if (n < 0.45) this.tree(x, z, 0.8, i);
    else if (n < 0.7) this.put(this.out.things, "flowertub", x, z, { ry: i % 2 ? 0 : 1.57 });
    else if (n < 0.8) this.put(this.out.things, "cafetable", x, z, { tint: CLOTH[i % 6] });
  }
  protected keep() {
    return { ...TOWN, size: { ...TOWN.size, stall: [3.8, 3.2] as [number, number] }, round: { cypress: 1, orange: 0.9, cafetable: 1.5, wellhead: 1.5, flowertub: 1.0, pinklamp: 0.5 } };
  }
  protected traffic() {
    this.out.drive = [];
    this.out.parked = [];
  }
}
/** What is left of a line between a and b once some stretches are taken out. */
function gaps(a: number, b: number, out: number[][]) {
  const left: [number, number][] = [];
  let at = a;
  for (const [x0, x1] of out.filter((q) => q[1] > a && q[0] < b).sort((p, q) => p[0] - q[0])) {
    if (x0 > at) left.push([at, x0]);
    at = Math.max(at, x1);
  }
  if (b > at) left.push([at, b]);
  return left;
}
/** The town's things, as they are here (null: not at all). */
const HERE: Record<string, string | null> = { bed: "flowertub", veg: "orange", topiary: "orange", bush: "orange", lamp: "pinklamp", roadlight: "pinklamp", pole: "pinklamp", table: "cafetable", pump: "wellhead", fence: "walllow" };

export const place: Place = {
  id: "canals",
  base: "/models/places/canals",
  folk: { own: ["boatman", "fruitseller", "painter"], town: ["tee", "denim", "saree", "kurta"] },
  movers: ["slimboat", "slimrower", "cargoboat", "waterbus"],
  ground: {
    grass: [21, 0xd6b698, 0.85],
    lawn: [21, 0xdcbfa2, 0.85],
    meadow: [21, 0xdccbb4, 0.85],
    gravel: [7, 0xe6d8c4, 0.8],
    soil: [21, 0xcdb89c, 0.85],
    square: [21, 0xd6b698, 0.85],
    paving: [7, 0xece0cc, 0.75, SOFT.tiles],
    asphalt: [7, 0xdccfbc, 0.8],
    stone: [2, 0xf4ece0, 0.75],
    kerb: [2, 0xf4ece0, 0.75],
    sand: [23, 0x8a9070, 0.95],
  },
  plan: Canals,
  wet: { open: true, body: [0.01, 0.25, 0.2], shore: [0.08, 0.54, 0.4], calm: 0.035, swell: [0.05, 0.02], foam: 0.12, murk: 1.2, deep: 2, banks: 0.9 },
  stands: ["stripepole", "shopBridge"],
  floats: { slimboat: [7.4, 1.4, 0.35], cargoboat: [6.4, 1.9, 0.3], waterbus: [12.6, 3, 0.6] },
  lights: { shopBridge: [0, 5, 6.6, 8] },
  glows: ["pinklamp", "shopBridge"],
  water(p, o) {
    const s = new Sheet();
    const { cuts = [], isles: I = [] } = p as Cutted;
    const back = shore(o);
    const side = wideOf(o) + 6;
    const { z, w } = p.water;
    // A wall down to the floor: pale stone, then green where the water has been.
    const wall = (ax: number, az: number, bx: number, bz: number) => {
      for (const [y0, y1, c] of [[-0.42, 0, 0xe6d8c2], [BED, -0.42, 0x6f8468]]) s.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], "stone", c, false);
    };
    const across = cuts.filter((c) => c.x1 - c.x0 > c.z1 - c.z0);
    const along = cuts.filter((c) => c.x1 - c.x0 <= c.z1 - c.z0);
    const xs = along.map((c) => [c.x0, c.x1]);
    const zs = across.map((c) => [c.z0, c.z1]);
    for (const c of across) for (const [a, b] of gaps(-side, side, xs)) {
      wall(a, c.z0, b, c.z0);
      wall(b, c.z1, a, c.z1);
    }
    for (const c of along) {
      for (const [a, b] of gaps(back, c.z1, zs)) {
        wall(c.x0, b, c.x0, a);
        wall(c.x1, a, c.x1, b);
      }
      // (It goes on under the quay, through a dark arch, and comes out in the grand canal.)
      wall(c.x1, c.z1, c.x0, c.z1);
      for (const [zz, out] of [[c.z1 - 0.03, -1], [z + 0.03, 1]]) {
        const m = (c.x0 + c.x1) / 2;
        for (let i = 0; i < 8; i++) {
          const [a, b] = [i, i + 1].map((q) => (q / 8) * Math.PI);
          const [xa, xb] = [m - Math.cos(a) * 2.2, m - Math.cos(b) * 2.2];
          const [ya, yb] = [-1 + Math.sin(a) * 0.86, -1 + Math.sin(b) * 0.86];
          if (out > 0) s.quad([xa, BED, zz], [xb, BED, zz], [xb, yb, zz], [xa, ya, zz], "stone", 0x1c2622, false);
          else s.quad([xb, BED, zz], [xa, BED, zz], [xa, ya, zz], [xb, yb, zz], "stone", 0x1c2622, false);
        }
      }
    }
    // The town's own edges, the far quay, the islands.
    for (let x = -side; x < side - 1; x += side / 4) wall(x, z, x + side / 4, z);
    for (const [a, b] of gaps(-side, side, xs)) wall(b, back, a, back);
    for (const [a, b] of gaps(back, z, zs)) {
      wall(-side, a, -side, b);
      wall(side, b, side, a);
    }
    for (let x = -760; x < 760; x += 95) wall(x + 95, z + w, x, z + w);
    for (const q of I) {
      wall(q.x0, q.z1, q.x1, q.z1);
      wall(q.x1, q.z0, q.x0, q.z0);
      wall(q.x0, q.z0, q.x0, q.z1);
      wall(q.x1, q.z1, q.x1, q.z0);
    }
    for (let x = -1200; x < 1200; x += 200) for (let q = -1500; q < 400; q += 190) s.quad([x, BED, q + 190], [x + 200, BED, q + 190], [x + 200, BED, q], [x, BED, q], "sand", 0x4f7060);
    return { banks: s.build() as BufferGeometry, water: seaSheet(-1150, 1150, -1500, Math.ceil(z + w + 1)), level: WET, shelter: [back - 200, back - 80] };
  },
  farHaze: 0.3,
  far() {},
  sky: { day: [0x2a8ae4, 0x78c6f2, 0xd8eef2], dusk: [0x43388c, 0xf07a7a, 0xffc07a], ground: 0xc8d4c0, clouds: 6 },
  plot: { earth: [0xdac6ac, 0xc9b498], path: "paving", sea: true },
  globe: { land: 0xf0b48c, sea: true },
};
