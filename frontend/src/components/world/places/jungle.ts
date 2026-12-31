// Phase 41, group C: the jungle treehouse town. Deep green floor, trees with
// roots like walls, and the houses up in them: round huts on ringed decks, pods
// that hang, a lodge on poles. Behind the town the oldest tree of the forest,
// with a ramp wound round its trunk and huts all the way up. Baskets go to and
// fro on ropes between the trees; parrots cross the sky.
import { wild } from "../ground";
import { chance } from "../plan";
import type { TownSize } from "../plan";
import { woods, type Ring } from "./country";
import { pose, reach } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, markOf, outside, sideOf, smooth, streamOf } from "./upland";

const CLOTH = [0xffffff, 0xf4e2b8, 0xffd9a8, 0xe2f0c8];
const SPEC: Spec = {
  town: {
    size: { trunkHut: [10, 10], twinHuts: [14.4, 7.8], rootHouse: [11.4, 11], stiltLodge: [12.8, 9.6], ladderLoft: [7.8, 8.4], podHouse: [14.2, 8], leafMarket: [11.2, 11.6], drumHouse: [10.4, 10.4] },
    order: ["trunkHut", "rootHouse", "stiltLodge", "podHouse", "leafMarket", "twinHuts", "ladderLoft", "drumHouse"],
    walls: { trunkHut: CLOTH, twinHuts: CLOTH, rootHouse: [0xffffff], stiltLodge: CLOTH, ladderLoft: [0xffffff], podHouse: [0xffffff], leafMarket: [0xffffff], drumHouse: [0xffffff] },
  },
  towers: ["trunkTower", "budTower", "mossTower"],
  glass: [0xb8dcc0, 0xd4e8c4, 0xa8d4c4],
  flats: ["vineFlats", "nestFlats"],
  walls: [0xffffff, 0xf4e8d0, 0xf0f4dc],
  hall: ["canopyHall", 0xffffff],
  trees: ["kapok", "treefern", "figtree", "bigleaf", "treefern"],
  hedge: ["heliconia", 1.9, 0.78, "green"],
  small: ["fruitcart", "mossboulder", "gourdlamp"],
  behind: ["mossboulder", "fruitcart", "logseat"],
  yard: [["logseat", undefined, 0.2], ["fruitcart", undefined, 0.1], ["gourdlamp"], ["mossboulder", undefined, 0.6]],
  green: [["logseat", undefined, 0.15], ["gourdlamp"]],
  side: [["gourdlamp"], ["fruitcart", undefined, 1.4]],
  round: { kapok: 2, figtree: 2, treefern: 2.1, bigleaf: 1.3, heliconia: 1, fernclump: 0.9, mossboulder: 1.4, gourdlamp: 0.7, logseat: 1.2, fruitcart: 1.3 },
  swap: { bed: "heliconia", topiary: "treefern", bush: "bigleaf", lamp: "gourdlamp", roadlight: "gourdlamp", pole: "gourdlamp", bench: "logseat", table: "logseat", pump: "fruitcart", fence: "polefence", veg: "fernclump", bridgeS: "ropearch", bridgeM: "ropearch" },
  bed: 0.5,
  floor: "gravel",
  path: "gravel",
  cars: 4,
  carsAs: { tram: "bus" },
};

/** The land behind: long low folds. What makes its outline is the canopy that stands on it. */
function high(o: TownSize, x: number, z: number) {
  const out = outside(o, x, z);
  if (out <= 0) return 0;
  const mark = markOf(o, [44, 74]);
  const clear = smooth(26, 58, Math.hypot(x - mark.x, z - mark.z));
  return smooth(16, 150, out) * (6 + 22 * (wild(x / 120, z / 120, 4) + 0.4)) * clear;
}
/** The forest floor: dark under the trees, lighter where the sun comes in. */
const LEAVES = [0x2f6634, 0x356f34, 0x3f7f38, 0x4b8e3e, 0x5a9c44];
const leaves = (x: number, z: number) => LEAVES[Math.min(4, Math.max(0, Math.floor((wild(x / 38, z / 38, 7) + 0.5) * 5)))];
/** The canopy: closed from the town's edge to the horizon, taller trees standing out of it. */
const CANOPY: Ring[] = [
  { away: 66, kinds: ["canopylow", "canopytall", "canopybright"], open: 0.42, s: 0.9 },
  { away: 104, kinds: ["canopybright", "canopylow", "canopytall"], open: 0.3, s: 1 },
  { away: 150, kinds: ["canopylow", "canopytall", "canopybright"], open: 0.2, s: 1.1 },
  { away: 205, kinds: ["canopytall", "canopybright", "canopylow"], open: 0.14, s: 1.25 },
  { away: 275, kinds: ["canopylow", "canopybright", "canopytall"], open: 0.1, s: 1.45 },
  { away: 360, kinds: ["canopybright", "canopytall", "canopylow"], open: 0.08, s: 1.65 },
  { away: 460, kinds: ["canopytall", "canopylow", "canopybright"], open: 0.05, s: 1.9 },
  { away: 590, kinds: ["canopylow", "canopybright", "canopytall"], open: 0.03, s: 2.2 },
  { away: "rim", kinds: ["canopytall", "canopylow", "canopybright", "canopytall"], open: 0, s: 2.6 },
];

class Jungle extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected bank() {
    const { type, door } = this.o;
    const { z } = streamOf(this.o);
    // Along the brook (a river, with the city): ferns, stones, lamps; the odd great tree.
    this.along(-150, 150, 5.2, (x, i) => {
      const q = z - 3.4 + chance(i, 5) * 0.9;
      const k = i % 7;
      if (k === 0) this.put(this.out.things, "mossboulder", x, q, { ry: i, s: 0.9 });
      else if (k === 3) this.put(this.out.things, "gourdlamp", x, q - 0.8, { ry: Math.PI / 2 });
      else if (k === 5 && Math.abs(x - door.x) > (type < 5 ? 16 : 26)) this.put(this.out.green, "treefern", x, q - 0.8, { ry: i, s: 0.85 });
      else this.put(this.out.green, k % 2 ? "fernclump" : "heliconia", x, q, { ry: i, s: 1.1 });
    }, 5);
  }
  protected nearBank() {
    const { door } = this.o;
    const { z, w } = streamOf(this.o);
    this.along(-130, 130, 6.4, (x, i) => {
      const q = z + w + 4.4 + chance(i, 9) * 1.6;
      if (q > this.cam[1] - 9 && Math.abs(x - door.x) < 26) return;
      this.put(this.out.green, ["bigleaf", "fernclump", "heliconia", "fernclump"][i % 4], x, q, { ry: i, s: 1.1 });
    }, 7);
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    this.trim();
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const back = backOf(o);
    const side = sideOf(o);
    // The great tree, on level ground of its own.
    const mark = markOf(o, [44, 74]);
    const big = type < 3 ? 0.62 : type < 5 ? 0.74 : 1.15;
    this.put(B, "greatKapok", mark.x, mark.z, { ry: 0.6, s: big });
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.3;
      this.put(G, ["fernclump", "bigleaf", "treefern"][i % 3], mark.x + Math.sin(a) * 19 * big, mark.z + Math.cos(a) * 19 * big, { ry: i, s: 1.2 });
    }
    // Ropes from its lowest arms to posts at both sides of the town, and baskets along them.
    const top: [number, number, number] = [mark.x, 21 * big, mark.z + 6 * big];
    const ends: [number, number][] = [[Math.max(-side + 14, mark.x - 62), back + 6], [Math.min(side - 14, mark.x + 92), back + 5], [mark.x + 26, back + 7]];
    ends.slice(0, lean ? 2 : 3).forEach(([x, z], i) => {
      for (const list of [G, T, B]) for (let q = list.length - 1; q >= 0; q--) if (Math.hypot(list[q].x - x, list[q].z - z) < (list === B ? 9 : 4)) list.splice(q, 1);
      this.put(B, "ropepost", x, z, { ry: Math.atan2(-(top[2] - z), top[0] - x) });
      const low: [number, number, number] = [x, 9, z];
      const dir = Math.atan2(-(top[2] - low[2]), top[0] - low[0]);
      M.push({ kind: "ropeway", at: (_t, m) => reach(m, low, top) });
      M.push({
        kind: "basket",
        at: (t, m) => {
          const u = 0.08 + 0.78 * (0.5 - 0.5 * Math.cos(t * 0.11 + i * 2));
          pose(m, low[0] + (top[0] - low[0]) * u, low[1] + (top[1] - low[1]) * u, low[2] + (top[2] - low[2]) * u, dir, Math.sin(t * 0.9 + i) * 0.05);
        },
      });
    });
    // Parrots, in threes, round the great tree and over the town.
    for (let i = 0; i < (lean ? 3 : 9); i++) {
      const g = Math.floor(i / 3);
      const r = 46 + g * 16;
      M.push({
        kind: "parrot",
        at: (t, m) => {
          const a = -t * (0.16 - g * 0.02) + g * 2.1 - (i % 3) * 0.09;
          const [cx, cz] = [mark.x * 0.6, back + 4 - g * 10];
          pose(m, cx + Math.sin(a) * (r + (i % 3) * 3), 27 + g * 7 + Math.sin(t * 0.7 + i) * 1.2, cz + Math.cos(a) * r * 0.7, a, Math.sin(t * 7 + i * 2) * 0.16 - 0.2);
        },
      });
    }
    // Further off, the canopy.
    for (const w of woods(o, lean ? CANOPY.filter((_, i) => i % 2 === 0) : CANOPY, this.cam)) {
      const [r0, r1] = this.out.road;
      const c = 14 * w.s;
      if (w.z > r0 - 14 && w.z < r1 + 14 && Math.abs(w.x) < this.out.wide + 16) continue;
      if (w.away < 200 && (outside(o, w.x, w.z) < c + 8 || Math.hypot(w.x - mark.x, w.z - mark.z) < 24 * big + c || B.some((b) => Math.hypot(b.x - w.x, b.z - w.z) < 9 + c))) continue;
      this.put(G, w.kind, w.x, w.z, { y: high(o, w.x, w.z) - 0.3, ry: w.ry, s: w.s });
    }
    // The forest begins where the houses end: tall trees, then ferns under them, then the hills.
    const near = (x: number, z: number) => Math.hypot(x - mark.x, z - mark.z) < 24 * big || B.some((b) => Math.hypot(b.x - x, b.z - z) < 8.5) || G.some((g) => Math.hypot(g.x - x, g.z - z) < 4.2);
    const n = lean ? 60 : 300;
    for (let i = 0; i < n; i++) {
      const beside = i % 3 === 0;
      const x = beside ? (i % 2 ? -1 : 1) * (side + 6 + chance(i, 41) * 60) : (chance(i, 42) - 0.5) * 2 * (side + 110);
      const z = beside ? back + chance(i, 43) * (this.out.road[0] - back - 14) : back - 5 - chance(i, 44) ** 1.3 * 190;
      if (near(x, z) || z > this.out.road[0] - 9) continue;
      this.put(G, ["kapok", "kapok", "figtree", "treefern", "kapok"][i % 5], x, z, { y: high(o, x, z) - 0.2, ry: i, s: 1.15 + chance(i, 45) * 0.75 });
    }
    for (let i = 0; i < (lean ? 20 : 90); i++) {
      const x = (chance(i, 52) - 0.5) * 2 * (side + 20);
      const z = back - 3 - chance(i, 53) * 22;
      if (!near(x, z)) this.put(G, ["fernclump", "bigleaf", "heliconia"][i % 3], x, z, { y: high(o, x, z) - 0.05, ry: i, s: 1.2 });
    }
  }
  /** The green: a ring of logs round a drum on a low round of stones, tree ferns at the corners. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    const [cx, cz] = [w * 0.5, -d * 0.52];
    this.put(this.out.build, "drumHouse", cx, cz - 2.4, { tint: 0xffffff, s: 0.9 });
    for (const q of [-1, 0, 1]) this.put(this.out.things, "logseat", cx + q * 5.4, cz + 5.6 - Math.abs(q) * 1.6, { ry: Math.PI - q * 0.5 });
    for (const x of [0.1, 0.9]) for (const z of [-0.16, -0.88]) this.put(this.out.things, "gourdlamp", w * x, d * z);
    for (const [x, z, k] of [[0.08, -0.5, 1], [0.93, -0.52, 1], [0.3, -0.93, 0], [0.72, -0.95, 2]] as const) this.tree(w * x, d * z, 1, k);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + cx + (q - 1) * 2.6, 0, Z + cz + 3.8 - (q % 2) * 0.4], face: Math.PI + (q - 1) * -0.5, wave: q === 1 });
  }
}

export const place: Place = {
  id: "jungle",
  base: "/models/places/jungle",
  folk: { own: ["leafcape", "climber", "fruitpicker"], town: ["tee", "denim", "saree"] },
  movers: ["basket", "ropeway", "parrot"],
  stirs: ["treefern", "bigleaf"],
  ground: {
    grass: [9, 0x5c9a48, 0.95],
    lawn: [9, 0x64a64a, 0.95],
    meadow: [9, 0x579444, 0.95],
    gravel: [23, 0xc4a478, 0.95],
    soil: [23, 0x5c4030, 0.95],
    square: [21, 0xc0b494, 0.85],
    paving: [7, 0xc8bc9c, 0.8],
    asphalt: [6, 0x6a685e, 0.9],
    stone: [2, 0x9aa690, 0.8],
    kerb: [29, 0xb0ac94, 0.75],
    field: [9, 0xffffff, 1],
  },
  plan: Jungle,
  wet: { body: [0.02, 0.16, 0.1], shore: [0.12, 0.36, 0.2], calm: 0.03 },
  stands: ["ropearch"],
  lights: { greatKapok: [0, 14, 8, 8] },
  glows: ["gourdlamp", "greatKapok", "trunkHut", "leafMarket", "rootHouse"],
  land(_p, o) {
    return layUpland(o, (x, z) => high(o, x, z), (_x, _z, y) => (y < 0.6 ? ["grass"] : ["field"]), leaves, [], 330, ["field", 0x3a7836], 7);
  },
  far() {},
  farHaze: 0.32,
  sky: { day: [0x2a92dc, 0x7ccbea, 0xdcf0dc], dusk: [0x2f3f7e, 0xe08a62, 0xffcf86], night: [0x06142a, 0x0c2a42, 0x1c4a4a], ground: 0x7fae70, clouds: 5, lift: 0.4, past: 2.4, haze: 0.55 },
  plot: { earth: [0x6a4a34, 0x5c5a48], path: "gravel" },
  globe: { land: 0x3f9a44 },
};
