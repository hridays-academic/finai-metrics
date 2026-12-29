// Phase 41, group B: the sky islands. The town stands on a piece of land that
// floats over a sea of cloud, with a rail along its edge, streams that fall off
// it, and a bridge of ropes over the gap to where you stand. Other islands hang
// round it at every height; on the largest one great tree grows inside a ring
// of gold whose sails turn slowly round it. Airships go from one to the next.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BufferGeometry } from "three";
import { layLand, Sheet, SOFT, wild } from "../ground";
import { chance } from "../plan";
import type { TownPlan, TownSize } from "../plan";
import { noWater } from "./dry";
import { pose, track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { cutOff, insideOf, layIsle, squarish, type Ring } from "./shore";
import { backOf, sideOf } from "./upland";

const SHIPS = [0xf0735a, 0x3f86c8, 0xf4b83f, 0xf6efe2, 0x5fb8a0];
/** How far below the town the clouds lie. */
const DEEP = -30;
const SPEC: Spec = {
  town: {
    size: { coneTower: [10.4, 10], vaneHouse: [9.6, 10.2], airDock: [12, 9.8], gliderBarn: [15.8, 10.4], netCatch: [14.6, 9.6], twinDrum: [14.2, 8.4], starGlobe: [9.8, 10.6], sailShop: [14.4, 9], perchHouse: [8.6, 8.8] },
    order: ["coneTower", "sailShop", "vaneHouse", "twinDrum", "starGlobe", "perchHouse", "airDock", "gliderBarn", "netCatch"],
    walls: { coneTower: [0xffffff, 0xfff0e0], vaneHouse: [0xffffff, 0xfde6d6], airDock: [0xffffff], gliderBarn: [0xffffff], netCatch: [0xffffff], twinDrum: [0xffffff, 0xf0f4f8], starGlobe: [0xffffff], sailShop: [0xffffff, 0xfff0e0], perchHouse: [0xffffff] },
    aside: { gliderBarn: 0.6 },
  },
  towers: ["spindleTower", "bloomTower", "coilTower"],
  glass: [0xbfe4f8, 0xffe0d0, 0xd4ecf4],
  flats: ["drumFlats", "archFlats"],
  walls: [0xffffff, 0xfff0e0, 0xeef4fa],
  hall: ["windHall", 0xffffff],
  trees: ["pufftree", "puffpink", "pufftree", "puffgold", "puffpink"],
  hedge: ["cloudbush", 1.9, 0.8, "green"],
  small: ["baskets", "windwheel", "windwheel"],
  behind: ["baskets", "kitepole", "swing"],
  yard: [["swing", undefined, 0.2], ["baskets", undefined, 0.1], ["skylamp"], ["windwheel", undefined, 0.3]],
  green: [["swing", undefined, 0.15], ["skylamp"]],
  side: [["skylamp"], ["baskets", undefined, 1.4]],
  round: { pufftree: 1.7, puffpink: 1.7, puffgold: 1.7, cloudbush: 1, skygrass: 0.9, windwheel: 1, skylamp: 0.6, swing: 1.6, kitepole: 1.2, baskets: 1.5 },
  swap: { bed: "cloudbush", topiary: "puffpink", bush: "cloudbush", lamp: "skylamp", roadlight: "skylamp", pole: "skylamp", bench: "swing", table: "swing", pump: "baskets", fence: "whiterail", veg: "skygrass", bridgeS: "ropespan", bridgeM: "ropespan" },
  floor: "square",
  path: "gravel",
  cars: 5,
  carsAs: { tram: "bus" },
};

/** The town's island: its middle, and how far its edge is each way. */
export function isle(o: TownSize) {
  const front = Math.max(o.foot[3], o.door.z) + 15 + 7 + 12;
  const back = backOf(o) - 4;
  const [cx, cz] = [o.door.x * 0.3, (front + back) / 2];
  const half = sideOf(o) - 10;
  const base = squarish(half, (front - back) / 2, 4.5);
  const rim = (a: number) => {
    const away = 1 - Math.exp(-((Math.abs(((a + Math.PI) % (2 * Math.PI)) - Math.PI) / 0.35) ** 2));
    return base(a) + (Math.sin(a * 3 + 2.1) * 6 + Math.sin(a * 7 + 0.4) * 3 + Math.sin(a * 13 + 1) * 1.6) * (0.1 + 0.9 * away) + Math.sin(a * 37) * 0.5 + Math.sin(a * 61 + 1) * 0.35;
  };
  return { cx, cz, front, back, half, rim, inside: insideOf(cx, cz, rim) };
}
/** Your side of the gap: a smaller piece, low meadow only. */
const near = (o: TownSize) => {
  const z0 = isle(o).front + 21;
  const [w, d] = [o.type >= 5 ? 74 : 44, 26];
  const base = squarish(w, d, 2.6);
  return { cx: o.door.x, cz: z0 + d, w, d, rim: (a: number) => base(a) + Math.sin(a * 5 + 1) * 1.2 * (1 - Math.exp(-(((Math.abs(a - Math.PI) % 6.283) / 0.3) ** 2))) + Math.sin(a * 31) * 0.4 };
};
/** The other islands: x, z from the town's back edge, how high, how large, which. */
const ISLES: [number, number, number, number, "isleS" | "isleM"][] = [[92, -52, 4, 1, "isleM"], [-148, -70, -6, 1.2, "isleM"], [44, -110, 20, 1, "isleS"], [172, -120, 14, 1.5, "isleM"], [-60, -190, 30, 1.5, "isleM"], [240, -40, -8, 1.3, "isleS"], [-230, -20, 8, 1.3, "isleS"], [110, -230, 34, 1.8, "isleM"], [-260, -170, 22, 1.7, "isleM"], [20, -260, 6, 2, "isleM"], [300, -200, 30, 1.8, "isleM"], [-130, -300, 44, 1.6, "isleS"]];
/** Where the streams go over the front edge. */
const springs = ({ door, type }: TownSize) => (type < 5 ? [door.x - 24, door.x + 29] : [door.x - 52, door.x + 46, door.x + 90]);
/** The great tree's island in its ring. */
function ringAt(o: TownSize) {
  const k = o.type < 5 ? [0.62, 0.64, 0.7, 0.78, 0.86][o.type] : 1.35;
  const z = isle(o).back - 48 * k - 8;
  return { x: z * Math.tan((o.radius > 30 ? 17 : 28) * (Math.PI / 180) + 0.26), z, y: o.type < 5 ? 15 + o.type * 2 : 34, k };
}

class Skies extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected side() {
    return isle(this.o).half + 4;
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    return { a: -wide, b: wide, z: isle(this.o).front, w: 21, bend: 0, path: this.o.door.x };
  }
  protected base() {}
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    const { inside } = isle(this.o);
    return Math.min(inside(x0, z0), inside(x1, z0), inside(x0, z1), inside(x1, z1)) > -6 && inside((x0 + x1) / 2, (z0 + z1) / 2) > 12;
  }
  protected mainRoad(a: number, b: number, z0: number, z1: number, px0: number, px1: number) {
    if (this.o.type >= 5) return super.mainRoad(a, b, z0, z1, px0, px1);
    // A broad walk of pale stone, lamps along it: nobody drives up here.
    this.patch(a, z0 + 0.5, b, z1 - 0.5, 0.035, "square");
    for (const [from, to, step] of [[px1 + 5, 100, 14], [px0 - 5, -100, -14]]) for (let x = from; step > 0 ? x < to : x > to; x += step) this.lamp(x, z0 - 0.62, Math.abs(x) < 80);
  }
  protected bank() {
    const { door } = this.o;
    const e = isle(this.o).front;
    const falls = springs(this.o);
    this.along(-120, 120, 6.6, (x, i) => {
      const q = e - 5.4 + chance(i, 5) * 0.8;
      if (falls.some((f) => Math.abs(f - x) < 5)) return;
      const k = i % 6;
      if (k === 0) this.put(this.out.things, "swing", x, q, { ry: Math.PI });
      else if (k === 2 && Math.abs(x - door.x) > 18) this.put(this.out.things, "kitepole", x, q);
      else if (k === 3) this.put(this.out.things, "skylamp", x, q + 0.6);
      else if (k === 5 && Math.abs(x - door.x) > 24) this.tree(x, q - 0.6, 0.9, i);
      else this.put(this.out.green, i % 2 ? "cloudbush" : "skygrass", x, q, { ry: i, s: 1.1 });
    }, 5);
  }
  protected bridges() {}
  /** Nobody walks past the rail: where the edge comes in, people turn round sooner. */
  protected passersBy(px0: number, px1: number, z0: number) {
    super.passersBy(px0, px1, z0);
    const { inside } = isle(this.o);
    const safe = (x: number, z: number) => [-2, 0, 2].every((d) => inside(x + d, z) > 2.8); // (the rail stands 1.9 in)
    this.out.walks = this.out.walks.filter((w) => {
      const zs = w.path.map((q) => q[2]);
      const xs = w.path.map((q) => q[0]);
      const [z, a, b] = [Math.max(...zs), Math.min(...xs), Math.max(...xs)];
      const right = a > this.o.door.x;
      let end = right ? a : b;
      while (right ? end < b && safe(end + 1, z) : end > a && safe(end - 1, z)) end += right ? 1 : -1;
      w.path = w.path.map(([x, y, q]) => [right ? Math.min(x, end) : Math.max(x, end), y, q]);
      return Math.abs(end - (right ? a : b)) > 7;
    });
  }
  protected nearBank() {
    const { door, type, lean } = this.o;
    const { z, w, path } = this.out.water;
    this.out.boats = [];
    this.put(this.out.things, "ropespan", path, z + w / 2, { y: 0.05 });
    if (type >= 5) this.patch(path - 1.6, z - 12, path + 1.6, z - 0.5, 0.045, "gravel");
    this.patch(path - 1.5, z + w + 1, path + 1.5, z + w + 44, 0.045, "gravel");
    const n = near(this.o);
    const on = insideOf(n.cx, n.cz, n.rim);
    for (let i = 0; i < (lean ? 14 : 34); i++) {
      const x = door.x + (chance(i, 2) - 0.5) * n.w * 1.9;
      const q = z + w + 2.6 + chance(i, 4) * 18;
      if (Math.abs(x - path) < 3 || on(x, q) < 2 || Math.hypot(x - this.cam[0], q - this.cam[1]) < 11) continue;
      this.put(this.out.green, i % 3 ? "skygrass" : "cloudbush", x, q, { ry: i, s: 0.8 + chance(i, 7) * 0.4 });
    }
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    const L = isle(o);
    cutOff(this.out, L.inside, 4.5, 9);
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    if (type >= 5) {
      // The road goes on through the air, on a deck of white stone.
      const [r0, r1] = this.out.road;
      for (const [a, b] of [[-this.out.wide, L.cx - L.half + 10], [L.cx + L.half - 10, this.out.wide]]) if (b > a) {
        this.patch(a, r0 - 1.6, b, r1 + 1.6, -1.6, "stone", 0xf4f1ea, 1.62);
        this.patch(a, r0, b, r1, 0.04, "asphalt");
        for (const z of [r0 - 1.6, r1 + 1.1]) this.patch(a, z, b, z + 0.5, 0.02, "stone", 0xffffff, 0.8);
      }
    }
    // A rail along the edge, bushes and trees inside it.
    const falls = springs(this.o);
    let at = 0;
    for (let a = 0; a < Math.PI * 2; at++) {
      const r = L.rim(a) - 1.9;
      const [x, z] = [L.cx + Math.sin(a) * r, L.cz + Math.cos(a) * r];
      const b = a + (4.02 / r);
      const r2 = L.rim(b) - 1.9;
      const [x2, z2] = [L.cx + Math.sin(b) * r2, L.cz + Math.cos(b) * r2];
      a = b;
      const [mx, mz] = [(x + x2) / 2, (z + z2) / 2];
      if (Math.cos(a) > 0 && (falls.some((f) => Math.abs(f - mx) < 4.6) || Math.abs(mx - o.door.x) < 4)) continue;
      if (mz > this.out.road[0] - (type >= 5 ? 4 : 1) && mz < this.out.road[1] + (type >= 5 ? 4 : 1)) continue;
      this.put(T, "whiterail", mx, mz, { ry: Math.atan2(-(z2 - z), x2 - x), y: -0.02 });
      if (at % 3 === 0 && !(Math.cos(a) > 0.1)) {
        const q = L.rim(a) - 5.4 - chance(at, 8) * 3;
        const [tx, tz] = [L.cx + Math.sin(a) * q, L.cz + Math.cos(a) * q];
        if (!B.some((c) => Math.hypot(c.x - tx, c.z - tz) < 8.4)) this.put(G, ["pufftree", "puffpink", "cloudbush", "puffgold"][(at / 3) % 4], tx, tz, { ry: at, s: 0.9 + chance(at, 6) * 0.3 });
      }
    }
    // The other islands, and the one with the ring.
    const far = 1 + Math.max(0, L.half - 90) / 190;
    ISLES.slice(0, lean ? 8 : 12).forEach(([x, z, y, k, kind], i) => this.put(B, kind, L.cx + x * far, L.back + z * (0.8 + 0.2 * far), { y, s: k * (type < 5 ? 1 : 1.25), ry: i * 1.7 }));
    const R = ringAt(o);
    this.put(B, "ringIsle", R.x, R.z, { y: R.y, s: R.k, ry: 0.3 });
    // (Its ring is sixteen times the same: a sixteenth of a turn, again and again, looks like one that never ends.)
    M.push({ kind: "vanering", at: (t, m) => pose(m, R.x, R.y, R.z, t * 0.05) });
    // Airships between the islands, birds in lines.
    const up = o.radius > 30 ? 46 : 17;
    for (let i = 0; i < (lean ? 2 : 4); i++) {
      const [cx, cz, rx, rz, y] = [[36, -84, 90, 26, 0], [-60, -140, 110, 34, 16], [140, -170, 90, 40, 26], [-10, -230, 150, 40, 36]][i];
      const way = track(Array.from({ length: 24 }, (_, q) => {
        const a = ((i % 2 ? -1 : 1) * q * Math.PI * 2) / 24;
        return [L.cx + cx + Math.cos(a) * rx * far, up + y, L.back + cz + Math.sin(a) * rz] as [number, number, number];
      }));
      M.push({
        kind: "airship", tint: SHIPS[i % 5],
        at: (t, m) => {
          const u = t * (1.9 + i * 0.2) + (i * way.long) / 3.1;
          const [x, yy, z] = way.at(u);
          const [x2, , z2] = way.at(u + 14);
          pose(m, x, yy + Math.sin(t * 0.2 + i) * 1.2, z, Math.atan2(-(z2 - z), x2 - x), 0, Math.sin(t * 0.17 + i) * 0.02);
        },
      });
    }
    for (let i = 0; i < (lean ? 1 : 3); i++) {
      const [cx, cz, rx, rz, y] = [[10, -40, 70, 20, 8], [-50, -100, 90, 30, 22], [90, -150, 80, 30, 34]][i];
      const v = (i % 2 ? -1 : 1) * 0.045;
      M.push({ kind: "skybirds", at: (t, m) => {
        const a = t * v + i * 2;
        pose(m, L.cx + cx + Math.cos(a) * rx * far, up + y + Math.sin(t * 0.3 + i) * 1.4, L.back + cz + Math.sin(a) * rz, Math.atan2(-Math.cos(a) * rz * v, -Math.sin(a) * rx * far * v), 0.12 * Math.sign(v));
      } });
    }
  }
  /** The kite green: poles of kites, swings, a ring of trees in three colours. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    const [cx, cz] = [w * 0.5, -d * 0.5];
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * Math.PI * 2 + 0.2;
      this.tree(cx + Math.cos(a) * w * 0.4, cz + Math.sin(a) * d * 0.36, 1, q);
    }
    this.put(this.out.things, "kitepole", cx - 5, cz);
    this.put(this.out.things, "kitepole", cx + 5, cz - 2);
    for (let q = 0; q < 3; q++) this.put(this.out.things, "swing", w * (0.26 + q * 0.24), -5, { ry: 0 });
    for (const x of [0.12, 0.88]) this.put(this.out.things, "skylamp", w * x, -4.4);
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + cx + (q - 1) * 3.2, 0, Z + cz + 3 - (q % 2)], face: Math.PI + (q - 1) * -0.5, wave: q === 1 });
  }
}

/** The land from its meadow to its underside: turf that hangs over, beds of rock, points below. */
const EDGE = (k: number): Ring[] => [[-46, -0.02, "grass"], [-6, -0.02, "grass"], [-1.4, -0.03, "grass"], [-0.3, -0.12, "grass", 0x7ab852], [0.15, -0.7, "grass", 0x5f9a40], [-0.7, -1.3, "field"], [-0.2, -3.6 * k, "field"], [-1.4, -4.2 * k, "field"], [-1.7, -7.6 * k, "field"], [-4.4, -8.6 * k, "field"], [-6, -13 * k, "field"], [-13, -15 * k, "field"], [-18, -22 * k, "field"], [-34, -34 * k, "field"], [-60, -44 * k, "field"]];

/** Water going over an edge: from (x, y, z), `w` wide, out towards (dx, dz), down to y1. */
function fall(s: Sheet, x: number, y: number, z: number, w: number, dx: number, dz: number, y1: number) {
  const n = 9;
  const at = (i: number, q: number) => {
    const t = i / n;
    const out = 1.7 * Math.sqrt(Math.min(1, t * 6)) + t * 1.5;
    const half = (w / 2) * (1 + t * 0.5) * q;
    return [x + dx * out - dz * half, y + (y1 - y) * t ** 1.5, z + dz * out + dx * half];
  };
  for (let i = 0; i < n; i++) for (let k = -1; k < 1; k++) s.quad(at(i + 1, -k), at(i + 1, -k - 1), at(i, -k - 1), at(i, -k), "field", 0xffffff, true, undefined, SOFT.falls);
}

export const place: Place = {
  id: "skies",
  hangs: true,
  base: "/models/places/skies",
  folk: { own: ["airpilot", "kitemaker", "windkeeper"], town: ["tee", "saree", "denim"] },
  movers: ["airship", "vanering", "skybirds"],
  stirs: ["skygrass", "pufftree", "puffpink"],
  ground: {
    grass: [9, 0x8fcf6a, 0.95],
    lawn: [9, 0x84c85c, 0.95],
    meadow: [9, 0x9ad474, 0.95],
    gravel: [23, 0xf2ead8, 0.95],
    soil: [23, 0x94785c, 0.95],
    square: [21, 0xf4efe4, 0.85],
    paving: [7, 0xf2eee6, 0.8],
    asphalt: [6, 0x8a90a0, 0.9],
    stone: [2, 0xf4f1ea, 0.8],
    kerb: [29, 0xf4efe4, 0.75],
    field: [33, 0xffbc00, 0.9, SOFT.alp], // (rock: range.ts)
  },
  plan: Skies,
  rock: { rock: [0x8f7a72, 0xd8c4ae], cover: [0x86bc5c, 0x9ccc6c], holds: -0.12, beds: 0.8 },
  water(_p, o) {
    const s = new Sheet();
    const L = isle(o);
    layIsle(s, L.cx, L.cz, L.rim, EDGE(1), o.lean ? 120 : 260);
    const N = near(o);
    layIsle(s, N.cx, N.cz, N.rim, EDGE(0.7).map(([a, ...b], i) => [i ? Math.max(a, -N.d + 2) : -20, ...b] as Ring), o.lean ? 60 : 130);
    // The springs by the front edge: a pool, a few steps of stream, and over.
    for (const x of springs(o)) {
      const z = L.front - 4.6;
      const n = 18;
      const put = (r: number, y: number) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin((i / n) * 6.2832) * r * 1.25, y, z + Math.cos((i / n) * 6.2832) * r]);
      const [rim, pool] = [put(1.9, 0.06), put(1.55, 0.05)];
      for (let i = 0; i < n; i++) {
        s.quad(rim[i], rim[i + 1], pool[i + 1], pool[i], "stone", 0xe6e0d2);
        s.quad(pool[i], pool[i + 1], [x, 0.05, z], [x, 0.05, z], "field", 0xffffff, true, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]], SOFT.falls);
      }
      const e = L.cz + Math.cos(Math.atan2(x - L.cx, L.front - L.cz)) * L.rim(Math.atan2(x - L.cx, L.front - L.cz));
      for (const [w, y, c] of [[1.3, 0.03, 0xe6e0d2], [1.0, 0.045, 0xffffff]] as const) s.quad([x - w, y, e], [x + w, y, e], [x + w, y, z + 1.2], [x - w, y, z + 1.2], c === 0xffffff ? "field" : "stone", c, true, undefined, c === 0xffffff ? SOFT.falls : undefined);
      fall(s, x, 0.05, e - 0.05, 2.1, 0, 1, DEEP - 4);
    }
    // Falls from the islands behind.
    const far = 1 + Math.max(0, L.half - 90) / 190;
    ISLES.slice(0, o.lean ? 8 : 12).forEach(([x, z, y, k, kind], i) => {
      if (kind !== "isleM") return;
      const r = 11.4 * k * (o.type < 5 ? 1 : 1.25);
      const a = 0.35 + (i % 3) * 0.3;
      fall(s, L.cx + x * far + Math.sin(a) * r, y + 0.1, L.back + z * (0.8 + 0.2 * far) + Math.cos(a) * r, 2.2 * k, Math.sin(a), Math.cos(a), DEEP - 2);
    });
    return { banks: s.build() as BufferGeometry, water: noWater(), level: -80 };
  },
  land(_p, o) {
    // The sea of cloud: round heaps with folds between them, large ones first.
    const high = (x: number, z: number) => {
      const h = Math.abs(wild(x / 92 + wild(x / 60, z / 60, 3), z / 92, 11)) * 40 + Math.abs(wild(x / 37, z / 37 + wild(x / 40, z / 40, 4), 12)) * 17 + Math.abs(wild(x / 16, z / 16, 13)) * 6;
      return DEEP - 14 + h;
    };
    const L = isle(o);
    const R = Math.ceil((L.half + 200) / 48) * 48;
    const z0 = Math.floor((L.back - 260) / 48) * 48;
    const fine = o.lean ? 16 : 9.6;
    const inner = layLand(-R, z0, R, z0 + Math.ceil((L.front + 150 - z0) / 48) * 48, fine, high, () => ["cloud"]);
    const z1 = z0 + Math.ceil((L.front + 150 - z0) / 48) * 48;
    const outer = layLand(-1152, -1392, 1152, 576, 48, (x, z) => high(x, z) - 1.5, (x, z) => (Math.abs(x) < R && z > z0 && z < z1 ? null : ["cloud"]));
    return mergeGeometries([inner, outer]);
  },
  far() {},
  farHaze: 0.7,
  sky: { day: [0x1668dc, 0x54aef6, 0xc4e4fa], dusk: [0x3f3a9c, 0xf0809a, 0xffc88a], dawn: [0x7a9ae8, 0xf8b8c8, 0xffe6b8], ground: 0xdfe8f4, clouds: 4, lift: 0.3, haze: 0.7 },
  glows: ["skylamp", "ringIsle", "perchHouse"],
  plot: { earth: [0x94785c, 0xb8a48c], path: "gravel" },
  globe: { land: 0x9ccc80 },
};
