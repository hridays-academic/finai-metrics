// Phase 41, group C: the monsoon rice valley. The town lies on the valley's flat
// floor among wide level fields full of still water, so the sky lies at your feet
// as well. Round it stand hills cut into steps for rice, each step bending as its
// hill does (phase 46, terraces.ts). Long houses under great dark roofs that sweep to the
// ground. Three giant water wheels of bamboo lift the water up the hill, one after
// the other: they are what turns.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Matrix4, Vector3 } from "three";
import { layLandSlowly, Sheet, wild } from "../ground";
import { chance } from "../plan";
import type { Tone, TownSize } from "../plan";
import { mix } from "./mesa";
import { pose } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { hillAt, spotOn, stairs, stepsOf, terraces, type Fields, type Hill } from "./terraces";
import { backOf, markOf, sideOf, smooth, streamOf } from "./upland";

const MATS = [0xf2d8a4, 0xe8b87c, 0xf6e4bc, 0xe0a468, 0xf2d8a4];
const SPEC: Spec = {
  town: {
    size: { longHouse: [13.6, 10.4], stiltBarn: [7.8, 8.6], umbrellaHouse: [10.4, 10], weaveHouse: [11, 9.4], wheelHouse: [10.2, 9.4], teaStall: [9.2, 8.4], terraceHouse: [11, 8.6], buffaloBarn: [11.4, 8.4] },
    order: ["longHouse", "umbrellaHouse", "stiltBarn", "weaveHouse", "terraceHouse", "wheelHouse", "teaStall", "buffaloBarn"],
    walls: { longHouse: MATS, stiltBarn: MATS, umbrellaHouse: MATS, weaveHouse: MATS, wheelHouse: [0xffffff], teaStall: MATS, terraceHouse: MATS, buffaloBarn: [0xffffff] },
  },
  towers: ["paddyTower", "brollyTower", "grainTower"],
  glass: [0xcfe4dc, 0xf0e0c0, 0xbcd8d4],
  flats: ["longFlats", "tierFlats"],
  walls: [0xffffff, 0xf6e6c8, 0xfff2dc],
  hall: ["rainHall", 0xffffff],
  trees: ["betel", "canes", "flametree", "betel", "canes"],
  hedge: ["tallrice", 1.7, 0.85, "green"],
  small: ["strawstack", "poleLamp", "strawstack"],
  behind: ["strawstack", "brollypole", "polebench"],
  yard: [["brollypole", undefined, 0.2], ["polebench", undefined, 0.1], ["poleLamp"], ["strawstack", undefined, 0.6]],
  green: [["polebench", undefined, 0.15], ["poleLamp"]],
  side: [["poleLamp"], ["strawstack", undefined, 1.4]],
  round: { betel: 1.2, flametree: 2.4, canes: 1.9, tallrice: 0.9, taro: 1.1, strawstack: 1.2, poleLamp: 0.7, polebench: 1.2, brollypole: 1.7 },
  swap: { bed: "taro", topiary: "betel", bush: "tallrice", lamp: "poleLamp", roadlight: "poleLamp", pole: "poleLamp", bench: "polebench", table: "brollypole", pump: "strawstack", fence: "canefence", veg: "taro", bridgeS: "archbridge", bridgeM: "archbridge" },
  bed: 0.62,
  floor: "gravel",
  path: "gravel",
  cars: 4,
  carsAs: { tram: "bus" },
};

/** The steps: how far out each begins, and how much higher each lies. */
const FIRST = 9;
const COUNT = 4;
/** (Nearly level and wide, so that you see the water in them; the hills stand beyond.) */
const RISE = Array.from({ length: COUNT }, (_, k) => [0.35, 0.8, 1.35, 2.1][k] ?? 2.1 + 2.5 * (k - 3) + 0.06 * (k - 3) ** 2);
const up = (k: number) => (k < 0 ? 0 : RISE[k]);
const wideOf = (o: TownSize, k: number) => (k === 1 ? (o.type >= 5 ? 30 : 23) : k < 4 ? 17 : 10.5 + 3 * chance(k, 3) + k * 0.35);
/** Along the U round the town, `u` metres from its left front corner; `d` metres out. */
const BEND = 150;
function legs(o: TownSize) {
  const side = Math.max(60, streamOf(o).z - 12 - backOf(o));
  return { side, across: sideOf(o) * 2, long: 2 * side + 2 * BEND + sideOf(o) * 2 };
}
function spot(o: TownSize, u: number, d: number): [number, number] {
  const { side, across } = legs(o);
  const [s, b] = [sideOf(o), backOf(o)];
  if (u < side) return [-s - d, b + side - u];
  u -= side;
  if (u < BEND) {
    const a = (u / BEND) * (Math.PI / 2);
    return [-s - Math.cos(a) * d, b - Math.sin(a) * d];
  }
  u -= BEND;
  if (u < across) return [-s + u, b - d];
  u -= across;
  if (u < BEND) {
    const a = (u / BEND) * (Math.PI / 2);
    return [s + Math.sin(a) * d, b - Math.cos(a) * d];
  }
  return [s + d, b + u - BEND];
}
/** The other way round: where on the U a point is. */
function back2(o: TownSize, x: number, z: number): [number, number] {
  const { side, across } = legs(o);
  const [s, b] = [sideOf(o), backOf(o)];
  if (z >= b) return x < 0 ? [side - (z - b), -s - x] : [side + 2 * BEND + across + (z - b), x - s];
  if (Math.abs(x) <= s) return [side + BEND + x + s, b - z];
  const [dx, dz] = [Math.abs(x) - s, b - z];
  const a = Math.atan2(dz, dx) / (Math.PI / 2);
  return x < 0 ? [side + a * BEND, Math.hypot(dx, dz)] : [side + 2 * BEND + across - a * BEND, Math.hypot(dx, dz)];
}
/** Where step k begins at u: all bend together as the hillside does, each a little in its own way. */
function edge(o: TownSize, k: number, u: number) {
  let d = FIRST;
  for (let i = 0; i < k; i++) d += wideOf(o, i);
  return d + (k ? wild(u / 62, 2.2, 3) * Math.min(1, k / 2) * 12 * smooth(0, 3, k) + (wild(u / 19, k * 3.1, 8) + 0.3) * 1.8 : 0);
}
/** Towards the river the steps get lower and lower, till they are level with the bank. */
const low = (o: TownSize, u: number) => { const { side, long } = legs(o); const w = Math.min(90, side * 0.95); return smooth(0, w, u - 6) * smooth(0, w, long - 6 - u); };
/** Beyond the last field: level, till the hills hide where it goes down. */
function top(_o: TownSize, _x: number, _z: number, past: number) {
  return up(COUNT - 1) * (1 - smooth(150, 300, past));
}

/** The hills: a near row with its feet by the last level field, a higher one behind the gaps, and a last one far off. */
interface Rows { near: Hill[]; mid: Hill[]; far: Hill[]; over: Hill[] }
const kept = new Map<string, Rows>();
function hillsOf(o: TownSize): Rows {
  const [s, b] = [sideOf(o), backOf(o)];
  const key = `${o.type},${s},${b}`;
  const had = kept.get(key);
  if (had) return had;
  const out: Rows = { near: [], mid: [], far: [], over: [] };
  const small = o.type < 5 ? 0.82 : 1;
  const foot = 78;
  const wide = 2 * s + 330;
  const n = Math.round(wide / 190);
  for (let i = 0; i < n; i++) {
    const r = (126 + chance(i, 3, 91) * 48) * small;
    out.near.push({ x: -wide / 2 + ((i + 0.5) * wide) / n + (chance(i, 92) - 0.5) * 46, z: b - foot - r * 1.12 - chance(i, 93) * 26, r, h: (17 + chance(i, 94) * 15) * small, base: up(COUNT - 1), step: 1.35, seed: i + 2 });
  }
  for (const q of [-1, 1]) for (let i = 0; i < 2; i++) {
    const r = 96 + chance(i, q, 95) * 26;
    const z = b - 20 + i * 170;
    if (z + r * 1.3 > streamOf(o).z - 14) continue;
    out.near.push({ x: q * (s + foot + 10 + r * 1.15), z, r, h: 15 + chance(i, q, 96) * 12, base: up(COUNT - 1), step: 1.35, seed: i + 20 + q });
  }
  const m = Math.round((wide + 420) / 230);
  for (let i = 0; i < m; i++) out.mid.push({ x: -(wide + 420) / 2 + ((i + 0.5) * (wide + 420)) / m + (chance(i, 97) - 0.5) * 60, z: b - 330 - chance(i, 98) * 50, r: 180 + chance(i, 99) * 60, h: 36 + chance(i, 90) * 24, base: 0, step: 2.4, seed: i + 31 });
  for (let i = 0; i < 9; i++) out.far.push({ x: -1000 + i * 250 + (chance(i, 81) - 0.5) * 90, z: Math.max(-880, b - 640) - chance(i, 82) * 60, r: 230 + chance(i, 83) * 70, h: 52 + chance(i, 84) * 38, base: 0, step: 4.6, seed: i + 51 });
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) out.far.push({ x: q * Math.max(s + 470, 840), z: -560 + i * 260, r: 220, h: 42 + chance(i, q, 85) * 26, base: 0, step: 4.6, seed: i + 71 + q });
  const { z: bank, w } = streamOf(o);
  for (const q of [-1, 1]) for (let i = 0; i < 2; i++) out.over.push({ x: q * (930 - i * 330), z: Math.max(bank + w + 330, 430) + i * 170, r: 215, h: 44 + chance(i, q, 86) * 26, base: 0, step: 4.6, seed: i + 81 + q });
  out.over.push({ x: 40, z: 640, r: 230, h: 62, base: 0, step: 4.6, seed: 88 });
  // (Nothing is cut off at the river: a hill that would reach it isn't there.)
  for (const k of ["near", "mid", "far"] as const) out[k] = out[k].filter((h) => h.z + h.r * 1.32 < bank - 12);
  kept.set(key, out);
  return out;
}
const TOWARDS = 0.4; // (hills are seen from the front: what stands on them stands on that side)

const SKYISH = [0x8fbfe0, 0x9ccae6, 0x84b8da];
const YOUNG = [0x86c244, 0x9cd04c, 0x74b23c, 0xb0d85a];
/** What grows in a field, by its step and how far along: 0 only water, 1 young rice standing in it, 2 green all over, 3 ripe. */
function crop(k: number, f: number) {
  const c = chance(k, f, 77);
  return k < 4 ? (c < 0.55 ? 0 : c < 0.85 ? 1 : 2) : c < 0.42 ? 0 : c < 0.5 ? 1 : c < 0.92 ? 2 : 3;
}
const HILL = [0x4f8f3c, 0x5c9c42, 0x68a648, 0x78b050];
const FIELD = 30;

/** The side its stairs go up, turned a little towards the town. */
const wayUp = (h: Hill) => (chance(h.seed, 111) - 0.5) * 0.9;

const SPIN = new Matrix4();
const V = new Vector3();
/** The three wheels of the landmark: x, how high, how far out (models/rice_town.py, WHEELS). */
const WHEELS = [[0, 9.4, 9], [19.5, 21, 8.4], [37.5, 32, 7.8]];

class Rice extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected bank() {
    const { type, door } = this.o;
    const { z } = streamOf(this.o);
    this.along(-150, 150, 5.4, (x, i) => {
      const q = z - 3.5 + chance(i, 5) * 0.8;
      const k = i % 7;
      if (k === 0) this.put(this.out.things, "polebench", x, q - 0.6, { ry: Math.PI });
      else if (k === 3) this.put(this.out.things, "poleLamp", x, q - 0.7, { ry: -Math.PI / 2 });
      else if (k === 5 && Math.abs(x - door.x) > (type < 5 ? 16 : 26)) this.put(this.out.green, "canes", x, q - 0.8, { ry: i, s: 0.75 });
      else this.put(this.out.green, k % 2 ? "taro" : "tallrice", x, q, { ry: i });
    }, 5);
  }
  protected nearBank() {
    // Across the water: level fields again, and what stands along their edge.
    const { door } = this.o;
    const { z, w } = streamOf(this.o);
    this.along(-130, 130, 6.6, (x, i) => {
      const q = z + w + 4.4 + chance(i, 9) * 1.4;
      if (q > this.cam[1] - 9 && Math.abs(x - door.x) < 26) return;
      this.put(this.out.green, ["tallrice", "taro", "tallrice", "taro"][i % 4], x, q, { ry: i, s: 1.1 });
    }, 7);
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    this.trim();
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const back = backOf(o);
    const side = sideOf(o);
    // The three great wheels, on the second step, which is wide there.
    const mark = markOf(o, [30, 36]);
    const big = type < 3 ? 0.5 : type < 5 ? 0.62 : 1.05;
    const [u0] = back2(o, mark.x, back - 20);
    const mz = back - (edge(o, 1, u0) + edge(o, 2, u0)) / 2;
    const y = up(1);
    const ry = Math.atan2(edge(o, 1, u0 + 16) - edge(o, 1, u0 - 16), 32);
    const x0 = mark.x - 22 * big;
    this.put(B, "wheelStair", x0, mz, { y, ry, s: big });
    for (const [i, [wx, wy, R]] of WHEELS.entries()) {
      const [px, py, pz] = [x0 + Math.cos(ry) * wx * big, y + wy * big, mz - Math.sin(ry) * wx * big];
      M.push({ kind: "bigwheel", at: (t, m) => { pose(m, px, py, pz, ry); m.multiply(SPIN.makeRotationZ(-t * (0.13 + 0.015 * i) - i)); const s = R * big; m.scale(V.set(s, s, big * 9)); } });
    }
    // The mills' own small wheels.
    for (const b of B) {
      if (b.kind !== "wheelHouse" || M.filter((m) => m.kind === "milled").length > 11) continue;
      const [a, s] = [b.ry ?? 0, b.s ?? 1];
      const [px, pz] = [b.x + (Math.cos(a) * 2.65 + Math.sin(a) * 0.4) * s, b.z + (-Math.sin(a) * 2.65 + Math.cos(a) * 0.4) * s];
      const seed = b.x;
      M.push({ kind: "milled", at: (t, m) => { pose(m, px, 2.35 * s, pz, a); m.multiply(SPIN.makeRotationX(t * 0.5 + seed)); m.scale(V.set(s, s, s)); } });
    }
    // On the steps: rice standing in the nearest fields, a barn or a long house here and there, betel palms on the walls between.
    const far = lean ? 3 : 5;
    const { long } = legs(o);
    const clear = (x: number, z: number, r: number) => !(Math.abs(x - mark.x) < 38 * big + r && Math.abs(z - mz) < 9 * big + r);
    let n = 0;
    for (let k = 0; k < far; k++) {
      for (let u = 6; u < long - 6; u += 4.3) {
        const f = Math.floor(u / FIELD);
        const mid = u - f * FIELD;
        if (crop(k, f) !== 1 && !(k === 0 && crop(k, f) === 0 && f % 2)) continue;
        if (mid < 3 || mid > FIELD - 3) continue;
        for (let d = edge(o, k, u) + 2.6; d < edge(o, k + 1, u) - 2; d += 3.2) {
          const [x, z] = spot(o, u, d);
          if (G.length > (lean ? 500 : 1500) || z < back - 74 || z > this.out.road[0] - 9 || Math.abs(x) > side + 60) continue;
          if (o.type >= 5 && G.length > (o.type > 6 ? 940 : 1150)) continue; // (a city has enough else to draw)
          this.put(G, "shoots", x, z, { y: up(k) * low(o, u) - 0.08, ry: ((n++ % 3) - 1) * 0.06 });
        }
      }
    }
    for (let k = 0; k < COUNT; k++) {
      for (let f = 0; f < long / FIELD; f++) {
        const c = chance(f, k, 21);
        const u = (f + 0.5) * FIELD;
        const y1 = up(k) * low(o, u);
        if (k > 0 && c < (type >= 5 ? 0.3 : 0.2)) {
          const [x, z] = spot(o, u, (edge(o, k, u) + edge(o, k + 1, u)) / 2 + 0.4);
          const kind = ["stiltBarn", "longHouse", "stiltBarn", "teaStall"][Math.floor(chance(f, k, 22) * 4)];
          if (clear(x, z, 9) && z < this.out.road[0] - 14) {
            for (let q = G.length - 1; q >= 0; q--) if (G[q].kind === "shoots" && Math.hypot(G[q].x - x, G[q].z - z) < 8.6) G.splice(q, 1);
            this.put(B, kind, x, z, { y: y1 - 0.1, ry: Math.abs(x) > side + 4 ? -Math.sign(x) * 0.6 : 0, s: 0.95, tint: MATS[f % 5] });
          }
        } else if (c > (lean ? 0.7 : 0.42)) {
          const v = f * FIELD + 1;
          const [x, z] = spot(o, v, edge(o, k + 1, v) - 0.9);
          if (clear(x, z, 3) && z < this.out.road[0] - 9 && !B.some((b) => Math.hypot(b.x - x, b.z - z) < 7.4)) this.put(G, c > 0.86 ? "canes" : c > 0.82 ? "flametree" : "betel", x, z, { y: y1 - 0.05, ry: k + f, s: 0.85 + 0.35 * chance(k, f, 8) });
        }
      }
    }
    // On the hills: barns and long houses, betel palms on the lips, people at work in the fields, a wood on every top.
    const { near, mid } = hillsOf(o);
    const road = this.out.road[0] - 12;
    const ways = near.map((h) => wayUp(h));
    for (const [i, h] of near.entries()) {
      const steps = stepsOf(h);
      const free = (x: number, z: number, r: number) => z < road && !(Math.abs(x - mark.x) < 38 * big + r && Math.abs(z - mz) < 9 * big + r) && !B.some((p) => Math.hypot(p.x - x, p.z - z) < r + 5);
      const place = (k: number, a: number, deep: number): [number, number, number] | null => {
        const [x, z] = spotOn(h, a, (k + deep) * h.step);
        return hillAt(near, x, z)[0] === i ? [x, h.base + (k + 1) * h.step, z] : null;
      };
      for (let q = 0; q < (lean ? 3 : 6); q++) {
        const [k, a] = [1 + Math.floor(chance(i, q, 101) * (steps - 1)), (chance(i, q, 102) - 0.5) * Math.PI * (1 + TOWARDS)];
        const at = place(k, a, 0.55);
        if (!at || !free(at[0], at[2], 7) || Math.abs(a - ways[i]) * h.r < 18) continue;
        this.put(B, q % 3 === 1 ? "longHouse" : "stiltBarn", at[0], at[2], { y: at[1] - 0.15, ry: a, s: q % 3 === 1 ? 0.66 : 0.72, tint: MATS[(i + q) % 5] });
        this.put(G, "betel", at[0] + 5.6 * Math.cos(a), at[2] - 5.6 * Math.sin(a), { y: at[1] - 0.6, ry: q, s: 0.8 });
      }
      for (let q = 0; q < (lean ? 8 : type >= 7 ? 14 : 24); q++) {
        const [k, a] = [Math.floor(chance(i, q, 103) * steps), (chance(i, q, 104) - 0.5) * Math.PI * (1 + TOWARDS)];
        const at = place(k, a, 0.07);
        if (at && free(at[0], at[2], 3) && Math.abs(a - ways[i]) * h.r > 8) this.put(G, q % 5 === 4 ? "flametree" : "betel", at[0], at[2], { y: at[1] + 0.05, ry: q, s: 0.7 + chance(i, q, 105) * 0.4 });
      }
      for (let q = 0; q < (lean ? 0 : 3); q++) {
        const [k, a] = [Math.floor(chance(i, q, 106) * 3), (chance(i, q, 107) - 0.5) * 1.9];
        const at = place(k, a, 0.6);
        if (at && free(at[0], at[2], 3) && at[2] > back - 170) this.out.still.push({ at: [at[0], at[1] - 0.1, at[2]], face: a + 0.7 });
      }
      this.wood(h, lean ? 6 : 15, 1.05);
    }
    for (const h of mid) this.wood(h, lean ? 4 : 9, 1.7);
    // Buffaloes that walk slowly up and down a field; herons that cross the valley; some standing in the water.
    let cows = 0;
    for (let f = 0; f < long / FIELD && cows < (lean ? 2 : 5); f++) {
      if (crop(0, f) !== 0 || f % 2) continue;
      const u = (f + 0.5) * FIELD;
      const [x, z] = spot(o, u, (edge(o, 0, u) + edge(o, 1, u)) / 2 + 0.6);
      if (z > this.out.road[0] - 16 || B.some((b) => Math.hypot(b.x - x, b.z - z) < 14)) continue;
      const [a, b] = [spot(o, u - 8, 0), spot(o, u + 8, 0)];
      const dir = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      const i = cows++;
      M.push({ kind: "buffalo", at: (t, m) => { const s = Math.sin(t * 0.06 + i * 1.7) * 7; const fwd = Math.cos(t * 0.06 + i * 1.7) > 0; pose(m, x + Math.cos(dir) * s, up(0) * low(o, u) - 0.35, z - Math.sin(dir) * s, dir + (fwd ? 0 : Math.PI), Math.sin(t * 1.3 + i) * 0.012, Math.sin(t * 2.1 + i) * 0.012); } });
      for (let q = 0; q < 2; q++) this.put(T, "egret", x + 3 - q * 7, z + 2.2 * (q ? -1 : 1), { y: up(0) * low(o, u) - 0.1, ry: i + q * 2 });
    }
    for (let i = 0; i < (lean ? 4 : 9); i++) {
      // (In a long line round the valley, each a little behind the one before.)
      const g = Math.floor(i / 3);
      const r = side * 0.7 + 14 + g * 12;
      M.push({ kind: "heron", at: (t, m) => { const a = t * (3.6 / r) * (g % 2 ? -1 : 1) + g * 2.2 - (i % 3) * (4.5 / r) * (g % 2 ? -1 : 1); pose(m, Math.sin(a) * r, 19 + g * 5 + Math.sin(t * 0.5 + i) * 0.8, back + 6 + Math.cos(a) * r * 0.55, a + (g % 2 ? Math.PI : 0), Math.sin(t * 3.6 + i * 2) * 0.13); } });
    }
  }
  /** The trees on a hill's top. */
  private wood(h: Hill, n: number, s: number) {
    const lo = (stepsOf(h) + 0.4) * h.step;
    for (let q = 0; q < n; q++) {
      const [x, z] = spotOn(h, (q / n) * Math.PI * 2 + chance(q, h.seed, 108), lo + (h.h - lo) * chance(q, h.seed, 109) ** 1.6);
      if (z < this.out.road[0] - 12) this.put(this.out.green, ["canes", "flametree", "betel", "canes"][q % 4], x, z, { y: h.base + (stepsOf(h) + 1) * h.step - 0.2, ry: q, s: s * (0.85 + chance(q, h.seed, 110) * 0.4) });
    }
  }
  /** The green: a round lotus pond, umbrellas, a flame tree. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.put(this.out.build, "teaStall", w * 0.34, -d + 7, { tint: MATS[2] });
    for (const [x, z] of [[0.62, -0.3], [0.74, -0.36], [0.68, -0.46], [0.56, -0.42]]) this.put(this.out.green, "taro", w * x, d * z, { ry: x * 40, s: 1.2 });
    this.tree(w * 0.82, -d * 0.74, 1.05, 1);
    this.tree(w * 0.08, -d * 0.52, 1, 0);
    this.tree(w * 0.93, -d * 0.18, 1, 0);
    for (let q = 0; q < 2; q++) this.put(this.out.things, "brollypole", w * (0.2 + q * 0.2), -5.2 - q * 1.2, { ry: q });
    for (const x of [0.1, 0.5]) this.put(this.out.things, "poleLamp", w * x, -d * 0.14);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.28 + q * 0.09), 0, Z - 9.4 - (q % 2)], face: Math.PI + (q - 1) * 0.6, wave: q === 1 });
  }
}

const FIELDS: Fields = { water: [0x9ccbe6, 0x8fc2e2, 0xacd6ea], young: [0xa8d860, 0x98d04e, 0xb6de6c], green: [0x5fae3c, 0x6cb844, 0x54a238], ripe: [0xe8c850, 0xdcb840, 0xf0d468], lip: 0xc4e67c, wall: [0x5f9440, 0x558a3a, 0x6a9e46], crown: 0x5c9c42, wet: "court", dry: "cloud" };
/** The same fields further off: a little of the sky's blue in them. */
const cooler = (k: number): Fields => {
  const to = (c: number) => mix(c, 0x7fa8b4, k);
  return { ...FIELDS, water: FIELDS.water, young: FIELDS.young.map(to), green: FIELDS.green.map(to), ripe: FIELDS.ripe.map(to), lip: to(FIELDS.lip), wall: FIELDS.wall.map(to), crown: to(FIELDS.crown) };
};

/** The steps, each with its wall, its rim and its fields; laid along the U, so every edge is one smooth line. */
function paddies(o: TownSize) {
  const s = new Sheet();
  const { long } = legs(o);
  const cell = FIELD / (o.lean ? 5 : 8);
  const U: [number, number][] = [];
  for (let f = 0; f < Math.ceil(long / FIELD); f++) {
    U.push([f * FIELD, -1]); // (the low wall between two fields)
    for (let q = f * FIELD + 1; q < (f + 1) * FIELD - 0.01; q += cell) U.push([q, f]);
  }
  U.push([Math.ceil(long / FIELD) * FIELD, -1]);
  const last = long;
  const at = (u: number, d: number, y: number) => { const v = Math.min(last, u); const [x, z] = spot(o, v, d); return [x, (y + 0.02) * low(o, v) - 0.02, z]; };
  for (let k = 0; k < COUNT; k++) {
    const y = up(k);
    for (let i = 0; i < U.length - 1; i++) {
      const [u, f] = U[i];
      const v = U[i + 1][0];
      if (u >= last) break;
      const [a0, a1] = [edge(o, k, u), edge(o, k, v)];
      const [b0, b1] = [edge(o, k + 1, u), edge(o, k + 1, v)];
      // The wall up from the step below: mud and grass; then its rim, a path to walk on; then the water a hand lower.
      s.quad(at(u, a0 - 0.5, up(k - 1) - 0.3), at(v, a1 - 0.5, up(k - 1) - 0.3), at(v, a1, y + 0.12), at(u, a0, y + 0.12), "meadow", chance(k, i, 3) < 0.35 ? 0x7a9a48 : 0x6c8f42, false);
      s.quad(at(u, a0, y + 0.12), at(v, a1, y + 0.12), at(v, a1 + 0.95, y + 0.12), at(u, a0 + 0.95, y + 0.12), "meadow", 0x8fb452);
      const c = f < 0 ? -1 : crop(k, f);
      const h = c < 0 ? y + 0.12 : c === 2 ? y + 0.3 : c === 3 ? y + 0.4 : y - 0.12;
      const tone: Tone = c < 0 ? "meadow" : c < 2 ? "court" : "field";
      const col = c < 0 ? 0x8fb452 : c < 2 ? SKYISH[(k + f) % 3] : c === 2 ? YOUNG[(k * 3 + f) % 4] : 0xe6c452;
      s.quad(at(u, a0 + 0.95, y + 0.12), at(v, a1 + 0.95, y + 0.12), at(v, a1 + 0.98, h), at(u, a0 + 0.98, h), c >= 2 ? "field" : "soil", c >= 2 ? col : undefined, false);
      s.quad(at(u, a0 + 0.98, h), at(v, a1 + 0.98, h), at(v, b1 - 0.45, h), at(u, b0 - 0.45, h), tone, col);
      if (k === COUNT - 1) s.quad(at(u, b0 - 0.5, y - 0.3), at(v, b1 - 0.5, y - 0.3), at(v, b1 + 7, y + 1.2), at(u, b0 + 7, y + 1.2), "meadow", 0x6c8f42, false);
    }
  }
  return s.build();
}

export const place: Place = {
  id: "rice",
  base: "/models/places/rice",
  folk: { own: ["ricefarmer", "raincoat", "seedbasket"], town: ["tee", "denim", "saree"] },
  movers: ["bigwheel", "milled", "buffalo", "heron"],
  stirs: ["tallrice", "taro"],
  ground: {
    grass: [9, 0x8fb452, 0.95],
    lawn: [9, 0x86b44c, 0.95],
    meadow: [9, 0x8fb452, 0.95],
    gravel: [23, 0xcaa57a, 0.95],
    soil: [23, 0x6e4c34, 0.95],
    square: [21, 0xcdb894, 0.85],
    paving: [7, 0xd2c09c, 0.8],
    asphalt: [6, 0x77706a, 0.9],
    stone: [2, 0xb4a88e, 0.8],
    kerb: [29, 0xc4b89c, 0.75],
    field: [9, 0x9cd04c, 1],
    court: [33, 0x8fbfe0, 0.06],
    cloud: [33, 0x9cd04c, 1], // (the hills' steps: plain, their colours are their own)
  },
  plan: Rice,
  wet: { body: [0.05, 0.2, 0.2], shore: [0.26, 0.44, 0.34], calm: 0.03 },
  stands: ["archbridge"],
  lights: { wheelStair: [20, 14, 4, 8] },
  glows: ["poleLamp", "longHouse", "teaStall"],
  *land(_p, o) {
    const step = o.lean ? 22 : 13;
    const [s, b] = [sideOf(o), backOf(o)];
    let deep = FIRST + 14;
    for (let i = 0; i < COUNT; i++) deep += wideOf(o, i);
    const reach = deep + 260;
    const wide = Math.ceil((s + reach) / step) * step;
    // The hill above the last step: only where that lies.
    const hill = yield* layLandSlowly(-wide, b - Math.ceil(reach / step) * step, wide, Math.floor((streamOf(o).z - 12) / step) * step, step, (x, z) => {
      const [u, d] = back2(o, x, z);
      const past = d - edge(o, COUNT, u);
      return (past < 0 ? up(COUNT - 1) - 3 - Math.min(24, -past) * 1.4 : top(o, x, z, past) - 0.6) * low(o, u) - 0.1;
    }, (x, z) => {
      const [u, d] = back2(o, x, z);
      return d < edge(o, COUNT, u) - step * 1.3 ? null : ["field"];
    }, (x, z) => HILL[Math.min(3, Math.max(0, Math.floor((wild(x / 60, z / 60, 7) + 0.5) * 4)))]);
    const m = new Sheet();
    const [f, z0] = [streamOf(o).z - 7, b - reach];
    m.quad([-1100, -0.05, z0], [1100, -0.05, z0], [1100, -0.05, -1000], [-1100, -0.05, -1000], "grass");
    for (const q of [-1, 1]) m.quad([q < 0 ? -1100 : wide - step, -0.05, f], [q < 0 ? step - wide : 1100, -0.05, f], [q < 0 ? step - wide : 1100, -0.05, z0], [q < 0 ? -1100 : wide - step, -0.05, z0], "grass");
    const { near, mid, far, over } = hillsOf(o);
    const front = streamOf(o).z - 12;
    const all = [paddies(o), hill, m.build()];
    yield;
    const rows: [Hill[], number, Fields, number?][] = [[near, o.lean ? 10 : 6.4, FIELDS, front], [mid, o.lean ? 17 : 11.5, cooler(0.16), front], [far, o.lean ? 34 : 24, cooler(0.38), front], [over, o.lean ? 34 : 24, cooler(0.38)]];
    for (const [i, [h, ...how]] of rows.entries()) {
      const t = new Sheet();
      yield* terraces(t, h, ...how);
      if (!i) for (const n of near) stairs(t, n, wayUp(n), 1.1, 0, 0xd8c39a, "gravel");
      yield;
      all.push(t.build());
      yield;
    }
    return mergeGeometries(all);
  },
  far() {},
  farHaze: 0.3,
  sky: { day: [0x2e8ad8, 0x86c8ee, 0xe6f2ec], dusk: [0x3a3f8a, 0xf08a72, 0xffd49a], night: [0x07142e, 0x122e54, 0x27506a], ground: 0x9ab87a, clouds: 6, lift: 0.4, past: 2.4 },
  plot: { earth: [0x8a6040, 0x7a6048], path: "gravel" },
  globe: { land: 0x9cd04c },
};
