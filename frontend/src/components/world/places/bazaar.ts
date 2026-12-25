// Phase 36, place 10: the bazaar town. Painted houses stand wall to wall, with
// shops open to the street, cloth stretched over the lanes and lamps on
// strings. Left behind your building is the Clock Gate; past the last lane the
// houses climb a hill, with kites over the roofs. The water before you is a
// long tank with steps down to it. Grown, it is a rose and white city of
// palaces, galleries and towers that wear stone lace.
import { Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SOFT, layRange, wild, layLand, layRiver, type Bank } from "../ground";
import { BLOCK_D, BLOCK_W, chance, LANE, Plan, ROAD, type TownPlan, type TownSize } from "../plan";
import { pose, track } from "./moves";
import type { Piece } from "../city";
import type { Place } from "./place";

const PAINT = [0xe88f9c, 0x6f9ad6, 0xf2ae55, 0x66bcae, 0xb794d4, 0xf5e3c2, 0xe9805f, 0xa5c77e];
/** The same paints with some of the air in them: the houses on the hill stay behind yours. */
const PALER = PAINT.map((c) => [16, 8, 0].reduce((all, q) => all | (Math.round(((c >> q) & 255) * 0.7 + ((0xf2e4cc >> q) & 255) * 0.3) << q), 0));
const ROSY = [0xe9a08a, 0xf2c9a0, 0xf5e3c8, 0xe8b0a8, 0xd9907a];
const GLASS = [0x8fb0d8, 0xe0a890, 0x86c0b8, 0xc8a0c8];
const CLOTH = [0xe8357a, 0xf28a1e, 0x1fa89a, 0x7b2f9c, 0xf4c52e, 0x2f6fd0];

const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
const LACE = [0, 0, 0, 0, 0, 1.9, 2.5, 4.4, 5.5];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const backOf = (o: TownSize) => o.foot[1] - 9.5 - LANE - 2 - (ROWS[o.type] - 1) * (BLOCK_D + LANE) - BLOCK_D - 7;
const footAt = (o: TownSize, x: number) => backOf(o) + 26 * smooth(140, 330, Math.abs(x)) + Math.sin(x * 0.03 + 2) * 5 - 5;
const DEEP = 330;

/** The hill the town climbs: highest to the left, lower to the right, below the ground where there is none. */
function slope(o: TownSize, x: number, z: number) {
  const d = footAt(o, x) - z;
  if (d <= 0) return -0.3;
  const k = o.type >= 5 ? 1.5 : 1;
  const mid = -(o.type >= 5 ? 90 : 62) - (o.dist > 120 ? 40 : 0);
  const one = 44 * k * Math.exp(-(((x - mid) / (95 * k)) ** 2)) * smooth(0, 120 * k, d);
  const two = 26 * k * Math.exp(-(((x - 130 * k) / (90 * k)) ** 2)) * smooth(10, 150 * k, d);
  const low = 9 * k * smooth(20, 180, d) * (0.6 + 0.4 * Math.sin(x * 0.02 + d * 0.01));
  return (one + two + low + Math.sin(x * 0.07 + d * 0.05) * 0.5 * smooth(0, 30, d)) * (1 - smooth(DEEP - 130, DEEP - 10, d)) * (1 - smooth(420, 550, Math.abs(x))) - 0.3;
}
const rise = (o: TownSize, x: number, z: number) => Math.max(0, slope(o, x, z));

class Bazaar extends Plan {
  protected river(wide: number, m1: number): TownPlan["water"] {
    const city = this.o.type >= 5;
    return { a: -wide, b: wide, z: m1 + (city ? 16 : 11), w: city ? 32 : 13, bend: 0, path: this.o.door.x };
  }
  protected base() {
    const { z, w, bend } = this.out.water;
    this.patch(-1100, -1100, 1100, z - bend - 6, 0, "grass");
    this.patch(-1100, z + w + bend + 4, 1100, 620, 0, "grass");
    // The town is paved from wall to wall.
    const side = Math.min(this.out.wide, 105 + this.o.type * 44);
    this.patch(-side, backOf(this.o) + 3, side, z - bend - 6, 0.004, "square");
  }
  protected dry(x0: number, _z0: number, x1: number, z1: number) {
    const o = this.o;
    return z1 - BLOCK_D > Math.max(footAt(o, x0), footAt(o, x1), footAt(o, (x0 + x1) / 2)) + 1;
  }
  /** Whether a street crosses here, or within this much of here. */
  private crossing(x: number, by: number) {
    const [px0, , px1] = this.out.plot;
    const over = (a: number) => x + by > a && x - by < a + LANE + 2;
    if (over(px1) || over(px0 - LANE - 2)) return true;
    const step = BLOCK_W + ROAD;
    const q = x > px1 ? (x - px1 - LANE - 2) % step : (px0 - LANE - 2 - x) % step;
    return (x > px1 || x < px0) && (q + by > BLOCK_W || q - by < 0);
  }
  /** The lanes between the rows are for people: paved, no cars, cloth overhead. */
  protected backStreet(a: number, b: number, z: number, j: number) {
    this.patch(a, z - 0.6, b, z + LANE + 0.8, 0.045, "square");
    const reach = Math.min(b, this.o.lean ? 60 : 130);
    for (let x = Math.max(a, -reach) + 5, i = 0; x < reach - 5; x += 8.8, i++) {
      if (this.crossing(x, 4.6) || j > 4) continue;
      const r = chance(i, j, 41);
      if (r < 0.62) this.put(this.out.things, "canopy", x, z + 2.9, { tint: CLOTH[(i * 5 + j) % 6] });
      else if (r < 0.78) this.put(this.out.things, "handcart", x, z + 3.4, { ry: r * 20 });
    }
  }
  protected crossStreets(nx: number, colX: (i: number) => number, rowZ: (j: number) => number, m0: number, px0: number, px1: number) {
    super.crossStreets(nx, colX, rowZ, m0, px0, px1);
    // Lamps and flags over the streets, and over the main road on either side of you.
    const T = this.out.things;
    const far = this.o.lean ? 2 : 3;
    const mids = [px1 + LANE / 2 + 1, px0 - LANE / 2 - 1];
    for (let i = 1; i < far; i++) mids.push(colX(i) + BLOCK_W + ROAD / 2, colX(-i) - ROAD / 2);
    mids.forEach((x, n) => {
      for (let z = m0 - 9, i = 0; z > rowZ(n < 2 ? 3 : 2); z -= 15, i++) if (z > backOf(this.o) + 8) this.put(T, "garland", x, z, { s: 0.7 });
    });
    for (const x of [px0 - 17, px0 - 41, px1 + 17, px1 + 41]) this.put(T, "garland", x, m0 + 4.65, { s: 1.19, ry: Math.PI / 2 });
  }

  protected behind(_rowZ: (j: number) => number, az: number) {
    const o = this.o;
    const B = this.out.build;
    const G = this.out.green;
    const k = o.type >= 5 ? 1.5 : 1;
    // Houses up the hill, in bent rows, closest together near its foot.
    const rows = Math.min(o.lean ? 6 : 11, 4 + o.type * 2);
    for (let r = 0; r < rows; r++)
      for (let i = -34; i <= 34; i++) {
        const x = i * 8.6 * k + (r % 2) * 4.3 + (chance(i, r, 51) - 0.5) * 1.6;
        const z = footAt(o, x) - (7 + r * 11.5) * k - chance(i, r, 52) * 2;
        if (!this.inView(x, z, az, o.dist) || Math.abs(x) > 250 * k) continue;
        const here = rise(o, x, z);
        const full = Math.min(0.95, 0.5 + o.type * 0.16) - r * 0.035 - Math.abs(x + 62) / (520 * k);
        if (chance(i, r, 53) > full) {
          if (chance(i, r, 54) > 0.45) this.put(G, chance(i, r, 55) > 0.5 ? "round" : "flametree", x, z, { y: here - 0.2, s: 0.8 + chance(i, r, 56) * 0.4, ry: i });
          continue;
        }
        this.put(B, "hillhome", x, z, { y: here + 0.1, s: k * (0.92 + chance(i, r, 57) * 0.12), ry: (chance(i, r, 58) - 0.5) * 0.24, tint: PALER[Math.floor(chance(i, r, 59) * 8)] });
      }
    // Kites over the roofs.
    const many = o.lean ? 4 : 9;
    const [cx, cz] = [Math.sin(az), Math.cos(az)];
    for (let i = 0; i < many; i++) {
      const deep = (o.type >= 5 ? 70 : 26) + chance(i, 61) * (o.type >= 5 ? 110 : 46);
      const wide = ((i + 0.5) / many - 0.62) * (deep + o.dist) * 0.95;
      const [x, z] = [-cx * deep + cz * wide, -cz * deep - cx * wide];
      // (Clear of the gate's top.)
      const over = B.some((b) => b.kind === "gate" && Math.hypot(b.x - x, b.z - z) < 22) ? 16 : 0;
      const y = (o.type >= 5 ? 46 : 17) + chance(i, 62) * (o.type >= 5 ? 46 : 15) + over;
      const big = (o.type >= 5 ? 3.4 : 1.7) * (0.85 + chance(i, 63) * 0.3);
      this.out.movers.push({
        kind: "kite",
        tint: CLOTH[i % 6],
        at: (t, m) => {
          const a = t * (0.32 + 0.05 * (i % 3)) + i * 2.1;
          pose(m, x + Math.sin(a) * 4 + Math.sin(a * 2.3) * 1.2, y + Math.sin(a * 1.7 + 1) * 2.4, z + Math.cos(a * 0.8) * 2, az + 0.25 * Math.sin(a * 0.9), 0.5 * Math.sin(a * 1.3 + i), 0);
          m.scale(SIZE.set(big, big, big));
        },
      });
    }
    // Boats on the tank: two that go up and down it, others tied at the steps.
    const w = this.out.water;
    const near = w.path + 12;
    const L = o.type >= 5 ? 74 : 46;
    const y = LEVEL;
    const mid = w.z + w.w / 2;
    const way = track([[near, y, mid - 2], [near + L, y, mid - 2], [near + L + 5, y, mid], [near + L, y, mid + 2], [near, y, mid + 2], [near - 4, y, mid]], true);
    for (let i = 0; i < 2; i++)
      this.out.movers.push({
        kind: "shikara",
        tint: CLOTH[i * 3],
        at: (t, m) => {
          const s = t * 0.9 + (i * way.long) / 2;
          const p = way.at(s);
          const q = way.at(s + 1.5);
          const b = way.at(s - 1.5);
          pose(m, p[0], p[1] + Math.sin(t * 0.9 + i) * 0.03, p[2], Math.atan2(-(q[2] - b[2]), q[0] - b[0]), Math.sin(t * 0.7 + i) * 0.02, 0);
        },
      });
  }

  // ---------- The tank and its steps ----------

  protected bank(m1: number) {
    super.bank(m1);
    const { z, path } = this.out.water;
    const [px0, , px1] = this.out.plot;
    for (const x of [px0 - 22, px1 + 20]) this.pavilion(x, z - 5.4);
    for (const [x, i] of [[path - 15, 0], [path - 24, 1], [path + 88, 2]]) this.put(this.out.things, "shikara", x, z + 2.6 + (i % 2) * 0.2, { y: LEVEL, ry: i % 2 ? Math.PI : 0.04, tint: CLOTH[i * 2 + 1] });
  }
  private pavilion(x: number, z: number) {
    for (const k of ["green", "things"] as const) this.out[k] = this.out[k].filter((g) => Math.abs(g.x - x) > 5.4 || Math.abs(g.z - z) > 5);
    this.out.still = this.out.still.filter((s) => Math.abs(s.at[0] - x) > 4 || Math.abs(s.at[2] - z) > 5);
    this.put(this.out.things, "kiosk", x, z, { s: 0.8 });
  }
  /** The far steps lead up to a square where things are sold off the ground: nothing tall, so it never blocks the view. */
  protected nearBank() {
    const { type, lean } = this.o;
    const { z: wz, w: ww, path } = this.out.water;
    const T = this.out.things;
    const z = wz + ww + 6;
    const city = type >= 5;
    this.patch(-220, z - 2, 220, z + 11, 0.03, "square");
    for (let i = -11; i <= 11; i++) {
      const x = path + i * 6.4;
      if (Math.abs(i) < 1 || (lean && i % 2) || this.out.green.some((g) => Math.abs(g.x - x) < 2.8 && g.z > z - 3)) continue;
      const v = Math.floor(chance(i, 71) * 5);
      if (v < 2) this.put(T, "brass", x, z + 3 + v, { ry: chance(i, 72) - 0.5 });
      else if (v === 2) this.put(T, "handcart", x, z + 4, { ry: Math.PI * chance(i, 73) });
      else for (let q = 0; q < 2; q++) this.put(T, "bed", x, z + 2.4 + q * 2.6);
    }
    for (let i = -14; i < 14; i++) if (Math.abs(i + 0.5) > 1) this.put(T, "jali", path + i * 4.05 + 2, z + 11.4);
    // Marigolds past it.
    for (let j = 0; j < (lean ? 2 : 4); j++) for (let i = -6; i <= 5; i++) {
      const x = path + 2.4 + i * 15 + (i < 0 ? -2.8 : 0);
      if (Math.abs(x + 7.5 - path) / (34 + j * 14 + (city ? 90 : 0)) > 1.6) continue;
      this.patch(x, z + 13.4 + j * 12, x + 13.6, z + 24 + j * 12, 0.03, "field", MARIGOLD[Math.floor(chance(i, j, 74) * 4)]);
    }
    this.patch(path - 1.6, z + 11, path + 1.6, z + 62, 0.045, "gravel");
    if (!city) this.put(T, "bridgeM", path, wz + ww / 2);
  }

  // ---------- Blocks ----------

  protected hedge(x0: number, z0: number, x1: number, z1: number, s = 1) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor((L + 0.4) / 4);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      this.put(this.out.things, "jali", x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, { ry: Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2, s: s < 1 ? 0.82 : 1 });
    }
  }
  protected tree(x: number, z: number, s: number, i: number) {
    const own = this.at[0] === 0 && this.at[1] === 0 && z < this.out.plot[3] + 2; // (your own plot, not the bank)
    if (own) x = Math.max(this.out.plot[0] + 3.4, Math.min(this.out.plot[2] - 3.4, x));
    if (this.clear(x, z)) this.put(this.out.green, i % 3 ? "flametree" : "round", x, z, { s: s * (own ? 0.7 : 0.9) * (0.85 + 0.3 * chance(x, z)), ry: chance(z, x) * 6.28 });
  }
  /** A row of houses that share their walls. */
  private row(w: number, z: number, v: number) {
    const n = Math.floor(w / 8.98);
    const gap = w / n;
    for (let q = 0; q < n; q++) {
      const k = v + q * 5;
      this.put(this.out.build, ["havA", "havB", "havC", "havA", "havB"][k % 5], (q + 0.5) * gap, z, { tint: PAINT[(v * 3 + q * 3) % 8], s: 0.995 });
    }
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    const B = this.out.build;
    if (type >= 5 && i === -1 && j === 3) {
      this.patch(0, -d, w, 0, 0.03, "square");
      this.put(B, "mahal", w / 2, -d / 2);
      for (const x of [4, w - 4]) for (const z of [-4, -d + 4]) this.tree(x, z, 0.8, 1);
      return true;
    }
    if (this.far > 1.3 + type * 0.75 + (r - 0.5) * 0.7 && !(j === 0 && Math.abs(i) < 3) && !(j === 1 && Math.abs(i) < 2) && !(type < 2 && j === 2 && i === -1)) {
      this.fields(w, d, v);
      return true;
    }
    if (j === 0 && i === -1) {
      this.stalls(w, d);
      return true;
    }
    this.patch(0, -d, w, 0, 0.03, "square");
    if (type < 2 && i === -1 && j === 1) {
      // (Low, so the gate behind it shows.)
      const T = this.out.things;
      for (let q = 0; q < 3; q++) this.put(T, "dyed", 6 + q * 11.6, -d * 0.4 - (q % 2) * 5, { ry: (q - 1) * 0.12 });
      for (let q = 0; q < 4; q++) this.put(T, q % 2 ? "brass" : "handcart", 5 + q * 8.6, -d + 4.4, { ry: q });
      for (const x of [2.6, w - 2.6]) this.tree(x, -d * 0.62, 0.8, 1);
      return true;
    }
    if (i === -1 && j === (type < 2 ? 2 : 1)) {
      this.put(B, "gate", w / 2, -d * 0.52);
      for (const x of [3.4, w - 3.4]) this.tree(x, -d + 4, 0.9, 1);
      for (const [x, q] of [[4, 0], [9.6, 1], [w - 9.6, 2], [w - 4, 3]]) this.put(this.out.things, q % 2 ? "brass" : "spicestall", x, -3.6, { tint: CLOTH[q] });
      return true;
    }
    const n = Math.max(1, Math.floor(w / 17.9));
    if (type >= 5 && this.far < LACE[type] && !(j === 0 && Math.abs(i) === 1)) {
      const beside = Math.abs(i) <= 1 && j <= 1.2;
      for (let q = 0; q < n; q++) {
        const h = chance(i * 3 + q, j, 8);
        const kind = beside || (type < 7 && this.far < 2.4 && Math.abs(i) < 2) ? (q % 2 ? "chawl" : "chowk") : h > 0.72 ? "towerBloom" : h > 0.38 ? "towerLace" : "chawl";
        const x = (w * (q + 0.5)) / n;
        this.put(B, kind, x, /tower/.test(kind) ? -9.4 : -7.2, { tint: /tower/.test(kind) ? GLASS[(v + q * 3) % 4] : ROSY[(v + q) % 5], s: /tower/.test(kind) ? 0.86 + chance(q, i, j) * 0.2 : 0.98 });
        if (!/tower/.test(kind)) this.put(B, (v + q) % 3 ? "chawl" : "chowk", x, -20.4, { tint: PAINT[(v + q * 3) % 8], ry: Math.PI, s: 0.95 });
      }
      return true;
    }
    // Two rows, back to back with a lane between them; bigger halls among them as the town grows.
    const two = d > 24;
    const grand = type >= 5 || (type >= 3 && r > 0.45) || (type >= 2 && r > 0.72);
    if (grand) for (let q = 0; q < n; q++) this.put(B, type >= 4 && (v + q) % 2 ? "chawl" : "chowk", (w * (q + 0.5)) / n, -6.6, { tint: ROSY[(v + q * 2) % 5], s: 0.98 });
    else this.row(w, -6.3, v);
    if (two) {
      this.row(w, -21.4, v + 3);
      for (let q = 0; q < 3; q++) {
        const x = 5 + (q * (w - 10)) / 2 + (chance(q, v) - 0.5) * 3;
        const kind = ["dyed", "handcart", "brass"][(v + q) % 3];
        this.put(this.out.things, kind, x, -13.4, { ry: kind === "dyed" ? 0 : chance(v, q) * 3 });
      }
    } else if (d > 19) for (let q = 0; q < 4; q++) this.tree(4 + (q * (w - 8)) / 3, -d + 4.4, 0.8, q + v);
    return true;
  }
  /** The market beside your plot. */
  private stalls(w: number, d: number) {
    const T = this.out.things;
    this.patch(0, -d, w, 0, 0.03, "square");
    const S = [this.at[0], this.at[1]];
    for (let q = 0; q < 7; q++) this.put(T, "spicestall", 3.2 + q * 4.9, -5.0, { tint: CLOTH[(q * 2 + (q > 2 ? 1 : 0)) % 6] });
    for (let q = 0; q < 6; q++) this.out.still.push({ at: [S[0] + 4.6 + q * 4.9, 0, S[1] - 1.7 - (q % 2) * 0.7], face: Math.PI + (q % 3 - 1) * 0.5, wave: q === 3 });
    const z = -d * 0.5;
    this.put(T, "dyed", w * 0.2, z - 1);
    this.put(T, "dyed", w * 0.44, z - 3.2, { ry: 0.12 });
    this.put(T, "brass", w * 0.66, z + 0.6, { ry: 0.3 });
    this.put(T, "brass", w * 0.78, z - 0.6, { ry: -0.4 });
    this.put(T, "handcart", w * 0.92, z + 1, { ry: 0.7 });
    for (let q = 0; q < 6; q++) this.put(T, "spicestall", 3.4 + q * 5.8, -d + 3.2, { tint: CLOTH[(q * 5 + 2) % 6] });
    this.tree(w * 0.62, z - 5.4, 0.95, 1);
    this.tree(w * 0.9, z - 5.2, 1.0, 1);
  }
  /** Past the last houses: marigolds and mustard in strips, a mango tree, a low wall. */
  private fields(w: number, d: number, v: number) {
    const n = 2 + (v % 2);
    for (let q = 0; q < n; q++) this.patch((q * w) / n + 0.4, -d + 0.4, ((q + 1) * w) / n - 0.4, -0.4, 0.03, "field", MARIGOLD[(v + q) % 4]);
    this.hedge(0.4, -0.4, w - 0.4, -0.4);
    for (let q = 0; q < 3; q++) if ((v + q) % 3) this.tree(4 + (q * (w - 8)) / 2, -d + 3 + chance(q, v) * 5, 1, q + v);
  }
  protected instead(n: number): Partial<Piece> {
    return { kind: n % 2 ? "chawl" : "chowk", tint: ROSY[n % 5], s: 0.98 };
  }
  /** (Towers with gold tops are the loudest thing in this city: they keep well away from yours.) */
  protected room(): [number, number] {
    return [0.13, 0.2];
  }
  protected yard(x: number, z: number, n: number, i: number) {
    if (n < 0.4) this.tree(x, z, 0.75, i);
    else if (n < 0.55) this.put(this.out.things, "handcart", x, z, { ry: n * 40 });
    else if (n < 0.7) this.put(this.out.things, "brass", x, z, { ry: n * 30 });
    else if (n < 0.82) this.put(this.out.things, "bed", x, z, { s: 1.1 });
  }
  protected traffic() {
    super.traffic();
    const as: Record<string, string> = { saloon: "auto", hatch: "auto", tram: "bus", lorry: "van" };
    this.out.drive.forEach((d, i) => {
      if (i % 4 !== 3) d.kind = as[d.kind] ?? d.kind;
    });
    this.out.ground = this.out.ground.filter((g) => g.c !== 0x9aa0a6);
  }
}
const SIZE = new Vector3();
const LEVEL = -0.55;
const MARIGOLD = [0xf2a62c, 0xe8812a, 0xf4cf45, 0x9fb850];

const STEPS: Bank = [
  [-99, 0, "paving"], [-3.7, 0.03, "paving"], [-2.7, 0.03, "stone"],
  [-2.7, -0.15, "stone", 0xc98a66], [-1.9, -0.15, "stone"], [-1.9, -0.33, "stone", 0xc98a66], [-1.1, -0.33, "stone"], [-1.1, -0.5, "stone", 0xb87a58], [-0.2, -0.5, "stone"],
  [-0.2, -0.75, "stone", 0x9a7a60], [0.7, -0.75, "stone", 0xa89478], [0.7, -1.6, "stone", 0x7f7a62], [2.4, -1.9, "sand", 0x76755a],
];

export const place: Place = {
  id: "bazaar",
  base: "/models/places/bazaar",
  folk: { own: ["spicer", "weaver", "porter"], town: ["kurta", "saree", "tee", "denim"] },
  movers: ["kite", "shikara"],
  stirs: ["canopy", "garland", "dyed", "flametree"],
  ground: {
    grass: [9, 0xa3b05c, 0.95],
    lawn: [7, 0xdba27c, 0.85, SOFT.tiles],
    meadow: [9, 0xa9b562, 0.95],
    asphalt: [21, 0xa98f86, 0.88, SOFT.setts],
    track: [21, 0xc0a08e, 0.9, SOFT.setts],
    paving: [7, 0xecd2b4, 0.8, SOFT.tiles],
    square: [21, 0xdcb092, 0.85, SOFT.setts],
    gravel: [7, 0xf0dcc0, 0.85, SOFT.tiles],
    line: [33, 0xf6e6cc, 0.7],
    stone: [2, 0xe8c8a4, 0.8],
    kerb: [29, 0xe6cbb0, 0.8],
  },
  plan: Bazaar,
  glows: ["canopy", "garland", "spicestall"],
  smoke: { handcart: [[0, 1.75, 0, 0.42]] },
  wet: { body: [0.03, 0.2, 0.19], shore: [0.2, 0.46, 0.38], calm: 0.035, foam: 0.2, murk: 1.1, deep: 1 },
  water: (p) => layRiver(p.water, true, STEPS),
  land(_p, o) {
    const step = o.lean ? 11 : 7.5;
    const wide = 75 * 7.5;
    const z1 = backOf(o) + 40;
    // Round green hills behind it, one after the other.
    const range = (z: number, h: number, deep: number, n: number, lit: number, dark: number) =>
      layRange(z, deep, (x) => h * (0.4 + 0.85 * (wild(x / 230, n) + 0.5)) + h * 0.12 * wild(x / 70, n + 1), o.lean ? 26 : 15, 0.2, "grass", 0, (steep) => (steep > 0.06 ? dark : lit));
    const slopes = layLand(-wide, z1 - Math.ceil((DEEP + 60) / step) * step, wide, z1, step, (x, z) => slope(o, x, z), (_x, _z, y) => (y < -0.27 ? null : ["grass"]), (x, z) => {
      // Trodden earth where the houses are, green higher up.
      const k = smooth(60, 170, footAt(o, x) - z + 18 * Math.sin(x * 0.05));
      const mix = (a: number, b: number) => Math.round(a + (b - a) * k);
      return (mix(0xd2, 0x93) << 16) | (mix(0xa6, 0xac) << 8) | mix(0x7a, 0x58);
    });
    return mergeGeometries([slopes, range(-900, 170, 210, 5, 0x9fb7a8, 0x8ba698), range(-730, 104, 180, 9, 0x9ab583, 0x7f9f70), range(-590, 52, 130, 13, 0xa2b468, 0x869c52)]);
  },
  far() {},
  sky: { day: [0x2c86cf, 0x98cce8, 0xfdeace], dusk: [0x452a86, 0xe0507a, 0xffb04a], ground: 0xcf9f80, clouds: 7, haze: 0.8 },
  foot: { colour: 0xd9ab8c, much: 0.6, high: 0.3 },
  air: { kind: "petal", many: 70, colour: 0xf6a02c },
  globe: { land: 0xb59a55 },
};
