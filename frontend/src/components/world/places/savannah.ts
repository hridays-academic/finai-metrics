// Phase 41, group D: the savannah town. Golden grass as far as you can see, flat
// as a table, with trees like open umbrellas; round clay houses painted in bold
// bands under wide roofs of straw. Behind the town three stones as large as houses
// balance on one another, with a stair round them. Giraffes, elephants and zebras
// walk by, stop and graze (walk.ts). Phase 46: a waterhole, tracks of red dust,
// groves, termite mounds and stone hills, and low blue-gold hills with a line of
// flat-topped trees where the plain meets the sky.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BufferAttribute, BufferGeometry } from "three";
import { layRange, layRiver, Sheet, wild } from "../ground";
import { chance } from "../plan";
import type { TownSize } from "../plan";
import { mix } from "./mesa";
import { lane, woods, type Course, type Ring } from "./country";
import { track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, markOf, outside, sideOf, smooth, streamOf } from "./upland";
import { BEASTS, PARTS, walker } from "./walk";

const CLAY = [0xe0935a, 0xf2d3a0, 0xd9774a, 0xf6e6c8, 0xe8b070];
const SPEC: Spec = {
  town: {
    size: { roundHouse: [9.6, 9.6], twinRounds: [13.2, 8.2], clothShop: [9.8, 8.6], tentLodge: [11.6, 10.6], sunHouse: [11, 8.2], grainPot: [6.6, 8] },
    order: ["roundHouse", "clothShop", "twinRounds", "grainPot", "tentLodge", "sunHouse"],
    walls: { roundHouse: CLAY, twinRounds: CLAY, clothShop: CLAY, tentLodge: [0xffffff], sunHouse: CLAY, grainPot: CLAY },
  },
  towers: ["basketTower", "beadTower", "moundTower"],
  glass: [0xffe0b0, 0xd8e8e0, 0xffd0a0],
  flats: ["bomaFlats", "weaveFlats"],
  walls: CLAY,
  hall: ["gatherHall", 0xf2d3a0],
  trees: ["acacia", "acaciab", "baobab", "acaciab", "acacia"],
  hedge: ["goldgrass", 1.8, 0.75, "green"],
  small: ["paintpot", "aloe", "stoolset"],
  behind: ["paintpot", "redstone", "aloe"],
  yard: [["shadecloth", undefined, 0.2], ["paintpot", undefined, 0.1], ["polelantern"], ["aloe", undefined, 0.6]],
  green: [["stoolset", undefined, 0.15], ["polelantern"]],
  side: [["polelantern"], ["paintpot", undefined, 1.4]],
  round: { acacia: 2.6, acaciab: 2, baobab: 2.6, goldgrass: 0.9, shortgrass: 0.6, aloe: 1, redstone: 2, paintpot: 1.1, stoolset: 1.7, shadecloth: 1.9, polelantern: 0.6 },
  swap: { bed: "aloe", topiary: "aloe", bush: "goldgrass", lamp: "polelantern", roadlight: "polelantern", pole: "polelantern", bench: "stoolset", table: "stoolset", pump: "paintpot", fence: "thornfence", veg: "aloe", bridgeS: "logbridge", bridgeM: "logbridge" },
  bed: 0.7,
  floor: "square",
  path: "gravel",
  cars: 4,
  carsAs: { saloon: "jeep", tram: "bus" },
};

/** The waterhole: behind the town, to the right of the balancing stones. */
function hole(o: TownSize) {
  const m = markOf(o, [44, 74]);
  return { x: m.x + (o.type < 5 ? 64 : 104), z: backOf(o) - (o.type < 5 ? 50 : 62), rx: 23, rz: 12.5 };
}
/** How far out its shore is, one way; and 1 at the shore, more outside. */
const shore = (a: number) => 1 + 0.12 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 3 + 2) + 0.03 * Math.sin(a * 7);
const fromHole = (o: TownSize, x: number, z: number) => {
  const h = hole(o);
  const [dx, dz] = [(x - h.x) / h.rx, (z - h.z) / h.rz];
  return Math.hypot(dx, dz) / shore(Math.atan2(dz, dx));
};
/** The tracks: one out past the stones to the hills, one to the water. */
const tracks = (o: TownSize): Course[] => {
  const [back, m, h] = [backOf(o), markOf(o, [44, 74]), hole(o)];
  const from = (m.x + h.x) / 2;
  return [
    (z) => { const t = Math.max(0, back - z); return from - t * 0.22 + Math.sin(t / 52) * 13 * smooth(0, 60, t); },
    (z) => { const t = Math.max(0, back - z); return h.x + h.rx + 22 + t * 0.34 + Math.sin(t / 40 + 1) * 9 * smooth(0, 60, t); },
  ];
};
/** The plain: hardly a swell, so that the sky is the largest thing in it; level where the water and the tracks are. */
function high(o: TownSize, x: number, z: number) {
  const away = outside(o, x, z);
  if (away <= 0) return 0;
  const m = markOf(o, [44, 74]);
  let clear = smooth(26, 60, Math.hypot(x - m.x, z - m.z)) * smooth(1.5, 3, fromHole(o, x, z));
  if (z < backOf(o)) for (const t of tracks(o)) clear *= smooth(3, 22, Math.abs(x - t(z)));
  return ((wild(x / 90, z / 90, 4) + 0.42) * 5 * smooth(8, 90, away) + (wild(x / 30, z / 30, 9) + 0.3) * 1.2 * smooth(6, 40, away)) * clear * (1 - smooth(240, 320, away));
}
/** Rows of flat-topped trees, further and larger, the last before the hills. */
const TREES: Ring[] = [
  { away: 120, kinds: ["flattrees"], open: 0.66, s: 1, step: 46 },
  { away: 250, kinds: ["flattrees"], open: 0.55, s: 1.25, step: 44 },
  { away: 430, kinds: ["flattrees"], open: 0.42, s: 1.6, step: 44 },
  { away: 640, kinds: ["flattrees"], open: 0.34, s: 2, step: 40 },
];
const GRASS = [0xd2a648, 0xddb458, 0xc89a40, 0xe4c06a];

class Savannah extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected bank() {
    const { door } = this.o;
    const { z } = streamOf(this.o);
    this.along(-150, 150, 5.2, (x, i) => {
      const q = z - 3.4 + chance(i, 5) * 0.8;
      const k = i % 7;
      if (k === 0) this.put(this.out.things, "stoolset", x, q - 0.8, { ry: i });
      else if (k === 3) this.put(this.out.things, "polelantern", x, q - 0.7, { ry: Math.PI / 2 });
      else if (k === 2) this.put(this.out.things, "aloe", x, q, { ry: i, s: 1.1 });
      else if (k === 5 && Math.abs(x - door.x) > 26) this.put(this.out.green, "acaciab", x, q - 0.6, { ry: i, s: 0.8 });
      else this.put(this.out.green, k % 2 ? "shortgrass" : "goldgrass", x, q, { ry: i, s: 0.95 });
    }, 5);
  }
  protected nearBank() {
    const { door } = this.o;
    const { z, w } = streamOf(this.o);
    this.along(-130, 130, 3.4, (x, i) => {
      const q = z + w + 4.2 + chance(i, 9) * 4;
      if (q > this.cam[1] - 9 && Math.abs(x - door.x) < 26) return;
      this.put(i % 5 === 2 ? this.out.things : this.out.green, ["goldgrass", "shortgrass", "aloe", "goldgrass", "shortgrass"][i % 5], x, q, { ry: i, s: 1.1 });
    }, 7);
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    this.trim();
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const back = backOf(o);
    const side = sideOf(o);
    const m = markOf(o, [44, 74]);
    const big = type < 3 ? 0.72 : type < 5 ? 0.9 : 1.5;
    this.put(B, "balanceRock", m.x, m.z, { ry: 0.2, s: big });
    const h = hole(o);
    // The herds: each has a way of its own out on the plain, and stops to graze.
    const wide = 1 + Math.max(0, side - 108) / 300;
    const herds: [keyof typeof BEASTS, number, number, number, number, number, number][] = [
      ["zebra", 5, h.x - 6, -88, 58, 11, 2.7],
      ["giraffe", 3, 128 * wide, -64, 46, 11, 5.4],
      ["elephant", 3, -128 * wide, -84, 50, 13, 5.2],
    ];
    const loops = herds.map(([, , x, z, rx, rz]) => Array.from({ length: 96 }, (_, i): [number, number, number] => {
      const a = (i / 96) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(a) * rx + Math.sin(a * 3) * 3, back + z + Math.sin(a) * rz];
      return [px, high(o, px, pz) - 0.03, pz];
    }));
    for (const [n, [kind, many, , , , , gap]] of herds.entries()) {
      const road = track(n % 2 ? loops[n].slice().reverse() : loops[n], true);
      for (let i = 0; i < (lean ? Math.min(many, 3) : many); i++) M.push(...walker(BEASTS[kind], road, i * gap + n * 40, i * 1.1 + n * 9, i % 3 === 2 ? 0.68 : 1, (i % 2 ? 1 : -1) * gap * 0.24));
    }
    // Two elephants and a giraffe at the water, standing.
    const drink: [keyof typeof BEASTS, number, number][] = [["elephant", 0.95, 1], ["elephant", 1.35, 0.68], ["giraffe", 0.4, 1]];
    for (const [i, [kind, a, size]] of drink.slice(0, lean ? 2 : 3).entries()) {
      const at = (r: number): [number, number, number] => [h.x + Math.cos(a) * h.rx * shore(a) * r, -0.03, h.z + Math.sin(a) * h.rz * shore(a) * r];
      const [p, q] = [at(1.75), at(1.2)];
      M.push(...walker(BEASTS[kind], track([p, q, p]), i % 2 ? 0 : 0.2, i * 3, size, 0, true));
    }
    const ways = tracks(o);
    const walked = (x: number, z: number, r: number) => loops.some((l) => l.some((p) => Math.hypot(p[0] - x, p[2] - z) < 3.4 + r));
    const near = (x: number, z: number, r: number) =>
      Math.hypot(x - m.x, z - m.z) < 27 * big + r || fromHole(o, x, z) < 1.5 + r / 16 || (z < back && ways.some((t) => Math.abs(x - t(z)) < 3.4 + r)) || B.some((b) => Math.hypot(b.x - x, b.z - z) < 7 + r) || walked(x, z, r);
    const free = (x: number, z: number, r: number) => z < this.out.road[0] - 11 && !near(x, z, r);
    const stand = (to: typeof G, kind: string, x: number, z: number, s: number, i: number) => this.put(to, kind, x, z, { y: high(o, x, z) - 0.15, ry: i * 1.7, s });
    // Groves: a few large flat-topped trees close together, smaller ones at their edge, open grass between one grove and the next.
    for (let i = 0; i < (lean ? 8 : 21); i++) {
      const beside = i % 4 === 0;
      const cx = beside ? (i % 8 ? -1 : 1) * (side + 24 + chance(i, 41) * 70) : (chance(i, 42) - 0.5) * 2 * (side + 100);
      const cz = beside ? back + chance(i, 43) * (this.out.road[0] - back - 26) : back - 18 - chance(i, 44) * 190;
      for (let q = 0; q < (lean ? 3 : 5); q++) {
        const a = q * 2.4 + i;
        const d = q ? 7 + q * 2.2 : 0;
        const [x, z] = [cx + Math.cos(a) * d, cz + Math.sin(a) * d * 0.8];
        if (!free(x, z, 3.4) || G.slice(-60).some((g) => Math.hypot(g.x - x, g.z - z) < 5.4 && /aca|bao/.test(g.kind))) continue;
        stand(G, q === 0 && i % 5 === 2 ? "baobab" : q < 3 ? "acacia" : "acaciab", x, z, 1.05 + chance(i, q, 45) * 0.55, i + q);
      }
    }
    // Stone hills, mounds, red stones.
    for (const [i, [x, z, s]] of [[-92, -46, 1], [96, -108, 1.35], [-190, -120, 1.5], [214, -56, 1.2], [6, -176, 1.6]].entries()) if (free(x * wide, back + z, 9 * s)) stand(T, "kopje", x * wide, back + z, s, i);
    for (let i = 0; i < (lean ? 9 : 30); i++) {
      const [x, z] = [(chance(i, 61) - 0.5) * 2 * (side + 80), back - 9 - chance(i, 62) * 120];
      if (free(x, z, 1.6)) stand(T, i % 4 === 3 ? "redstone" : "termite", x, z, 0.85 + chance(i, 63) * 0.6, i);
    }
    // Grass in drifts: thick here, thin there, and a fringe round the water.
    for (let i = 0; i < (lean ? 200 : 780); i++) {
      const x = (chance(i, 51) - 0.5) * 2 * (Math.min(side, 230) + 60);
      const z = back - 3 - chance(i, 52) ** 1.25 * 120;
      if (wild(x / 26, z / 26, 12) < -0.12 || near(x, z, -1.4)) continue;
      stand(G, i % 4 ? "goldgrass" : "shortgrass", x, z, 1.05 + chance(i, 53) * 0.7, i);
    }
    for (let i = 0; i < (lean ? 14 : 44); i++) {
      const a = i * 0.77;
      const r = 1.3 + chance(i, 54) * 0.35;
      const [x, z] = [h.x + Math.cos(a) * h.rx * shore(a) * r, h.z + Math.sin(a) * h.rz * shore(a) * r];
      if (Math.sin(a) > 0.72 || drink.some(([, d]) => Math.abs(((a - d + Math.PI * 9) % (Math.PI * 2)) - Math.PI) < 0.24)) continue; // (open towards you, and where they drink)
      stand(G, i % 3 ? "goldgrass" : "shortgrass", x, z, 0.9 + chance(i, 55) * 0.4, i);
    }
    const [r0, r1] = this.out.road;
    for (const w of woods(o, lean ? TREES.filter((_, i) => i !== 1) : TREES, this.cam)) {
      if (w.away < 200 && !free(w.x, w.z, 14)) continue;
      if (w.z > r0 - 14 && w.z < r1 + 14 && Math.abs(w.x) < this.out.wide + 24) continue;
      this.put(G, w.kind, w.x, w.z, { y: high(o, w.x, w.z) - 0.1, ry: w.ry, s: w.s });
    }
  }
  /** The green: a baobab with a ring of stools round it, cloths for shade, painted pots. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.put(this.out.green, "baobab", w * 0.5, -d * 0.56, { s: 1.25 });
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * Math.PI * 2 + 0.3;
      this.put(q % 2 ? this.out.things : this.out.green, ["goldgrass", "paintpot", "shortgrass", "aloe"][q % 4], w * 0.5 + Math.cos(a) * 7.6, -d * 0.56 + Math.sin(a) * 6.2, { ry: a });
    }
    for (let q = 0; q < 2; q++) this.put(this.out.things, "shadecloth", w * (0.24 + q * 0.5), -5.2, { ry: q ? 0.2 : -0.2 });
    for (const x of [0.12, 0.88]) for (const z of [-0.2, -0.86]) this.put(this.out.things, "polelantern", w * x, d * z);
    this.tree(w * 0.12, -d + 4.4, 0.9, 1);
    this.tree(w * 0.9, -d + 4.2, 0.9, 3);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.4 + q * 0.1), 0, Z - 7.6 - (q % 2)], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
}

export const place: Place = {
  id: "savannah",
  base: "/models/places/savannah",
  folk: { own: ["clothseller", "herder", "bushguide"], town: ["tee", "denim", "kurta"] },
  movers: PARTS,
  stirs: ["goldgrass", "shortgrass"],
  ground: {
    grass: [9, 0xd6ac50, 0.95],
    lawn: [9, 0xc4b054, 0.95],
    meadow: [9, 0xd6ac50, 0.95],
    gravel: [23, 0xd08a54, 0.95],
    soil: [23, 0xa8603a, 0.95],
    square: [23, 0xd89a62, 0.95],
    paving: [7, 0xe0b080, 0.85],
    asphalt: [23, 0xb8734a, 0.95],
    stone: [2, 0xd8a878, 0.8],
    kerb: [29, 0xe4c094, 0.8],
    line: [33, 0xf0d8b0, 0.7],
    field: [9, 0xffffff, 1],
  },
  plan: Savannah,
  wet: { body: [0.05, 0.2, 0.24], shore: [0.4, 0.42, 0.26], calm: 0.03 },
  stands: ["logbridge"],
  lights: { balanceRock: [1.6, 42, 6, 7] },
  glows: ["polelantern", "roundHouse", "clothShop"],
  water(p, o) {
    const r = layRiver(p.water, o.type >= 5);
    // The waterhole: rings from its middle out over a shore of dried mud, down into the grass at the end.
    const h = hole(o);
    const L = r.level;
    const s = new Sheet();
    const rings: [number, number, number][] = [[0, L - 1.5, 0x7a6248], [0.6, L - 1, 0x7a6248], [0.88, L - 0.4, 0x94704c], [1, L - 0.01, 0xa87c52], [1.1, L * 0.35, 0xbc8c5c], [1.24, 0.07, 0xc99a66], [1.42, 0.04, 0xd4ac62], [1.5, -0.3, 0xd6ac50]];
    const n = 56;
    const at = (i: number, [k, y]: [number, number, number]) => { const a = (i / n) * Math.PI * 2; return [h.x + Math.cos(a) * h.rx * shore(a) * k, y, h.z + Math.sin(a) * h.rz * shore(a) * k]; };
    const sea: number[] = [h.x, 0, h.z];
    const ix: number[] = [];
    for (let i = 0; i < n; i++) {
      for (let k = 1; k < rings.length; k++) s.quad(at(i + 1, rings[k - 1]), at(i + 1, rings[k]), at(i, rings[k]), at(i, rings[k - 1]), "soil", [rings[k - 1][2], rings[k][2], rings[k][2], rings[k - 1][2]]);
      sea.push(...at(i, [1.03, 0, 0]));
      ix.push(0, 1 + ((i + 1) % n), 1 + i);
    }
    const pool = new BufferGeometry();
    pool.setAttribute("position", new BufferAttribute(new Float32Array(sea), 3));
    pool.setIndex(ix);
    return { banks: mergeGeometries([r.banks, s.build()]), water: mergeGeometries([r.water, pool]), level: L };
  },
  land(_p, o) {
    const back = backOf(o);
    const [one, two] = tracks(o);
    const ruts = (c: Course, z1: number) => [-0.95, 0.95].map((q) => lane((z) => c(z) + q, back - 1, z1, 0.5, 0.09, "soil", 0xc07c4c));
    const bare = (c: Course, z1: number) => lane(c, back - 1, z1, 2.1, 0.05, "soil", 0xd6a05c);
    // Where the plain ends: low hills, gold below and blue above, darker than the sky behind them.
    const hills = (z: number, h: number, deep: number, n: number, near: number, top: number) => layRange(z, deep, (x) => h * (0.4 + 0.9 * (wild(x / 210, n) + 0.5) ** 1.4), o.lean ? 30 : 17, 0.42, "field", 0, (steep, y) => mix(steep > 0.035 ? mix(near, 0x6a5a48, 0.42) : near, top, smooth(h * 0.16, h * 0.62, y)));
    return mergeGeometries([
      layUpland(o, (x, z) => high(o, x, z), (x, z) => (fromHole(o, x, z) < 1.34 ? null : ["field"]), (x, z) => (outside(o, x, z) < 6 ? 0xd6ac50 : GRASS[Math.min(3, Math.max(0, Math.floor((wild(x / 34, z / 34, 7) + 0.5) * 4)))]), [...ruts(one, back - 560), ...ruts(two, back - 420), bare(one, back - 560), bare(two, back - 420)], 330, ["grass"], 7),
      hills(-900, 58, 120, 3, 0xae8c4e, 0x5d7896),
      hills(-810, 30, 80, 8, 0xc09a4e, 0x8b8a72),
    ]);
  },
  far() {},
  farHaze: 0.22,
  sky: { day: [0x3f9ae4, 0x94d0f0, 0xfbeccb], dusk: [0x4a2f78, 0xec5a3c, 0xffb03c], dawn: [0x8a94d8, 0xf8b48c, 0xffe2a0], night: [0x0a1030, 0x1c2250, 0x4a3c60], ground: 0xe0b870, clouds: 4, lift: 0.3, past: 2 },
  air: { kind: "dust", many: 120, colour: 0xf6dca0 },
  plot: { earth: [0xc07a4c, 0xa8603a], path: "gravel" },
  globe: { land: 0xd6ac50 },
};
