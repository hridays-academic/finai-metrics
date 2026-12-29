// Phase 41, group D: the hill city by the bay. A quay on two sides of the town,
// and on the right a hill with streets that go straight up it, painted wooden
// houses shoulder to shoulder on every step, small trams climbing between them.
// Left, open water with white sails; over it a bridge of two white arches like
// a harp, from the hill to the green land on the other side.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BufferGeometry } from "three";
import { layLand, Sheet, wild } from "../ground";
import { chance, type Tone, type TownPlan, type TownSize } from "../plan";
import { seaSheet } from "../water";
import { pose, track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { cutOff } from "./shore";
import { backOf, sideOf, smooth } from "./upland";

const ICE = [0xf7b8c4, 0xaee0d0, 0xfbe09a, 0xb4ccf4, 0xf8c49c, 0xd8c0f0, 0xfdf6ea, 0x8fd0dc, 0xf09a8c];
const SEA = -1.6;
const SPEC: Spec = {
  town: {
    size: { paintedHouse: [7.7, 13], turretHouse: [9.6, 10.4], cornerCafe: [10.4, 11], twinHouse: [10.2, 10.6], garageHouse: [7.5, 13.4], tramBarn: [12.4, 10.6] },
    order: ["paintedHouse", "turretHouse", "twinHouse", "garageHouse", "cornerCafe", "paintedHouse", "twinHouse", "tramBarn"],
    walls: { paintedHouse: ICE, turretHouse: ICE, cornerCafe: ICE, twinHouse: ICE, garageHouse: ICE, tramBarn: [0xffffff] },
    aside: { turretHouse: -0.7 },
  },
  towers: ["pinTower", "sailTower", "swellTower"],
  glass: [0xb8dcec, 0xd4ecec, 0xa8c8e8],
  flats: ["bayFlats", "stepFlats"],
  walls: [0xffffff, 0xfff4e4, 0xeef4fa],
  hall: ["pierHall", 0xfdf6ea],
  trees: ["planetree", "magnolia", "planetree", "windcypress", "planetree"],
  hedge: ["hydrangea", 1.7, 0.9, "green"],
  small: ["flowercart", "firepost", "parkbench"],
  behind: ["parkbench", "flowercart", "firepost"],
  yard: [["parkbench", undefined, 0.2], ["flowercart", undefined, 0.1], ["twinlamp"], ["firepost", undefined, 0.6]],
  green: [["parkbench", undefined, 0.15], ["twinlamp"]],
  side: [["twinlamp"], ["firepost", undefined, 1.4]],
  round: { planetree: 1.6, magnolia: 1.8, windcypress: 2.2, hydrangea: 0.9, twinlamp: 0.6, parkbench: 1.2, flowercart: 1.4, firepost: 0.9 },
  swap: { bed: "hydrangea", topiary: "magnolia", bush: "hydrangea", lamp: "twinlamp", roadlight: "twinlamp", pole: "twinlamp", bench: "parkbench", table: "parkbench", pump: "firepost", fence: "picket", veg: "hydrangea" },
  bed: 0.8,
  floor: "square",
  path: "paving",
  cars: 2,
  carsAs: { tram: "bus" },
};

const frontOf = (o: TownSize) => Math.max(o.foot[3], o.door.z) + 15 + 7 + 11;
/** Where the right hill's shore meets the back of the town. */
const shoreAt = (o: TownSize) => (o.radius > 30 ? 40 : 20);
const STEP = 18;
/** The streets up a hill: how far apart. */
const WAY = 37;
const climb = (q: number) => (q < 0 ? 0 : q < 132 ? 0.27 * q : 35.6 + 9 * (1 - Math.exp((132 - q) / 34)));
/** The two hills with streets on them, the right one joined to the town, the left one over the water; the bridge goes from one to the other. */
interface Hill {
  side: 1 | -1;
  /** Its shore towards the water between them, how far behind the town it begins to rise, how many steps, its first street (metres from the middle) and how many. */
  shore: number;
  from: number;
  rows: number;
  first: number;
  ways: number;
}
function hills(o: TownSize): [Hill, Hill] {
  const far = o.type >= 5;
  const [r, l] = [shoreAt(o), far ? 150 : 74];
  const rows = o.lean ? 5 : 7;
  return [
    { side: 1, shore: r, from: 9, rows, first: r + 62, ways: Math.max(2, Math.floor((sideOf(o) - 36 - r) / WAY) + 1) },
    { side: -1, shore: l, from: far ? 58 : 34, rows: rows - 1, first: l + 42, ways: o.lean ? 3 : far ? 7 : 5 },
  ];
}
const lineOf = (h: Hill, q: number) => h.shore + 0.1 * q + wild(q / 34, 4.4 * h.side, 2) * 12 * smooth(0, 30, q);
/** The bridge: its middle, how large, and how high its road is above the ground. */
function span(o: TownSize) {
  const [right, left] = hills(o);
  const q = o.type < 5 ? 92 : 140;
  const [x0, x1] = [-lineOf(left, q) - 26, lineOf(right, q) + 34];
  const k = (x1 - x0) / 236;
  return { x: (x0 + x1) / 2, z: backOf(o) - q, k, y: SEA + 17 * k, x1, x0 };
}
/** How high one hill is there; below the water, how deep. */
function hill(h: Hill, x: number, q: number) {
  const S = q - h.from;
  const u = x * h.side;
  const inland = Math.min(u - lineOf(h, Math.max(0, q)) - 5, h.side > 0 ? 999 : q - h.from + 7 + wild(x / 26, 3.1, 4) * 8);
  if (inland < 0) return Math.max(-9, inland * 0.42);
  const full = smooth(0, 26, u - lineOf(h, Math.max(0, q)) - 5);
  let y = climb(S);
  if (S > 0 && S < h.rows * STEP) {
    const r = Math.floor(S / STEP);
    const [a, b] = [climb(r * STEP), climb((r + 1) * STEP)];
    const step = a + (b - a) * smooth(0.65, 1, S / STEP - r);
    const near = Math.abs(u - h.first - Math.max(0, Math.round((u - h.first) / WAY)) * WAY);
    const last = h.first + h.ways * WAY;
    y += (step - y) * smooth(4.8, 7.2, near) * smooth(last + 14, last - 8, u);
  }
  y += 5 * wild(x / 40, q / 40, 3) * smooth(150, 240, S);
  // (The left hill goes down again behind, and far out.)
  if (h.side < 0) y *= smooth(330, 210, S) * smooth(h.first + h.ways * WAY + 150, h.first + h.ways * WAY + 30, u);
  return y * full;
}
/** How high the open land is: the two hills, and low land all along the horizon. */
function high(o: TownSize, x: number, z: number) {
  const q = backOf(o) - z;
  const [right, left] = hills(o);
  let y = Math.max(hill(right, x, q), hill(left, x, q));
  // The bridge comes down on a level place at both ends.
  const b = span(o);
  for (const e of [b.x1 + 6, b.x0 - 6]) y += (b.y - 0.5 - y) * smooth(24, 7, Math.hypot((x - e) * 0.8, z - b.z));
  return Math.max(y, -9 + 26 * smooth(420, 540, q) * (0.75 + wild(x / 110, 1.5, 8)));
}

class Bay extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected river(wide: number, _m1: number): TownPlan["water"] {
    return { a: -wide - 60, b: wide + 60, z: frontOf(this.o), w: 260, bend: 0, path: this.o.door.x };
  }
  protected base() {
    const o = this.o;
    const [s, b, f] = [sideOf(o), backOf(o) + 2, frontOf(o)];
    const r = ROUND - IN;
    this.patch(-s + ROUND, b + IN, 1100, f - IN, 0, "grass");
    this.patch(-s + IN, b + IN + r, -s + ROUND, f - IN - r, 0, "grass");
    this.patch(shoreAt(o) + 9, b - 2, 1100, b + IN, 0, "grass");
  }
  protected bridges() {}
  protected bank() {
    // Along the quay: a rail, twin lamps, benches that look out, round trees, a flower cart.
    const { door } = this.o;
    const e = frontOf(this.o);
    const s = sideOf(this.o);
    for (let x = -s + ROUND + 2; x < s + 60; x += 4.06) this.put(this.out.things, "quayrail", x, e - 1.5);
    this.along(-150, 150, 6.8, (x, i) => {
      if (x < -s + 14) return;
      const q = e - 4;
      const k = i % 7;
      if (k === 0 || k === 4) this.put(this.out.things, "parkbench", x, q, { ry: Math.PI });
      else if (k === 2) this.put(this.out.things, "twinlamp", x, q + 0.9);
      else if (k === 5) this.put(this.out.things, "flowercart", x, q - 0.4, { ry: 0.2 });
      else if (k === 3 && Math.abs(x - door.x) > 24) this.put(this.out.green, "planetree", x, q - 0.6, { ry: i, s: 0.9 });
      else this.put(this.out.green, "hydrangea", x, q + 0.2, { ry: i });
    }, 6);
  }
  protected nearBank() {}
  protected behind() {
    const o = this.o;
    const { type, lean, door } = o;
    this.trim();
    const [s, back, f] = [sideOf(o), backOf(o), frontOf(o)];
    cutOff(this.out, (x, z) => inside(o, x, z), 5, 10);
    this.out.boats = [];
    const [r0, r1] = this.out.road;
    if (type >= 2) {
      // The road goes on over the water to the left, on stone.
      const [a, b] = [-this.out.wide, -s + 8];
      this.patch(a, r0 - 1.6, b, r1 + 1.6, -4, "stone", 0xc8c2b6, 4.02);
      this.patch(a, r0, b, r1, 0.04, "asphalt");
      for (const z of [r0 - 1.6, r1 + 1.2]) this.patch(a, z, b, z + 0.4, 0.02, "stone", 0xece6da, 0.5);
    }
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const br = span(o);
    this.put(B, "harpBridge", br.x, br.z, { y: SEA, s: br.k });
    // Streets up both hills, and houses on every step between them.
    const kinds = ["paintedHouse", "twinHouse", "garageHouse", "turretHouse"];
    const flat = (x: number, z: number, r: number) => [br.x0 - 6, br.x1 + 6].every((e) => Math.hypot((x - e) * 0.8, z - br.z) > r + 12);
    let n = 0;
    for (const h of hills(o)) {
      for (let r = 0; r < h.rows; r++) {
        const q = h.from + r * STEP + 7.6;
        const z = back - q;
        const y = climb(r * STEP);
        for (let w = -1; w < h.ways; w++) {
          const [a, b] = [Math.max(lineOf(h, q) + 33, h.first + w * WAY + 7.4), h.first + (w + 1) * WAY - 7.4];
          if (type >= 5 && r > 1 && chance(r, w, 5) < 0.3 && b - a > 18 && flat(((a + b) / 2) * h.side, z, 12)) {
            this.put(B, SPEC.flats[(r + w) % 2 === 0 ? 0 : 1], ((a + b) / 2) * h.side, z, { y: y - 0.05, tint: SPEC.walls[(r + w + 3) % 3] });
            continue;
          }
          for (let x = a; ; ) {
            const left = b - x;
            const kind = [0, 1, 2, 3].map((i) => kinds[(i + Math.floor(chance(n, r, 71) * 4)) % 4]).find((k) => SPEC.town.size[k][0] <= left + 0.3);
            if (!kind) break;
            const [wide] = SPEC.town.size[kind];
            const px = (x + wide / 2) * h.side;
            if (flat(px, z, 8)) this.put(B, kind, px + (kind === "turretHouse" ? 0.7 : 0), z, { y: y - 0.05, tint: ICE[(n * 4 + r) % ICE.length] });
            n++;
            x += wide + 0.1;
          }
          for (const u of [a - 1.3, b + 1.3]) {
            const x = u * h.side;
            if (w >= 0 && u > lineOf(h, q) + 30 && flat(x, z, 3)) this.put(r % 2 ? T : G, r % 2 ? "twinlamp" : "planetree", x, z + 6.4, { y: high(o, x, z + 6.4) - 0.05, s: r % 2 ? 1 : 0.7 });
          }
        }
      }
      const long = h.rows * STEP;
      for (let i = 0; i < Math.min(h.ways, lean ? 2 : 4); i++) {
        const x = (h.first + i * WAY) * h.side;
        M.push({
          kind: "tramcar",
          at: (t, m) => {
            const q = 4 + (long - 10) * (0.5 - 0.5 * Math.cos(t * 0.05 + i * 1.7 + h.side));
            pose(m, x, climb(q) + 0.2, back - h.from - q, Math.PI / 2, 0, Math.atan2(climb(q + 3) - climb(q - 3), 6));
          },
        });
      }
      // Trees on its shoulders and its top.
      for (let i = 0; i < (lean ? 60 : type >= 7 ? 120 : type >= 5 ? 240 : 460); i++) {
        const u = h.shore + chance(i, 31, h.side) ** 0.8 * (h.first - h.shore + h.ways * WAY + 50);
        const q = h.from - 4 + chance(i, 32, h.side) * 220;
        const [x, z] = [u * h.side, back - q];
        const y = high(o, x, z);
        const steep = Math.hypot(high(o, x + 2, z) - y, high(o, x, z + 2) - y) / 2;
        const near = Math.max(0, Math.round((u - h.first) / WAY));
        const street = near < h.ways && Math.abs(u - h.first - near * WAY) < 7.4 && q < h.from + long + 8;
        if (y < 0.6 || steep > 0.8 || street || Math.abs(z - br.z) < 13 || B.some((b) => b.kind !== "harpBridge" && Math.hypot(b.x - x, b.z - z) < (b.kind.endsWith("Flats") ? 13 : 9.4)) || G.some((g) => Math.abs(g.x - x) < 3 && Math.abs(g.z - z) < 3) || T.some((g) => Math.abs(g.x - x) < 2.4 && Math.abs(g.z - z) < 2.4)) continue;
        this.put(G, i % 9 === 4 ? "windcypress" : i % 5 === 1 ? "magnolia" : "planetree", x, z, { y: y - 0.12, ry: 0.4 * chance(i, 5), s: 0.95 + chance(i, 33) * 0.5 });
      }
    }
    // White sails: round and round on the bay behind, to and fro in front; gulls over the quay.
    const [hr, hl] = hills(o);
    const wideBay = hr.shore + hl.shore;
    for (let i = 0; i < (lean ? 3 : 6); i++) {
      const behindIt = i >= 3; // (the first three on this side of the bridge, the others beyond it)
      const rx = Math.min(wideBay * 0.36, 26 + i * 6);
      const rz = behindIt ? 22 : 13;
      const cx = (hr.shore - hl.shore) / 2 + ((i % 3) - 1) * (wideBay / 2 - rx - 6) * 0.8;
      const cz = behindIt ? br.z - 46 - i * 9 : back - 26 - (i % 3) * 13;
      const way = track(Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * Math.PI * 2; return [cx + Math.cos(a) * rx, SEA, cz - Math.sin(a) * rz] as [number, number, number]; }), true);
      M.push({
        kind: "sloop",
        at: (t, m) => {
          const d = t * (1.5 + (i % 3) * 0.3) + (i * way.long) / 2.6;
          const [x, y, z] = way.at(d - 2);
          const [x2, , z2] = way.at(d + 2);
          pose(m, (x + x2) / 2, y, (z + z2) / 2, Math.atan2(-(z2 - z), x2 - x), 0.09 + Math.sin(t * 0.7 + i) * 0.03, Math.sin(t * 0.9 + i) * 0.012);
        },
      });
    }
    for (let i = 0; i < (lean ? 3 : 6); i++) {
      const x = door.x + [-34, 26, -70, 62, 104, -112][i];
      const z = f + 7 + (i % 3) * 7;
      if (z < this.cam[1] - 12) M.push({ kind: "sloop", at: (t, m) => pose(m, x + Math.sin(t * 0.1 + i) * 0.5, SEA, z, 0.2 + i * 0.9 + Math.sin(t * 0.15 + i) * 0.1, Math.sin(t * 0.8 + i) * 0.04) });
    }
    for (let i = 0; i < (lean ? 3 : 8); i++) {
      const [cx, cz, r, h] = [door.x - 50 + i * 16, f - 30 - i * 14, 22 + (i % 4) * 7, 19 + (i % 3) * 5 + o.height * 0.3];
      const w = i % 2 ? 0.16 : -0.14;
      M.push({ kind: "gull", at: (t, m) => { const a = t * w + i * 2; pose(m, cx + Math.cos(a) * r, h + Math.sin(t * 0.4 + i) * 1.2, cz - Math.sin(a) * r * 0.7, a + (w > 0 ? Math.PI / 2 : -Math.PI / 2), w > 0 ? -0.3 : 0.3); } });
    }
  }
  /** The park: a tram shed at its back, magnolias, beds of hydrangeas round a lawn. */
  protected commons(w: number, d: number) {
    const [X, Z] = this.at;
    this.patch(1, -d + 1, w - 1, -1, 0.035, "lawn");
    this.patch(w * 0.42, -d + 9, w * 0.58, -1, 0.045, "paving");
    this.put(this.out.build, "tramBarn", w * 0.5, -d + 5.6, { tint: 0xffffff });
    for (const [x, z] of [[0.14, -0.2], [0.86, -0.2], [0.12, -0.55], [0.88, -0.55]]) this.put(this.out.green, "magnolia", w * x, d * z, { ry: x * 9 });
    for (let q = 0; q < 4; q++) for (const x of [0.36, 0.64]) this.put(this.out.green, "hydrangea", w * x, -3 - q * 2.6, { ry: q });
    for (const x of [0.25, 0.75]) this.put(this.out.things, "parkbench", w * x, -d * 0.38, { ry: x < 0.5 ? Math.PI / 2 : -Math.PI / 2 });
    this.put(this.out.things, "flowercart", w * 0.27, -4, { ry: 0.3 });
    for (let q = 0; q < 3; q++) this.out.still.push({ at: [X + w * (0.46 + q * 0.05), 0, Z - 4.5 - (q % 2) * 1.6], face: Math.PI + (q - 1) * 0.7, wave: q === 1 });
  }
}

/** The quay's round corner, and how far in its stone reaches. */
const ROUND = 26;
const IN = 7;
/** How far inside the quay a point is: a rounded box, open to the right. */
function inside(o: TownSize, x: number, z: number) {
  const dx = -sideOf(o) + ROUND - x;
  const [b, f] = [backOf(o) + 2, frontOf(o)];
  const dz = Math.max(b + ROUND - z, z - f + ROUND);
  return ROUND - Math.hypot(Math.max(0, dx), Math.max(0, dz)) - Math.min(0, Math.max(dx, dz));
}
function quay(s: Sheet, o: TownSize) {
  const [w, b, f] = [-sideOf(o), backOf(o) + 2, frontOf(o)];
  const P: number[][] = [];
  const edge = (x: number, z: number, nx: number, nz: number) => P.push([x, z, nx, nz]);
  for (let x = 1100; x > w + ROUND; x -= x > 300 ? 100 : 8) edge(x, f, 0, 1);
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); edge(w + ROUND - Math.sin(a) * ROUND, f - ROUND + Math.cos(a) * ROUND, -Math.sin(a), Math.cos(a)); }
  for (let z = f - ROUND - 8; z > b + ROUND; z -= 8) edge(w, z, -1, 0);
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); edge(w + ROUND - Math.cos(a) * ROUND, b + ROUND - Math.sin(a) * ROUND, -Math.cos(a), -Math.sin(a)); }
  for (let x = w + ROUND + 8; x < shoreAt(o) + 9; x += 8) edge(x, b, 0, -1);
  edge(shoreAt(o) + 11, b, 0, -1);
  // (From the grass outwards: a walk of pale slabs, a kerb of white stone, the wall down into the water.)
  const R: [number, number, Tone, number?][] = [[-IN, 0, "paving"], [-1.1, 0, "paving"], [-1.05, 0.14, "stone", 0xf2ece0], [-0.1, 0.14, "stone", 0xf2ece0], [0, 0, "stone", 0xe4dccc], [0.12, SEA + 0.4, "stone", 0xcfc6b6], [0.2, SEA - 0.5, "stone", 0x7c8a80], [0.6, -6, "stone", 0x3a5a62]];
  const at = (k: number, i: number) => [P[i][0] + P[i][2] * R[k][0], R[k][1], P[i][1] + P[i][3] * R[k][0]];
  for (let k = 1; k < R.length; k++) for (let i = 1; i < P.length; i++) s.quad(at(k, i), at(k, i - 1), at(k - 1, i - 1), at(k - 1, i), R[k][2], R[k][3], k === 1 || k === 3);
  // (The grass inside the two round corners.)
  for (const [cz, sg] of [[f - ROUND, 1], [b + ROUND, -1]]) for (let i = 0; i < 14; i++) {
    const p = [i, i + 1].map((j) => { const a = (j / 14) * (Math.PI / 2); return [w + ROUND - Math.sin(a) * (ROUND - IN), 0, cz + sg * Math.cos(a) * (ROUND - IN)]; });
    const c = [w + ROUND, 0, cz];
    s.quad(...((sg > 0 ? [p[1], p[0], c, c] : [p[0], p[1], c, c]) as [number[], number[], number[], number[]]), "grass");
  }
}

export const place: Place = {
  id: "bay",
  base: "/models/places/bay",
  folk: { own: ["tramdriver", "baywindbreaker", "cakebaker"], town: ["tee", "denim", "hoodie"] },
  movers: ["tramcar", "sloop", "gull"],
  stirs: ["planetree", "magnolia"],
  ground: {
    grass: [9, 0x86b858, 0.95],
    lawn: [9, 0x78ae50, 0.95],
    meadow: [9, 0x96bc5c, 0.95],
    gravel: [7, 0xe0d8ca, 0.85],
    soil: [23, 0x7a5a48, 0.95],
    square: [21, 0xdcd8d0, 0.85],
    paving: [7, 0xe8e0d2, 0.8],
    asphalt: [6, 0x74787e, 0.9],
    stone: [2, 0xe8e0d2, 0.8],
    kerb: [29, 0xf0ece2, 0.75],
    line: [33, 0xf4f0e6, 0.6],
    track: [2, 0xffffff, 0.95],
  },
  plan: Bay,
  wet: { open: true, swell: [0.06, 0.04], body: [0.01, 0.13, 0.3], shore: [0.05, 0.42, 0.5], calm: 0.032, foam: 0.35, murk: 0.8, deep: 5 },
  stands: ["harpBridge"],
  floats: { sloop: [7.2, 2, 0.25] },
  lights: { harpBridge: [0, 20, 0, 9] },
  glows: ["twinlamp", "cornerCafe", "tramBarn", "tramcar", "pierHall"],
  water(_p, o) {
    const s = new Sheet();
    quay(s, o);
    for (let x = -1200; x < 1200; x += 300) for (let z = -1500; z < 600; z += 300) s.quad([x, -9.2, z + 300], [x + 300, -9.2, z + 300], [x + 300, -9.2, z], [x, -9.2, z], "stone", 0x1c4858);
    return { banks: s.build() as BufferGeometry, water: seaSheet(-1150, 1150, -1500, 520), level: SEA };
  },
  land(_p, o) {
    const back = backOf(o);
    const f = o.lean ? 6 : 3;
    const what = (_x: number, _z: number, y: number, steep: number): [Tone, number?] | null => (y < -8.6 ? null : y < 0.45 ? ["track"] : steep > 0.5 ? ["lawn"] : ["grass"]);
    const colour = (x: number, z: number) => {
      const y = high(o, x, z);
      return y < 0.45 ? (y > -1.4 ? 0xf4deb2 : 0xb8a884) : [0x6fa446, 0x7cb04e, 0x88ba56, 0x93c25e][Math.min(3, Math.max(0, Math.floor(2 + wild(x / 34, z / 34, 5) * 5)))];
    };
    const parts: BufferGeometry[] = [];
    const [c, Z1] = [12, back + 3];
    const holes: [number, number, number][] = [];
    // The streets that go straight up, their two rails and their pavements.
    const st = new Sheet();
    for (const h of hills(o)) {
      const deep = Math.ceil((h.from + h.rows * STEP + 40) / f) * f;
      const w = Math.ceil((h.ways * WAY + h.first - h.shore + 34) / f) * f;
      const x0 = h.side > 0 ? h.shore - 15 : 15 - h.shore - w;
      holes.push([x0, x0 + w, back - deep]);
      parts.push(layLand(x0, Z1 - deep - 3, x0 + w, Z1, f, (x, z) => (z > back - 1 && h.side > 0 ? -0.04 : high(o, x, z) - 0.04), what, colour));
      for (let i = 0; i < h.ways; i++) {
        const x = (h.first + i * WAY) * h.side;
        const strip = (a: number, b: number, y: number, tone: Tone, tint?: number) => {
          for (let q = h.side > 0 ? -h.from - 2 : -3; q < h.rows * STEP + 5; q += 3) {
            const [ya, yb] = [climb(q) + y, climb(q + 3) + y];
            const z = back - h.from - q;
            st.quad([x + a, ya, z], [x + b, ya, z], [x + b, yb, z - 3], [x + a, yb, z - 3], tone, tint);
          }
        };
        strip(-3.1, 3.1, 0.1, "asphalt");
        for (const q of [-1, 1]) {
          strip(q * 3.9 - 0.8, q * 3.9 + 0.8, 0.2, "paving");
          strip(q * 0.56 - 0.06, q * 0.56 + 0.06, 0.13, "stone", 0x565c64);
        }
      }
    }
    // Everything further out, coarser, a little lower where the two overlap.
    const nz = Math.ceil((back + 3 + 660) / c);
    const inHole = (x: number, z: number, by: number) => holes.some(([a, b, d]) => x > a + by && x < b - by && z > d + by);
    parts.push(layLand(-85 * c, Z1 - nz * c, 85 * c, Z1, c, (x, z) => high(o, x, z) - 0.05 - (inHole(x, z, 0) ? 0.6 : 0), (x, z, y, steep) => (inHole(x, z, c * 0.6) ? null : what(x, z, y, steep)), colour));
    // The road over the bridge runs on a little way on both sides.
    const b = span(o);
    for (const [p, q] of [[b.x1 - 6, b.x1 + 14], [b.x0 - 16, b.x0 + 6]]) st.quad([p, b.y - 0.25, b.z + 5], [q, b.y - 0.25, b.z + 5], [q, b.y - 0.25, b.z - 5], [p, b.y - 0.25, b.z - 5], "asphalt");
    return mergeGeometries([...parts, st.build()]);
  },
  far() {},
  farHaze: 0.7,
  sky: { day: [0x2f86dc, 0x7cc0f2, 0xdaeef6], dusk: [0x4a3f96, 0xf28a8a, 0xffd09a], night: [0x071230, 0x132a58, 0x2e4a74], ground: 0xc4d0b8, clouds: 5 },
  plot: { earth: [0x9a7458, 0xc0a07c], path: "paving" },
  globe: { land: 0x86b060, sea: true },
};
