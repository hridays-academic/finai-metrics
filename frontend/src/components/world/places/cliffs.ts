// Phase 41, group C: the white cliff town. The street lies on a shelf of white
// rock over a dark blue sea; behind it the land goes up in steps, each step a
// wall of golden stone with a row of white houses on it, blue doors, pink
// flowers over every wall. On the shoulder of the cliff a white tower like a
// tall shell with a ramp wound round it; mills with cloth sails turn on the top.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BufferGeometry } from "three";
import { layLand, layLandSlowly, Sheet, wild } from "../ground";
import { chance } from "../plan";
import type { TownPlan, TownSize } from "../plan";
import { seaSheet } from "../water";
import { Matrix4, Vector3 } from "three";
import { pose } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { dryWalls } from "./terraces";
import { backOf, sideOf, smooth } from "./upland";

const WASH = [0xffffff, 0xf8ecd4, 0xffffff, 0xf6dcc8, 0xe4eef4, 0xffffff];
const HULLS = [0x2458c4, 0xf4efe4, 0xe0447c, 0xf2a62c, 0x1f98b8];
const SEA = -5.2;
const SPIN = new Matrix4();
const V = new Vector3();
const SPEC: Spec = {
  town: {
    size: { cubeHouse: [11, 9], vaultHouse: [10.4, 9], shellHouse: [10.4, 9.2], loggiaHouse: [10.4, 8.6], potShop: [12, 9.6], sailMill: [8.4, 8.4], terraceCafe: [11.8, 8.4], caveHouse: [11.8, 9], boatGarage: [9.6, 9.6] },
    order: ["cubeHouse", "shellHouse", "potShop", "vaultHouse", "loggiaHouse", "terraceCafe", "boatGarage", "caveHouse", "sailMill"],
    walls: { cubeHouse: WASH, vaultHouse: WASH, shellHouse: WASH, loggiaHouse: WASH, potShop: WASH, sailMill: [0xffffff], terraceCafe: WASH, caveHouse: [0xffffff], boatGarage: WASH },
    aside: { potShop: 1.3 },
  },
  towers: ["cubeTower", "sailBlade", "foldTower"],
  glass: [0xc4dcf0, 0xffffff, 0xb0cce8],
  flats: ["stackFlats", "archFlats"],
  walls: [0xffffff, 0xf8ecd4, 0xf6dcc8, 0xe4eef4],
  hall: ["waveHall", 0xffffff],
  trees: ["olive", "cypressd", "lemontree", "umbrellapine", "olive"],
  hedge: ["lavender", 1.6, 1.05, "green"],
  small: ["bigjar", "bluebench", "bigjar"],
  behind: ["strawshade", "bigjar", "bluebench"],
  yard: [["strawshade", undefined, 0.2], ["bigjar", undefined, 0.1], ["lampwhite"], ["bigjar", undefined, 0.6]],
  green: [["bluebench", undefined, 0.15], ["lampwhite"]],
  side: [["lampwhite"], ["bigjar", undefined, 1.4]],
  round: { olive: 1.8, cypressd: 0.9, lemontree: 1.2, umbrellapine: 1.6, bougbush: 1.1, lavender: 0.8, bigjar: 0.7, bluebench: 1.2, lampwhite: 0.5, strawshade: 1.6 },
  swap: { bed: "lavender", topiary: "lemontree", bush: "bougbush", lamp: "lampwhite", roadlight: "lampwhite", pole: "lampwhite", bench: "bluebench", table: "strawshade", pump: "bigjar", fence: "lowwall", veg: "lavender" },
  floor: "square",
  path: "paving",
  cars: 3,
  carsAs: { tram: "bus", lorry: "hatch" },
};

/** The shelf's edge towards the sea. */
const edgeOf = (o: TownSize) => Math.max(o.foot[3], o.door.z) + 15 + 7 + 10;
/** The steps behind the town: how far back each begins, and how high it is. */
const STEPS: [number, number][] = [[7, 7.5], [27, 15.5], [47, 24], [67, 32.5], [88, 41]];
/** How far behind the town's own ground a point is, the steps' lines bending as the cliff does. */
function past(o: TownSize, x: number, z: number) {
  const back = backOf(o) - z;
  const beside = Math.abs(x) - sideOf(o) - 8;
  // (To both sides the steps come forward round the town, as a bay does.)
  const round = beside > 0 ? Math.min(60, beside * 0.75) - Math.max(0, z - backOf(o)) * 0.42 : -99;
  return Math.max(back, round > -99 ? Math.min(round, beside * 0.9) : -99) + wild(x / 46, 3.3, 2) * 11;
}
function high(o: TownSize, x: number, z: number) {
  const q = past(o, x, z);
  let y = 0;
  let was = 0;
  const soft = 1.6 + 3 * smooth(0, 14, Math.abs(x) - sideOf(o));
  for (const [at, h] of STEPS) {
    y += (h - was) * smooth(at - soft, at + soft, q);
    was = h;
  }
  // (Far out to both sides the steps run out into one plain slope.)
  const plain = smooth(sideOf(o) + 26, sideOf(o) + 66, Math.abs(x));
  y += (Math.min(41, Math.max(0, (q - 6) * 0.5)) - y) * plain;
  // (Beyond the last step the land folds: ridges that run down towards the sea, hollows between them.)
  return y + smooth(104, 190, q) * (7 + 30 * (1 - Math.abs(2 * wild(x / 150 + z / 420, z / 330, 5))) * (0.55 + wild(x / 210, 7.7, 6)) + 2.4 * wild(x / 42, z / 42, 7));
}

/** What lies between one dry wall and the next: straw, olive ground, ploughed earth, grass. */
const STRIPS = [0xc8b874, 0xa8b065, 0xb8b068, 0xc4a86c, 0x9cab5c, 0xb0b46a];
const EVERY = 4;
const strip = (x: number, z: number, y: number) => STRIPS[Math.floor(chance(Math.floor(y / EVERY), Math.floor((x + wild(z / 30, y / 6, 3) * 20) / 54), 12) * STRIPS.length)];
/** Further off, where the ground is laid in big pieces: the same colours, changing slowly. */
const FAR = [0x9cab5c, 0xa6b062, 0xb0b46a, 0xb8b46c, 0xc0b670];
const patch = (x: number, z: number) => FAR[Math.min(4, Math.max(0, Math.floor((wild(x / 130, z / 90, 9) + 0.5) * 5)))];

class Cliffs extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    return { a: -wide - 60, b: wide + 60, z: edgeOf(this.o), w: 260, bend: 0, path: this.o.door.x };
  }
  protected base() {
    const s = sideOf(this.o) + 6;
    this.patch(-s, backOf(this.o) - 5, s, edgeOf(this.o) - 1.6, 0, "grass");
  }
  protected bridges() {}
  protected bank() {
    // Along the edge: a low white wall, benches that look out over it, jars, pines that lean from the wind.
    const { door } = this.o;
    const e = edgeOf(this.o);
    const s = sideOf(this.o) + 30;
    for (let x = -s; x < s; x += 4) this.put(this.out.things, "lowwall", x + 2, e - 2.2);
    this.along(-150, 150, 6.4, (x, i) => {
      const q = e - 4.2;
      const k = i % 7;
      if (k === 0 || k === 4) this.put(this.out.things, "bluebench", x, q, { ry: Math.PI });
      else if (k === 2) this.put(this.out.things, "lampwhite", x, q + 0.4);
      else if (k === 3) this.put(this.out.things, "bigjar", x, q + 0.5);
      else if (k === 5 && Math.abs(x - door.x) > 24) this.put(this.out.green, "umbrellapine", x, q - 0.4, { ry: Math.PI + 0.3 * i, s: 0.9 });
      else this.put(this.out.green, k % 2 ? "lavender" : "bougbush", x, q + 0.05, { ry: i, s: 0.95 });
    }, 5);
  }
  protected nearBank() {}
  protected behind() {
    const o = this.o;
    const { type, lean, door } = o;
    this.trim();
    this.out.boats = [];
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const back = backOf(o);
    const side = sideOf(o);
    // The tower like a shell, on the second step, left of your building's shoulder.
    const big = type < 3 ? 0.78 : type < 5 ? 0.95 : 1.5;
    const a0 = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + 0.22;
    let tz = back - 30;
    while (past(o, tz * Math.tan(a0), tz) < 40 && tz > back - 70) tz -= 1;
    const tx = tz * Math.tan(a0);
    this.put(B, "snailTower", tx, tz, { y: high(o, tx, tz) - 0.3, ry: 0.4, s: big });
    // A row of houses on every step, close together, their backs to the rock.
    const homes = SPEC.town.order.filter((k) => k !== "potShop");
    const rows = lean ? 3 : type < 3 ? 4 : 5;
    let n = 0;
    for (let r = 0; r < rows; r++) {
      const mid = STEPS[r][0] + 9.6;
      for (let x = -side - 14; x < side + 14; ) {
        const kind = homes[Math.floor(chance(n, r, 61) * (type >= 5 ? 8 : 9)) % homes.length];
        const [w] = SPEC.town.size[kind];
        const px = x + w / 2;
        // (The row follows the step's own line.)
        let z = back - mid;
        for (let q = 0; q < 4; q++) z -= mid - past(o, px, z);
        const slope = Math.atan2(past(o, px + 3, z) - past(o, px - 3, z), 6);
        n++;
        x += w + 0.8 + chance(n, 7) * 3.4;
        if (Math.hypot(px - tx, z - tz) < 15 * big || (chance(n, 3) < 0.16 && type < 5)) continue;
        const mill = kind === "sailMill";
        const walls = SPEC.town.walls[kind];
        const y = high(o, px, z) - 0.12;
        const s = type >= 5 ? 1.15 : 1;
        this.put(B, kind, px, z, { y, ry: slope, s, tint: walls[Math.floor(chance(n, 9) * walls.length)] });
        if (mill) this.mill(px, y, z, slope, s, n);
        const k = n % 4;
        const [gx, gz] = [px + w / 2 + 0.5, z + 5.4];
        if (k < 3) this.put(k === 1 ? T : G, ["bougbush", "bigjar", "cypressd"][k], gx, gz, { y: high(o, gx, gz) - 0.05, ry: n });
      }
    }
    // Mills on the very top; pines and cypresses beside them.
    for (let i = 0; i < (lean ? 2 : 4); i++) {
      const x = [side * 0.34, -side * 0.72, side * 0.8, side * 0.56][i];
      let z = back - 100;
      for (let q = 0; q < 4; q++) z -= 100 - past(o, x, z);
      const y = high(o, x, z) - 0.2;
      this.put(B, "sailMill", x, z, { y, s: 1.35, tint: 0xffffff });
      this.mill(x, y, z, 0, 1.35, i + 40);
    }
    for (let i = 0; i < (lean ? 50 : 380); i++) {
      const x = (chance(i, 31) - 0.5) * 2 * (side + 90);
      const z = back - 6 - chance(i, 32) * 130;
      const q = past(o, x, z);
      const y = high(o, x, z);
      const steep = Math.hypot(high(o, x + 1.5, z) - y, high(o, x, z + 1.5) - y);
      if (q < 9 || steep > 0.85 || B.some((b) => Math.hypot(b.x - x, b.z - z) < 7.6 * (b.s ?? 1)) || G.some((g) => Math.abs(g.x - x) < 2.6 && Math.abs(g.z - z) < 2.6)) continue;
      this.put(G, ["olive", "cypressd", "umbrellapine", "bougbush", "olive", "lavender", "olive"][i % 7], x, z, { y: y - 0.1, ry: i, s: 0.9 + chance(i, 33) * 0.4 });
    }
    // Olive trees in rows on the folds behind, as they are planted.
    for (let g = 0; g < (lean ? 6 : 20); g++) {
      const [cx, cz] = [(chance(g, 71) - 0.5) * 2 * (side + 190), back - 150 - chance(g, 72) * 190];
      for (let i = 0; i < 14; i++) {
        const [x, z] = [cx + ((i % 5) - 2) * 8.6 + (i > 4 && i < 10 ? 4 : 0), cz - Math.floor(i / 5) * 9];
        this.put(G, g % 5 === 3 ? "cypressd" : "olive", x, z, { y: high(o, x, z) - 0.2, ry: i, s: 1.5 + chance(i, g) * 0.4 });
      }
    }
    // On the sea: boats with one bright sail going along the coast, some at rest, and dolphins.
    const e = edgeOf(o);
    const deep = this.cam[1] + 20;
    for (let i = 0; i < (lean ? 3 : 8); i++) {
      const lane = i % 2 ? deep + 26 + i * 9 : e + 12 + (i % 3) * 5;
      if (i % 2) {
        const [r, w] = [150 + i * 12, i % 4 === 1 ? 1 : -1];
        M.push({ kind: "sailboat", tint: HULLS[i % 5], at: (t, m) => { const u = (((t * 1.5 * w + i * 70) % (2 * r)) + 2 * r) % (2 * r) - r; pose(m, u, SEA + 0.05, lane, w > 0 ? 0 : Math.PI, Math.sin(t * 0.7 + i) * 0.04, Math.sin(t * 0.9 + i) * 0.015); } });
      } else {
        const x = door.x + [-46, 38, 78, -92][(i / 2) % 4];
        M.push({ kind: "sailboat", tint: HULLS[i % 5], at: (t, m) => pose(m, x + Math.sin(t * 0.1 + i) * 0.8, SEA + 0.05, lane, 0.3 + i + Math.sin(t * 0.16 + i) * 0.12, Math.sin(t * 0.8 + i) * 0.045) });
      }
    }
  }
  private mill(x: number, y: number, z: number, ry: number, s: number, i: number) {
    const [dx, dz] = [Math.sin(ry) * 3.35 * s, Math.cos(ry) * 3.35 * s];
    if (this.out.movers.filter((m) => m.kind === "millsails").length > 13) return;
    this.out.movers.push({ kind: "millsails", at: (t, m) => { pose(m, x + dx, y + 7.9 * s, z + dz, ry); m.multiply(SPIN.makeRotationZ(-t * 0.42 - i)); m.scale(V.set(s, s, s)); } });
  }
  /** The square: white paving, a ring of lemon trees, a mill at its back. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "square");
    this.put(this.out.build, "sailMill", w * 0.4, -d + 7, { tint: 0xffffff });
    this.mill(X + w * 0.4, 0, Z - d + 7, 0, 1, 1);
    for (const [x, z] of [[0.12, -0.24], [0.88, -0.24], [0.9, -0.62], [0.1, -0.66]]) this.put(this.out.green, "lemontree", w * x, d * z, { ry: x * 9 });
    for (let q = 0; q < 3; q++) this.put(this.out.things, "strawshade", w * (0.28 + q * 0.22), -5.6 - (q % 2) * 1.6, { ry: (q - 1) * 0.3 });
    this.put(this.out.things, "bigjar", w * 0.7, -d + 4.6, { s: 1.3 });
    this.put(this.out.green, "bougbush", w * 0.82, -d + 4, { s: 1.3 });
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.38 + q * 0.13), 0, Z - 2.8 - (q % 2)], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
}

/** The cliff under the shelf: from its edge down to the water, white above, golden and then dark below. */
function face(s: Sheet, o: TownSize) {
  const e = edgeOf(o);
  const R: [number, number, number][] = [[-1.7, 0, 0xf6efe0], [-0.6, -0.15, 0xf2e6d0], [0.1, -1.4, 0xf4e8d2], [0.9, -2.6, 0xe8d2ac], [1.2, -3.8, 0xe2c698], [2.6, SEA + 0.35, 0xc4a87c], [3.4, SEA - 0.6, 0x7a8a7c], [9, SEA - 3.4, 0x2f6a80], [40, SEA - 7, 0x1c4a6a]];
  const at = (k: number, x: number) => {
    const [z, y] = R[k];
    const w = k < 1 || k > 7 ? 0 : (wild(x / 9, k * 1.7, 3) * 2.6 + wild(x / 3.1, k, 6) * 0.9) * Math.min(1, k / 3);
    return [x, y + (k > 1 && k < 6 ? wild(x / 6, k, 9) * 0.6 : 0), e + z + w];
  };
  for (let x = -900; x < 900; ) {
    const step = Math.abs(x) < 170 ? 2.2 : Math.abs(x) < 400 ? 8 : 40;
    for (let k = 0; k < R.length - 1; k++) s.quad(at(k + 1, x), at(k + 1, x + step), at(k, x + step), at(k, x), k > 5 ? "stone" : "track", R[k + 1][2]);
    x += step;
  }
}

export const place: Place = {
  id: "cliffs",
  base: "/models/places/cliffs",
  folk: { own: ["potter", "vinekeeper", "boatkeeper"], town: ["tee", "denim", "saree"] },
  movers: ["sailboat", "millsails"],
  stirs: ["olive", "lavender"],
  ground: {
    grass: [21, 0xe2cda4, 0.9],
    lawn: [9, 0xa4b868, 0.95],
    meadow: [9, 0xb0bc74, 0.95],
    gravel: [7, 0xead9b6, 0.85],
    soil: [23, 0x9a6a4a, 0.95],
    square: [21, 0xe8d6b2, 0.88],
    paving: [7, 0xf0e2c6, 0.85],
    asphalt: [21, 0xc2b092, 0.9],
    stone: [2, 0xf4ecdc, 0.8],
    kerb: [29, 0xffffff, 0.75],
    line: [33, 0xffffff, 0.6],
    track: [2, 0xffffff, 0.95],
    field: [33, 0xffffff, 0.95],
  },
  plan: Cliffs,
  wet: { open: true, swell: [0.1, 0.05], body: [0.008, 0.1, 0.32], shore: [0.03, 0.42, 0.6], calm: 0.04, foam: 0.7, murk: 0.7, deep: 6 },
  floats: { sailboat: [6.2, 1.9, 0.25] },
  lights: { snailTower: [0, 40, 0, 7] },
  glows: ["lampwhite", "snailTower", "terraceCafe", "potShop"],
  smoke: { potShop: [[5.05, 4.5, 0.2, 0.7]] },
  water(_p, o) {
    const s = new Sheet();
    face(s, o);
    for (let x = -1200; x < 1200; x += 300) s.quad([x, SEA - 7.05, 640], [x + 300, SEA - 7.05, 640], [x + 300, SEA - 7.05, edgeOf(o) + 30], [x, SEA - 7.05, edgeOf(o) + 30], "stone", 0x1c4a6a);
    return { banks: s.build() as BufferGeometry, water: seaSheet(-1150, 1150, edgeOf(o) - 3, 620), level: SEA };
  },
  *land(p, o) {
    const step = o.lean ? 5 : 2.6;
    const [s, back, e] = [sideOf(o), backOf(o), edgeOf(o)];
    const wide = Math.ceil((s + 74) / step) * step;
    const z1 = back + 4;
    const inside = (x: number, z: number) => z > back - 1 && Math.abs(x) < s + 2;
    const tone = (x: number, z: number, y: number, steep: number): ["field" | "track" | "lawn" | "grass", number?] | null => {
      if (inside(x, z)) return null;
      if (steep > 0.62) return ["track", [0xdcb070, 0xd0a262, 0xe4bc80][Math.floor(chance(Math.floor(x / 7), Math.floor(y / 2.4), 4) * 3)]];
      return y < 0.4 ? ["grass"] : ["lawn", strip(x, z, y)];
    };
    const n = Math.ceil(128 / step);
    const behind = yield* layLandSlowly(-wide, z1 - n * step, wide, z1, step, (x, z) => high(o, x, z) - 0.05, tone);
    // The two arms of the bay beside the town, and the higher land behind everything, coarser.
    const m = Math.ceil((e - 1.7 - z1) / step);
    const arms = [-1, 1].map((q) => layLand(q < 0 ? -wide : s, z1, q < 0 ? -s : wide, z1 + m * step, step, (x, z) => (Math.min(e - 1.8, z) === z ? high(o, x, z) : high(o, x, e - 1.8)) - 0.05, (x, z, y, steep) => (z > e - 2 ? null : tone(x, z, y, steep))));
    const c = 18;
    const w2 = Math.ceil(900 / c) * c;
    yield;
    const far = yield* layLandSlowly(-w2, z1 - n * step - c * 22, w2, z1 - n * step + c, c, (x, z) => high(o, x, z) - 2.2 * smooth(0, c, z - (z1 - n * step)), (x, z) => ["lawn", patch(x, z)]);
    const z0 = z1 - n * step;
    const out = Math.ceil((900 - wide) / c) * c;
    const zs = z0 + Math.floor((e - 2 - z0) / c) * c;
    const sides = [-1, 1].map((q) => layLand(q < 0 ? c - wide - out : wide - c, z0, q < 0 ? c - wide : wide + out - c, zs, c, (x, z) => high(o, x, z) - 0.05 - 0.5 * smooth(c, 0, Math.abs(x) - wide), (x, z) => ["lawn", patch(x, z)]));
    const edge = new Sheet();
    for (const [a, b] of [[-1100, -s], [s, 1100]]) edge.quad([a, -0.3, e - 1.7], [b, -0.3, e - 1.7], [b, -0.3, e - 40], [a, -0.3, e - 40], "lawn", 0xb0b46a);
    // Dry stone walls along every slope: close by from stone to stone, further off in long lines.
    const walls = new Sheet();
    const stone = { colours: [0xf2e8d2, 0xeee2ca, 0xf6eedc], what: "field" as const };
    const free = (x: number, z: number) => !inside(x, z) && z < e - 5 && !p.build.some((b) => Math.abs(b.x - x) < 7.2 * (b.s ?? 1) && Math.abs(b.z - z) < 6.4 * (b.s ?? 1));
    yield;
    yield* dryWalls(walls, (x, z) => high(o, x, z) - 0.05, [-wide, z0, wide, e - 2], o.lean ? 6 : 3, EVERY, { ...stone, tall: 1.15, thick: 0.8 }, free);
    if (!o.lean) yield* dryWalls(walls, (x, z) => high(o, x, z), [-w2, z0 - c * 16, w2, z0], 13, EVERY * 1.5, { ...stone, tall: 1.9, thick: 1.4 }, () => true);
    if (!o.lean) for (const q of [-1, 1]) yield* dryWalls(walls, (x, z) => high(o, x, z), [q < 0 ? -wide - 300 : wide, z0, q < 0 ? -wide : wide + 300, zs - 8], 10, EVERY, { ...stone, tall: 1.4, thick: 1 }, () => true);
    return mergeGeometries([behind, ...arms, far, ...sides, edge.build(), walls.build()]);
  },
  far() {},
  farHaze: 0.3,
  sky: { day: [0x1f78dc, 0x68bcf4, 0xdcf0f8], dusk: [0x43388e, 0xf2866e, 0xffcf8e], night: [0x061230, 0x122a5a, 0x2c4474], ground: 0xe8dcc0, clouds: 4, lift: 0.4, past: 2.4, haze: 0.55 },
  plot: { earth: [0xe8cfa0, 0xd8b880], path: "paving" },
  globe: { land: 0xf0e4cc, sea: true },
};
