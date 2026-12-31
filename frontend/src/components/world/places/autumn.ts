// Phase 41, group D: the autumn hills. Round hills covered in trees of red, amber
// and gold; timbered houses under steep shingled roofs; pumpkins, apples, heaps of
// leaves. Behind the town a long brick viaduct goes from one hill to the next, and
// a small steam train crosses it, into a tunnel and out again.
import { wild } from "../ground";
import { chance } from "../plan";
import type { TownSize } from "../plan";
import { pose, track } from "./moves";
import { woods, type Ring } from "./country";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, outside, sideOf, smooth, streamOf } from "./upland";

const CREAMS = [0xf6e6c4, 0xf0d09a, 0xe8b870, 0xf6ecd8, 0xd89a58];
const SPEC: Spec = {
  town: {
    size: { crossHouse: [10.4, 9.8], longBarn: [9.8, 10.6], ciderMill: [11, 8.8], cornerInn: [10.8, 9.2], tinyStation: [13, 7.4], millCottage: [10.6, 8] },
    order: ["crossHouse", "cornerInn", "millCottage", "ciderMill", "longBarn", "tinyStation"],
    walls: { crossHouse: CREAMS, longBarn: [0xffffff], ciderMill: CREAMS, cornerInn: CREAMS, tinyStation: CREAMS, millCottage: CREAMS },
  },
  towers: ["latticeTower", "leafTower", "stackTower"],
  glass: [0xf0dcb4, 0xffd090, 0xc8dce4],
  flats: ["gableFlats", "brickLofts"],
  walls: [0xffffff, 0xf6ecd8, 0xf0dcc0],
  hall: ["marketHall", 0xffffff],
  trees: ["maplered", "maplegold", "mapleamber", "birchgold", "maplered"],
  hedge: ["rustbush", 1.5, 0.8, "green"],
  small: ["pumpkins", "leafpile", "handcart"],
  behind: ["leafpile", "pumpkins", "logbench"],
  yard: [["logbench", undefined, 0.2], ["handcart", undefined, 0.1], ["oldlamp"], ["pumpkins", undefined, 0.3]],
  green: [["logbench", undefined, 0.15], ["oldlamp"]],
  side: [["oldlamp"], ["leafpile", undefined, 1.4]],
  round: { maplered: 2, mapleamber: 2.2, maplegold: 1.8, birchgold: 1.5, darkpine: 1.6, rustbush: 0.8, pumpkins: 1.5, leafpile: 1.4, handcart: 1.5, oldlamp: 0.6, logbench: 1.2 },
  swap: { bed: "rustbush", topiary: "maplegold", bush: "rustbush", lamp: "oldlamp", roadlight: "oldlamp", pole: "oldlamp", bench: "logbench", table: "logbench", pump: "pumpkins", fence: "splitrail", veg: "pumpkins", bridgeS: "coveredbridge", bridgeM: "coveredbridge" },
  bed: 0.75,
  floor: "gravel",
  path: "gravel",
  cars: 4,
  carsAs: { tram: "bus" },
};

/** The railway: how far behind the town, how high, how large, how long it is between its two hills. */
function rail(o: TownSize) {
  const s = o.type < 3 ? 0.62 : o.type < 5 ? 0.75 : 1.4;
  const n = Math.ceil((Math.min(sideOf(o), 250) * 1.75) / (24 * s));
  return { z: backOf(o) - (o.type < 5 ? 34 : 60), y: 24 * s, s, n, half: n * 12 * s };
}
function high(o: TownSize, x: number, z: number) {
  const away = outside(o, x, z);
  if (away <= 0) return 0;
  const r = rail(o);
  const k = smooth(12, 130, away);
  // The valley the viaduct crosses, open to the town; round hills beyond it and to both sides.
  const open = smooth(10, 70, r.z - z) + smooth(r.half * 0.75, r.half + 30, Math.abs(x));
  let h = k * (8 + 20 * (wild(x / 96, z / 96, 4) + 0.36)) * Math.min(1, 0.12 + open);
  // The two hills it goes into.
  const e = (Math.abs(x) - r.half - 26 * r.s) / (44 * r.s + 6);
  const f = (z - r.z) / (40 * r.s + 6);
  const hill = Math.exp(-(e * e + f * f) * 1.1) * (r.y + 17 * r.s);
  h = Math.max(h, hill * smooth(0, 10, away));
  // (Nothing of the hill stands on the line in front of the tunnel.)
  const on = smooth(5 * r.s + 3, 5 * r.s, Math.abs(z - r.z)) * smooth(r.half + 4 * r.s, r.half - 1, Math.abs(x));
  return h * (1 - on) + Math.min(h, r.y - 3.5 * r.s) * on;
}
const HILLS = [0xa85a24, 0xc87a2c, 0xb8923a, 0x8f9a44, 0xd89a3a];

/** The woods beyond the valley, to the horizon. */
const WOODS: Ring[] = [
  { away: 150, kinds: ["woodamber", "woodred", "woodgold"], open: 0.5, s: 1 },
  { away: 215, kinds: ["woodred", "woodgold", "woodamber"], open: 0.42, s: 1.2 },
  { away: 300, kinds: ["woodgold", "woodamber", "woodred"], open: 0.36, s: 1.45 },
  { away: 410, kinds: ["woodamber", "woodred", "woodgold"], open: 0.3, s: 1.75 },
  { away: 550, kinds: ["woodred", "woodgold", "woodamber"], open: 0.2, s: 2.1 },
  { away: "rim", kinds: ["woodamber", "woodred", "woodgold", "woodred"], open: 0, s: 2.6 },
];
/** Fields and pasture between the woods. */
const FIELDS = [0xb8a44c, 0xa8a04c, 0xc8a850, 0x9c9c48, 0xb8904a];

class Autumn extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected bank() {
    const { door } = this.o;
    const { z } = streamOf(this.o);
    this.along(-150, 150, 5.2, (x, i) => {
      const q = z - 3.4 + chance(i, 5) * 0.8;
      const k = i % 7;
      if (k === 0) this.put(this.out.things, "logbench", x, q - 0.6, { ry: Math.PI });
      else if (k === 3) this.put(this.out.things, "oldlamp", x, q - 0.7);
      else if (k === 2) this.put(this.out.things, "pumpkins", x, q, { ry: i, s: 0.8 });
      else if (k === 5 && Math.abs(x - door.x) > 26) this.put(this.out.green, "birchgold", x, q - 0.6, { ry: i, s: 0.8 });
      else this.put(this.out.green, "rustbush", x, q, { ry: i });
    }, 7.4);
  }
  protected nearBank() {
    const { door } = this.o;
    const { z, w } = streamOf(this.o);
    this.along(-130, 130, 5.8, (x, i) => {
      const q = z + w + 4.6 + chance(i, 9) * 2;
      if (q > this.cam[1] - 9 && Math.abs(x - door.x) < 26) return;
      this.put(i % 4 === 3 ? this.out.things : this.out.green, ["rustbush", "rustbush", "rustbush", "leafpile"][i % 4], x, q, { ry: i, s: 1.1 });
    }, 8);
  }
  protected behind() {
    const o = this.o;
    const { lean } = o;
    this.trim();
    const [G, B, M] = [this.out.green, this.out.build, this.out.movers];
    const back = backOf(o);
    const side = sideOf(o);
    const r = rail(o);
    for (let i = 0; i < r.n; i++) this.put(B, "viaduct", -r.half + (i + 0.5) * 24 * r.s, r.z, { s: r.s });
    for (const q of [-1, 1]) this.put(B, "tunnel", q * r.half, r.z, { s: r.s, ry: q > 0 ? Math.PI : 0 });
    // The train: over the viaduct, into the hill, and back the other way deep under the ground.
    const far = r.half + 34 * r.s;
    const line = track([[-far, r.y, r.z], [far, r.y, r.z], [far + 20, r.y - 8, r.z], [far + 20, -46, r.z], [-far - 20, -46, r.z], [-far - 20, r.y - 8, r.z]]);
    const cars: [string, number][] = [["steamer", 0], ["coach", 10.7], ["coach", 20.1], ["coach", 29.5]];
    for (const [k, gap] of cars.slice(0, lean ? 3 : 4)) {
      M.push({
        kind: k,
        at: (t, q) => {
          const [x, y, z] = line.at(t * 5.2 * Math.sqrt(r.s) + far * 0.8 - gap * r.s);
          pose(q, x, y + 0.2 * r.s, z, 0, 0.006 * Math.sin(t * 3 + gap));
          q.elements.forEach((e, j) => (j < 11 && j % 4 < 3 ? (q.elements[j] = e * r.s) : 0));
        },
      });
    }
    // Geese in a line, going round the valley.
    for (let i = 0; i < (lean ? 5 : 9); i++) {
      const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      M.push({ kind: "goose", at: (t, q) => { const R = side * 0.7 + 20; const a = t * (4.2 / R) - Math.abs(row) * (2.6 / R); pose(q, Math.sin(a) * (R + row * 2), 36 + Math.sin(t * 0.4 + i) * 0.6, back - 6 + Math.cos(a) * (R * 0.5 + row * 2), a, Math.sin(t * 4 + i * 1.3) * 0.1); } });
    }
    // The woods: thick on the hills, a tree here and there in the valley.
    const under = (x: number, z: number, m: number) => Math.abs(z - r.z) < 4 * r.s + m && Math.abs(x) < r.half + 14 * r.s;
    const near = (x: number, z: number) => under(x, z, 3.4) || B.some((b) => b.kind !== "viaduct" && b.kind !== "tunnel" && Math.hypot(b.x - x, b.z - z) < 8.4) || G.some((g) => Math.hypot(g.x - x, g.z - z) < 4.3);
    for (let i = 0; i < (lean ? 130 : o.type >= 7 ? 560 : 640); i++) {
      const beside = i % 3 === 0;
      const x = beside ? (i % 2 ? -1 : 1) * (side + 7 + chance(i, 41) * 70) : (chance(i, 42) - 0.5) * 2 * (side + 130);
      const z = beside ? back + chance(i, 43) * (this.out.road[0] - back - 14) : back - 6 - chance(i, 44) ** 1.1 * 215;
      if (z > this.out.road[0] - 10 || near(x, z)) continue;
      const valley = z > r.z && Math.abs(x) < r.half * 0.8;
      if (valley && i % 4) continue;
      this.put(G, ["maplered", "mapleamber", "maplegold", "darkpine", "mapleamber", "birchgold", "maplered"][i % 7], x, z, { y: high(o, x, z) - 0.2, ry: i, s: 1 + chance(i, 45) * 0.7 });
    }
    for (const w of woods(o, lean ? WOODS.filter((_, i) => i % 2) : WOODS, this.cam)) {
      const c = 14 * w.s;
      if (Math.abs(w.z - r.z) < 4 * r.s + 8 * w.s && Math.abs(w.x) < r.half + 14 * r.s + c) continue;
      const [r0, r1] = this.out.road;
      if (w.z > r0 - 14 && w.z < r1 + 14 && Math.abs(w.x) < this.out.wide + 16) continue;
      if (w.away < 300 && (outside(o, w.x, w.z) < c + 8 || B.some((b) => b.kind !== "viaduct" && Math.hypot(b.x - w.x, b.z - w.z) < 8 + c))) continue;
      this.put(G, w.kind, w.x, w.z, { y: high(o, w.x, w.z) - 0.3, ry: w.ry, s: w.s });
    }
    // The two hills the train goes into are wooded all over, thickest on the side you see.
    for (const q of [-1, 1]) for (let i = 0; i < (lean ? 40 : 190); i++) {
      const [a, d] = [chance(i, 46, q) * 6.283, Math.sqrt(chance(i, 47, q))];
      const x = q * (r.half + 26 * r.s) + Math.cos(a) * d * 62 * r.s;
      const z = r.z + Math.sin(a) * d * 64 * r.s;
      const line = Math.abs(z - r.z) < 4 * r.s && q * x < r.half + 12 * r.s;
      if (line || outside(o, x, z) < 9 || B.some((b) => b.kind !== "viaduct" && Math.hypot(b.x - x, b.z - z) < 7) || G.some((g) => Math.hypot(g.x - x, g.z - z) < 3.6)) continue;
      this.put(G, ["maplered", "mapleamber", "maplegold", "mapleamber", "darkpine"][i % 5], x, z, { y: high(o, x, z) - 0.2, ry: i, s: 0.95 + chance(i, 48) * 0.6 });
    }
  }
  /** The green: a great maple over a ring of benches, pumpkins for sale, heaps of leaves. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.put(this.out.green, "maplered", w * 0.5, -d * 0.56, { s: 1.7 });
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * Math.PI * 2 + 0.3;
      this.put(this.out.things, ["logbench", "leafpile", "pumpkins"][q % 3], w * 0.5 + Math.cos(a) * 7, -d * 0.56 + Math.sin(a) * 6, { ry: q % 3 ? a : -a + Math.PI / 2 });
    }
    this.put(this.out.things, "handcart", w * 0.26, -4.8, { ry: 0.3 });
    this.put(this.out.things, "pumpkins", w * 0.74, -4.6);
    for (const x of [0.12, 0.88]) for (const z of [-0.2, -0.86]) this.put(this.out.things, "oldlamp", w * x, d * z);
    this.tree(w * 0.1, -d + 4.2, 1, 1);
    this.tree(w * 0.9, -d + 4.2, 1, 3);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.38 + q * 0.1), 0, Z - 3.6 - (q % 2)], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
}

export const place: Place = {
  id: "autumn",
  base: "/models/places/autumn",
  folk: { own: ["scarfcoat", "trainguard", "applepicker"], town: ["tee", "denim", "hoodie"] },
  movers: ["steamer", "coach", "goose"],
  stirs: ["rustbush"],
  ground: {
    grass: [9, 0xa8a04c, 0.95],
    lawn: [9, 0x9ca048, 0.95],
    meadow: [9, 0xa8a04c, 0.95],
    gravel: [23, 0xc8a478, 0.95],
    soil: [23, 0x6a4630, 0.95],
    square: [21, 0xc8b494, 0.85],
    paving: [7, 0xd0bc9a, 0.8],
    asphalt: [21, 0x968878, 0.9],
    stone: [2, 0xc0ae92, 0.8],
    kerb: [29, 0xd0c0a4, 0.75],
    field: [9, 0xffffff, 1],
  },
  plan: Autumn,
  wet: { body: [0.02, 0.14, 0.18], shore: [0.3, 0.32, 0.2], calm: 0.03 },
  stands: ["coveredbridge"],
  glows: ["oldlamp", "cornerInn", "tinyStation"],
  land(_p, o) {
    return layUpland(o, (x, z) => high(o, x, z), () => ["field"], (x, z) => (high(o, x, z) < 1.4 ? 0xa8a04c : HILLS[Math.min(4, Math.max(0, Math.floor((wild(x / 32, z / 32, 7) + 0.5) * 5)))]), [], 330, ["field", 0xa8a04c, (x, z) => FIELDS[Math.floor(chance(x, z, 91) * FIELDS.length)]], 5.5);
  },
  far() {},
  farHaze: 0.32,
  sky: { day: [0x2f86d8, 0x86c4ec, 0xf6ead2], dusk: [0x46307e, 0xe8624c, 0xffb24e], dawn: [0x8a98d8, 0xf6b698, 0xffe0b0], ground: 0xc89a58, clouds: 6, lift: 0.4, past: 2.4, haze: 0.55 },
  air: { kind: "petal", many: 130, colour: 0xe88a34 },
  plot: { earth: [0x7a5238, 0x5a4030], path: "gravel" },
  globe: { land: 0xc87a2c },
};
