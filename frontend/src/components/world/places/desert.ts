// Phase 36, place 4: the desert market town. Everything stands on sand. Left
// behind your building lies the water the town lives from, with palms, tents
// and resting camels round it; behind the last houses the dunes begin, a
// caravan crosses them, and a fort looks down from its rock. (Phase 38: its
// houses built again, nine kinds near you.) Grown, it is a city that makes
// its own shade: fins, deep balconies, archways, and three towers to the sides.
import { BufferAttribute, BufferGeometry, Matrix4 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kit } from "../kit";
import { layLand, layRange, layRiver, Sheet, SOFT, wild, type Bank } from "../ground";
import { PAT } from "../mesher";
import { BLOCK_D, BLOCK_W, chance, LANE, Plan, type Gear, type Homes, type TownSize } from "../plan";
import { pose, track } from "./moves";
import type { Piece } from "../city";
import type { Place } from "./place";

const MUD = [0xd9a06a, 0xcf9058, 0xe2b482, 0xc98350, 0xe8c398];
const PALE = [0xf6ead2, 0xe2b98a, 0xf0c2a4, 0xd9a878, 0xf8f0de, 0xcf8a66, 0xe8d49c, 0xe3a88c];
const GLASS = [0x7fc0c8, 0x9fc8d0, 0xd8b878, 0x8fb4c8];
const CLOTH = [0xc8372d, 0x1f8a8a, 0xe89a2c, 0x7a2f6a, 0x2f5fa8];

const TOWN: Homes = {
  size: { towerHouse: [11.6, 9.8], terraceHome: [11.6, 8.4], windHouse: [9.9, 9], soukRow: [17, 8], potterHouse: [9.8, 10.6], weaverHouse: [7.8, 7.4], granary: [11.6, 8], teaHouse: [12, 9], caravanInn: [15.8, 14.4] },
  order: ["towerHouse", "weaverHouse", "caravanInn", "windHouse", "soukRow", "granary", "teaHouse", "terraceHome", "potterHouse"],
  walls: {
    towerHouse: [0xc07a48, 0xd2955f, 0xb86e44], terraceHome: [0xf6ead2, 0xe9b89a, 0xf0dcb0], windHouse: [0xe2b27c, 0xf6ead2, 0xe8c48c], soukRow: [0xd49c66, 0xe4bc8a, 0xc98a58], potterHouse: [0xc9855a, 0xdca676],
    weaverHouse: [0xe3a88c, 0xf4e4c4, 0xe6c878], granary: [0xd9a670, 0xcf9560], teaHouse: [0xf8f0de, 0xf0c2a4, 0xe8d49c], caravanInn: [0xd08c58, 0xdca878],
  },
  aside: { terraceHome: 0.6, granary: 0.3 },
};
/** The towers, by block: to the sides, no two of a kind near each other. */
const TOWERS: Record<string, string> = { "-3,2": "windTower", "4,2": "sailTower", "-5,4": "ringTower", "6,4": "windTower", "-2,6": "sailTower", "3,6": "ringTower", "-7,2": "sailTower", "8,2": "ringTower", "6,8": "windTower", "-5,8": "windTower" };
const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const backOf = (o: TownSize) => o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 7;
const footAt = (o: TownSize, x: number) => backOf(o) + 34 * smooth(130, 330, Math.abs(x)) + Math.sin(x * 0.04) * 5 - 4;
const DEEP = 340;

/** Dunes: a steep dark side towards you, a sharp crest, a long gentle back, one behind the other and higher as they go. */
const rise = (o: TownSize, x: number, z: number) => Math.max(0, sands(o, x, z));
/** (Below the ground where there are none, so the two never lie in the same place.) */
function sands(o: TownSize, x: number, z: number) {
  const d = footAt(o, x) - z;
  if (d <= 0) return -0.3;
  const big = o.type >= 5 ? 1.5 : 1;
  const w = d + Math.sin(x * 0.021 + 1) * 17 + Math.sin(x * 0.0083) * 26 + Math.sin(x * 0.055 + d * 0.01) * 4;
  let h = 0;
  for (const [long, high, off] of [[96, 17, 0.15], [57, 5, 0.6]]) {
    const p = 1 - ((((w / (long * big) + off) % 1) + 1) % 1);
    const crest = 0.72;
    const k = p < crest ? smooth(0, 1, p / crest) ** 1.1 : 1 - smooth(0, 1, (p - crest) / (1 - crest));
    h += k * high * big * (0.72 + 0.28 * Math.sin(x * 0.017 + long + d * 0.013));
  }
  const all = smooth(0, 70, d) * (1 - smooth(DEEP - 110, DEEP - 10, d)) * (1 - smooth(430, 560, Math.abs(x)));
  return (h + d * 0.045 * big) * all - 0.3;
}

/** The water behind your building to the left: the square it lies in, where the first houses of that side would be. */
function oasis(o: TownSize) {
  const px0 = Math.min(o.foot[0] - 16, o.door.x - 27.5);
  const pz0 = o.foot[1] - 9.5;
  const x1 = px0 - LANE - 2;
  const z1 = pz0 - LANE - 2;
  return { x0: x1 - BLOCK_W, x1, z0: z1 - 46, z1, cx: x1 - BLOCK_W / 2, cz: z1 - 23, rx: 13.4, rz: 17 };
}
/** How far out the shore is, one way. */
const shore = (a: number) => 1 + 0.09 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 5) + 0.03 * Math.sin(a * 9 + 2);
const level = (o: TownSize) => (o.type >= 5 ? -0.55 : -0.2);

function fortAt(o: TownSize) {
  const a = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + (o.type < 5 ? 0.2 : 0.22);
  const z = backOf(o) - (o.type < 5 ? 52 : 74);
  return { x: z * Math.tan(a) + (o.type < 5 ? 12 : 0), z };
}
const topOf = (o: TownSize) => (o.type >= 5 ? 30 : 13);

class Desert extends Plan {
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    const w = oasis(this.o);
    if (x0 < w.x1 - 0.1 && x1 > w.x0 + 0.1 && z0 < w.z1 - 0.1 && z1 > w.z0 + 0.1) return false;
    return z0 > Math.max(footAt(this.o, x0), footAt(this.o, x1), footAt(this.o, (x0 + x1) / 2)) + 1;
  }
  protected backStreet(a: number, b: number, z: number, j: number) {
    const w = oasis(this.o);
    if (z + LANE + 1 < w.z0 || z > w.z1 - 1) return super.backStreet(a, b, z, j);
    if (a < w.x0 - 9) super.backStreet(a, w.x0 - 0.8, z, j);
    super.backStreet(w.x1 + 0.8, b, z, j);
  }
  protected behind(_rowZ: (j: number) => number, az: number) {
    const o = this.o;
    const w = oasis(o);
    this.carve(w.x0, w.z0, w.x1, w.z1);
    this.out.pools.push([w.cx - w.rx * 0.8, w.cz - w.rz * 0.8, w.cx + w.rx * 0.8, w.cz + w.rz * 0.8]);
    const T = this.out.things;
    const G = this.out.green;
    const at = (a: number, r: number): [number, number] => [w.cx + Math.cos(a) * w.rx * shore(a) * r, w.cz + Math.sin(a) * w.rz * shore(a) * r];
    // Palms lean over the water, reeds stand in its edge. (Fewer on your side, so the water shows.)
    const n = o.lean ? 9 : 17;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (chance(i, 3) - 0.5) * 0.2;
      const near = Math.sin(a) > 0.35;
      if (near && i % 2) continue;
      const [x, z] = at(a, 1.17 + chance(i, 4) * 0.05);
      if (x < w.x0 + 1.4 || x > w.x1 - 1.4) continue;
      this.put(G, "palm", x, z, { s: 0.85 + chance(i, 5) * 0.45, ry: Math.atan2(-(w.cz - z), w.cx - x) + (chance(i, 6) - 0.5) });
    }
    for (let i = 0; i < (o.lean ? 8 : 20); i++) {
      const a = i * 0.93 + 0.2;
      const [x, z] = at(a, 1.0);
      this.put(G, "reeds", x, z, { y: level(o) + 0.02, s: 0.75 + chance(i, 7) * 0.4, ry: i });
    }
    for (const [dx, dz, ry, i] of [[-13.6, 18.6, 0.35, 0], [13.2, -18.4, 3.4, 2]]) this.put(T, "tent", w.cx + dx, w.cz + dz, { ry, s: 0.72, tint: CLOTH[i] });
    for (const [dx, dz, ry, i] of [[13.4, 19.4, 2.7, 1], [9.2, 20.4, 2.4, 3], [-14.6, -19.4, 0.6, 2]]) this.put(T, "camelrest", w.cx + dx, w.cz + dz, { ry, tint: CLOTH[i] });
    this.out.still.push({ at: [w.cx + 6.2, 0, w.cz + 20.8], face: Math.PI * 0.9 }, { at: [w.cx - 2.4, 0, w.cz + 21.4], face: Math.PI });

    // The fort on its rock.
    const f = fortAt(o);
    this.put(this.out.build, "fort", f.x, f.z, { y: topOf(o), ry: 0.42 });
    // Thorn on the first dunes, a few palms in the hollows.
    const wide = Math.min(300, 130 + o.dist);
    for (let i = 0; i < (o.lean ? 30 : 90); i++) {
      const x = (chance(i, 21) - 0.5) * 2 * wide;
      const d = 6 + chance(i, 22) ** 1.6 * 150;
      const z = footAt(o, x) - d;
      if (!this.inView(x, z, az, o.dist) || Math.hypot(x - f.x, (z - f.z) * 1.2) < 34) continue;
      if (i % 9 === 0 && d < 60) this.put(G, "palm", x, z, { y: rise(o, x, z) - 0.2, s: 0.8 + chance(i, 23) * 0.4, ry: i });
      else this.put(G, "scrub", x, z, { y: rise(o, x, z) - 0.08, s: 1 + chance(i, 24) * 1.1, ry: i });
    }
    // The last homes, where the sand begins: alone and in pairs.
    for (let i = 0; i < (o.lean ? 7 : 16); i++) {
      const x = -150 + i * 20 + (chance(i, 41) - 0.5) * 10;
      const z = footAt(o, x) - 3 - chance(i, 42) * 10;
      if (Math.abs(x - f.x) < 34 || !this.inView(x, z, az, o.dist) || this.out.build.some((b) => Math.hypot(b.x - x, b.z - z) < 13)) continue;
      this.put(this.out.build, chance(i, 43) > 0.4 ? "cubeHome" : "strongHome", x, z, { y: Math.max(0, rise(o, x, z)) + 0.1, ry: (chance(i, 44) - 0.5) * 0.9, tint: MUD[i % 5] });
    }
    // A caravan: out along the first dune, and back along the next.
    const mid = (w.cx + f.x) / 2 + 10;
    const half = 62;
    const way: [number, number, number][] = [];
    const over = (x: number, d: number): [number, number, number] => {
      const z = footAt(o, x) - d;
      return [x, rise(o, x, z), z];
    };
    for (let x = -half; x <= half; x += 4) way.push(over(mid + x, 9));
    for (let q = 1; q < 6; q++) way.push(over(mid + half + 5 * Math.sin((q / 6) * Math.PI), 9 + 10 * (0.5 - 0.5 * Math.cos((q / 6) * Math.PI))));
    for (let x = half; x >= -half; x -= 4) way.push(over(mid + x, 19));
    for (let q = 1; q < 6; q++) way.push(over(mid - half - 5 * Math.sin((q / 6) * Math.PI), 19 - 10 * (0.5 - 0.5 * Math.cos((q / 6) * Math.PI))));
    const road = track(way, true);
    this.out.green = this.out.green.filter((g) => Math.abs(g.x - mid) > half + 12 || Math.abs(footAt(o, g.x) - g.z - 14) > 9);
    const many = o.lean ? 3 : 6;
    for (let i = 0; i < many; i++) {
      const body = (t: number, m: Matrix4) => {
        const s = t * 1.15 - i * 5.4 + road.long;
        const p = road.at(s);
        const q = road.at(s + 1.2);
        const b = road.at(s - 1.2);
        pose(m, p[0], p[1] + 0.05 * Math.abs(Math.sin(t * 3.1 + i)), p[2], Math.atan2(-(q[2] - b[2]), q[0] - b[0]), Math.sin(t * 1.55 + i) * 0.02, Math.atan2(q[1] - b[1], Math.hypot(q[0] - b[0], q[2] - b[2])));
      };
      this.out.movers.push({ kind: "camel", tint: CLOTH[i % 5], at: body });
      for (let q = 0; q < 4; q++) {
        const front = q < 2;
        const left = q % 2 ? 1 : -1;
        this.out.movers.push({
          kind: "camelleg",
          at: (t, m) => {
            body(t, m);
            m.multiply(STEP.makeTranslation(front ? 0.72 : -0.72, 1.46, left * 0.34));
            m.multiply(STEP.makeRotationZ(0.36 * Math.sin(t * 3.1 + i + (left > 0 ? 0 : Math.PI) + (front ? 0.7 : 0))));
          },
        });
      }
    }
  }

  // ---------- Your bank ----------

  protected nearBank() {
    const { type, lean, door } = this.o;
    const w = this.out.water;
    const T = this.out.things;
    const G = this.out.green;
    // Reeds along the stream, in patches.
    for (let i = 0; i < (lean ? 20 : 46); i++) {
      const x = door.x - 96 + i * (lean ? 9.6 : 4.2) + chance(i, 31) * 2;
      if (Math.abs(x - door.x) < 5 || chance(i, 32) < 0.3) continue;
      const side = i % 2 ? 1 : -1;
      const k = Math.min(1, Math.max(0, (Math.abs(x - w.path) - 6) / 16));
      const mid = w.z + w.w / 2 + Math.sin(x * 0.035 + 1) * w.bend * (k * k * (3 - 2 * k));
      if (type < 5) this.put(G, "reeds", x, mid + side * (w.w / 2 - 0.2), { y: -0.2, s: 0.5 + chance(i, 33) * 0.35, ry: i });
    }
    if (type >= 5) {
      super.nearBank();
      this.out.boats = [];
      return;
    }
    // Gardens the stream waters: green squares between mud walls, and sand where it doesn't reach.
    const z = w.z + w.w + w.bend + 2.4;
    this.patch(w.path - 1.6, w.z + w.w, w.path + 1.6, w.z + w.w + 60, 0.045, "gravel");
    const crops = [0x6f9a42, 0x86a94c, 0x5f8c3e, 0xa9b257];
    for (let j = 0; j < (lean ? 3 : 5); j++)
      for (let i = -6; i <= 5; i++) {
        const x = w.path + 2.4 + i * 15 + (i < 0 ? -2.8 : 0);
        const q = z + j * 14.2;
        const v = Math.floor(chance(i, j, 21) * 6);
        if (Math.abs(x + 7.5 - w.path) / (30 + j * 14) > 1.6) continue;
        if (j < 3) for (let k = 0; k < 3; k++) this.put(T, "mudwall", x + 2.2 + k * 4.05, q + 12.6);
        if (v < 4) {
          this.patch(x, q + 1, x + 13.6, q + 11.6, 0.03, "field", crops[v]);
          for (let h = 0; h < 5; h++) for (const b of [3.6, 8.2]) if (v < 2) this.put(T, "veg", x + 1.8 + h * 2.6, q + b);
        } else if (v === 4) {
          this.put(T, "camelrest", x + 6, q + 6, { ry: 0.5 + i, tint: CLOTH[(i + 6) % 5] });
          this.put(T, "pots", x + 10.5, q + 4);
        } else for (let h = 0; h < 4; h++) this.put(G, "scrub", x + 2 + h * 3.4, q + 4 + (h % 2) * 4, { s: 1 + (h % 3) * 0.3, ry: h });
      }
    this.put(T, type >= 3 ? "bridgeM" : "bridgeS", w.path, w.z + w.w / 2);
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor((L + 0.4) / 4);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.things, "mudwall", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2 });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    const own = this.at[0] === 0 && this.at[1] === 0 && z < this.out.plot[3] + 2; // (your own plot, not the bank)
    if (own) x = Math.max(this.out.plot[0] + 3.2, Math.min(this.out.plot[2] - 3.2, x));
    if (this.clear(x, z)) this.put(this.out.green, "palm", x, z, { s: s * (own ? 0.72 : 0.95) * (0.8 + 0.4 * chance(x, z)), ry: i * 1.7 + chance(z, x) });
  }
  protected gear() {
    return {
      yard: [["tent", CLOTH[0], 0.2, 0.8], ["rugs", undefined, 0.1], ["camelrest", CLOTH[1], 0.5], ["pots", undefined, 0.3]] as Gear[],
      green: [["pots", undefined, 0.5], ["bench", undefined, Math.PI]] as Gear[],
      side: [["rugs", undefined, 1.57], ["pots", undefined, 1.5]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    if (type >= 5 && i === -1 && j === 3) {
      this.patch(0, -d, w, 0, 0.03, "square");
      this.put(B, "waterPalace", w / 2, -d / 2 - 1, { tint: 0xe9c08c });
      for (const x of [2.4, w - 2.4]) for (const z of [-3, -d + 3]) this.tree(x, z, 0.8, x + z);
      return true;
    }
    if (this.far > 1.5 + type * 0.75 + (r - 0.5) * 0.7 && !(j === 0 && Math.abs(i) < 3) && !(j === 1 && Math.abs(i) < 2)) {
      this.wild(w, d, v);
      return true;
    }
    if (j === 0 && i === -1) {
      this.bazaar(w, d);
      return true;
    }
    this.patch(0, -d, w, 0, 0.03, type >= 2 ? "square" : "meadow");
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(B, tower, w * 0.36, -d / 2, { tint: tower === "windTower" ? PALE[v % 8] : GLASS[v % 4] });
      for (let q = 0; q < 4; q++) this.tree(w * 0.72 + (q % 2) * 7, -5 - q * 5, 0.9, q + v);
      return true;
    }
    if ((type >= 5 && this.far > 1.6 && r < 0.75) || (type >= 3 && this.far > 1.2 && r > 0.5)) {
      for (let q = 0; q < 2; q++) this.put(B, (v + q) % 2 ? "archFlats" : "shadeFlats", w * (0.25 + q * 0.5), -7.4, { tint: PALE[(v + q * 3) % 8], s: 0.98 });
      if (d > 24) this.earth(0.4, w - 0.4, -d + 1.4, Math.PI, v + 3);
      return true;
    }
    // Homes of earth, close together, each its own; alleys with pots and palms between them.
    this.earth(0.6, w - 0.6, j === 0 ? -2.8 : -1.6, 0, i === 0 && j === 1 ? 0 : v);
    if (d > 24) this.earth(0.6, w - 0.6, -d + 1.6, Math.PI, v + 4);
    else for (let q = 0; q < 4; q++) this.tree(3 + ((q + r) * (w - 5)) / 4, -d + 3, 0.85 + chance(q, v) * 0.4, q + v);
    return true;
  }
  /** A row of them, and what stands in the gaps. */
  private earth(x0: number, x1: number, z: number, ry: number, n: number) {
    const f = Math.cos(ry);
    this.street(TOWN, x0, x1, z, ry, n, 1.2).forEach((h, q, all) => {
      if (q === all.length - 1) return;
      const k = Math.floor(chance(n, q, 87) * 5);
      const [x, zz] = [h.edge, z - f * 4.2];
      if (k === 0) this.put(this.out.things, "pots", x, zz, { ry: n + q });
      else if (k < 3) this.tree(x, z - f * (5 + k), 0.72, q + n);
      else if (k === 3) this.put(this.out.things, "mudwall", x, z - f * 2.4, { s: 0.6 });
    });
  }
  /** The market beside your plot: tents, stalls, rugs on poles, camels waiting, the well in the middle. */
  private bazaar(w: number, d: number) {
    const T = this.out.things;
    this.patch(0, -d, w, 0, 0.03, "square");
    for (let q = 0; q < 6; q++) if (q !== 3) this.put(T, "stall", 3 + q * 5.6, -5.2, { tint: CLOTH[(q * 2) % 5] });
    this.put(T, "rugs", 19.8, -5.0);
    this.put(T, "well", w * 0.52, -d * 0.52);
    this.put(T, "tent", w * 0.2, -d * 0.6, { ry: 0.25, tint: CLOTH[0] });
    this.put(T, "tent", w * 0.82, -d * 0.64, { ry: -0.3, tint: CLOTH[1] });
    this.put(T, "camelrest", w * 0.47, -d + 4, { ry: 0.4, tint: CLOTH[2] });
    this.put(T, "camelrest", w * 0.62, -d + 4.6, { ry: 0.7, tint: CLOTH[3] });
    this.put(T, "pots", w * 0.38, -d * 0.46, { ry: 0.6 });
    for (let q = 0; q < 6; q++) this.out.still.push({ at: [this.at[0] + 4 + q * 4.6, 0, this.at[1] - 1.7 - (q % 2) * 0.7], face: Math.PI + (q % 3 - 1) * 0.6, wave: q === 3 });
    for (const [x, z] of [[2.5, -d + 2.5], [w * 0.3, -d + 2.2], [w - 3, -d + 2.6]]) this.tree(x, z, 1, x);
  }
  /** Beyond the last houses: sand, thorn, palms in threes, a tent now and then. */
  private wild(w: number, d: number, v: number) {
    this.patch(0, -d, w, 0, 0.02, v % 2 ? "meadow" : "sand");
    const n = this.o.lean ? 3 : 7;
    for (let q = 0; q < n; q++) this.put(this.out.green, "scrub", 2 + chance(q, v) * (w - 4), -2 - chance(q, v, 3) * (d - 4), { s: 0.9 + chance(q, v, 7) * 1.1, ry: q });
    if (v % 3 === 0) for (const [x, z, s] of [[0.3, 0.6, 1.15], [0.38, 0.5, 0.85], [0.27, 0.42, 0.95]]) this.tree(w * x, -d * z, s, v);
    if (v % 5 === 0 && this.clear(w * 0.68, -d * 0.5)) this.put(this.out.things, "tent", w * 0.68, -d * 0.5, { ry: 0.3, tint: CLOTH[v % 5] });
  }
  protected bank() {
    super.bank(this.out.road[1]);
  }
  protected instead(n: number): Partial<Piece> {
    return { kind: n % 2 ? "archFlats" : "shadeFlats", tint: PALE[n % 8], s: 0.98 };
  }
  protected yard(x: number, z: number, n: number, i: number) {
    if (n < 0.45) this.tree(x, z, 0.8, i);
    else if (n < 0.55) this.put(this.out.things, "pots", x, z, { ry: n * 40 });
    else if (n < 0.62) this.put(this.out.things, "rugs", x, z, { ry: i % 2 ? 0 : Math.PI / 2 });
    else if (n < 0.8) this.put(this.out.green, "scrub", x, z, { ry: n * 50, s: 1.2 });
  }
  protected traffic() {
    super.traffic();
    for (const d of this.out.drive) if (d.kind === "tram") d.kind = "bus";
    else if (d.kind === "saloon") d.kind = "jeep";
    this.out.ground = this.out.ground.filter((g) => g.c !== 0x9aa0a6);
  }
}
const STEP = new Matrix4();

const STREAM: Bank = [[-99, 0, "grass"], [-3, 0.03, "gravel"], [-1.3, 0.03, "sand"], [-0.5, 0.02, "sand", 0xd2a86c], [0.1, -0.14, "sand", 0xb58a55], [1.3, -0.62, "sand", 0x9a7a4e], [2.3, -0.85, "sand", 0x7d6f4c]];
const QUAY: Bank = [[-99, 0, "grass"], [-5, 0.03, "paving"], [-1.1, 0.03, "stone"], [-1.1, 0.6, "stone"], [-0.5, 0.6, "stone"], [-0.5, 0.05, "stone"], [0, 0.05, "stone", 0xdcc49a], [0, -1.5, "stone", 0xa8895e], [2.4, -1.9, "sand", 0x8c7a56]];

/** The rock the fort stands on: broken steps of red stone, sand up to its knees. */
function rock(x: number, z: number, TOP: number) {
  const s = new Sheet();
  const n = 36;
  const ring: [number, number, "sand" | "stone", number?][] = [[0, TOP, "sand"], [0.5, TOP, "sand"], [0.74, TOP - 0.1, "sand"], [0.8, TOP - 2.2, "stone", 0xc07a4c], [0.9, TOP - 3.4, "stone", 0xa8623c], [0.93, TOP - 7, "stone", 0xb86f44], [1.06, TOP - 8.6, "stone", 0x9c5836], [1.1 + TOP * 0.003, Math.min(0, TOP - 16) + (TOP > 20 ? 14 : 0), "stone", 0xb0683f], [1.2 + TOP * 0.006, -3, "stone", 0xa8623c]];
  const P = ring.map(([r, y], k) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const out = 1 + 0.09 * Math.sin(a * 3 + 2) + 0.05 * Math.sin(a * 8) + (k > 2 ? (chance(i, k) - 0.5) * 0.09 : 0);
      return [x + Math.cos(a) * 29 * r * out, y + (k > 2 && k < 8 ? (chance(i, k, 3) - 0.5) * 1.1 : 0), z + Math.sin(a) * 25 * r * out];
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
  id: "desert",
  base: "/models/places/desert",
  folk: { own: ["robe", "rider", "waterer"], town: ["kurta", "saree", "tee", "denim"] },
  movers: ["camel", "camelleg"],
  stirs: ["palm", "tent", "reeds"],
  ground: {
    grass: [33, 0xe0b478, 0.95, SOFT.sand],
    lawn: [33, 0xe4c08a, 0.95, SOFT.sand],
    meadow: [33, 0xe0b880, 0.95, SOFT.sand],
    sand: [33, 0xe0b87c, 0.95, SOFT.sand],
    track: [33, 0xcfa66e, 0.95, SOFT.sandTrack],
    gravel: [33, 0xd0a872, 0.95, SOFT.sandPath],
    soil: [33, 0xb08352, 0.95, SOFT.sandPath],
    asphalt: [6, 0x857a70, 0.9],
    paving: [2, 0xdcc49c, 0.85],
    square: [21, 0xd6b888, 0.85],
    stone: [2, 0xe0c9a0, 0.8],
    kerb: [29, 0xd8bd92, 0.8],
    field: [9, 0x7fa04a, 0.95],
  },
  plan: Desert,
  walls: { under: [0.4, 0.21, 0.1], keep: 0.685 },
  wet: { body: [0.02, 0.24, 0.27], shore: [0.2, 0.66, 0.6], calm: 0.045, foam: 0.25, murk: 0.75, deep: 1.1 },
  water(p, o) {
    const river = layRiver(p.water, o.type >= 5, o.type >= 5 ? QUAY : STREAM);
    // The pool: rings from its middle out to the square it was cut from.
    const w = oasis(o);
    const s = new Sheet();
    const L = level(o);
    const corner = [[w.x0, w.z0], [w.x1, w.z0], [w.x1, w.z1], [w.x0, w.z1]].map(([x, z]) => Math.atan2((z - w.cz) / w.rz, (x - w.cx) / w.rx));
    const angles = [...Array.from({ length: 44 }, (_, i) => -Math.PI + (i / 44) * Math.PI * 2), ...corner].sort((a, b) => a - b);
    const rings: [number, number, number?][] = [[0, L - 1.7, 0x5f8a72], [0.55, L - 1.3, 0x5f8a72], [0.86, L - 0.5, 0x9a8c5c], [1, L - 0.02, 0xb58a55], [1.06, L + (0 - L) * 0.55, 0xc99c60], [1.16, 0.01]];
    const at = (a: number, k: number) => {
      const [dx, dz] = [Math.cos(a) * w.rx, Math.sin(a) * w.rz];
      // How far it is to the square's edge, this way.
      const edge = Math.min((w.x1 - w.cx) / (Math.abs(dx) || 1e-9), (w.z1 - w.cz) / (Math.abs(dz) || 1e-9));
      const r = k === rings.length ? edge : Math.min(rings[k][0] * shore(a), edge * (0.9 + 0.015 * k));
      return [w.cx + dx * r, rings[k]?.[1] ?? 0, w.cz + dz * r];
    };
    const sea: number[] = [w.cx, 0, w.cz];
    const ix: number[] = [];
    const n = angles.length;
    for (let i = 0; i < n; i++) {
      const [a, b] = [angles[i], angles[(i + 1) % n]];
      for (let k = 0; k < rings.length; k++) if (k) s.quad(at(b, k), at(b, k + 1), at(a, k + 1), at(a, k), "sand", k + 1 < rings.length ? rings[k + 1][2] : undefined);
      else s.quad(at(b, 1), at(a, 1), at(a, 0), at(b, 0), "sand", rings[0][2]);
      sea.push(w.cx + Math.cos(a) * w.rx * shore(a) * 1.03, 0, w.cz + Math.sin(a) * w.rz * shore(a) * 1.03);
      ix.push(0, 1 + ((i + 1) % n), 1 + i);
    }
    const pool = new BufferGeometry();
    pool.setAttribute("position", new BufferAttribute(new Float32Array(sea), 3));
    pool.setIndex(ix);
    return { banks: mergeGeometries([river.banks, s.build()]), water: mergeGeometries([river.water, pool]), level: river.level };
  },
  land(_p, o) {
    const step = o.lean ? 11 : 7.5;
    const wide = 75 * 7.5;
    const z1 = backOf(o) + 40;
    const f = fortAt(o);
    const dunes = layLand(-wide, z1 - Math.ceil((DEEP + 60) / step) * step, wide, z1, step, (x, z) => sands(o, x, z), (_x, _z, y) => (y < -0.27 ? null : ["grass"]), (x, z) => {
      // The steep side under a crest is darker; the ripples run across the rest.
      const k = smooth(0.1, 2.6, rise(o, x, z - 2) - rise(o, x, z + 2));
      const mix = (a: number, b: number) => Math.round(a + (b - a) * k);
      return (mix(0xe6, 0xb8) << 16) | (mix(0xb6, 0x78) << 8) | mix(0x74, 0x44);
    });
    // Great dunes to the horizon.
    const range = (z: number, h: number, deep: number, n: number, near: number) =>
      layRange(z, deep, (x) => h * (0.42 + 0.9 * (wild(x / 170, n) + 0.5) ** 1.5), o.lean ? 26 : 15, 0.16, "meadow", 0, (steep) => (steep > 0.05 ? 0xc98d58 : near));
    return mergeGeometries([dunes, rock(f.x, f.z, topOf(o)), range(-880, 74, 170, 3, 0xe8b47c), range(-700, 52, 150, 7, 0xe4a866), range(-560, 36, 120, 11, 0xe2a660)]);
  },
  far(k: Kit) {
    // Red table rocks standing out of the furthest dunes.
    const mesa = (x: number, z: number, r: number, h: number) => {
      const c = [0xb5673e, 0xc47a4c, 0xa85a36, 0xcf8a58];
      let y = -4;
      [[1.32, 0.3], [1.12, 0.16], [1, 0.4], [0.92, 0.14]].forEach(([w, t], i) => {
        k.m.use({ c: c[i], r: 0.95, p: PAT.none }).cyl(x, y, z, r * w, h * t, 11, r * w * (i % 2 ? 0.97 : 0.86));
        y += h * t;
      });
    };
    mesa(-470, -640, 62, 92);
    mesa(150, -760, 74, 100);
    mesa(270, -650, 28, 62);
    mesa(560, -600, 80, 86);
    mesa(-760, -560, 90, 80);
  },
  sky: { day: [0x2a7ccc, 0x86c0e6, 0xf4e2c2], dusk: [0x3a2f80, 0xd2587c, 0xffa23c], ground: 0xcfa36c, clouds: 3, lift: 0.5, haze: 0.8 },
  glows: ["tent", "camelrest"],
  farHaze: 0.88,
  foot: { colour: 0xd8ae72, much: 1, high: 0.45 },
  air: { kind: "dust", many: 260, colour: 0xf0d4a0 },
  globe: { land: 0xd9a866 },
};
