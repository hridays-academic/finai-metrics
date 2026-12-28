// Phase 41, group C: the crystal cave town. A mining town on the floor of a
// cavern as wide as a valley: violet stone, moss that shines, houses cut out of
// standing stones and split geodes, mushrooms as tall as trees. Ribs of rock
// arch over the land behind it, one beyond another; between them the glow-worms.
// Behind the town a stone as tall as a tower, cracked open and alight inside, and
// small carts that go to and from it on a track.
import { wild } from "../ground";
import { chance } from "../plan";
import type { TownSize } from "../plan";
import { pose, track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, markOf, outside, sideOf, smooth, streamOf } from "./upland";

const BLOCK = [0xb8a4d8, 0xd8a8c4, 0x9fb4dc, 0xd8c4a8];
const SPEC: Spec = {
  town: {
    size: { stoneHouse: [9.4, 9.6], geodeHouse: [9.8, 9], cutterShop: [10.4, 9], winchHouse: [10.4, 9], lanternInn: [11.4, 9.4], prismHouse: [9.8, 8.8], mossHouse: [9.6, 9.6] },
    order: ["geodeHouse", "cutterShop", "stoneHouse", "lanternInn", "prismHouse", "mossHouse", "winchHouse"],
    walls: { stoneHouse: [0xffffff], geodeHouse: [0xffffff], cutterShop: BLOCK, winchHouse: [0xffffff], lanternInn: [0xffffff], prismHouse: [0xffffff], mossHouse: [0xffffff] },
  },
  towers: ["shardTower", "clusterTower", "turnTower"],
  glass: [0xd8c4ff, 0xb4e4ff, 0xffd0ec],
  flats: ["combFlats", "slateFlats"],
  walls: [0xffffff, 0xf0e4ff, 0xe4f0ff],
  hall: ["geodeHall", 0xffffff],
  trees: ["glowcapa", "gemtree", "glowcapb", "glowcapc", "gemtree"],
  hedge: ["glowfern", 1.8, 0.8, "green"],
  small: ["gemsa", "gemsack", "gemsb"],
  behind: ["gemsc", "gemsack", "stoneseat"],
  yard: [["stoneseat", undefined, 0.2], ["gemsack", undefined, 0.1], ["crystallamp"], ["gemsc", undefined, 0.6]],
  green: [["stoneseat", undefined, 0.15], ["crystallamp"]],
  side: [["crystallamp"], ["gemsack", undefined, 1.4]],
  round: { glowcapa: 1.7, glowcapb: 1.5, glowcapc: 1.6, gemtree: 1.8, glowfern: 0.9, gemsa: 1.2, gemsb: 1.2, gemsc: 1.2, gemsack: 1.2, stoneseat: 1.2, crystallamp: 0.6, standstone: 2.6 },
  swap: { bed: "glowfern", topiary: "gemtree", bush: "glowfern", lamp: "crystallamp", roadlight: "crystallamp", pole: "crystallamp", bench: "stoneseat", table: "stoneseat", pump: "gemsack", fence: "brassrail", veg: "glowfern", bridgeS: "slabbridge", bridgeM: "slabbridge" },
  bed: 0.7,
  floor: "square",
  path: "gravel",
  cars: 9,
};

/** The cavern's floor beyond the town: heaped stone, higher and higher towards the walls. */
function high(o: TownSize, x: number, z: number) {
  const out = outside(o, x, z);
  if (out <= 0) return 0;
  const m = markOf(o, [46, 78]);
  const clear = smooth(24, 52, Math.hypot(x - m.x, z - m.z));
  const k = smooth(14, 130, out);
  return (k * (13 + 24 * (wild(x / 80, z / 80, 4) + 0.35)) + smooth(12, 40, out) * (wild(x / 21, z / 21, 8) + 0.35) * 5 + smooth(150, 310, out) * 52) * clear;
}
const ROCKS = [0x4a4274, 0x574d86, 0x665a98, 0x7568a8];

class Crystal extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected bank() {
    const { door } = this.o;
    const { z } = streamOf(this.o);
    this.along(-150, 150, 5.2, (x, i) => {
      const q = z - 3.5 + chance(i, 5) * 0.8;
      const k = i % 7;
      if (k === 0) this.put(this.out.things, "stoneseat", x, q - 0.5, { ry: Math.PI });
      else if (k === 3) this.put(this.out.things, "crystallamp", x, q - 0.6);
      else if (k === 2 || k === 6) this.put(this.out.things, k === 2 ? "gemsb" : "gemsa", x, q, { ry: i, s: 0.9 });
      else if (k === 5 && Math.abs(x - door.x) > 16) this.put(this.out.green, "glowcapb", x, q - 0.6, { ry: i, s: 0.8 });
      else this.put(this.out.green, "glowfern", x, q, { ry: i });
    }, 5);
  }
  protected nearBank() {
    const { door } = this.o;
    const { z, w } = streamOf(this.o);
    this.along(-130, 130, 6.6, (x, i) => {
      const q = z + w + 4.4 + chance(i, 9) * 1.4;
      if (q > this.cam[1] - 9 && Math.abs(x - door.x) < 26) return;
      this.put(i % 2 ? this.out.things : this.out.green, ["glowfern", "gemsa", "glowfern", "gemsc"][i % 4], x, q, { ry: i, s: 1.1 });
    }, 7);
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    this.trim();
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const back = backOf(o);
    const side = sideOf(o);
    // The great stone, its crack towards the town.
    const m = markOf(o, [46, 78]);
    const big = type < 3 ? 0.62 : type < 5 ? 0.76 : 1.3;
    this.put(B, "greatGeode", m.x, m.z, { ry: 0.12, s: big });
    // The ribs of the cavern, one behind another.
    for (const [i, z, s, x] of [[0, -190, 1.2, -46], [1, -300, 1.7, 40]]) {
      const k = 1 + Math.max(0, side - 110) / 380;
      this.put(B, "stoneArch", x, back + z * (0.8 + 0.2 * k), { y: -4, ry: (i - 1) * 0.06, s: s * k });
    }
    // Carts on a track: out of the crack, along behind the houses, round and back.
    const zt = back - 5;
    const [x0, x1] = [Math.max(-side + 16, m.x - 66), Math.min(side - 16, m.x + 88)];
    for (const list of [G, T, B]) for (let q = list.length - 1; q >= 0; q--) if (Math.abs(list[q].z - zt) < (list === B ? 7 : 3) && list[q].x > x0 - 4 && list[q].x < x1 + 4) list.splice(q, 1);
    const n = Math.floor((x1 - x0) / 4);
    for (let i = 0; i < n; i++) this.put(T, "track", x0 + 2 + i * 4, zt);
    const long = n * 4 - 5;
    const line = track([[x0 + 2.5, 1.02, zt], [x0 + 2.5 + long, 1.02, zt]]);
    for (let i = 0; i < (lean ? 2 : 4); i++) {
      // (Each keeps its own stretch: out, a rest, and back.)
      const part = line.long / 2 / (lean ? 2 : 4);
      M.push({ kind: "minecart", at: (t, q) => { const u = (i + 0.5 - 0.42 * Math.cos(t * 0.13 + i * 2.2)) * part; const [x, y, z] = line.at(u); pose(q, x, y, z, 0, 0, 0.008 * Math.sin(t * 6 + i)); } });
    }
    // What grows on the slopes: great crystals, standing stones, mushrooms at their feet.
    const near = (x: number, z: number, r: number) => Math.hypot(x - m.x, z - m.z) < 30 * big + r || Math.abs(z - zt) < 4 + r || B.some((b) => b.kind !== "stoneArch" && Math.hypot(b.x - x, b.z - z) < 7 + r) || [...G, ...T].some((g) => Math.hypot(g.x - x, g.z - z) < 2.6 + r);
    for (let i = 0; i < (lean ? 70 : 230); i++) {
      const beside = i % 3 === 0;
      const x = beside ? (i % 2 ? -1 : 1) * (side + 7 + chance(i, 41) * 70) : (chance(i, 42) - 0.5) * 2 * (side + 70);
      const z = beside ? back + chance(i, 43) * (this.out.road[0] - back - 16) : back - 12 - chance(i, 44) ** 1.2 * 120;
      const k = i % 8;
      const r = k < 3 ? 3 : k === 3 ? 2 : 0.6;
      if (z > this.out.road[0] - 10 || near(x, z, r)) continue;
      const y = high(o, x, z) - 0.25;
      const s = 0.8 + chance(i, 45) * 0.8;
      if (k < 2) this.put(B, k ? "bigshardb" : "bigshard", x, z, { y: y - 0.3, ry: i, s });
      else if (k === 2 || k === 3) this.put(B, "standstone", x, z, { y: y - 0.2, ry: i, s: s * 1.3 });
      else if (k === 4) this.put(T, ["gemsa", "gemsb", "gemsc"][i % 3], x, z, { y, ry: i, s: s * 1.4 });
      else this.put(G, ["glowcapa", "glowcapc", "glowcapb"][k - 5], x, z, { y, ry: i, s });
    }
    // Moths that shine, slowly round the lamps and the caps.
    for (let i = 0; i < (lean ? 6 : 16); i++) {
      const [x, z, r] = [(chance(i, 61) - 0.5) * 70, -8 - chance(i, 62) * 26, 4 + chance(i, 63) * 5];
      const w = (i % 2 ? 1 : -1) * (0.9 / r);
      M.push({ kind: "moth", at: (t, q) => { const a = t * w + i; pose(q, x + Math.sin(a) * r, 8.5 + (i % 5) * 1.1 + Math.sin(t * 0.6 + i) * 0.7, z + Math.cos(a) * r, a + (w > 0 ? 0 : Math.PI), Math.sin(t * 5 + i) * 0.3); } });
    }
  }
  /** The green: moss, a ring of crystals round one great cluster, mushrooms at the corners. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.put(this.out.build, "bigshardb", w * 0.5, -d * 0.58, { s: 0.8 });
    for (let q = 0; q < 9; q++) {
      const a = (q / 9) * Math.PI * 2;
      this.put(q % 3 ? this.out.green : this.out.things, q % 3 ? "glowfern" : ["gemsa", "gemsc", "gemsb"][q / 3], w * 0.5 + Math.cos(a) * 7.6, -d * 0.58 + Math.sin(a) * 6.2, { ry: a });
    }
    for (let q = 0; q < 3; q++) this.put(this.out.things, "stoneseat", w * (0.25 + q * 0.25), -4.2, { ry: 0 });
    for (const x of [0.12, 0.88]) for (const z of [-0.2, -0.86]) this.put(this.out.things, "crystallamp", w * x, d * z);
    for (let q = 0; q < 4; q++) this.tree(w * (0.08 + q * 0.28), -d + 3.4, 1, q);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.3 + q * 0.2), 0, Z - 2.4], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
}

export const place: Place = {
  id: "crystal",
  base: "/models/places/crystal",
  folk: { own: ["crystalminer", "glowgardener", "lampbearer"], town: ["tee", "denim", "hoodie"] },
  movers: ["minecart", "moth"],
  stirs: ["glowfern"],
  ground: {
    grass: [9, 0x4f9c98, 0.95],
    lawn: [9, 0x57aca0, 0.95],
    meadow: [9, 0x4f9c98, 0.95],
    gravel: [23, 0xa494c4, 0.95],
    soil: [23, 0x4a3c66, 0.95],
    square: [21, 0x9c90be, 0.8],
    paving: [7, 0xb4a8d0, 0.75],
    asphalt: [21, 0x6c6390, 0.85],
    stone: [2, 0xb8acd4, 0.8],
    kerb: [29, 0xc8bce0, 0.75],
    line: [33, 0xe8def6, 0.6],
    track: [2, 0x574d86, 0.95],
    field: [2, 0xffffff, 0.95],
  },
  plan: Crystal,
  wet: { body: [0.02, 0.42, 0.5], shore: [0.3, 0.85, 0.85], calm: 0.03 },
  stands: ["slabbridge"],
  lights: { greatGeode: [0, 22, 6, 10], lanternInn: [1.6, 2.7, 4, 3] },
  glows: ["crystallamp", "greatGeode", "glowcapa", "glowcapb", "glowcapc", "gemsa", "gemsb", "gemsc", "mossHouse"],
  land(_p, o) {
    return layUpland(o, (x, z) => high(o, x, z), (_x, _z, y) => (y < 1.2 ? ["grass"] : ["field"]), (x, z) => (high(o, x, z) < 1.2 ? 0x4f9c98 : ROCKS[Math.min(3, Math.max(0, Math.floor((wild(x / 30, z / 30, 7) + 0.5) * 4)))]), [], 330, ["track"], 6.5);
  },
  far() {},
  farHaze: 0.85,
  sky: { day: [0x2a2160, 0x4a3f98, 0x8a86d8], dusk: [0x2a1c58, 0x5a3a90, 0xc080c0], dawn: [0x2c2466, 0x56489c, 0xa494d8], night: [0x0c0a26, 0x18143e, 0x2c2860], ground: 0x8a80b8, clouds: 0, haze: 1.4, cave: true },
  air: { kind: "dust", many: 160, colour: 0xc8fff0 },
  plot: { earth: [0x6c6390, 0x4a4274], path: "gravel" },
  globe: { land: 0x7a68c0 },
};
