// Phase 41, group A: the moon base. No air, so the sky is black and full of
// stars by day as well, and the Earth hangs where the moon would be. Grey dust
// pocked with craters, a gully in front with a white walkway over it, domes,
// barrels and landers that stayed; pods glide past on a rail and the great dish
// on the crater's edge turns to listen. Nothing green stands in the open: every
// tree has its own glass bubble.
import { BufferAttribute, BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { layLandSlowly, Sheet, SOFT, wild } from "../ground";
import { BLOCK_D, chance, LANE, Plan, ROAD, type Gear, type Homes, type TownPlan, type TownSize } from "../plan";
import type { Piece } from "../city";
import { lap, pose } from "./moves";
import type { Place } from "./place";

const WHITES = [0xffffff, 0xf4f1ea, 0xe9eef4, 0xfff6ea];
const BRIGHT = [0xf0702a, 0x22a7ae, 0xf6f4ee, 0xe0a93c, 0xf6f4ee, 0x4a7fd0];
const TOWN: Homes = {
  size: { dustDome: [13.6, 11.4], barrelHome: [12.8, 9.8], oldLander: [11.6, 11.6], growHouse: [15.2, 9.4], roverShed: [11.6, 10.2], drumStack: [9, 9.8], tankWorks: [14.6, 8.2], starRoom: [9.2, 9.8], hopStation: [10.8, 11] },
  order: ["dustDome", "drumStack", "growHouse", "oldLander", "barrelHome", "starRoom", "roverShed", "hopStation", "tankWorks"],
  walls: {
    dustDome: [0xd3d4da, 0xe4dfd6, 0xc4c8d2], barrelHome: WHITES, oldLander: WHITES, growHouse: WHITES, roverShed: [0xf4f3ee, 0xe3e8ee], drumStack: WHITES, tankWorks: WHITES, starRoom: WHITES, hopStation: WHITES,
  },
  aside: { roverShed: -0.6 },
};
const TOWERS: Record<string, string> = { "-3,2": "haloTower", "4,2": "podTower", "3,4": "shardTower", "-5,4": "podTower", "6,4": "haloTower", "-2,5": "shardTower", "-7,3": "shardTower", "8,3": "haloTower", "2,6": "podTower", "-4,7": "haloTower" };
const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const backOf = (o: TownSize) => o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 8;
const sideOf = (o: TownSize) => [96, 100, 108, 124, 150, 210, 260, 330, 430][o.type];
const gully = (o: TownSize) => ({ z: Math.max(o.foot[3], o.door.z) + 15 + ROAD + (o.type >= 5 ? 20 : 8), w: 11 });

/** The great crater behind the town to the left, where the dish stands on the edge. */
function ear(o: TownSize) {
  const a = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + (o.type < 5 ? 0.24 : 0.2);
  const z = backOf(o) - (o.type < 5 ? 34 : 60);
  return { x: z * Math.tan(a), z };
}
/** Large craters in the plain: x and z from the town's edge, how wide. */
const HOLES: [number, number, number][] = [[46, -64, 26], [120, -118, 40], [-190, -70, 34], [220, -60, 30], [30, -190, 52], [-120, -230, 60], [190, -230, 58], [-270, -170, 46], [300, -150, 44], [-40, -300, 40]];

/** How high the plain lies: flat under the town, gently rolling beyond it, with craters: a raised lip and a bowl. */
function plain(o: TownSize, x: number, z: number) {
  const back = backOf(o);
  const wide = sideOf(o);
  const front = gully(o).z + 22;
  const away = Math.max(back - z, Math.abs(x) - wide, z - front);
  if (away <= 0) return -0.3;
  const k = smooth(0, 46, away);
  let h = (wild(x / 74, z / 74, 3) + 0.42) * 7 * k + wild(x / 23, z / 23, 8) * 1.4 * k;
  const e = ear(o);
  for (const [dx, dz, r] of [...HOLES.map(([a, b, c]) => [a, back + b, c]), [e.x, e.z - 58, 46]]) {
    const q = Math.hypot(x - dx, z - dz) / r;
    if (q > 1.5) continue;
    const lip = Math.exp(-(((q - 1) / 0.17) ** 2)) * r * 0.13;
    const bowl = q < 1 ? -(1 - q * q) * r * 0.24 : 0;
    h = h * smooth(0.7, 1.4, q) + (lip + bowl) * k;
  }
  // (The dish's own level ground.)
  const near = 1 - smooth(13, 30, Math.hypot(x - e.x, z - e.z));
  h = h * (1 - near) + 3 * near * k;
  return Math.max(-0.3 + 0.3 * k - 14 * k, h - 0.3 * (1 - k));
}

/** The old crater's rim, where the plain ends. */
const RIM = -770;
/** Craters on it: x, z from its crest, how wide. */
const PITS: [number, number, number][] = Array.from({ length: 34 }, (_, i) => [(i - 16.5) * 66 + (chance(i, 81) - 0.5) * 50, 20 + chance(i, 82) * 120, 18 + chance(i, 83) ** 2 * 46]);
function rim(x: number, z: number) {
  const q = z - RIM + wild(x / 160, 3.1, 4) * 80;
  const crest = 34 + 62 * (wild(x / 190, 5.5, 5) + 0.42) + 13 * wild(x / 47, 8, 2);
  // (Steep down to the plain in two steps, as the wall of a crater slips; long and gentle behind.)
  const down = q > 0 ? 0.55 * smooth(74, 8, q) + 0.45 * smooth(170, 84, q) : smooth(-230, 0, q);
  let h = crest * down + 7 * wild(x / 34, z / 34, 9) * down;
  for (const [a, b, r] of PITS) {
    const d = Math.hypot(x - a, (z - RIM - b) * 1.1) / r;
    if (d < 1.5) h += (Math.exp(-(((d - 1) / 0.2) ** 2)) * 0.17 - (d < 1 ? (1 - d * d) * 0.34 : 0)) * r;
  }
  return h - 3 * smooth(150, 190, z - RIM);
}

class Moon extends Plan {
  protected river(wide: number, m1: number): TownPlan["water"] {
    const g = gully(this.o);
    return { a: -wide, b: wide, z: Math.max(g.z, m1 + 6), w: g.w, bend: 1.8, path: this.o.door.x };
  }
  protected base() {
    // (Wide enough for the town; the plain beyond it is laid by land(), and dips under this.)
    const { z, w } = this.out.water;
    const o = this.o;
    const s = sideOf(o) + 6;
    this.patch(-s, backOf(o) - 6, s, z - 2.8, 0, "grass");
    this.patch(-s, z + w + 2.8, s, gully(o).z + 28, 0, "grass");
  }
  protected dry(x0: number, z0: number, x1: number, _z1: number) {
    return z0 > backOf(this.o) && Math.max(Math.abs(x0), Math.abs(x1)) < sideOf(this.o) + 4;
  }
  protected afar() {}
  protected court() {} // (the great ship stands there)
  /** What the town's own things are up here. */
  protected put(to: Piece[], kind: string, x: number, z: number, more: Partial<Piece> = {}) {
    const as = HERE[kind];
    if (as === null) return;
    if (to === this.out.parked) {
      super.put(this.out.things, "rover", x, z, { ...more, tint: BRIGHT[Math.floor(chance(x, z) * 6)] });
      return;
    }
    super.put(to, as ?? kind, x, z, more);
  }
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    const s = sideOf(this.o);
    if (this.o.type >= 5) {
      super.mainRoad(Math.max(a, -s), Math.min(b, s), z0, z1, px0, px1);
      return;
    }
    // Two pairs of wheel tracks in the dust, small lamps along them.
    this.patch(-s, z0 + 0.3, s, z1 - 0.3, 0.03, "track");
    for (const [from, to, step] of [[px1 + 6, 92, 17], [px0 - 6, -92, -17]]) for (let x = from; step > 0 ? x < to : x > to; x += step) this.lamp(x, z0 - 0.62, Math.abs(x) < 80);
  }
  protected bank() {
    const { door, type } = this.o;
    const { z } = this.out.water;
    for (let x = -92, i = 0; x < 92; x += 6.2, i++) {
      if (Math.abs(x - door.x) < 5) continue;
      const k = Math.floor(chance(i, 3) * 5);
      const q = z - 4.4 + chance(i, 5) * 1.2;
      if (k === 0) this.put(this.out.things, "moonrock", x, q, { ry: i, s: 0.6 + chance(i, 6) * 0.6 });
      else if (k === 1) this.put(this.out.things, "barrier", x, q, { ry: 0 });
      else if (k === 2 && type > 1) this.put(this.out.things, "growbed", x, q, { ry: 0 });
      else if (k === 3 && i % 2) this.put(this.out.things, "cratesM", x, q, { ry: i });
    }
  }
  protected nearBank() {
    const { door, type } = this.o;
    const { z, w } = this.out.water;
    this.put(this.out.things, "gantry", door.x, z + w / 2, { y: 0.02 });
    const f = z + w + 6;
    for (let i = 0; i < 9; i++) {
      const x = door.x + (i - 4) * 19 + (chance(i, 2) - 0.5) * 9;
      const q = f + 3 + chance(i, 4) * 9;
      if (Math.abs(x - door.x) < 7 || Math.hypot(x - this.cam[0], q - this.cam[1]) < 13) continue;
      this.put(this.out.things, i % 2 ? "crater" : "moonrock", x, q, { ry: i, s: i % 2 ? 0.7 + chance(i, 7) * 0.4 : 1.1 });
    }
    if (type < 5) this.put(this.out.things, "flagpost", door.x + 5, f, { tint: BRIGHT[0], ry: 0.2 });
  }
  protected behind() {
    const o = this.o;
    const { lean } = o;
    const back = backOf(o);
    const s = sideOf(o);
    // No street runs out over the plain.
    this.out.ground = this.out.ground.flatMap((g) => (g.z1 <= back - 5 || g.x0 >= s + 5 || g.x1 <= -s - 5 ? [] : [{ ...g, x0: Math.max(g.x0, -s - 5.9), x1: Math.min(g.x1, s + 5.9), z0: Math.max(g.z0, back - 5.9) }]));
    for (const k of ["build", "green", "things", "parked", "lamps"] as const) (this.out[k] as { x: number; z: number }[]) = (this.out[k] as { x: number; z: number }[]).filter((q) => q.z > back - 2 && Math.abs(q.x) < s + 3);
    const T = this.out.things;
    // The rail: pods glide along it behind the last houses, and in front of the plain.
    const rz = back + 1.6;
    const n = Math.min(24, Math.ceil((s - 6) / 12));
    for (let i = -n; i < n; i++) this.put(T, "railspan", i * 12 + 6, rz);
    for (const list of [this.out.build, this.out.green]) for (let i = list.length - 1; i >= 0; i--) if (Math.abs(list[i].z - rz) < 6) list.splice(i, 1);
    const long = 2 * (n * 12 - 5);
    for (let i = 0; i < (lean ? 2 : 4); i++)
      this.out.movers.push({
        kind: "pod",
        at: (t, m) => {
          // There and back, slowing down at both ends.
          const u = (t * 0.018 * (124 / s) + i / 4) % 1;
          const k = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
          pose(m, (k - 0.5) * long, 6.9 + 0.03 * Math.sin(t * 2 + i), rz, 0);
        },
      });
    // The dish, turning slowly on its table.
    const e = ear(o);
    const y = plain(o, e.x, e.z);
    this.put(this.out.build, "bigEar", e.x, e.z, { y, ry: 0.3 });
    this.out.movers.push({ kind: "eardish", at: (t, m) => pose(m, e.x, y + 11.4, e.z, 0.65 + 0.75 * Math.sin(t * 0.045)) });
    // Rocks and small craters where the plain begins.
    for (let i = 0; i < (lean ? 24 : 70); i++) {
      const x = (chance(i, 21) - 0.5) * 2 * Math.min(s + 70, 330);
      const z = back - 12 - chance(i, 22) ** 1.5 * 130;
      if (Math.hypot(x - e.x, z - e.z) < 18) continue;
      this.put(T, "moonrock", x, z, { y: plain(o, x, z) - 0.15, s: 0.8 + chance(i, 23) * 2.2, ry: i });
    }
    // Great blocks thrown out when the crater was made, on the plain and up its wall.
    for (let i = 0; i < (lean ? 26 : 90); i++) {
      const x = (chance(i, 91) - 0.5) * 1900;
      const z = RIM + 40 + chance(i, 92) ** 0.7 * 330;
      if (z > back - 60) continue;
      this.put(T, "moonrock", x, z, { y: Math.max(z < RIM + 185 ? rim(x, z) : -9, plain(o, x, z) * smooth(0, 70, z - (back - 390)), 0) - 1, s: 4 + chance(i, 93) ** 3 * 11, ry: i });
    }
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.floor(L / 4.1));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.things, "barrier", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2 });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    if (this.clear(x, z)) this.put(this.out.green, "podtree", x, z, { s: s * (0.95 + 0.2 * chance(x, z)), ry: i });
  }
  protected gear() {
    return {
      yard: [["cratesM", undefined, 0.2], ["growbed", undefined, 0.1], ["cratesM", undefined, 2.2, 0.8], ["flagpost", 0x22a7ae, 0.2]] as Gear[],
      green: [["growbed", undefined, 0, 1.2], ["bench", undefined, Math.PI]] as Gear[],
      side: [["growbed", undefined, 1.57], ["cratesM", undefined, 0.6]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    const T = this.out.things;
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (type >= 5 && this.far < 5) this.patch(0, -d, w, 0, 0.03, "square");
    if (tower) {
      this.put(B, tower, w * 0.4, -d / 2, { s: type === 5 ? 0.62 : type < 8 ? 0.8 : 1 });
      for (let q = 0; q < 4; q++) this.tree(w * 0.8, -4 - q * 6, 1, q);
      return true;
    }
    if (i === -1 && j === 0) {
      // The landing field: a rocket stands ready.
      this.patch(1, -d + 1, w - 1, -1, 0.035, "gravel");
      this.put(B, "rocketpad", w * 0.42, -d * 0.52, { ry: 0.4 });
      for (let q = 0; q < 4; q++) this.put(T, "cratesM", w - 5 - (q % 2) * 3, -4 - q * 4.5, { ry: q * 1.3 });
      for (let q = 0; q < 3; q++) this.out.still.push({ at: [this.at[0] + w * 0.72 + q * 1.5, 0, this.at[1] - 3 - (q % 2)], face: Math.PI * 0.8 + q * 0.4, wave: q === 1 });
      return true;
    }
    const reach = [1.25, 1.35, 1.6, 2.1, 2.8, 4.2, 5.2, 7.5, 30][type];
    if (this.far > reach + (r - 0.5) * 0.7) {
      const n = 3 + (v % 3);
      for (let q = 0; q < n; q++) this.put(T, q % 2 ? "moonrock" : "crater", 4 + chance(q, v) * (w - 8), -4 - chance(q, v, 3) * (d - 8), { ry: q * 2, s: 0.6 + chance(q, v, 6) * (q % 2 ? 1.2 : 0.5) });
      return true;
    }
    if (type >= 4 && i === -1 && j === 1) {
      this.put(B, "vaultHall", w * 0.5, -d * 0.52);
      return true;
    }
    if ((type >= 5 && this.far > 1.5 && r < 0.72) || (type >= 3 && this.far > 1.2 && r > 0.6)) {
      const ringed = (v + i) % 2 === 0;
      this.put(B, ringed ? "ringFlats" : "combFlats", w * 0.36, -8.4, { tint: WHITES[v % 4] });
      if (ringed) this.put(B, "drumStack", w - 6, -7, { tint: WHITES[(v + 1) % 4] });
      else this.put(B, "starRoom", w - 6, -7, { tint: WHITES[(v + 1) % 4] });
      for (let q = 0; q < 5; q++) this.tree(4 + q * ((w - 8) / 4), -d + 4, 0.95, q + v);
      return true;
    }
    this.street(TOWN, 0.6, w - 0.6, j === 0 ? -2.6 : -1.2, 0, v, 1.3).forEach((h, q, all) => {
      this.patch(h.x - 1.1, j === 0 ? -2.6 : -1.2, h.x + 1.1, 0, 0.035, "gravel");
      if (q === all.length - 1) return;
      const k = Math.floor(chance(v, q, 87) * 3);
      if (k === 0) this.put(T, "cratesM", h.edge, -3, { ry: q, s: 0.7 });
      else if (k === 1) this.put(T, "growbed", h.edge, -3, { ry: Math.PI / 2, s: 0.9 });
    });
    if (d > 22) for (let q = 0; q < 5; q++) {
      const x = 3 + (q * (w - 6)) / 4 + (chance(q, v) - 0.5) * 3;
      const z = -d + 3.6 + chance(q, v, 2) * 3;
      const k = (q + v) % 5;
      if (k < 2) this.tree(x, z, 1, q);
      else if (k === 2) this.put(T, "crater", x, z, { s: 0.55, ry: q });
      else this.put(T, k === 3 ? "moonrock" : "cratesM", x, z, { ry: q });
    }
    return true;
  }
  protected yard(x: number, z: number, n: number, i: number) {
    if (n < 0.42) this.tree(x, z, 0.95, i);
    else if (n < 0.75) this.put(this.out.things, "growbed", x, z, { ry: i % 2 ? 0 : 1.57, s: 1.3 });
  }
  protected passersBy(px0: number, px1: number, z0: number) {
    super.passersBy(px0, px1, z0);
    // (The road bridges here come up as far as the far pavement: nobody walks through their feet.)
    if (this.o.type >= 5) this.out.walks = this.out.walks.filter((w) => w.path[0][2] < z0 + 3 || w.path[0][0] > px1);
  }
  protected keep() {
    return { ...TOWN, size: { ...TOWN.size, vaultHall: [32, 18] as [number, number] }, round: { podtree: 1.9, growbed: 1, cratesM: 1.6, crater: 4.4, moonrock: 1.6 } };
  }
  protected traffic() {
    // Rovers, both ways along the track.
    this.out.drive = [];
    const { road } = this.out;
    const s = sideOf(this.o) - 6;
    const n = this.o.lean ? 3 : 4 + this.o.type;
    for (let i = 0; i < n; i++) {
      const speed = 3.4;
      this.out.movers.push({
        kind: "rover", tint: BRIGHT[i % 6],
        at: (t, m) => {
          // Round the loop of both tracks: along one, a turn, and back along the other.
          const L = 2 * s;
          const q = (t * speed + ((i + 0.3 * chance(i, 3)) * 2 * L) / n) % (2 * L);
          lap(m, q, s, road[0] + 1.9, road[1] - 1.9, t + i);
        },
      });
    }
  }
}
/** The town's things, as they are here (null: not at all). */
const HERE: Record<string, string | null> = { bed: "growbed", veg: "growbed", topiary: "podtree", fence: "barrier", lamp: "lightmast", roadlight: "lightmast", pole: "lightmast", bush: null, pump: "cratesM", table: "cafeM", bench: "seatM", bridgeM: "gantry", bridgeS: "gantry" };


export const place: Place = {
  id: "moon",
  base: "/models/places/moon",
  folk: { own: ["spacewhite", "spaceorange", "spaceteal"], town: ["spacewhite", "spaceteal", "spaceorange"] },
  movers: ["rover", "pod", "eardish"],
  ground: {
    grass: [33, 0xb2b2b8, 0.98, SOFT.dust],
    lawn: [33, 0xa9a9b0, 0.98, SOFT.dustPath],
    meadow: [33, 0xb2b2b8, 0.98, SOFT.dust],
    sand: [33, 0xb2b2b8, 0.98, SOFT.dust],
    track: [33, 0x9b9ba2, 0.98, SOFT.dustTrack],
    gravel: [33, 0x9d9da4, 0.98, SOFT.dustPath],
    soil: [33, 0x909097, 0.98, SOFT.dustPath],
    asphalt: [30, 0x6f7480, 0.8],
    paving: [30, 0xd3d6dc, 0.7],
    square: [30, 0xb9bdc8, 0.8],
    stone: [30, 0xdfe2e7, 0.7],
    kerb: [33, 0xf0702a, 0.6],
  },
  plan: Moon,
  wet: { body: [0.02, 0.05, 0.1], calm: 0.02 },
  water(p) {
    // No water: a dry gully, its sides stepped with rock. (The sheet the engine asks for lies far below it.)
    const s = new Sheet();
    const w = p.water;
    const step = 4;
    const line = (x: number, k: number) => w.z + w.w / 2 + Math.sin(x * 0.045 + 1) * 1.6 + (k ? 1 : -1) * (w.w / 2 - 0.4 + Math.sin(x * 0.21 + k * 2) * 0.7);
    const B: [number, number, number?][] = [[0, 0], [0.5, -0.5, 0x9a9da9], [1.5, -2.4, 0x7a7d89], [2.4, -2.9, 0x8b8e9a], [4.4, -3.5, 0x9497a3]];
    const lim = Math.min(-w.a, 460);
    for (let x = -lim; x < lim; x += step) {
      const [xa, xb] = [x, x + step];
      const ea = line(xa, 0);
      const eb = line(xb, 0);
      const fa = line(xa, 1);
      const fb = line(xb, 1);
      s.quad([xa, 0, ea], [xb, 0, eb], [xb, 0, w.z - 2.9], [xa, 0, w.z - 2.9], "grass");
      s.quad([xa, 0, w.z + w.w + 2.9], [xb, 0, w.z + w.w + 2.9], [xb, 0, fb], [xa, 0, fa], "grass");
      for (let q = 1; q < B.length; q++) {
        const [o0, y0] = B[q - 1];
        const [o1, y1, c] = B[q];
        const j = (v: number, i: number) => (q < B.length - 1 || i ? (chance(Math.round(v), q - 1 + i, 5) - 0.5) * 0.5 * (q - 1 + i > 0 ? 1 : 0) : 0);
        s.quad([xa, y1 + j(xa, 1), ea + o1], [xb, y1 + j(xb, 1), eb + o1], [xb, y0 + j(xb, 0), eb + o0], [xa, y0 + j(xa, 0), ea + o0], "gravel", c, q > 2);
        s.quad([xa, y0 + j(xa + 7, 0), fa - o0], [xb, y0 + j(xb + 7, 0), fb - o0], [xb, y1 + j(xb + 7, 1), fb - o1], [xa, y1 + j(xa + 7, 1), fa - o1], "gravel", c, q > 2);
      }
      const j = (v: number) => (chance(Math.round(v), 4, 5) - 0.5) * 0.5;
      s.quad([xa, -3.5 + j(xa + 7), fa - 4.4], [xb, -3.5 + j(xb + 7), fb - 4.4], [xb, -3.5 + j(xb), eb + 4.4], [xa, -3.5 + j(xa), ea + 4.4], "gravel", 0xa2a5b0);
    }
    const none = new BufferGeometry();
    none.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0, 0.1]), 3));
    none.setIndex([0, 2, 1]);
    return { banks: s.build(), water: none, level: -40 };
  },
  *land(_p, o) {
    const step = o.lean ? 11 : 7;
    const wide = Math.ceil((sideOf(o) + 210) / step) * step;
    const z1 = Math.ceil((gully(o).z + 150) / step) * step;
    const z0 = z1 - Math.ceil((z1 - backOf(o) + 390) / step) * step;
    // (Level by its own edge, where the far plain takes over.)
    const edge = (x: number, z: number) => smooth(0, 70, Math.min(wide - Math.abs(x), z - z0, z1 - z));
    const ground = yield* layLandSlowly(-wide, z0, wide, z1, step, (x, z) => plain(o, x, z) * edge(x, z), (x, z) => (z > backOf(o) + step && z < gully(o).z + 20 - step && Math.abs(x) < sideOf(o) - step ? null : ["grass"]), (x, z) => {
      // Dust in the light, darker where it falls away from it.
      const k = smooth(-1.4, 1.8, plain(o, x + 3, z + 2) - plain(o, x - 3, z - 2));
      const c = Math.round(0x98 + (0xc2 - 0x98) * k);
      return (c << 16) | ((c + 1) << 8) | (c + 7);
    });
    // The horizon: the broken rim of an old crater, its slopes pocked by younger ones, sharp as it is without air.
    const far = o.lean ? 24 : 11;
    const m = Math.ceil(1150 / far);
    const [a0, a1] = [RIM - 230, RIM - 230 + Math.ceil(420 / far) * far];
    const range = yield* layLandSlowly(-m * far, a0, m * far, a1, far, rim, () => ["grass"], (x, z) => {
      const k = smooth(-7, 7, rim(x + 7, z + 5) - rim(x - 7, z - 5));
      const c = Math.round(0x74 + (0xc6 - 0x74) * k - 10 * (wild(x / 26, z / 26, 6) + 0.5));
      return (c << 16) | ((c + 1) << 8) | (c + 7);
    });
    const s = new Sheet();
    for (const [a, b, c, d] of [[-1100, -900, 1100, z0], [-1100, z0, -wide, z1], [wide, z0, 1100, z1], [-1100, z1, 1100, z1 + 300]]) s.quad([a, 0, d], [c, 0, d], [c, 0, b], [a, 0, b], "grass", 0xabacb3);
    return mergeGeometries([ground, range, s.build()]);
  },
  far() {},
  farHaze: 0.15,
  sky: { day: [0x02030a, 0x070a18, 0x141a30], dusk: [0x02030a, 0x0a0a1c, 0x2a1c34], dawn: [0x02030a, 0x0a0d1f, 0x202a48], night: [0x010208, 0x050816, 0x0e1428], ground: 0x9a9da8, clouds: 0, haze: 0.4, airless: true },
  glows: ["lightmast", "barrier"],
  plot: { earth: [0x9a9da9, 0x74777f], path: "gravel" },
  globe: { land: 0xb0b3be, bare: true },
};
