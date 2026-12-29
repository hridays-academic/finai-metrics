// Phase 41, group B: the city under the sea. Pale sand, houses like shells and
// bells and bubbles, corals for trees, all inside one enormous ribbed dome of
// air. Beyond it the reef goes on, with other lit domes in the blue; shoals and
// one slow whale pass over. A lift in a tube of glass goes up to the surface.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Sheet, SOFT, wild } from "../ground";
import { chance } from "../plan";
import type { TownPlan, TownSize } from "../plan";
import { layGully, noWater } from "./dry";
import { lap, pose } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { backOf, layUpland, markOf, outside, sideOf, smooth, streamOf } from "./upland";

const SHOALS = [0xffffff];
const SUBS = [0xf4b52e, 0xf07f78, 0x5fc8b0, 0xf6f1ec, 0x5f9fe0, 0xe8a0d0];
const SPEC: Spec = {
  town: {
    size: { conchHouse: [11.4, 11], bellHouse: [8.8, 9.4], bubbleHouse: [11.8, 8.8], clamShop: [10.6, 8.4], urchinHouse: [9.4, 9.2], tunnelHouse: [16.2, 6.8], subDock: [13.6, 8.6], kelpFarm: [12.6, 6.6], lanternInn: [10.8, 9.6] },
    order: ["conchHouse", "bellHouse", "clamShop", "bubbleHouse", "urchinHouse", "lanternInn", "kelpFarm", "tunnelHouse", "subDock"],
    walls: { conchHouse: [0xffd9cc, 0xfff2e4, 0xe8d4f2], bellHouse: [0xffffff], bubbleHouse: [0xffffff], clamShop: [0xfff0ec, 0xe4f2f0, 0xf6dcec], urchinHouse: [0xf6e0ee, 0xfff0e0], tunnelHouse: [0xf4f8f6, 0xffe4d8], subDock: [0xe8f4f4, 0xfff4e4], kelpFarm: [0xf4faf6], lanternInn: [0xe0f0ee, 0xffe8dc, 0xece0f4] },
    aside: { subDock: 0.6 },
  },
  towers: ["conchTower", "jellyTower", "coralTower"],
  glass: [0xffe2d8, 0xa8ecf0, 0xffc4d4, 0xd8e8ff],
  flats: ["barnacleFlats", "waveFlats"],
  walls: [0xfff4ec, 0xb8f0ec, 0xffdcd4, 0xe4dcf8],
  hall: ["oysterHall", 0xffffff],
  trees: ["treecoral", "kelp", "fan", "kelp", "treecoral"],
  hedge: ["seabush", 1.7, 0.75, "green"],
  small: ["brain", "tubes", "anemone"],
  behind: ["reefrock", "tubes", "crates_"],
  yard: [["clamseat", undefined, 0.2], ["tubes", undefined, 0.1], ["pearlamp"], ["brain", undefined, 0.6]],
  green: [["clamseat", undefined, 0.15], ["pearlamp"]],
  side: [["pearlamp"], ["crates_", undefined, 1.4]],
  round: { treecoral: 2, kelp: 1.4, fan: 1.6, seabush: 0.8, brain: 1.3, tubes: 1, anemone: 0.9, clamseat: 1.3, reefrock: 2.3, crates_: 1.4, pearlamp: 0.6, starfish: 1 },
  swap: { bed: "anemone", topiary: "treecoral", bush: "seabush", lamp: "pearlamp", roadlight: "pearlamp", pole: "pearlamp", bench: "clamseat", bridgeS: "shellbridge", bridgeM: "shellbridge", table: "clamseat", pump: "crates_", fence: "rail", veg: "seabush" },
  floor: "square",
  path: "gravel",
  cars: 9,
};

/** The dome over the town: the middle of it, how wide, how high. (You stand inside it as well.) */
function dome(o: TownSize) {
  const s = streamOf(o);
  const z1 = s.z + s.w + 60 + o.dist * 0.4;
  const z0 = backOf(o) - 26;
  const cz = (z0 + z1) / 2;
  const r = Math.max((z1 - z0) / 2, sideOf(o) + 22);
  return { z: cz, r, h: r * 0.66 };
}
/** The sea floor beyond: soft swells, higher where the reef stands. */
function bed(o: TownSize, x: number, z: number) {
  const away = outside(o, x, z);
  if (away <= 0) return 0;
  const k = smooth(10, 80, away);
  const m = markOf(o);
  const clear = smooth(16, 40, Math.hypot(x - m.x, z - m.z));
  return ((wild(x / 66, z / 66, 4) + 0.42) * 13 + (wild(x / 24, z / 24, 9) + 0.3) * 3.4) * k * clear;
}

class Domes extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected river(wide: number, m1: number): TownPlan["water"] {
    return { ...super.river(wide, m1), w: this.o.type >= 5 ? 26 : 9.4, bend: 1.8 };
  }
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    // Two lanes of pale sand between lines of light: small submarines keep to them.
    const s = sideOf(this.o);
    if (this.o.type >= 5) super.mainRoad(Math.max(a, -s), Math.min(b, s), z0, z1, px0, px1);
    else {
      this.patch(-s, z0 + 0.3, s, z1 - 0.3, 0.03, "paving");
      for (const z of [z0 + 0.3, z1 - 0.6, (z0 + z1) / 2 - 0.15]) this.patch(-s, z, s, z + 0.3, 0.045, "stone");
      for (const [from, to, step] of [[px1 + 6, 92, 15], [px0 - 6, -92, -15]]) for (let x = from; step > 0 ? x < to : x > to; x += step) this.lamp(x, z0 - 0.62, Math.abs(x) < 80);
    }
  }
  protected bank() {
    const { door } = this.o;
    const { z } = this.out.water;
    for (let x = -150, i = 0; x < 150; x += 5.4, i++) {
      if (Math.abs(x - door.x) < 5.5) continue;
      const q = z - 4.2 + chance(i, 5) * 1.1;
      const k = i % 6;
      if (k === 0) this.put(this.out.green, "kelp", x, q - 0.4, { ry: i, s: 0.55 + chance(i, 3) * 0.25 });
      else if (k === 1 || k === 4) this.put(this.out.things, "brain", x, q, { ry: i });
      else if (k === 2) this.put(this.out.green, "fan", x, q, { ry: (chance(i, 4) - 0.5) * 0.8 });
      else if (k === 3) this.put(this.out.things, "tubes", x, q, { ry: i });
      else this.put(this.out.things, "clamseat", x, q, { ry: Math.PI });
    }
  }
  protected bridges() {}
  protected nearBank() {
    const { door, type, lean } = this.o;
    const { z, w } = this.out.water;
    const T = this.out.things;
    const G = this.out.green;
    if (type < 5) this.put(T, "shellbridge", door.x, z + w / 2, { y: 0.02 });
    // Things that grow in the trench, and on your side of it.
    for (let i = 0; i < (lean ? 14 : 34); i++) {
      const x = door.x + (i - (lean ? 6.5 : 16.5)) * 4.6 + chance(i, 2) * 2;
      if (Math.abs(x - door.x) < 3) continue;
      const deep = type >= 5 ? -4.6 : -2.6;
      this.put(i % 3 === 2 ? T : G, ["seabush", "fan", "anemone"][i % 3], x, z + w / 2 + (chance(i, 4) - 0.5) * (w - 8), { y: deep, ry: i, s: 1 + chance(i, 7) * 0.5 });
    }
    const f = z + w + 4.6;
    for (let i = 0; i < 12; i++) {
      const x = door.x + (i - 5.5) * 8.4;
      const q = f + chance(i, 4) * 5;
      if (Math.abs(x - door.x) < 3 || Math.hypot(x - this.cam[0], q - this.cam[1]) < 11) continue;
      this.put(i % 2 ? T : G, ["seabush", "starfish", "seabush", "brain"][i % 4], x, q, { ry: i });
    }
  }
  protected behind() {
    const o = this.o;
    this.trim();
    const { lean, type } = o;
    const G = this.out.green;
    const T = this.out.things;
    const B = this.out.build;
    const m = markOf(o);
    const D = dome(o);
    this.put(B, "surfaceLift", m.x, m.z, { y: 0, ry: 0.4 });
    this.out.movers.push({ kind: "liftcabin", at: (t, q) => pose(q, m.x, 16 + 128 * (0.5 - 0.5 * Math.cos(t * 0.05)), m.z, t * 0.02) });
    // Reef on the sea floor outside the dome.
    const back = backOf(o);
    const s = sideOf(o);
    const near = (x: number, z: number) => Math.hypot(x - m.x, z - m.z) < 17;
    for (let i = 0; i < (lean ? 46 : 150); i++) {
      const x = (chance(i, 31) - 0.5) * 2 * Math.min(s + 110, 330);
      const z = back - 8 - chance(i, 32) ** 1.3 * 150;
      if (near(x, z)) continue;
      const big = 1.2 + chance(i, 33) * 1.4 + (back - z) / 110;
      const k = i % 7;
      this.put(k === 1 || k === 4 ? T : G, ["treecoral", "reefrock", "kelp", "fan", "reefrock", "kelp", "treecoral"][k], x, z, { y: bed(o, x, z) - 0.15, ry: i, s: k === 1 || k === 4 ? big * 1.1 : big });
    }
    // Other towns, and the tubes to them.
    for (const [x, z, k] of [[118, -120, 1], [-210, -150, 1.2], [20, -250, 1.5], [300, -210, 1.3]].slice(0, lean ? 3 : 4)) {
      const [dx, dz] = [x * (1 + s / 420), back + z];
      this.put(B, "fardome", dx, dz, { y: bed(o, dx, dz) - 2, s: k, tint: [0xa8f0f4, 0xffd8c8][Math.abs(x) % 4 ? 1 : 0] });
    }
    for (let i = 0; i < (lean ? 5 : 9); i++) {
      const x = 40 + i * 12;
      this.put(T, "tubespan", x, back - 44 - i * 7.3, { y: bed(o, x, back - 44 - i * 7.3) - 0.3, ry: 0.547 });
    }
    // Shoals round the building and over the town, a ray, and far off the whale.
    const M = this.out.movers;
    const ringed = (kind: string, cx: number, cz: number, rx: number, rz: number, y: number, w: number, p: number, bob: number, roll = 0) =>
      M.push({
        kind, tint: SHOALS[0],
        at: (t, q) => {
          const a = t * w + p;
          pose(q, cx + Math.cos(a) * rx, y + Math.sin(t * 0.22 + p) * bob, cz + Math.sin(a) * rz, Math.atan2(-Math.cos(a) * rz * w, -Math.sin(a) * rx * w), roll * Math.sign(w), 0.04 * Math.sin(t * 0.4 + p));
        },
      });
    const up = o.radius > 30 ? 60 : 24;
    ringed("shoal", -8, -30, 46, 16, up, 0.06, 0.4, 1.6);
    ringed("shoalb", 22, -46, 52, 18, up + 9, -0.05, 2.2, 2);
    if (!lean) {
      ringed("shoal", 0, back - 40, 110, 26, 30, 0.035, 3.3, 3);
      ringed("shoalb", -40, back - 60, 90, 24, 18, -0.04, 1.2, 2);
      ringed("ray", 24, -34, 60, 22, up + 16, 0.045, 4.4, 2.4, 0.16);
    }
    ringed("whale", 40, back - 130, 230, 60, 74, -0.011, 1.35, 4);
    if (type < 9) for (let i = 0; i < (lean ? 3 : 4 + Math.min(type, 5)); i++) {
      const L = 4 * (s - 8);
      const { road } = this.out;
      M.push({ kind: "sub", tint: SUBS[i % 6], at: (t, q) => lap(q, t * 3 + (i / (lean ? 3 : 4 + Math.min(type, 5))) * L, s - 8, road[0] + 1.9, road[1] - 1.9, t * 0.3 + i, 0.6, 0.12) });
    }
    void D;
  }
  /** The coral garden: one great coral in a ring of small ones, seats like shells, lamps. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.put(this.out.green, "treecoral", w * 0.5, -d * 0.52, { s: 2.1 });
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * Math.PI * 2;
      this.put(q % 2 ? this.out.things : this.out.green, ["seabush", "brain", "fan", "anemone"][q % 4], w * 0.5 + Math.cos(a) * 7.4, -d * 0.52 + Math.sin(a) * 6, { ry: a });
    }
    for (let q = 0; q < 4; q++) this.put(this.out.things, "clamseat", w * (0.2 + q * 0.2), -4.4, { ry: 0 });
    for (const x of [0.12, 0.88]) for (const z of [-0.2, -0.85]) this.put(this.out.things, "pearlamp", w * x, d * z);
    for (let q = 0; q < 4; q++) this.tree(w * (0.08 + q * 0.28), -d + 3.4, 1, q);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.3 + q * 0.2), 0, Z - 2.4], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
}

export const place: Place = {
  id: "domes",
  base: "/models/places/domes",
  folk: { own: ["diver", "reefkeeper", "seascholar"], town: ["tee", "denim", "hoodie"] },
  movers: ["shoal", "shoalb", "whale", "ray", "sub", "liftcabin"],
  stirs: ["kelp", "fan", "seabush"],
  ground: {
    grass: [33, 0xdccfa8, 0.95, SOFT.reef],
    lawn: [33, 0xe2d2ac, 0.95, SOFT.reef],
    meadow: [33, 0xdccfa8, 0.95, SOFT.reef],
    sand: [33, 0xdccfa8, 0.95, SOFT.reef],
    track: [33, 0xeae0c6, 0.95, SOFT.sandPath],
    gravel: [33, 0xf4ecd8, 0.95, SOFT.sandPath],
    soil: [33, 0xc9bfa6, 0.95, SOFT.sandPath],
    square: [21, 0xe4e6e0, 0.7],
    paving: [7, 0xd4e4e2, 0.6],
    asphalt: [7, 0xa8c4c8, 0.6],
    stone: [30, 0xf6f1ec, 0.5],
    kerb: [30, 0xf0b0a0, 0.6],
    line: [33, 0xf6f1ec, 0.5],
  },
  plan: Domes,
  wet: { body: [0.02, 0.2, 0.3], calm: 0.02 },
  water: (p) => ({ banks: layGully(p.water, [[0, 0], [0.5, -0.4, 0xcabf9f], [1.4, -1.9, 0x8f9a96], [2.2, -2.3, 0xb8b498], [4.0, p.water.w > 20 ? -4.8 : -2.8, 0xd8ceb0]], "grass", "gravel", 0xddd3b6), water: noWater(), level: -40 }),
  land(_p, o) {
    const D = dome(o);
    // The dome: ribs from a ring on the ground to one at the top, and rings between, each a square bar of pearl.
    const s = new Sheet();
    const at = (a: number, b: number, k: number): [number, number, number] => [Math.sin(a) * Math.cos(b) * (D.r + k), Math.sin(b) * (D.h + k) - 0.2, D.z + Math.cos(a) * Math.cos(b) * (D.r + k)];
    const bar = (p: (t: number, side: number, k: number) => [number, number, number], n: number) => {
      for (let i = 0; i < n; i++) {
        const [t, u] = [i / n, (i + 1) / n];
        s.quad(p(t, -1, 0), p(u, -1, 0), p(u, 1, 0), p(t, 1, 0), "stone");
        s.quad(p(t, 1, 1), p(u, 1, 1), p(u, -1, 1), p(t, -1, 1), "stone");
        s.quad(p(t, -1, 1), p(u, -1, 1), p(u, -1, 0), p(t, -1, 0), "stone", 0xd8e4e4);
        s.quad(p(t, 1, 0), p(u, 1, 0), p(u, 1, 1), p(t, 1, 1), "stone", 0xd8e4e4);
      }
    };
    const thick = Math.max(0.42, D.r * 0.0034);
    const ribs = o.lean ? 14 : 20;
    const arcs = o.lean ? 14 : 26;
    for (let i = 0; i < ribs; i++) {
      const a = ((i + 0.5) / ribs) * Math.PI * 2;
      bar((t, side, k) => {
        const b = t * 1.46;
        return at(a + (side * thick) / (D.r * Math.max(0.12, Math.cos(b))), b, k * thick * 2);
      }, arcs);
    }
    for (const b of [0.3, 0.62, 0.95, 1.24, 1.46]) bar((t, side, k) => at(-t * Math.PI * 2, b + (side * thick) / D.r, k * thick * 2), o.lean ? 40 : 72);
    bar((t, side, k) => {
      const a = -t * Math.PI * 2;
      return [Math.sin(a) * (D.r + side * 1.6), (k ? -1 : 1) * 1.0, D.z + Math.cos(a) * (D.r + side * 1.6)];
    }, o.lean ? 40 : 72);
    return mergeGeometries([layUpland(o, (x, z) => bed(o, x, z), () => ["grass"]), s.build()]);
  },
  far() {},
  farHaze: 0.9,
  tall: 14,
  sky: { day: [0x86e4f2, 0x3cb4e0, 0x2c9ccc], dusk: [0x2a5a9e, 0x3a4a9a, 0x5a4aa0], dawn: [0x7fd8e8, 0x3aa0c8, 0x3a88b4], night: [0x04203e, 0x062a4e, 0x0a3a64], ground: 0x8fc4c0, clouds: 0, haze: 2.6, under: true },
  air: { kind: "dust", many: 220, colour: 0xe0fbff },
  glows: ["pearlamp", "rail", "shellbridge", "anemone"],
  plot: { earth: [0xd8ceb0, 0x8f9a96], path: "gravel" },
  globe: { land: 0x5fc8c0, sea: true },
};
