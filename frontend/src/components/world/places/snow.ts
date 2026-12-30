// Phase 36, place 3: the snowy mountain town. The town lies on the floor of a
// valley: right behind its last street the ground climbs, white between the
// firs, with a run for skiers and a cable car up it, and jagged peaks behind.
// The stream in front is frozen. Grown, it is an alpine city: grand hotels
// under copper roofs, larch towers, towers like peaks of ice.
import { Vector3 } from "three";
import { layLand, layRiver, SOFT, wild, type Bank } from "../ground";
import { BLOCK_D, chance, LANE, Plan, riverMid, stroll, type Gear, type Homes, type TownSize } from "../plan";
import { pose, reach, track } from "./moves";
import type { Piece } from "../city";
import type { Place } from "./place";

const TIMBER = [0xb98352, 0xa06a3e, 0xc79a68, 0x8a5a38, 0xb0774a];
const WALLS = [0xf6efe0, 0xf0c98e, 0xe9a98a, 0xa9c8c4, 0xf3e0b0, 0xc3cfe4, 0xe6b8a8];
const GLASS = [0xa9d0e4, 0xb8dce4, 0x9cc4e0, 0xc4dcec];
const COATS = [0xd0402e, 0x2f7fd0, 0xf0a52e, 0x2f9a78, 0x7b4fb8];

/** Five kinds of tree, so no wood is one of them copied; and two clumps for the slopes. */
const fir = (k: number) => (k < 0.28 ? "fir" : k < 0.5 ? "firslim" : k < 0.7 ? "firheavy" : k < 0.84 ? "firopen" : "firyoung");
const firs = (k: number) => (k < 0.5 ? "firs" : "firsb");
/** How far up each kind its snow slides from. */
const SLIDES: Record<string, number> = { fir: 5.4, firslim: 7, firheavy: 5, firopen: 6.6 };

const TOWN: Homes = {
  size: { greatChalet: [13.4, 12.4], logHut: [10.6, 10.4], hayStore: [9.8, 9.8], paintedHouse: [9.0, 11.2], frozenMill: [11.6, 9.8], sledgeWorks: [11.2, 11], turretHouse: [11, 11.6], guestHouse: [12.2, 13] },
  order: ["turretHouse", "greatChalet", "hayStore", "paintedHouse", "guestHouse", "frozenMill", "logHut", "sledgeWorks"],
  walls: {
    greatChalet: [0xb98352, 0xa06a3e, 0xc79a68], logHut: [0xffffff], hayStore: [0xffffff], paintedHouse: [0xf0c98e, 0xe9a98a, 0xa9c8c4, 0xf3e0b0, 0xe6b8a8], frozenMill: [0xb0774a, 0x8a5a38], sledgeWorks: [0xa9c8c4, 0xf0c98e, 0xe6b8a8],
    turretHouse: [0xc79a68, 0xb0774a], guestHouse: [0x8a5a38, 0xb98352],
  },
  aside: { logHut: -0.6, frozenMill: 1.1, turretHouse: 0.3 },
};
/** The towers, by block: to the sides, never two of a kind near each other. */
const TOWERS: Record<string, string> = { "-3,2": "towerLarch", "4,2": "towerPeak", "-5,3": "towerPeak", "5,4": "towerLarch", "-7,3": "towerLarch", "3,6": "towerPeak", "8,2": "towerLarch", "7,5": "towerPeak", "-4,6": "towerPeak" };
/** Which row of blocks is the last before the slope, for each building. */
const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
const S = new Vector3();
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const backOf = (o: TownSize) => o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 7;
/** Where the slope begins at x: it comes nearer at both ends of the valley. */
const footAt = (o: TownSize, x: number) => backOf(o) + 46 * smooth(120, 330, Math.abs(x)) + Math.sin(x * 0.05) * 3 - 3;
const LONG = 380;
/** How high the ground is. */
function rise(o: TownSize, x: number, z: number) {
  const d = footAt(o, x) - z;
  if (d <= 0) return 0;
  const H = [46, 46, 48, 52, 56, 74, 66, 92, 92][o.type];
  const k = d / LONG;
  const up = k >= 1 ? 0 : Math.sin(Math.PI * Math.pow(k, 0.72)) ** 1.35;
  const side = (1 - 0.45 * smooth(-40, 200, x) + 0.2 * smooth(60, 260, -x)) * (1 - smooth(430, 600, Math.abs(x)));
  const bumps = (Math.sin(x * 0.041 + z * 0.02) * 2.6 + Math.sin(x * 0.023 - z * 0.05 + 2) * 2.2 + Math.sin(x * 0.11 + z * 0.09) * 0.7) * smooth(6, 70, d) * (k < 1 ? 1 - k : 0);
  return Math.max(0, (H * up + bumps) * side);
}

/** The cable car's two ends: the valley station left behind your building, the top one up the slope to the right of it. */
function cable(o: TownSize) {
  const az = (o.radius > 30 ? 17 : 28) * (Math.PI / 180) + (o.type < 5 ? 0.13 : 0.2);
  let x = 0;
  let z = backOf(o) + 1;
  for (let i = 0; i < 3; i++) {
    x = z * Math.tan(az) - (o.type < 5 ? 6 : 14);
    z = footAt(o, x) + 9;
  }
  const a = { x, z };
  const b = { x: x + 74, z: z - 172 };
  const dir = Math.atan2(b.x - a.x, -(b.z - a.z));
  const at = (k: number) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
  // Masts: high enough for the cabins to clear the firs below them.
  const posts = [0.16, 0.38, 0.6, 0.82].map((k) => ({ ...at(k), y: rise(o, at(k).x, at(k).z) }));
  const line = [{ ...a, y: 6.3 }, ...posts.map((p) => ({ ...p, y: p.y + 11.4 })), { ...b, y: rise(o, b.x, b.z) + 6.3 }];
  return { a, b, dir, posts, line };
}
/** How far x, z is from the cable's way. */
function besideCable(c: ReturnType<typeof cable>, x: number, z: number) {
  const [dx, dz] = [c.b.x - c.a.x, c.b.z - c.a.z];
  const L = Math.hypot(dx, dz);
  const k = ((x - c.a.x) * dx + (z - c.a.z) * dz) / (L * L);
  return k < -0.08 || k > 1.08 ? 99 : Math.abs((x - c.a.x) * dz - (z - c.a.z) * dx) / L;
}
/** The run: its middle at every depth, winding down left of the cable. */
const runX = (c: ReturnType<typeof cable>, d: number) => c.a.x - 32 + d * 0.3 + Math.sin(d * 0.028) * 13;
const RUN = 8.5;

class Snow extends Plan {
  protected afar() {}
  protected behind(_rowZ: (j: number) => number, az: number) {
    const o = this.o;
    const c = cable(o);
    // The two stations, the masts and the lines between them.
    this.free(c.a.x, c.a.z, 13);
    this.out.green = this.out.green.filter((t) => besideCable(c, t.x, t.z) > 9);
    const B = this.out.build;
    this.put(B, "station", c.a.x, c.a.z, { ry: -c.dir });
    this.put(B, "station", c.b.x, c.b.z, { ry: -c.dir + Math.PI, y: rise(o, c.b.x, c.b.z) - 0.3 });
    for (const p of c.posts) this.put(this.out.things, "pylon", p.x, p.z, { y: p.y, ry: -c.dir });
    const [sx, sz] = [Math.cos(c.dir) * 1.7, Math.sin(c.dir) * 1.7];
    const loop: [number, number, number][] = [];
    for (const side of [1, -1]) {
      const l = c.line.map((p) => [p.x + sx * side, p.y, p.z + sz * side] as [number, number, number]);
      for (let i = 1; i < l.length; i++) this.out.movers.push({ kind: "span", at: (_t, m) => reach(m, l[i - 1], l[i]) });
      const turn = side > 0 ? l : [...l].reverse();
      loop.push(...turn);
      // Round the wheel.
      const end = side > 0 ? c.line[c.line.length - 1] : c.line[0];
      for (let q = 1; q < 6; q++) {
        const a = (q / 6) * Math.PI;
        const s = side;
        loop.push([end.x + sx * s * Math.cos(a) + (s * Math.sin(c.dir)) * 1.7 * Math.sin(a), end.y, end.z + sz * s * Math.cos(a) - (s * Math.cos(c.dir)) * 1.7 * Math.sin(a)]);
      }
    }
    const way = track(loop);
    const n = o.lean ? 5 : 9;
    for (let i = 0; i < n; i++) this.out.movers.push({ kind: "cabin", tint: COATS[i % 3], at: (t, m) => {
      const [x, y, z] = way.at((i / n) * way.long + t * 2.6);
      pose(m, x, y, z, Math.PI / 2 - c.dir, Math.sin(t * 0.8 + i * 2) * 0.03);
    } });
    // Skiers: down the run in wide curves, across at the bottom, and up again on the drag lift beside it.
    const down: [number, number, number][] = [];
    const over = (x: number, z: number): [number, number, number] => [x, rise(o, x, z) + 0.12, z];
    for (let d = 175; d >= 7; d -= 3) {
      const x = runX(c, d) + Math.sin(d * 0.21) * 4.6;
      down.push(over(x, footAt(o, x) - d));
    }
    for (let d = 7; d <= 175; d += 6) {
      const x = runX(c, d) - RUN - 1.5;
      down.push(over(x, footAt(o, x) - d));
    }
    const ski = track(down, true);
    const many = o.lean ? 3 : 7;
    for (let i = 0; i < many; i++) this.out.movers.push({ kind: "skirun", tint: COATS[(i * 2) % 5], at: (t, m) => {
      const go = (i / many) * ski.long + t * 5.2;
      const p = ski.at(go);
      const q = ski.at(go + 1.6);
      pose(m, ...p, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), 0, Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])));
    } });
    // The woods, thinner towards the top.
    const wide = Math.min(330, 150 + o.dist * 1.1);
    const step = o.lean ? 19 : o.type >= 5 ? 12 : 13;
    for (let x = o.type >= 5 && !o.lean ? -540 : -wide, i = 0; x < wide; x += step, i++)
      for (let d = 7, j = 0; d < 215; d += step, j++) {
        const px = x + (chance(i, j, 11) - 0.5) * step * 0.9;
        const pz = footAt(o, px) - d - (chance(j, i, 12) - 0.5) * step * 0.8;
        const dd = footAt(o, px) - pz;
        // (A grown city has thick woods with clearings between them, so the slope isn't bare behind it.)
        const thin = o.type >= 5 && !o.lean ? 0.32 - wild(px / 62, pz / 40, 3) * 1.5 : 0.16 + dd / 420;
        if (dd < 5 || chance(i, j, 13) < thin || (!this.inView(px, pz, az, o.dist) && (o.type < 4 || o.lean))) continue;
        if (Math.abs(px - runX(c, dd) + 1) < RUN + 6.5 || besideCable(c, px, pz) < 9 || Math.hypot(px - c.a.x, pz - c.a.z) < 17 || Math.hypot(px - c.b.x, pz - c.b.z) < 16) continue;
        const clump = chance(j, i, 14) > 0.42;
        this.put(this.out.green, clump ? firs(chance(i, j, 17)) : fir(chance(i, j, 17)), px, pz, { y: rise(o, px, pz + (clump ? 3 : 0.5)) - 0.35, s: 0.8 + chance(i, j, 15) * 0.5, ry: chance(i, j, 16) * 6.28 });
      }
    // Huts with a light in the window, high up.
    for (const [k, d] of [[-70, 62], [24, 84], [96, 48], [-128, 44]]) {
      const x = c.a.x + 60 + k;
      const z = footAt(o, x) - d;
      if (Math.abs(x - runX(c, d)) < RUN + 9 || besideCable(c, x, z) < 12) continue;
      this.out.green = this.out.green.filter((t) => Math.hypot(t.x - x, t.z - z) > 11);
      this.put(B, "logHut", x, z, { y: rise(o, x, z - 1) - 0.1, tint: TIMBER[Math.abs(k) % 5] });
    }
  }
  private free(x: number, z: number, r: number) {
    for (const k of ["build", "green", "things"] as const) this.out[k] = this.out[k].filter((t) => Math.hypot(t.x - x, t.z - z) > r);
  }
  protected dry(x0: number, z0: number, x1: number, z1: number) {
    void z1;
    return z0 > Math.max(footAt(this.o, x0), footAt(this.o, x1), footAt(this.o, (x0 + x1) / 2)) + 1;
  }

  /** People on the ice, clear of the bridges. */
  protected nearBank() {
    const { type, door, lean } = this.o;
    const w = this.out.water;
    const T = this.out.things;
    const y = type >= 5 ? -0.5 : -0.16;
    const half = w.w / 2 - w.bend - (type >= 5 ? 4 : 0.9);
    for (const [a, b] of [[door.x + 7, door.x + 52], [door.x - 58, door.x - 12]].slice(0, type >= 5 ? 1 : 2)) {
      const n = lean ? 1 : 3;
      for (let i = 0; i < n; i++) {
        const k = stroll(a, b, riverMid(w, a) - half * 0.7, riverMid(w, a) + half * 0.7, i, n, 2.2);
        this.out.walks.push({ ...k, path: k.path.map(([x, , z]) => [x, y, z] as [number, number, number]) });
      }
    }
    if (type >= 5) {
      super.nearBank();
      this.out.boats = [];
      // (No flower beds in deep snow.)
      this.out.things = this.out.things.filter((b) => b.kind !== "bed" || b.z < w.z);
      return;
    }
    // Snowed-in fields with fences, a snowman or two, hay under the snow.
    const z = w.z + w.w + w.bend + 2.4;
    this.patch(w.path - 1.6, w.z + w.w, w.path + 1.6, w.z + w.w + 60, 0.045, "gravel");
    for (let j = 0; j < (lean ? 3 : 5); j++)
      for (let i = -6; i <= 5; i++) {
        const x = w.path + 2.4 + i * 15 + (i < 0 ? -2.8 : 0);
        const q = z + j * 14.2;
        const v = Math.floor(chance(i, j, 21) * 6);
        if (Math.abs(x + 7.5 - w.path) / (30 + j * 14) > 1.6) continue;
        if (j < 3) for (let k = 0; k < 3; k++) this.put(T, "railfence", x + 2.2 + k * 4.05, q + 12.6);
        if (v === 0) this.put(T, "snowman", x + 6, q + 5, { ry: 0.3 + i });
        if (v === 1) for (let h = 0; h < 3; h++) this.put(T, "hay", x + 3 + h * 4, q + 5 + (h % 2) * 2.6, { ry: 0.4 + h });
        if (v === 2) for (let h = 0; h < 3; h++) this.put(T, "drift", x + 4 + h * 2.2, q + 3 + h * 2.4, { ry: 0.2 * h, s: 1.2 });
        if (v === 3) this.put(T, "woodpile", x + 6, q + 6, { ry: 0.1 });
        if (v > 3) for (let h = 0; h < 3; h++) this.put(this.out.green, "bush", x + 3 + h * 3.6, q + 4 + (h % 2) * 3, { s: 0.9, ry: h });
      }
    this.put(T, type >= 3 ? "bridgeM" : "bridgeS", w.path, w.z + w.w / 2);
  }

  // ---------- Blocks ----------

  protected keep() {
    return { ...TOWN, size: { ...TOWN.size, hut: [4.2, 3.8] as [number, number] }, round: { fir: 2.8, sleigh: 1.6 } };
  }
  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    if (this.at[0] === 0 && this.at[1] === 0) return super.hedge(x0, z0, x1, z1, s);
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor(L / 4);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.things, "railfence", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2 });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    const own = this.at[0] === 0 && this.at[1] === 0 && z < this.out.plot[3] + 2; // (your own plot, not the bank)
    const k = s * (own ? 0.5 : 0.85) * (0.8 + 0.4 * chance(x, z));
    if (own) x = Math.max(this.out.plot[0] + 2.2 + 2.6 * k, Math.min(this.out.plot[2] - 2.2 - 2.6 * k, x)); // (clear of the hedge)
    if (this.clear(x, z)) this.put(this.out.green, fir(chance(i, Math.round(x), 18)), x, z, { s: k, ry: i + chance(z, x) });
  }
  protected gear() {
    return {
      yard: [["hut", COATS[0], 0.12], ["woodpile", undefined, 0.1], ["sleigh", undefined, 0.5], ["skirack", undefined, 0.2]] as Gear[],
      green: [["snowman", undefined, 0.3], ["bench", undefined, Math.PI]] as Gear[],
      side: [["woodpile", undefined, 1.5], ["skirack", undefined, 1.57]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    if (j === (type < 5 ? 2 : 1) && i === (type < 5 ? 0 : -1)) {
      // The clock tower, behind your building to the left, and its hall.
      this.patch(0, -d, w, 0, 0.03, "square");
      const x = type < 5 ? 1.5 : 8;
      this.put(B, "clocktower", x, -11, { tint: 0xf6efe0, s: type < 2 ? 0.74 : 1 });
      this.put(this.out.things, "sleigh", x + 14, -2.4, { ry: 0.2 });
      this.chalets(x + 11.8, w - 0.4, -1.8, 0, 1);
      return true;
    }
    if (this.far > 1.2 + type * 0.75 + (r - 0.5) * 0.7 && !(j === 0 && Math.abs(i) < 3)) {
      this.wild(w, d, v);
      return true;
    }
    if (j === 0 && i === -1) {
      this.square(w, d);
      return true;
    }
    this.patch(0, -d, w, 0, 0.03, type >= 3 ? "paving" : "meadow");
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(B, tower, w * 0.36, -d / 2, { tint: GLASS[v % 4], s: tower === "towerPeak" ? 0.8 : 0.95 });
      for (let q = 0; q < 4; q++) this.tree(w * 0.72 + (q % 2) * 7, -5 - q * 5, 0.9, q + v);
      return true;
    }
    if ((type >= 5 && this.far > 1.6 && r < 0.75) || (type >= 3 && this.far > 1.2 && r > 0.5)) {
      for (let q = 0; q < 2; q++) {
        const flats = (v + q) % 2;
        this.put(B, flats ? "larchFlats" : "grandHotel", w * (0.25 + q * 0.5), -7.8, { tint: flats ? TIMBER[(v + q) % 5] : WALLS[(v + q * 5) % 7], s: 0.94 });
      }
      if (d > 26) this.chalets(0.4, w - 0.4, -d + 1.2, Math.PI, v + 3);
      return true;
    }
    this.chalets(0.4, w - 0.4, j === 0 ? -2.8 : -1.8, 0, i === 0 && j === 1 ? 1 : v);
    if (d > 27) this.chalets(0.4, w - 0.4, -d + 1.4, Math.PI, v + 4);
    else for (let q = 0; q < 4; q++) this.tree(3 + ((q + r) * (w - 5)) / 4, -d + 3.6, 0.75 + chance(q, v) * 0.45, q + v);
    return true;
  }
  /** A row of the town's houses, and what stands before them. */
  private chalets(x0: number, x1: number, z: number, ry: number, n: number) {
    const f = Math.cos(ry);
    this.street(TOWN, x0, x1, z, ry, n, 0.8).forEach((h, q, all) => {
      if (q === all.length - 1) return;
      const k = Math.floor(chance(n, q, 87) * 6);
      const t = ["snowman", "skirack", "drift", "sleigh"][k];
      if (t) this.put(this.out.things, t, h.edge, z - f * (t === "sleigh" ? 0.2 : 0.6), { ry, s: t === "sleigh" ? 0.8 : 1 });
      else this.tree(h.edge, z - f * 8.5, 0.62, q + n);
    });
  }
  /** The square beside your plot: market huts round the tall fir, lamps on lines above them. */
  private square(w: number, d: number) {
    const T = this.out.things;
    this.patch(0, -d, w, 0, 0.03, "square");
    if (this.clear(w * 0.34, -d * 0.55)) this.put(this.out.green, "lightfir", w * 0.34, -d * 0.55);
    for (let q = 0; q < 5; q++) if (q !== 2) this.put(T, "hut", 4 + q * 7, -7.6, { tint: COATS[q % 5] });
    for (let q = 0; q < 3; q++) this.put(T, "hut", w * 0.34 + 10 + (q % 2) * 7, -d * 0.55 - 5 + q * 5.4, { tint: COATS[(q + 2) % 5], ry: q % 2 ? -0.5 : 0.4 });
    for (const x of [w * 0.25, w * 0.75]) this.put(T, "garland", x, -2.6);
    this.put(T, "snowman", 21.2, -4.2, { ry: 0.2 });
    for (let q = 0; q < 6; q++) this.out.still.push({ at: [this.at[0] + 4 + q * 4.9, 0, this.at[1] - 3.7 - (q % 2) * 0.6], face: Math.PI + (q % 3 - 1) * 0.6, wave: q === 3 });
    if (d > 26) for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 2.6, 0.7 + (q % 2) * 0.25, q);
  }
  /** Beyond the last houses: snow, firs, a cabin here and there. */
  private wild(w: number, d: number, v: number) {
    this.patch(0, -d, w, 0, 0.02, "meadow");
    const n = this.o.lean ? 3 : 6;
    const stood: [number, number][] = [];
    for (let q = 0; q < n; q++) {
      const x = 5 + chance(q, v) * (w - 10);
      const z = -5 - chance(q, v, 3) * (d - 10);
      if (!this.clear(x, z) || stood.some(([a, b]) => Math.hypot(a - x, b - z) < 8.5)) continue;
      stood.push([x, z]);
      if (q % 3) this.put(this.out.green, fir(chance(q, v, 19)), x, z, { s: 0.7 + chance(q, v, 6) * 0.5, ry: q });
      else this.put(this.out.green, firs(chance(q, v, 19)), x, z, { s: 0.7 + chance(q, v, 6) * 0.35, ry: q });
    }
    if (v % 4 === 0 && this.clear(w * 0.5, -14)) {
      const [x, z] = [this.at[0] + w * 0.5, this.at[1] - 14];
      this.out.green = this.out.green.filter((t) => Math.hypot(t.x - x, t.z - z) > 11);
      this.put(this.out.build, "logHut", w * 0.5, -14, { tint: TIMBER[v % 5], ry: 0.2 });
    }
  }
  protected instead(n: number): Partial<Piece> {
    return { kind: "larchFlats", tint: TIMBER[n % 5], s: 0.96 };
  }
  protected yard(x: number, z: number, n: number, i: number) {
    if (n < 0.5) this.tree(x, z, 0.8, i);
    else if (n < 0.6) this.put(this.out.things, "woodpile", x, z, { ry: i % 2 ? 0 : 0.2 });
    else if (n < 0.78) this.put(this.out.things, "drift", x, z, { ry: n * 9 });
    else if (n < 0.83) this.put(this.out.things, "snowman", x, z, { ry: n * 9 });
  }
  /** Now and then a little snow slides off a bough of a tree near you, and is gone when it lands. */
  private slides() {
    const { out, o } = this;
    if (o.lean) return;
    const near = out.green.filter((g) => SLIDES[g.kind] && g.z > o.foot[1] - 40).sort((a, b) => Math.hypot(a.x, a.z - 12) - Math.hypot(b.x, b.z - 12));
    for (const [i, g] of near.slice(0, 7).entries()) {
      const top = (g.y ?? 0) + SLIDES[g.kind] * (g.s ?? 1);
      const a = chance(i, 3, 21) * 1.6 + 0.8; // (a side that can be seen)
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const every = 11 + chance(i, 5, 22) * 13;
      out.movers.push({ kind: "slump", at: (t, m) => {
        const u = (t + i * 5.3) % every;
        const k = u / 1.25;
        if (k > 1) return m.makeScale(0, 0, 0).setPosition(g.x, -5, g.z);
        const drop = k < 0.25 ? k * 0.5 : 0.125 + ((k - 0.25) / 0.75) ** 1.7 * 0.875;
        const y = top + (0.3 - top) * drop;
        const r = 1.2 + 0.5 * Math.min(1, k * 3);
        const big = Math.min(1, k * 7) * (k > 0.85 ? (1 - k) / 0.15 : 1);
        return m.makeRotationY(i + k).scale(S.set(big * (1 + k * 0.5), big * (1.3 - k * 0.6), big * (1 + k * 0.5))).setPosition(g.x + dx * r, y, g.z + dz * r);
      } });
    }
  }
  protected traffic() {
    super.traffic();
    this.slides();
    for (const d of this.out.drive) if (d.kind === "auto") d.kind = "jeep";
  }
}

const ICE: Bank = [[-99, 0, "grass"], [-3, 0.03, "gravel"], [-1.3, 0.03, "meadow"], [-0.6, 0.07, "meadow"], [0.1, -0.12, "meadow", 0xdfe8f4], [1.3, -0.5, "line", 0x7fa9c6], [2.3, -0.7, "line", 0x7fa9c6]];
const QUAY: Bank = [[-99, 0, "grass"], [-5, 0.03, "paving"], [-1.1, 0.03, "stone"], [-1.1, 0.6, "stone"], [-0.5, 0.6, "stone"], [-0.5, 0.05, "stone"], [0, 0.05, "stone", 0xc9cdd2], [0, -1.2, "stone", 0x8f979e], [2.4, -1.5, "line", 0x7fa9c6]];

export const place: Place = {
  id: "snow",
  base: "/models/places/snow",
  folk: { own: ["parka", "skier", "woolcoat"], town: ["hoodie", "denim", "plaid"] },
  movers: ["cabin", "span", "skirun", "slump"],
  ground: {
    grass: [33, 0xd8e4f4, 0.85, SOFT.snow],
    lawn: [33, 0xdbe6f5, 0.85, SOFT.snow],
    meadow: [33, 0xd8e4f4, 0.85, SOFT.snow],
    field: [33, 0xd4e0f1, 0.85, SOFT.snow],
    soil: [33, 0xc9d5e6, 0.9, SOFT.snowPath],
    gravel: [33, 0xc2cede, 0.9, SOFT.snowPath],
    track: [33, 0xc6d1e1, 0.9, SOFT.snowTrack],
    asphalt: [6, 0x6d737e, 0.85, SOFT.snowRoad],
    paving: [33, 0xcad5e4, 0.85, SOFT.snowPath],
    square: [33, 0xc6d1e1, 0.85, SOFT.snowPath],
    stone: [2, 0xbfc6d0, 0.75],
    kerb: [29, 0xc3c9d2, 0.75],
    court: [33, 0xc4dff0, 0.16],
  },
  walls: { under: [0.34, 0.3, 0.27], keep: 0.72 },
  plan: Snow,
  wet: { body: [0.16, 0.36, 0.5], shore: [0.5, 0.68, 0.78], calm: 0.004, murk: 0.8, deep: 0.8, ice: true },
  glows: ["hut", "lightfir", "garland"],
  smoke: { greatChalet: [[2.6, 12.8, -1.4, 1]], paintedHouse: [[2, 13.9, -1.8, 0.9]], turretHouse: [[-2.4, 13.8, -0.8, 0.9]], guestHouse: [[2.6, 13.6, -2, 1]], logHut: [[-4.35, 6.7, 0.15, 0.9]], hut: [[0.6, 2.8, 0, 0.5]] },
  water: (p, o) => layRiver(p.water, o.type >= 5, o.type >= 5 ? QUAY : ICE),
  land(_p, o) {
    const step = o.lean ? 13 : 7;
    const wide = Math.ceil(567 / step) * step;
    const z1 = backOf(o) + 48;
    return layLand(-wide, z1 - Math.ceil(430 / step) * step, wide, z1, step, (x, z) => rise(o, x, z), (_x, _z, y) => (y < 0.01 ? null : ["meadow"]));
  },
  // (Rock in cold greys, snow with the sky's blue in it.)
  range: { rock: [0x535964, 0x8e8c8c], cover: [0xdae1ee, 0xdae1ee], snow: true, trees: { colours: [0x24553c] } },
  far() {},
  sky: { day: [0x1a66cc, 0x64aeee, 0xaedafa], dusk: [0x2c3a8e, 0xc06a9a, 0xffb070], ground: 0xb9c8de, clouds: 6, lift: 1.15, past: 2.5, haze: 0.42 },
  top: { colour: 0xe4edf9, much: 1 },
  air: { kind: "snow", many: 1100, colour: 0xffffff },
  plot: { earth: [0x7f6a58, 0x8b95a6], path: "track" },
  globe: { land: 0xe9eff6 },
};
