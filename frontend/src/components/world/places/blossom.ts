// Phase 41, group A: the blossom town. Cherry trees in full flower along a
// stream with an arched red bridge, dark roofs that turn up at the corners,
// paper windows, cloth fish in the wind. Behind it one enormous old tree with a
// tea platform built round its trunk. Then the country, in three layers (phase
// 46): flooded fields, farmhouses and a stream with a lantern path over it;
// woods of pink, white and fresh green, one behind another; and a closed line of
// trees against the sky. No hills. Petals drift through the air.
import { Color } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { layRiver, wild } from "../ground";
import { chance, type Gear, type Homes } from "../plan";
import { brook, lane, woods, type Ring } from "./country";
import { lap, pose } from "./moves";
import type { Place } from "./place";
import { joined } from "../water";
import { backOf, layUpland, markOf, outside, sideOf, smooth, streamOf, Upland } from "./upland";
import type { TownSize } from "../plan";

const PLASTER = [0xfaf4e8, 0xf3e6d0, 0xf6ece0, 0xe9e0d2];
const TOWN: Homes = {
  size: { teaHouse: [12.8, 11], latticeHouse: [13, 10], gateHouse: [12.6, 12], bathHouse: [16.8, 11.8], silkHouse: [15, 9.8], lanternShop: [9.2, 9.4], millHouse: [13.8, 10.6], kiteShop: [9.6, 10], courtHouse: [12.4, 10.6] },
  order: ["latticeHouse", "gateHouse", "kiteShop", "teaHouse", "lanternShop", "courtHouse", "bathHouse", "silkHouse"],
  walls: {
    teaHouse: PLASTER, latticeHouse: [0xfaf4e8, 0xe8c9a0, 0xf3e6d0], gateHouse: PLASTER, bathHouse: [0xf6e2c4, 0xfaf4e8], silkHouse: PLASTER, lanternShop: [0xf3d9b8, 0xfaf4e8], millHouse: PLASTER, kiteShop: [0xfaf4e8, 0xdfe6e0], courtHouse: PLASTER,
  },
  aside: { silkHouse: 1.0, bathHouse: 1.6 },
};
const TOWERS: Record<string, string> = { "-3,2": "petalTower", "4,2": "terraceTower", "3,4": "fanTower", "-5,4": "terraceTower", "6,4": "petalTower", "-2,5": "fanTower", "-7,3": "terraceTower", "8,3": "fanTower", "2,6": "petalTower", "-4,7": "fanTower" };
const BOATS = [0xfaf0dc, 0xf7a8c2, 0xf6e2a8, 0xbfe0d8];
const KOI = [0xf0602c, 0xffffff, 0xf4a02c, 0xe8482c, 0xfff0e0];

/** Where the cherry woods stand thick, 0 to 1: groves with open meadow between, fewer and fewer the further you look. */
const grove = (o: TownSize, x: number, z: number) => smooth(0.02, 0.2, wild(x / 58, z / 58, 11) + 0.12 - outside(o, x, z) / 1500);
/** The stream behind the town, and the path that leaves by the back lane and crosses it. */
const BROOK = 4.2;
const course = (o: TownSize) => {
  const z = backOf(o) - (o.type < 5 ? 66 : 84);
  return (x: number) => z + 13 * Math.sin(x / 46 + 1) + 7 * Math.sin(x / 21);
};
const lanternWay = (o: TownSize) => {
  const x = o.door.x + (o.type < 3 ? 34 : o.type < 5 ? 44 : 62);
  const from = backOf(o);
  return (z: number) => x + 12 * Math.sin((from - z) / 38) * smooth(0, 40, from - z);
};
/** Low, soft ground: it only breathes, and lies level where there are fields. */
function high(o: TownSize, x: number, z: number) {
  const away = outside(o, x, z);
  if (away <= 0) return 0;
  return smooth(150, 240, away) * 1.6 * (wild(x / 74, z / 74, 5) + 0.5);
}
/** Fresh green, lighter on the open meadow, pink where the petals lie under the trees. */
const GROUND = [0x9cc86a, 0xa9cf74, 0xb6d584].map((c) => new Color(c));
/** The fields far off. */
const FAR = [0xa9cf74, 0x9cc868, 0xb8d884, 0x92bf60, 0xc6dc8c, 0xa4cc70, 0xd4dc94];
const PETALS = new Color(0xffa2c4);
const mix = new Color();
function meadow(o: TownSize, x: number, z: number) {
  const k = Math.min(1.99, Math.max(0, (wild(x / 64, z / 64, 8) + 0.5) * 2));
  mix.copy(GROUND[Math.floor(k)]).lerp(GROUND[Math.floor(k) + 1], k % 1);
  return mix.lerp(PETALS, 0.36 * grove(o, x, z) * smooth(6, 30, outside(o, x, z)) * (0.55 + 0.45 * chance(x, z))).getHex();
}

const WOODS: Ring[] = [
  { away: 62, kinds: ["woodpink", "woodgreen", "woodwhite", "woodpink"], open: 0.62, s: 0.85 },
  { away: 128, kinds: ["woodpink", "woodwhite", "woodgreen", "woodpink"], open: 0.48, s: 1 },
  { away: 215, kinds: ["woodgreen", "woodpink", "woodwhite"], open: 0.4, s: 1.2 },
  { away: 330, kinds: ["woodpink", "woodgreen", "woodwhite", "woodgreen"], open: 0.4, s: 1.45, step: 30 },
  { away: 500, kinds: ["woodgreen", "woodpink", "woodgreen", "woodwhite"], open: 0.3, s: 1.8, step: 32 },
  { away: "rim", kinds: ["woodgreen", "woodpink", "woodgreen"], open: 0.03, s: 2.3 },
];

class Blossom extends Upland {
  protected get swap() {
    return HERE;
  }
  protected river(wide: number, m1: number) {
    const r = super.river(wide, m1);
    return { ...r, w: this.o.type >= 5 ? r.w : 11, z: streamOf(this.o).z };
  }
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    if (this.o.type >= 3) return super.mainRoad(a, b, z0, z1, px0, px1);
    // A lane of pale stones under the trees.
    this.patch(a, z0 + 0.4, b, z1 - 0.4, 0.035, "gravel");
    for (let x = a; x < b; x += 40) this.patch(x, (z0 + z1) / 2 - 1.1, x + 40, (z0 + z1) / 2 + 1.1, 0.05, "square");
    for (const [from, to, step] of [[px1 + 6, 92, 16], [px0 - 6, -92, -16]]) for (let x = from; step > 0 ? x < to : x > to; x += step) this.lamp(x, z0 - 0.62, Math.abs(x) < 80);
  }
  protected bank() {
    // Along the stream: cherry trees, flowers, parasols to sit under, fish on poles.
    const { door, type } = this.o;
    const { a, b, z } = this.out.water;
    const T = this.out.things;
    for (let x = Math.max(a, -190), i = 0; x < Math.min(b, 190); x += 7.2, i++) {
      if (Math.abs(x - door.x) < 6) continue;
      const q = z - 5.2 + chance(i, 3) * 1.1;
      const k = i % 5;
      if (k === 0 || k === 3) {
        if (Math.abs(x - door.x) > (type >= 5 ? 44 : 22)) this.tree(x, q, 0.95 + chance(i, 4) * 0.2, 0);
        else this.put(this.out.green, "azalea", x, q, { ry: i });
      } else if (k === 1) this.put(T, "parasol", x, q, { ry: Math.PI + 0.2 });
      else if (k === 2) this.put(T, "lampstone", x, q);
      else this.put(this.out.green, "azalea", x, q, { ry: i, s: 1.1 });
      if (i % 2) this.put(this.out.green, "iris", x + 3.4, z - 2.2 + chance(i, 6) * 0.5, { ry: i });
      if (i % 9 === 4 && Math.abs(x) < 120) this.out.still.push({ at: [x + 2, 0, q - 1.6], face: Math.PI * 0.9 });
    }
  }
  protected nearBank() {
    const { type, door, lean } = this.o;
    const { z, w, path } = this.out.water;
    const T = this.out.things;
    const G = this.out.green;
    const f = z + w + 5;
    if (type < 5) {
      this.put(T, "mooncurve", path, z + w / 2, { y: 0.05 });
      this.patch(path - 1.5, z + w + 1.6, path + 1.5, z + w + 60, 0.045, "gravel");
    }
    // Tea in rows on this side: low, so it hides nothing.
    for (let j = 0; j < (lean ? 3 : 6); j++) for (let i = -6; i < 6; i++) {
      const x = path + 7 + i * 9.2 + (i < 0 ? -4.8 : 0);
      const q = f + 1.5 + j * 2.5;
      if (Math.hypot(x - this.cam[0], q - this.cam[1]) > 11) this.put(G, "tearow", x, q, { ry: i % 2 ? 0 : Math.PI });
    }
    for (let i = 0; i < 8; i++) {
      const x = path + (i - 3.5) * 9 + 3;
      if (Math.abs(x - path) < 4) continue;
      this.put(i % 3 ? G : T, ["mossrock", "iris", "azalea"][i % 3], x, z + w + 2.4, { ry: i });
    }
    if (type < 5) for (const s of [-1, 1]) this.put(T, "lampstone", path + s * 2.5, z + w + 3);
    // Boats with paper roofs, poled along; carp under the bridge.
    const n = type >= 5 ? 5 : 3;
    const span = Math.min(130, sideOf(this.o));
    for (let i = 0; i < n; i++) {
      if (type < 5) {
        // (Moored: a boat with a roof doesn't pass under this bridge.)
        const x = door.x + [-19, 23, -44][i];
        this.out.movers.push({ kind: "punt", tint: BOATS[i % 4], at: (t, m) => pose(m, x + Math.sin(t * 0.2 + i) * 0.12, WET, z + w * 0.42, i * 0.06, Math.sin(t * 0.8 + i) * 0.02, Math.sin(t * 0.6 + i) * 0.01) });
      } else this.out.movers.push({
        kind: "punt", tint: BOATS[i % 4],
        at: (t, m) => {
          lap(m, t * 1.1 + (i / n) * 4 * span, span, z + w * 0.32, z + w * 0.68, t, 0, WET, door.x);
        },
      });
    }
    for (let i = 0; i < (lean ? 5 : 10); i++) {
      const [cx, cz, r] = [door.x + (chance(i, 3) - 0.5) * 22, z + w * 0.5 + (chance(i, 4) - 0.5) * 2.6, 1.6 + chance(i, 5) * 1.6];
      const v = (i % 2 ? 1 : -1) * (0.22 + 0.1 * chance(i, 6));
      this.out.movers.push({
        kind: "koi", tint: KOI[i % 5],
        at: (t, m) => {
          const a = t * v + i * 2;
          pose(m, cx + Math.cos(a) * r * 1.8, WET - 0.2, cz + Math.sin(a) * r * 0.6, Math.atan2(-Math.cos(a) * 0.6 * v, -Math.sin(a) * 1.8 * v) + Math.sin(t * 5 + i) * 0.12);
        },
      });
    }
  }
  protected behind() {
    const o = this.o;
    this.trim();
    const G = this.out.green;
    const m = markOf(o);
    this.put(this.out.build, "greatTree", m.x, m.z, { y: o.type < 5 ? 0 : 3, ry: 0.5, s: o.type < 5 ? 1 : 1.6 });
    const back = backOf(o);
    const side = sideOf(o);
    const T = this.out.things;
    const brookAt = course(o);
    const way = lanternWay(o);
    const mark = (x: number, z: number, r: number) => Math.hypot(x - m.x, z - m.z) < (o.type < 5 ? 17 : 27) + r;
    const dry = (x: number, z: number, r: number) => outside(o, x, z) > r + 3 && !mark(x, z, r) && Math.abs(z - brookAt(x)) > BROOK + r + 3 && (z > back + 4 || Math.abs(x - way(z)) > r + 3);

    // Fields: flooded ones hold the sky, a few already stand green.
    const taken: [number, number, number][] = [];
    const free = (x: number, z: number, r: number) => taken.every(([a, b, c]) => Math.hypot(a - x, b - z) > r + c);
    const wide = Math.min(side + 60, o.lean ? 150 : 330);
    const rows = o.lean ? 5 : 8;
    for (let j = 0; j < rows; j++)
      for (let i = Math.ceil(-wide / 25); i <= wide / 25; i++) {
        const x = i * 25 + (j % 2) * 7;
        const z = back - 15 - j * 17;
        const n = wild(x / 70, z / 60, 61) + 0.5;
        if (n < 0.36 + j * 0.035 || ![-11, 0, 11].every((d) => dry(x + d, z, 8))) continue;
        taken.push([x, z, 11]);
        this.put(T, wild(x / 44, z / 44, 62) > 0.06 ? "paddygreen" : "paddy", x, z, { y: high(o, x, z), ry: chance(i, j, 63) < 0.5 ? 0 : Math.PI });
      }
    // Farmhouses among them, each with its own trees.
    for (let i = 0, k = 0; i < 90 && k < (o.lean ? 4 : 11); i++) {
      const x = way(back) + (chance(i, 71) - 0.5) * 2 * (i < 30 ? 90 : wide);
      const z = back - 16 - chance(i, 72) * (rows * 17);
      if (!dry(x, z, 8) || !free(x, z, 7)) continue;
      k++;
      taken.push([x, z, 9]);
      this.put(T, "farmcot", x, z, { y: high(o, x, z), ry: (chance(i, 73) - 0.5) * 0.7 });
      for (const d of [-1, 1]) if (dry(x + d * 9.5, z - 3, 3) && free(x + d * 9.5, z - 3, -4)) this.put(G, d < 0 ? "blossomtall" : "blossom", x + d * 9.5, z - 3, { ry: i + d, s: 1.1 });
    }
    // Lanterns along the path, a red bridge where it meets the stream.
    let cross = back - 60;
    for (let z = back; z > back - 160; z -= 0.5) if (z < brookAt(way(z))) { cross = z; break; }
    this.put(T, "mooncurve", way(cross), cross, { ry: 0, s: 1 });
    for (let z = back - 6, i = 0; z > back - 200; z -= 11, i++) if (Math.abs(z - cross) > 7) this.put(T, "lampstone", way(z) + (i % 2 ? 2.5 : -2.5), z, { y: high(o, way(z), z), s: 1.25 });
    // Single trees between the fields.
    const n = o.lean ? 40 : 130;
    for (let i = 0, k = 0; i < n * 5 && k < n; i++) {
      const x = (chance(i, 31) - 0.5) * 2 * (side + 120);
      const z = back - 9 - chance(i, 32) * 190;
      if (!dry(x, z, 3) || !free(x, z, 3.5) || chance(i, 34) > 0.2 + 0.8 * grove(o, x, z) || G.some((g) => Math.abs(g.x - x) < 5 && Math.hypot(g.x - x, g.z - z) < 5)) continue;
      k++;
      this.put(G, i % 11 === 5 ? "bamboo" : i % 13 === 7 ? "gardenpine" : i % 3 ? "blossom" : "blossomtall", x, z, { y: high(o, x, z) - 0.1, ry: i, s: 1.05 + chance(i, 33) * 0.5 });
    }
    // The woods.
    for (const w of woods(o, o.lean ? WOODS.filter((_, i) => i % 2) : WOODS, this.cam)) {
      if (w.away < 200 && (![-11, 0, 11].every((d) => dry(w.x + d * Math.cos(w.ry), w.z - d * Math.sin(w.ry), 5)) || !free(w.x, w.z, 9))) continue;
      const [r0, r1] = this.out.road;
      if (w.z > r0 - 12 && w.z < r1 + 12 && Math.abs(w.x) < this.out.wide + 14) continue; // (the road goes on through)
      this.put(G, w.kind, w.x, w.z, { y: high(o, w.x, w.z) - 0.15, ry: w.ry, s: w.s });
    }
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / 1.9));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.green, "azalea", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: i * 2.1 + x0, s: 0.72 * s * (0.9 + 0.2 * chance(i, x0)) });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    if (!this.clear(x, z)) return;
    const k = Math.abs(i) % 5;
    this.put(this.out.green, k === 4 ? "gardenpine" : k === 2 ? "blossomtall" : "blossom", x, z, { s: s * (0.85 + 0.2 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  protected gear() {
    return {
      yard: [["parasol", undefined, 0.2], ["tubstack", undefined, 0.1], ["lampstone"], ["mossrock", undefined, 0.6]] as Gear[],
      green: [["parasol", undefined, 0.15], ["lampstone"]] as Gear[],
      side: [["lampstone"], ["mossrock", undefined, 1.4]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    const T = this.out.things;
    if (type >= 5 && this.far < 5) this.patch(0, -d, w, 0, 0.03, "square");
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(B, tower, w * 0.4, -d / 2, { s: type === 5 ? 0.62 : type < 8 ? 0.8 : 1 });
      for (let q = 0; q < 4; q++) this.tree(w * 0.8, -4 - q * 6, 0.9, q);
      return true;
    }
    if (i === -1 && j === 0) {
      this.green(w, d);
      return true;
    }
    if (type >= 4 && i === -1 && j === 1) {
      this.patch(1, -d + 1, w - 1, -1, 0.035, "gravel");
      this.put(B, "longHall", w * 0.5, -d * 0.52, { tint: PLASTER[0] });
      return true;
    }
    const reach = [1.25, 1.35, 1.6, 2.1, 2.8, 4.2, 5.2, 7.5, 30][type];
    if (this.far > reach + (r - 0.5) * 0.7) {
      // An orchard, or tea.
      if (v % 2) for (let q = 0; q < 9; q++) this.tree(4 + (q % 3) * ((w - 8) / 2), -4 - Math.floor(q / 3) * ((d - 8) / 2), 0.95, v % 3 ? 0 : 2);
      else for (let a = 0; a < Math.floor((d - 4) / 3.6); a++) for (let b = 0; b < Math.floor((w - 2) / 9); b++) this.put(this.out.green, "tearow", 5.6 + b * 9, -3 - a * 3.6, { ry: (a + b) % 2 ? 0 : Math.PI, s: 0.84 });
      return true;
    }
    if ((type >= 5 && this.far > 1.5 && r < 0.72) || (type >= 3 && this.far > 1.2 && r > 0.6)) {
      for (let q = 0; q < 2; q++) this.put(B, (v + q) % 2 ? "eaveFlats" : "screenFlats", w * (0.26 + q * 0.48), -7.8, { tint: PLASTER[(v + q) % 4], s: 0.94 });
      for (let q = 0; q < 5; q++) this.tree(4 + q * ((w - 8) / 4), -d + 4, 0.8, q + v);
      return true;
    }
    this.street(TOWN, 0.6, w - 0.6, j === 0 ? -2.6 : -1.2, 0, v, 1.2).forEach((h, q, all) => {
      this.patch(h.x - 1, j === 0 ? -2.6 : -1.2, h.x + 1, 0, 0.035, "gravel");
      if (q === all.length - 1) return;
      const k = Math.floor(chance(v, q, 87) * 4);
      if (k === 0) this.put(T, "lampstone", h.edge, -2.4);
      else if (k === 1) this.put(this.out.green, "azalea", h.edge, -2.4, { ry: q });
      else if (k === 2) this.put(T, "tubstack", h.edge, -3, { ry: 0, s: 0.7 });
    });
    if (d > 22) for (let q = 0; q < 6; q++) {
      const x = 3 + (q * (w - 6)) / 5 + (chance(q, v) - 0.5) * 2;
      const z = -d + 3.6 + chance(q, v, 2) * 3;
      const k = (q + v) % 6;
      if (k < 3) this.tree(x, z, 0.85, k);
      else if (k === 3) this.put(this.out.green, "bamboo", x, z, { ry: q });
      else if (k === 4) this.put(T, "fishflag", x, z);
      else this.put(T, "mossrock", x, z, { ry: q });
    }
    return true;
  }
  /** The flower-viewing green: cherry trees in a ring, lanterns strung between, the mill with its turning wheel. */
  private green(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.put(this.out.build, "millHouse", w * 0.36, -d + 7.4, { tint: PLASTER[0] });
    const [wx, wz] = [X + w * 0.36 + 4.95, Z - d + 7.4];
    this.out.movers.push({ kind: "millwheel", at: (t, m) => void m.makeRotationX(t * 0.32).setPosition(wx, 2.62, wz) });
    for (const [x, z, k] of [[0.12, -0.3, 0], [0.86, -0.62, 0], [0.9, -0.22, 2], [0.68, -0.9, 0]] as const) this.tree(w * x, d * z, 1, k);
    this.put(this.out.things, "lanternline", w * 0.5, -5.2);
    for (let q = 0; q < 3; q++) this.put(this.out.things, "parasol", w * (0.3 + q * 0.2), -8.6 - (q % 2) * 1.4, { ry: (q - 1) * 0.3 });
    this.put(this.out.things, "fishflag", w * 0.12, -4);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.38 + q * 0.13), 0, Z - 3.4 - (q % 2)], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
  protected yard(x: number, z: number, n: number, i: number) {
    if (n < 0.5) this.tree(x, z, 0.8, i);
    else if (n < 0.62) this.put(this.out.things, "fishflag", x, z);
    else if (n < 0.8 && Math.abs(this.at[0]) < 150) this.put(this.out.green, "azalea", x, z, { ry: i, s: 1.2 });
  }
  protected keep() {
    return { ...TOWN, size: { ...TOWN.size, longHall: [30, 18] as [number, number] }, under: ["blossom", "blossomtall"], round: { fishflag: 0.9, blossom: 1.6, blossomtall: 1.4, gardenpine: 1.6, bamboo: 1.6, azalea: 0.8, parasol: 1.8, tubstack: 1.5, mossrock: 1.4, lampstone: 0.6, tearow: 1 } };
  }
  protected traffic() {
    if (this.o.type < 3) return void (this.out.drive = []); // (people walk here)
    super.traffic();
    for (const d of this.out.drive) if (d.kind === "lorry" || d.kind === "auto") d.kind = "hatch";
  }
}
/** The town's things, as they are here. */
const HERE: Record<string, string | null> = { bed: "azalea", topiary: "gardenpine", bush: "azalea", lamp: "lampost", roadlight: "lampost", pole: "lampost", bench: "parasol", bridgeS: "mooncurve", bridgeM: "mooncurve", table: "parasol", pump: "tubstack", fence: "azalea", veg: "tearow" };
/** How high its water lies. */
const WET = -0.72;

export const place: Place = {
  id: "blossom",
  base: "/models/places/blossom",
  folk: { own: ["blossomrobe", "teamaster", "shopcoat"], town: ["tee", "denim", "kurta", "saree"] },
  movers: ["punt", "koi", "millwheel"],
  stirs: ["fishflag", "bamboo"],
  ground: {
    grass: [9, 0x9cc86a, 0.95],
    lawn: [9, 0x92c45e, 0.95],
    meadow: [9, 0xa8cc72, 0.95],
    gravel: [23, 0xe6dcc6, 0.95],
    soil: [23, 0x7a5a44, 0.95],
    square: [21, 0xddd4c6, 0.85],
    paving: [7, 0xe2dacb, 0.8],
    asphalt: [6, 0x6a6c74, 0.9],
    stone: [2, 0xd8d3c8, 0.8],
    kerb: [29, 0xd8d3c8, 0.75],
  },
  plan: Blossom,
  floats: { punt: [6.2, 1.6, 0.3] },
  lights: { greatTree: [0, 8, 0, 9] },
  glows: ["lampost", "lampstone", "lanternline", "greatTree", "teaHouse", "lanternShop"],
  smoke: { bathHouse: [[3.3, 10.7, -2.2, 1.1]] },
  water(p, o) {
    const r = layRiver(p.water, o.type >= 5);
    const w = Math.min(sideOf(o) + 210, 620);
    const b = brook(course(o), -w, w, BROOK, r.level, { bank: ["grass"], edge: ["stone", 0xb8b2a4], bed: ["sand", 0x8c8468] });
    return { banks: mergeGeometries([r.banks, b.banks]), water: joined([r.water, b.water]), level: r.level };
  },
  land(_p, o) {
    const at = course(o);
    const way = lanternWay(o);
    const back = backOf(o);
    const path = lane(way, back + 6, back - 205, 1.3, 0.04, "gravel", undefined, (z) => Math.abs(z - at(way(z))) < BROOK + 1.6);
    return layUpland(o, (x, z) => high(o, x, z), (x, z) => (Math.abs(z - at(x)) < BROOK + 3.4 ? null : ["grass"]), (x, z) => meadow(o, x, z), [path], 330, ["grass", 0xa9cf74, (x, z) => FAR[Math.floor(chance(x, z, 91) * FAR.length)]]);
  },
  far() {},
  farHaze: 0.7,
  sky: { day: [0x2a8cea, 0x6cc2f8, 0xcfe8f8], dusk: [0x4a3a92, 0xf27a9c, 0xffc09a], ground: 0xcfd8b0, clouds: 6 },
  air: { kind: "petal", many: 340, colour: 0xffb4cc },
  plot: { earth: [0x8a6a4e, 0x6f6a62], path: "gravel" },
  globe: { land: 0xe8a0b8 },
};
