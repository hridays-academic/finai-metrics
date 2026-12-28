// Phase 41, group B: the red canyon. The town stands on the canyon's floor beside
// a turquoise river deep in a gorge of its own, crossed by a rope bridge. Homes
// are let into boulders and ledges. Behind it one long arch of rock crosses the
// sky with a small village hung under it, and past that the canyon's own walls
// go up in steps, red over cream over red. Balloons drift by.
import { layRiver, SOFT, wild, type Bank } from "../ground";
import { chance } from "../plan";
import type { TownPlan, TownSize } from "../plan";
import { pose } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, markOf, outside, sideOf, smooth } from "./upland";

const LIME = [0xf7ead2, 0xf0c498, 0xe8ab78, 0xf3dcc0];
const BALLOONS = [0x1fa79e, 0xe8483a, 0xf0a92e, 0x3f7fc8, 0xe87aa0];
const SPEC: Spec = {
  town: {
    size: { boulderHome: [11, 11], porchHouse: [12.2, 10.8], tradePost: [11.4, 10.8], millHouse_: [12.6, 9], tankHouse: [9.4, 9], ledgeHome: [12.2, 10.4], smithShed: [12.8, 9], capHouse: [10.4, 10.2], halt: [14, 8] },
    order: ["boulderHome", "porchHouse", "capHouse", "tradePost", "ledgeHome", "tankHouse", "smithShed", "halt"],
    walls: { boulderHome: [0xffffff], porchHouse: LIME, tradePost: [0x2aa39a, 0xf0b44a, 0xe8785a], millHouse_: LIME, tankHouse: LIME, ledgeHome: LIME, smithShed: LIME, capHouse: LIME, halt: [0x2aa39a, 0xe8b45a] },
    aside: { smithShed: 0.6 },
  },
  towers: ["strataTower", "slotTower", "balanceTower"],
  glass: [0x9fd8d4, 0xffd9b8, 0xb8dce8],
  flats: ["caveFlats", "ledgeFlats"],
  walls: LIME,
  hall: ["trestleHall", 0xffffff],
  trees: ["juniper", "aspen", "cactus", "juniper", "aspen"],
  hedge: ["sage", 1.8, 0.8, "green"],
  small: ["pot", "agave", "pads"],
  behind: ["redrock", "agaveflower", "orecart"],
  yard: [["seat", undefined, 0.2], ["pot", undefined, 0.1], ["oillamp"], ["agaveflower", undefined, 0.6]],
  green: [["firering", undefined, 0.15], ["oillamp"]],
  side: [["oillamp"], ["pot", undefined, 1.4]],
  round: { juniper: 2, aspen: 1.4, cactus: 1.3, pads: 1.2, sage: 0.8, agave: 1.1, agaveflower: 1.1, redrock: 2.3, pot: 1.1, seat: 1.7, firering: 1.9, orecart: 1.9, oillamp: 0.6 },
  swap: { bed: "agave", topiary: "agaveflower", bush: "sage", lamp: "oillamp", roadlight: "oillamp", pole: "oillamp", bench: "seat", bridgeS: "ropewalk", bridgeM: "ropewalk", table: "firering", pump: "pot", fence: "polerail", veg: "agave" },
  floor: "square",
  path: "gravel",
  cars: 5,
  carsAs: { saloon: "jeep", tram: "bus" },
};
/** The gorge: how far in, how deep, what colour. The river lies at the bottom. */
const GORGE: Bank = [[-99, 0, "grass"], [-1.5, 0.02, "gravel"], [-0.5, -0.05, "soil", 0xc8613a], [0.1, -1.5, "soil", 0xa9472a], [0.8, -1.7, "soil", 0xe0a878], [1.0, -3.1, "soil", 0x9c3f28], [2.2, -3.7, "sand", 0xd89a6a], [3.4, -5.4, "sand", 0x4f9a8c]];
const LOW = -3.9;

/** Tables of rock: x from the middle, z from the town's back, half as wide, half as deep, how high. */
const TABLES: [number, number, number, number, number][] = [[104, -92, 26, 20, 40], [-206, -134, 58, 40, 46], [226, -150, 64, 44, 52], [-104, -214, 34, 30, 60], [30, -226, 30, 26, 56], [-330, -60, 60, 70, 44], [344, -44, 60, 74, 48], [140, -270, 70, 34, 64], [-20, -300, 60, 26, 58], [-300, -250, 70, 44, 62]];
const spread = (o: TownSize, x: number) => x * (0.74 + 0.5 * Math.min(1, sideOf(o) / 210)) + Math.sign(x) * Math.max(0, sideOf(o) - 210);
/** Behind and beside the town: level, a low step, level; and the tables, each with fallen stone round its foot. [how high, how much of it is rock] */
function rocks(o: TownSize, x: number, z: number): [number, number] {
  const away = outside(o, x, z);
  if (away <= 0) return [0, 0];
  const m = markOf(o, [44, 64]);
  const clear = smooth(34, 66, Math.hypot((x - m.x) * 0.62, z - m.z));
  const t = Math.min(away, 90) * clear + wild(x / 40, z / 40, 6) * 26 * smooth(4, 24, away);
  const step = smooth(30, 40, t);
  let h = 7 * step + (wild(x / 18, z / 18, 2) + 0.3) * 0.7 * smooth(4, 20, away);
  let rock = 0;
  for (const [tx, tz, rx, rz, high] of TABLES) {
    const q = Math.hypot((x - spread(o, tx)) / rx, (z - backOf(o) - tz) / rz) + wild(x / 21, z / 21, 4) * 0.2 + wild(x / 9, z / 9, 5) * 0.07;
    if (q > 2.1) continue;
    const k = smooth(8, 34, away) * clear;
    const own = (0.2 * smooth(1.7, 1.06, q) + 0.5 * smooth(1.06, 0.9, q) + 0.3 * smooth(0.74, 0.6, q)) * high * k;
    h = Math.max(h, own + h * 0.4);
    rock = Math.max(rock, smooth(1.6, 1.2, q) * k);
  }
  return [h, rock];
}
const high = (o: TownSize, x: number, z: number) => rocks(o, x, z)[0];

class Canyon extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected river(wide: number, m1: number): TownPlan["water"] {
    const r = super.river(wide, m1);
    return { ...r, w: this.o.type >= 5 ? r.w : 14, bend: this.o.type >= 5 ? 1.6 : 1.4 };
  }
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    if (this.o.type >= 3) return super.mainRoad(a, b, z0, z1, px0, px1);
    // A track of red dust with a rail on the gorge's side.
    this.patch(a, z0 + 0.3, b, z1 - 0.3, 0.035, "track");
    for (const [from, to, step] of [[px1 + 6, 92, 17], [px0 - 6, -92, -17]]) for (let x = from; step > 0 ? x < to : x > to; x += step) this.lamp(x, z0 - 0.62, Math.abs(x) < 80);
  }
  protected bank() {
    const { door } = this.o;
    const { z } = this.out.water;
    this.along(-150, 150, 4, (x) => this.put(this.out.things, "polerail", x, z - 2.3), 4.4);
    this.along(-150, 150, 6.4, (x, i) => {
      const q = z - 4.6 + chance(i, 5) * 0.9;
      const k = i % 6;
      if (k === 0) this.put(this.out.green, "sage", x, q, { ry: i });
      else if (k === 1) this.put(this.out.things, "agave", x, q, { ry: i });
      else if (k === 2) this.put(this.out.things, "pads", x, q, { ry: i });
      else if (k === 3 && Math.abs(x - door.x) > 24) this.put(this.out.green, "cactus", x, q, { ry: i, s: 0.85 });
      else if (k === 4) this.put(this.out.things, "pot", x, q, { ry: i, s: 0.8 });
      else this.put(this.out.green, "sage", x, q, { ry: i, s: 1.2 });
    }, 6);
  }
  protected nearBank() {
    const { door, type, lean } = this.o;
    const { z, w, path } = this.out.water;
    this.out.boats = [];
    const f = z + w + 3.4;
    if (type < 5) {
      this.put(this.out.things, "ropewalk", path, z + w / 2, { y: 0.02 });
      this.patch(path - 1.4, z + w + 1.6, path + 1.4, z + w + 60, 0.045, "gravel");
    }
    this.along(-120, 120, 4, (x) => this.put(this.out.things, "polerail", x, z + w + 2.6), 4.4);
    for (let i = 0; i < (lean ? 16 : 40); i++) {
      const x = door.x + (chance(i, 2) - 0.5) * 130;
      const q = f + 1.5 + chance(i, 4) * 16;
      if (Math.abs(x - path) < 3.2 || Math.hypot(x - this.cam[0], q - this.cam[1]) < 11) continue;
      const k = i % 5;
      this.put(k === 1 || k === 4 ? this.out.things : this.out.green, ["sage", "agave", "sage", "sage", "pads"][k], x, q, { ry: i, s: 0.8 + chance(i, 7) * 0.4 });
    }
  }
  protected behind() {
    const o = this.o;
    this.trim();
    const { lean, type } = o;
    const [G, T, B] = [this.out.green, this.out.things, this.out.build];
    const m = markOf(o, [44, 64]);
    const back = backOf(o);
    const s = sideOf(o);
    const big = type < 5 ? 1 : 1.35;
    this.put(B, "rockArch", m.x, m.z, { y: -0.3, ry: 0.16, s: big });
    this.out.movers.push({
      kind: "archlift",
      at: (t, q) => {
        const u = 0.5 - 0.5 * Math.cos(t * 0.11);
        pose(q, m.x + Math.cos(0.16) * 7.2 * big, 0.5 + u * 25 * big, m.z - Math.sin(0.16) * 7.2 * big, 0.16);
      },
    });
    // The wind wheels of the houses that have one.
    for (const b of B) if (b.kind === "millHouse_" && this.out.movers.length < 30) {
      const [c, n, k] = [Math.cos(b.ry ?? 0), Math.sin(b.ry ?? 0), b.s ?? 1];
      const [x, z] = [b.x + (4.2 * c + 0.75 * n) * k, b.z + (-4.2 * n + 0.75 * c) * k];
      const v = 0.5 + 0.2 * chance(Math.round(b.x), 3);
      this.out.movers.push({ kind: "windrose", at: (t, q) => pose(q, x, 11.65 * k, z, b.ry ?? 0, 0, t * v) });
    }
    const free = (x: number, z: number, r: number) => Math.hypot((x - m.x) * 0.7, z - m.z) > r;
    for (let i = 0; i < (lean ? 50 : 170); i++) {
      const x = (chance(i, 31) - 0.5) * 2 * Math.min(s + 110, 340);
      const z = back - 8 - chance(i, 32) ** 1.3 * 130;
      if (!free(x, z, 40 * big) || rocks(o, x, z)[1] > 0.12) continue;
      const k = i % 7;
      const thing = k === 1 || k === 5;
      this.put(thing ? T : G, ["juniper", "redrock", "sage", "cactus", "aspen", "redrock", "juniper"][k], x, z, { y: high(o, x, z) - 0.15, ry: i, s: (thing ? 1.2 : 1.1) + chance(i, 33) * 0.7 });
    }
    // Balloons over the canyon, slowly up and down, each on its own wide round.
    const up = o.radius > 30 ? 58 : 26;
    for (let i = 0; i < (lean ? 3 : 6); i++) {
      const [cx, cz, rx, rz, y] = [[70, -90, 30, 14, 0], [-120, -150, 40, 18, 16], [170, -190, 44, 20, 26], [20, -230, 50, 16, 34], [-230, -220, 40, 20, 40], [120, -70, 26, 12, 12]][i];
      const w = (i % 2 ? -1 : 1) * 0.016;
      this.out.movers.push({ kind: "balloon", tint: BALLOONS[i % 5], at: (t, q) => pose(q, cx + Math.cos(t * w + i * 1.9) * rx, up + y + Math.sin(t * 0.13 + i) * 2.4, back * 0.4 + cz + Math.sin(t * w + i * 1.9) * rz, i + t * 0.02) });
    }
  }
  /** The meeting place: a fire in a ring of logs, junipers and pots round it, seats under lattices. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    const [cx, cz] = [w * 0.5, -d * 0.5];
    this.put(this.out.things, "firering", cx, cz, { s: 1.5 });
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * Math.PI * 2;
      this.put(q % 2 ? this.out.things : this.out.green, ["sage", "pot", "sage", "agave"][q % 4], cx + Math.cos(a) * 8.4, cz + Math.sin(a) * 6.6, { ry: a });
    }
    for (let q = 0; q < 3; q++) this.put(this.out.things, "seat", w * (0.24 + q * 0.26), -4.6, { ry: 0 });
    for (const x of [0.12, 0.88]) for (const z of [-0.2, -0.85]) this.put(this.out.things, "oillamp", w * x, d * z);
    for (let q = 0; q < 4; q++) this.tree(w * (0.08 + q * 0.28), -d + 3.4, 1, q);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + cx + (q - 1) * 4.6, 0, Z + cz + 4.9 - Math.abs(q - 1) * 1.6], face: Math.PI + (q - 1) * -0.6, wave: q === 1 });
  }
}

export const place: Place = {
  id: "canyon",
  base: "/models/places/canyon",
  folk: { own: ["ranger", "balloonist", "clayworker"], town: ["tee", "denim", "kurta"] },
  movers: ["balloon", "archlift", "windrose"],
  stirs: ["aspen", "sage"],
  ground: {
    grass: [33, 0xd9966e, 0.95, SOFT.sandPath],
    lawn: [33, 0xe6b088, 0.95, SOFT.sandPath],
    meadow: [33, 0xd9966e, 0.95, SOFT.sandPath],
    sand: [33, 0xe0a27a, 0.95, SOFT.sandPath],
    track: [33, 0xc97f58, 0.95, SOFT.sandTrack],
    gravel: [33, 0xf2cfaa, 0.95, SOFT.sandPath],
    soil: [33, 0xb8644a, 0.95, SOFT.sandPath],
    field: [33, 0xffbc00, 0.9, SOFT.alp], // (rock, drawn as the canyon's own walls are: range.ts)
    square: [21, 0xe8b890, 0.85],
    paving: [2, 0xe8b48c, 0.85],
    asphalt: [6, 0x8a6f66, 0.9],
    stone: [2, 0xe6bf9c, 0.8],
    kerb: [29, 0xd89a74, 0.8],
  },
  plan: Canyon,
  wet: { body: [0.0, 0.3, 0.32], shore: [0.1, 0.78, 0.7], calm: 0.05, foam: 0.35, murk: 0.6, deep: 1.6 },
  water(p, o) {
    const r = layRiver(p.water, o.type >= 5, GORGE); // (where the ground stops short of it depends on the size of the town)
    return { ...r, level: LOW };
  },
  land: (_p, o) => layUpland(o, (x, z) => high(o, x, z), (x, z) => (rocks(o, x, z)[1] > 0.3 ? ["field"] : ["grass"]), undefined, [], 330, ["grass"], 5.5),
  range: { rock: [0x9c5a48, 0xdc9e80], cover: [0xe0ac8a, 0xc8986e], holds: -0.06, beds: 1.0 },
  far() {},
  farHaze: 0.8,
  sky: { day: [0x1664c8, 0x58aef0, 0xd2e8f4], dusk: [0x452a80, 0xe05a6c, 0xffa858], dawn: [0x7a8fd8, 0xf7b0a8, 0xffdcae], ground: 0xd89a70, clouds: 5, lift: 1.1, past: 2.6, haze: 0.8 },
  glows: ["oillamp", "firering", "rockArch", "smithShed"],
  lights: { rockArch: [0, 24, 0, 8] },
  air: { kind: "dust", many: 160, colour: 0xf6c8a0 },
  plot: { earth: [0xc8613a, 0x9c3f28], path: "gravel" },
  globe: { land: 0xd07a50 },
};
