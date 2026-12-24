// Phase 36, place 3: the snowy mountain town. The town lies on the floor of a
// valley: right behind its last street the ground climbs, white between the
// firs, with a run for skiers and a cable car up it, and jagged peaks behind.
// The stream in front is frozen. Grown, it is an alpine city: grand hotels
// under copper roofs, larch towers, towers like peaks of ice.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Kit } from "../kit";
import { layLand, layRiver, type Bank } from "../ground";
import { PAT } from "../mesher";
import { BLOCK_D, chance, LANE, Plan, riverMid, stroll, type TownSize } from "../plan";
import type { Place } from "./place";

const TIMBER = [0xb98352, 0xa06a3e, 0xc79a68, 0x8a5a38, 0xb0774a];
const WALLS = [0xf6efe0, 0xf0c98e, 0xe9a98a, 0xa9c8c4, 0xf3e0b0, 0xc3cfe4, 0xe6b8a8];
const GLASS = [0xa9d0e4, 0xb8dce4, 0x9cc4e0, 0xc4dcec];
const COATS = [0xd0402e, 0x2f7fd0, 0xf0a52e, 0x2f9a78, 0x7b4fb8];

/** Which row of blocks is the last before the slope, for each building. */
const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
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
    const step = o.lean ? 19 : o.type >= 5 ? 16.5 : 13;
    for (let x = -wide, i = 0; x < wide; x += step, i++)
      for (let d = 7, j = 0; d < 215; d += step, j++) {
        const px = x + (chance(i, j, 11) - 0.5) * step * 0.9;
        const pz = footAt(o, px) - d - (chance(j, i, 12) - 0.5) * step * 0.8;
        const dd = footAt(o, px) - pz;
        if (dd < 5 || chance(i, j, 13) < 0.16 + dd / 420 || !this.inView(px, pz, az, o.dist)) continue;
        if (Math.abs(px - runX(c, dd) + 1) < RUN + 6.5 || besideCable(c, px, pz) < 9 || Math.hypot(px - c.a.x, pz - c.a.z) < 17 || Math.hypot(px - c.b.x, pz - c.b.z) < 16) continue;
        const clump = chance(j, i, 14) > 0.42;
        this.put(this.out.green, clump ? "firs" : "fir", px, pz, { y: rise(o, px, pz + (clump ? 3 : 0.5)) - 0.35, s: 0.8 + chance(i, j, 15) * 0.5, ry: chance(i, j, 16) * 6.28 });
      }
    // Huts with a light in the window, high up.
    for (const [k, d] of [[-70, 62], [24, 84], [96, 48], [-128, 44]]) {
      const x = c.a.x + 60 + k;
      const z = footAt(o, x) - d;
      if (Math.abs(x - runX(c, d)) < RUN + 9 || besideCable(c, x, z) < 12) continue;
      this.out.green = this.out.green.filter((t) => Math.hypot(t.x - x, t.z - z) > 11);
      this.put(B, "chaletB", x, z, { y: Math.min(rise(o, x - 3, z + 4), rise(o, x + 3, z + 4)) - 0.1, tint: TIMBER[Math.abs(k) % 5] });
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
    const own = this.at[0] === 0 && this.at[1] === 0;
    const k = s * (own ? 0.5 : 0.85) * (0.8 + 0.4 * chance(x, z));
    if (own) x = Math.max(this.out.plot[0] + 2.2 + 2.6 * k, Math.min(this.out.plot[2] - 2.2 - 2.6 * k, x)); // (clear of the hedge)
    if (this.clear(x, z)) this.put(this.out.green, "fir", x, z, { s: k, ry: i + chance(z, x) });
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
      const m = Math.max(1, Math.floor((w - x - 14) / 13));
      for (let q = 0; q < m; q++) this.put(B, type < 3 ? (q % 2 ? "chaletB" : "chaletA") : "inn", x + 21 + q * (type < 3 ? 13 : 16.5), -9.5, { tint: type < 3 ? TIMBER[(v + q) % 5] : WALLS[(v + q) % 7] });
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
    const tall = type >= 5 && this.far < [0, 0, 0, 0, 0, 1.9, 2.5, 4.4, 5.5][type] && !(j === 0 && Math.abs(i) === 1);
    if (tall) {
      this.patch(0, -d, w, 0, 0.03, "square");
      const beside = Math.abs(i) <= 1 && j <= 1.2;
      for (let q = 0; q < 2; q++) {
        const h = chance(i * 3 + q, j, 8);
        const kind = beside || (type < 7 && this.far < 2.4 && Math.abs(i) < 2) ? (q ? "lodge" : "hotel") : h > 0.64 ? "towerPeak" : h > 0.32 ? "towerLarch" : q ? "lodge" : "hotel";
        this.put(B, kind, w * (0.255 + q * 0.49), -8.8 - chance(q, i + j) * 1.6, { tint: /tower/.test(kind) ? GLASS[(v + q * 3) % 4] : kind === "hotel" ? WALLS[(v + q) % 7] : TIMBER[(v + q * 2) % 5], s: kind === "towerPeak" ? 0.72 + h * 0.2 : kind === "hotel" ? 0.86 : 1 });
      }
      if (j > 1.4) for (let q = 0; q < 2; q++) {
        const k = (v + q) % 3;
        this.put(B, ["lodge", "inn", "hotel"][k], w * (0.25 + q * 0.5), -20.8, { tint: k ? WALLS[(v + q) % 7] : TIMBER[(v + q) % 5], ry: Math.PI, s: k === 2 ? 0.8 : 0.95 });
      }
      else for (let q = 0; q < 3; q++) this.tree(5 + q * ((w - 10) / 2), -d + 2.6, 0.7, q + v);
      return true;
    }
    if (type >= 4 || (type >= 3 && r > 0.4)) {
      this.patch(0, -d, w, 0, 0.03, "paving");
      for (let q = 0; q < 2; q++) {
        const kind = ["inn", "lodge", "hotel"][(v + q * 2) % (this.far < 1.7 && type < 5 ? 2 : 3)];
        this.put(B, kind, w * (0.26 + q * 0.48), -8, { tint: kind === "lodge" ? TIMBER[(v + q) % 5] : WALLS[(v + q * 5) % 7], s: kind === "hotel" ? 0.82 : 0.98 });
      }
      for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 5, 0.7 + (q % 2) * 0.2, q + v);
      return true;
    }
    if (type >= 2 && (r > 0.5 || (j === 0 && Math.abs(i) === 1))) {
      this.patch(0, -d, w, 0, 0.03, "paving");
      const n = 5;
      for (let q = 0; q < n; q++) this.put(B, (v + q) % 2 ? "gasseA" : "gasseB", 0.5 + ((q + 0.5) * (w - 1)) / n, -6.4, { s: 0.92, tint: WALLS[(v + q * 3) % 7] });
      if (d > 19) for (let q = 0; q < 3; q++) this.tree(5 + q * ((w - 10) / 2), -d + 3, 0.6, q + v);
      return true;
    }
    // Chalets, each turned a little, in deep snow.
    this.patch(0, -d, w, 0, 0.02, "meadow");
    if (type >= 1 && v % 5 === 0) {
      this.put(B, "inn", w * 0.3, -9.4, { tint: WALLS[v % 7] });
      this.put(this.out.things, "skirack", w * 0.3 + 4.2, -2.6);
      this.put(this.out.things, "sleigh", w * 0.3 - 4.4, -2.2, { ry: 0.3 });
      this.put(B, "chaletB", w * 0.78, -9, { tint: TIMBER[v % 5], ry: -0.1 });
      this.put(this.out.things, "woodpile", w * 0.78 + 1, -3);
      if (d > 20) for (let q = 0; q < 4; q++) this.tree(4 + q * ((w - 8) / 3), -d + 4, 0.7 + (q % 2) * 0.3, q + v);
      return true;
    }
    const n = Math.max(2, Math.round(w / 14.5));
    const lot = w / n;
    for (let q = 0; q < n; q++) {
      const k = v + q * 3 + (j > 0 ? 1 : 0);
      const kind = k % 5 < 3 ? "chaletA" : "chaletB";
      const x = (q + 0.5) * lot;
      this.put(B, kind, x, -8.6 - chance(q, v) * 2, { tint: TIMBER[k % 5], ry: (chance(v, q) - 0.5) * 0.24 });
      this.patch(x - 1.9, -4.6, x - 0.4, 0, 0.05, "gravel");
      this.hedge(q * lot + 0.4, -0.6, x - 2.4, -0.6);
      this.hedge(x + 0.4, -0.6, (q + 1) * lot - 0.4, -0.6);
      const t = ["snowman", "woodpile", "skirack", "drift"][k % 4];
      this.put(this.out.things, t, x + lot * 0.33, -2.5, { ry: k % 4 === 0 ? 0.4 : 0.1 });
    }
    if (d > 20) for (let q = 0; q < 4; q++) this.tree(3 + ((q + r) * (w - 5)) / 4, -d + 4, 0.75 + chance(q, v) * 0.45, q + v);
    return true;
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
      if (q % 3) this.put(this.out.green, "fir", x, z, { s: 0.7 + chance(q, v, 6) * 0.5, ry: q });
      else this.put(this.out.green, "firs", x, z, { s: 0.7 + chance(q, v, 6) * 0.35, ry: q });
    }
    if (v % 4 === 0 && this.clear(w * 0.5, -14)) {
      const [x, z] = [this.at[0] + w * 0.5, this.at[1] - 14];
      this.out.green = this.out.green.filter((t) => Math.hypot(t.x - x, t.z - z) > 11);
      this.put(this.out.build, "chaletB", w * 0.5, -14, { tint: TIMBER[v % 5], ry: 0.2 });
    }
  }
  protected traffic() {
    super.traffic();
    for (const d of this.out.drive) if (d.kind === "auto") d.kind = "jeep";
  }
}

const Q = new Quaternion();
const E = new Euler();
const ONE = new Vector3(1, 1, 1);
const V = new Vector3();
const D = new Vector3();
const X = new Vector3(1, 0, 0);
function pose(m: Matrix4, x: number, y: number, z: number, ry: number, roll = 0, dip = 0) {
  m.compose(V.set(x, y, z), Q.setFromEuler(E.set(roll, ry, dip, "YXZ")), ONE);
}
/** One unit along x, stretched from a to b. */
function reach(m: Matrix4, a: [number, number, number], b: [number, number, number]) {
  const L = D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
  m.compose(V.set(...a), Q.setFromUnitVectors(X, D.divideScalar(L)), D.set(L, 1, 1));
}
/** A closed way through points, at an even speed. */
function track(p: [number, number, number][], round = false) {
  const pts = p.slice();
  if (round) for (let i = 1; i < p.length - 1; i++) pts[i] = [0, 1, 2].map((k) => (p[i - 1][k] + 2 * p[i][k] + p[i + 1][k]) / 4) as [number, number, number];
  const at: number[] = [0];
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
    at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const long = at[at.length - 1];
  return {
    long,
    at(s: number): [number, number, number] {
      s = ((s % long) + long) % long;
      let lo = 0;
      let hi = pts.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (at[mid] <= s) lo = mid;
        else hi = mid;
      }
      const [a, b] = [pts[lo], pts[(lo + 1) % pts.length]];
      const k = (s - at[lo]) / Math.max(1e-6, at[lo + 1] - at[lo]);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    },
  };
}

const ICE: Bank = [[-99, 0, "grass"], [-3, 0.03, "gravel"], [-1.3, 0.03, "meadow"], [-0.6, 0.07, "meadow"], [0.1, -0.12, "meadow", 0xdfe8f4], [1.3, -0.5, "line", 0x7fa9c6], [2.3, -0.7, "line", 0x7fa9c6]];
const QUAY: Bank = [[-99, 0, "grass"], [-5, 0.03, "paving"], [-1.1, 0.03, "stone"], [-1.1, 0.6, "stone"], [-0.5, 0.6, "stone"], [-0.5, 0.05, "stone"], [0, 0.05, "stone", 0xc9cdd2], [0, -1.2, "stone", 0x8f979e], [2.4, -1.5, "line", 0x7fa9c6]];

export const place: Place = {
  id: "snow",
  base: "/models/places/snow",
  folk: { own: ["parka", "skier", "woolcoat"], town: ["hoodie", "denim", "plaid"] },
  movers: ["cabin", "span", "skirun"],
  ground: {
    grass: [23, 0xd3dfef, 0.85],
    lawn: [23, 0xdbe5f3, 0.85],
    meadow: [23, 0xd6e1f1, 0.85],
    field: [23, 0xcfdcee, 0.85],
    soil: [23, 0xc6d3e6, 0.9],
    gravel: [23, 0xb9c4d4, 0.9],
    track: [23, 0xb4bfcf, 0.9],
    asphalt: [6, 0x757b85, 0.85],
    paving: [7, 0xc3c9d3, 0.8],
    square: [21, 0xbdc3cd, 0.8],
    stone: [2, 0xbfc6d0, 0.75],
    kerb: [29, 0xc3c9d2, 0.75],
    court: [33, 0xc4dff0, 0.16],
  },
  plan: Snow,
  wet: { body: [0.3, 0.47, 0.6], calm: 0.004, ice: true },
  water: (p, o) => layRiver(p.water, o.type >= 5, o.type >= 5 ? QUAY : ICE),
  land(_p, o) {
    const step = o.lean ? 13 : 9;
    const wide = 63 * 9;
    const z1 = backOf(o) + 48;
    return layLand(-wide, z1 - Math.ceil(430 / step) * step, wide, z1, step, (x, z) => rise(o, x, z), (_x, _z, y, steep) => {
      if (y < 0.01) return null;
      // (Steeper is bluer, little by little: the light alone hardly tells one slope of snow from another.)
      const k = smooth(0.02, 0.24, steep);
      const mix = (a: number, b: number) => Math.round(a + (b - a) * k);
      return ["meadow", (mix(0xdc, 0xa4) << 16) | (mix(0xe6, 0xb6) << 8) | mix(0xf4, 0xd4)];
    });
  },
  far(k: Kit) {
    // Two ranges of peaks: broken faces, rock where it is steep, snow everywhere else, a blue shadow side.
    let seed = 11;
    const r = () => ((seed = (seed * 16807) % 2147483647) % 100000) / 100000;
    const jag = (x: number, n: number) => {
      const a = Math.floor(x);
      const k = x - a;
      return chance(a, n) * (1 - k) + chance(a + 1, n) * k - 0.5;
    };
    const ROW = [[1, 0], [0.84, 0.1], [0.64, 0.26], [0.42, 0.48], [0.2, 0.74], [-0.06, 1]];
    const range = (z: number, peaks: number[][], deep: number, rock: number, snow: number, shade: number, step: number, low: number) => {
      const ridge = (x: number) => Math.max(...peaks.map(([px, h, w]) => h * Math.max(0, 1 - Math.abs(x - px) / (w * 1.7)) ** 1.15), low) * (1 + 0.34 * jag(x / 34, z) + 0.2 * jag(x / 13, z + 5)) + 6;
      const cols: number[][][] = [];
      for (let x = -1150; x <= 1150; x += step) {
        const h = ridge(x);
        const edge = 1 + 0.5 * jag(x / 40, z + 9); // spurs come forward, gullies lie back
        cols.push(ROW.map(([u, f], q) => {
          const mid = q > 0 && q < 5;
          return [x + (mid ? (r() - 0.5) * step * 0.95 : 0), h * u * (mid ? 0.88 + r() * 0.24 : 1) - (q === 5 ? 6 : 0), z + deep * f * edge * (mid ? 0.8 + r() * 0.4 : 1)];
        }));
      }
      for (let i = 1; i < cols.length; i++)
        for (let q = 0; q < 5; q++) {
          const [a, b, c, d] = [cols[i - 1][q + 1], cols[i][q + 1], cols[i][q], cols[i - 1][q]] as [number, number, number][];
          const away = b[2] - a[2] + (c[1] - d[1]) * 0.25; // which way this face leans
          const bare = r() < [0.12, 0.34, 0.42, 0.3, 0.12][q];
          k.m.use({ c: bare ? rock : away > 0 ? snow : shade, r: 0.95, p: PAT.none }).quad(a, b, c, d);
        }
    };
    range(-690, [[-640, 170, 190], [-400, 200, 190], [-190, 150, 150], [40, 138, 180], [260, 160, 170], [470, 200, 190], [720, 170, 180]], 90, 0x5d7090, 0xf2f6fc, 0xa9bddb, 15, 96);
    range(-560, [[-760, 120, 170], [-500, 142, 160], [-290, 104, 130], [160, 116, 140], [390, 148, 160], [620, 122, 170]], 70, 0x566884, 0xf6f9fe, 0xb4c6e0, 13, 52);
  },
  sky: { day: [0x1a66cc, 0x74b6ee, 0xe4f0fa], dusk: [0x2c3a8e, 0xc06a9a, 0xffb070], ground: 0xb9c8de, clouds: 6, haze: 0.42 },
  top: { colour: 0xe4edf9, much: 1 },
  air: { kind: "snow", many: 1100, colour: 0xffffff },
  globe: { land: 0xe9eff6 },
};
