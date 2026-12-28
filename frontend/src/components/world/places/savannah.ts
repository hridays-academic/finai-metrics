// Phase 41, group D: the savannah town. Golden grass as far as you can see, flat
// as a table, with trees like open umbrellas; round clay houses painted in bold
// bands under wide roofs of straw. Behind the town three stones as large as houses
// balance on one another, with a stair round them. Giraffes, elephants and zebras
// walk slowly by, far off.
import { wild } from "../ground";
import { chance } from "../plan";
import type { TownSize } from "../plan";
import { pose } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, markOf, outside, sideOf, smooth, streamOf } from "./upland";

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

/** The plain: hardly a swell, so that the sky is the largest thing in it; low hills far off. */
function high(o: TownSize, x: number, z: number) {
  const away = outside(o, x, z);
  if (away <= 0) return 0;
  const m = markOf(o, [44, 74]);
  const clear = smooth(26, 60, Math.hypot(x - m.x, z - m.z));
  return ((wild(x / 90, z / 90, 4) + 0.42) * 5 * smooth(8, 90, away) + (wild(x / 30, z / 30, 9) + 0.3) * 1.2 * smooth(6, 40, away) + smooth(170, 320, away) * (8 + 26 * Math.max(0, wild(x / 120, 5, 3) + 0.2))) * clear;
}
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
    // The herds: each goes round a long slow loop out on the plain, the young behind the old.
    const herds: [string, number, number, number, number, number, number, number][] = [
      ["giraffe", 3, 54, -34, 40, 9, 0.62, 5.6],
      ["elephant", 4, -78, -52, 46, 12, 0.5, 5.4],
      ["zebra", 5, 24, -88, 60, 14, 0.7, 3.6],
      ["giraffe", 3, -150, -96, 60, 16, 0.6, 6],
      ["zebra", 5, 150, -70, 50, 12, 0.7, 3.6],
    ];
    const wide = 1 + Math.max(0, side - 108) / 300;
    const at = (h: (typeof herds)[number], a: number): [number, number] => [h[2] * wide + Math.cos(a) * h[4], back + h[3] + Math.sin(a) * h[5]];
    for (const [n, h] of herds.slice(0, lean ? 3 : 5).entries()) {
      const [kind, many, , , rx, rz, v, gap] = h;
      for (let i = 0; i < (lean ? Math.min(many, 3) : many); i++) {
        const small = i % 3 === 2 ? 0.68 : 1;
        const w = (v / Math.hypot(rx, rz)) * 1.35 * (n % 2 ? -1 : 1);
        M.push({
          kind,
          at: (t, q) => {
            const a = t * w - Math.sign(w) * i * (gap / Math.hypot(rx, rz)) * 1.5 + n;
            const [x, z] = at(h, a);
            pose(q, x, high(o, x, z) - 0.06 + 0.05 * small * Math.abs(Math.sin(t * 1.9 + i)), z, Math.atan2(-Math.cos(a) * rz * w, -Math.sin(a) * rx * w), 0, 0.018 * Math.sin(t * 1.9 + i));
            if (small < 1) q.elements.forEach((e, j) => (j < 11 && j % 4 < 3 ? (q.elements[j] = e * small) : 0));
          },
        });
      }
    }
    // Trees far apart, grass everywhere, red stones; nothing where the herds walk.
    const walked = (x: number, z: number) => herds.some((h) => { const d = Math.hypot((x - h[2] * wide) / h[4], (z - back - h[3]) / h[5]); return Math.abs(d - 1) * h[5] < 4.6; });
    const near = (x: number, z: number, r: number) => Math.hypot(x - m.x, z - m.z) < 27 * big + r || B.some((b) => Math.hypot(b.x - x, b.z - z) < 7 + r) || walked(x, z);
    for (let i = 0; i < (lean ? 26 : 90); i++) {
      const beside = i % 3 === 0;
      const x = beside ? (i % 2 ? -1 : 1) * (side + 8 + chance(i, 41) * 80) : (chance(i, 42) - 0.5) * 2 * (side + 90);
      const z = beside ? back + chance(i, 43) * (this.out.road[0] - back - 16) : back - 10 - chance(i, 44) * 170;
      if (z > this.out.road[0] - 11 || near(x, z, 3) || G.slice(-90).some((g) => Math.hypot(g.x - x, g.z - z) < 11)) continue;
      const k = i % 6;
      this.put(k === 4 ? T : G, ["acacia", "acacia", "acaciab", "baobab", "redstone", "acacia"][k], x, z, { y: high(o, x, z) - 0.15, ry: i, s: (k === 4 ? 1.6 : 1.1) + chance(i, 45) * 0.6 });
    }
    for (let i = 0; i < (lean ? 90 : 420); i++) {
      const x = (chance(i, 51) - 0.5) * 2 * (side + 50);
      const z = back - 4 - chance(i, 52) ** 1.4 * 80;
      if (near(x, z, -1) || Math.abs(x) > 260) continue;
      this.put(G, i % 3 ? "goldgrass" : "shortgrass", x, z, { y: high(o, x, z) - 0.08, ry: i, s: 1.1 + chance(i, 53) * 0.6 });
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
  movers: ["giraffe", "elephant", "zebra"],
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
  land(_p, o) {
    return layUpland(o, (x, z) => high(o, x, z), () => ["field"], (x, z) => (outside(o, x, z) < 6 ? 0xd6ac50 : GRASS[Math.min(3, Math.max(0, Math.floor((wild(x / 34, z / 34, 7) + 0.5) * 4)))]), [], 330, ["grass"], 7);
  },
  far() {},
  farHaze: 0.7,
  sky: { day: [0x3f9ae4, 0x94d0f0, 0xfbeccb], dusk: [0x4a2f78, 0xec5a3c, 0xffb03c], dawn: [0x8a94d8, 0xf8b48c, 0xffe2a0], night: [0x0a1030, 0x1c2250, 0x4a3c60], ground: 0xe0b870, clouds: 4 },
  air: { kind: "dust", many: 120, colour: 0xf6dca0 },
  plot: { earth: [0xc07a4c, 0xa8603a], path: "gravel" },
  globe: { land: 0xd6ac50 },
};
