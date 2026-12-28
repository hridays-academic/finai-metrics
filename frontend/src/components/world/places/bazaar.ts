// Phase 36, place 10, built again in phase 38: the bazaar town. A narrow
// market street runs off behind the corner of your plot, under an arch, cloth
// and lamps, between old houses that lean over it. Eight kinds of house stand
// near you, never two alike side by side; behind them the homes climb a hill,
// with kites over the roofs. The water before you is a long tank with steps.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Vector3 } from "three";
import { SOFT, layLand, layRiver, type Bank } from "../ground";
import { BLOCK_D, BLOCK_W, chance, LANE, Plan, ROAD, type Gear, type Homes, type TownPlan, type TownSize } from "../plan";
import { pose, track } from "./moves";
import type { Piece } from "../city";
import type { Place } from "./place";

const PAINT = [0xe88f9c, 0x6f9ad6, 0xf2ae55, 0x66bcae, 0xb794d4, 0xf5e3c2, 0xe9805f, 0xa5c77e];
/** The same paints with some of the air in them: the houses on the hill stay behind yours. */
const PALER = PAINT.map((c) => [16, 8, 0].reduce((all, q) => all | (Math.round(((c >> q) & 255) * 0.7 + ((0xf2e4cc >> q) & 255) * 0.3) << q), 0));
/** The flats: lime, sea green, rose, mustard, pale blue, clay, cream. */
const ROSY = [0xf0e2c2, 0x9fc4b4, 0xe6a898, 0xe8c878, 0xa9c0d4, 0xcf8a66, 0xf6ead2];
const GLASS = [0x8fb0d8, 0xe0a890, 0x86c0b8, 0xc8a0c8];
const CLOTH = [0xe8357a, 0xf28a1e, 0x1fa89a, 0x7b2f9c, 0xf4c52e, 0x2f6fd0];

/** The houses near you: how wide and how deep each stands. (models/bazaar_town.py) */
const NEAR: Record<string, [number, number]> = { carvedHouse: [8.6, 8.2], screenHouse: [7.8, 8.6], leaningHouse: [6.6, 7.6], courtHouse: [10.4, 12], brickTower: [7.7, 6.6], timberShop: [7.7, 7.4], dyerHouse: [10.7, 8.4], galleryHall: [13.2, 9.6] };
/** Some need room on their right (a stair, an awning): how far they stand to the left of their ground's middle. */
const ASIDE: Record<string, number> = { brickTower: 1, dyerHouse: 0.55 };
const ORDER = ["carvedHouse", "leaningHouse", "galleryHall", "brickTower", "screenHouse", "timberShop", "dyerHouse", "courtHouse"];
const WALLS: Record<string, number[]> = {
  carvedHouse: [0xe9b872, 0xd98a78, 0x8fb8b0, 0xe8d3a8], screenHouse: [0xd9a088, 0xf0dcba, 0xc9c4a0, 0xe0b0a4], leaningHouse: [0x9db98a, 0xe0c27a, 0xc98f8a, 0xa8bcc8],
  courtHouse: [0xe8cfa4, 0x86b0a8, 0xe9a89c, 0xdcc478], brickTower: [0xb8694c, 0xd8c08a, 0x7f9fb0, 0xc98a90], timberShop: [0xd9c49a, 0xa8b89a, 0xd8a080, 0xc8bca8],
  dyerHouse: [0x7fa3c4, 0xb0c4cc, 0x8fb09c, 0xd8b484], galleryHall: [0xe3bf94, 0xcfd2b8, 0xf0dcb4, 0xd9a088],
};
const HOMES = ["hillA", "hillB", "hillC"];
/** The city's few towers, by block: all well to the sides, no two of a kind near each other. */
const TOWERS: Record<string, string> = { "-3,2": "terraceTower", "4,2": "finTower", "-5,4": "drumTower", "6,4": "terraceTower", "-2,6": "finTower", "3,6": "drumTower", "-7,2": "finTower", "-4,8": "terraceTower", "8,2": "drumTower", "6,8": "finTower", "1,9": "terraceTower" };
const TOWN: Homes = { size: NEAR, order: ORDER, walls: WALLS, aside: ASIDE };
const ROWS = [2, 2, 2, 3, 3, 4, 5, 6, 7];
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

  protected afar() {}
  protected behind(_rowZ: (j: number) => number, az: number) {
    const o = this.o;
    // Nothing of the market's stands in the street, or in its houses.
    const T_ = this.out.things;
    this.out.things = T_.filter((p) => this.lined?.includes(p) || this.free(p.x, p.z, p.kind === "canopy" ? 3.6 : 1.6));
    this.out.green = this.out.green.filter((p) => this.free(p.x, p.z, 2));
    this.out.still = this.out.still.filter((p) => this.free(p.at[0], p.at[2], 0.5));
    const B = this.out.build;
    const G = this.out.green;
    const k = o.type >= 5 ? 1.5 : 1;
    // Houses up the hill, in bent rows, closest together near its foot.
    const rows = Math.min(o.lean ? 6 : 11, 4 + o.type * 2);
    for (let r = 0; r < rows; r++)
      for (let i = -34; i <= 34; i++) {
        const x = i * 8.6 * k + (r % 2) * 4.3 + (chance(i, r, 51) - 0.5) * 1.6;
        const z = footAt(o, x) - (7 + r * 11.5) * k - chance(i, r, 52) * 2;
        if (Math.abs(x) > 250 * k) continue;
        const here = rise(o, x, z);
        const full = Math.min(0.95, 0.5 + o.type * 0.16) - r * 0.035 - Math.abs(x + 62) / (520 * k);
        if (chance(i, r, 53) > full) {
          if (chance(i, r, 54) > 0.45) this.put(G, chance(i, r, 55) > 0.5 ? "round" : "flametree", x, z, { y: here - 0.2, s: 0.8 + chance(i, r, 56) * 0.4, ry: i });
          continue;
        }
        this.put(B, HOMES[(i * 2 + r + 90 + (chance(i, r, 60) > 0.6 ? 1 : 0)) % 3], x, z, { y: here + 0.1, s: k * (0.86 + chance(i, r, 57) * 0.16), ry: (chance(i, r, 58) - 0.5) * 0.7, tint: PALER[Math.floor(chance(i, r, 59) * 8)] });
      }
    // Trees along the dry fields, to the left as far as you see from the air.
    if (o.type >= 3)
      for (let i = 0; i < (o.lean ? 60 : 190); i++) {
        const x = -540 + 480 * chance(i, 81);
        const z = footAt(o, x) - 20 - 290 * chance(i, 82);
        const y = rise(o, x, z);
        if (y < 0.4 || B.some((b) => Math.hypot(b.x - x, b.z - z) < 9)) continue;
        this.put(G, chance(i, 83) > 0.3 ? "round" : "flametree", x, z, { y: y - 0.2, s: 0.95 + chance(i, 84) * 0.5, ry: i });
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
  /** The ground the market street stands on: middle, half width, half depth, turn. (Declared only: the town is laid out by the parent's constructor, before a field of ours could be set.) */
  declare private taken: [number, number, number, number, number][];
  declare private lined: Piece[];
  declare private way: [number, number][];
  private free(x: number, z: number, r: number) {
    return (this.taken ?? []).every(([cx, cz, hw, hd, ry]) => {
      const [dx, dz] = [x - cx, z - cz];
      const [c, s] = [Math.cos(ry), Math.sin(ry)];
      return Math.abs(dx * c - dz * s) > hw + r || Math.abs(dx * s + dz * c) > hd + r;
    });
  }
  /**
   * The market street: from the back corner of your plot, bending away to the left, so the houses along its far side turn to
   * face you one after another. An arch with a room over it closes the view.
   */
  private lane() {
    const [px0, pz0] = this.out.plot;
    const was = this.at;
    this.at = [0, 0];
    this.taken = [];
    const half = 2.6;
    const T = this.out.things;
    const mine = T.length;
    // Its three stretches: which way each runs (from straight back, towards the left) and how long it is.
    const P: [number, number][] = [[px0 - 2.8, pz0 - 5.6]];
    const runs = ([[40, 16.4], [58, 15.2], [76, 14]] as const).map(([deg, L]) => {
      const t = (deg * Math.PI) / 180;
      const [ax, az] = P[P.length - 1];
      const u: [number, number] = [-Math.sin(t), -Math.cos(t)];
      P.push([ax + u[0] * L, az + u[1] * L]);
      this.taken.push([ax + (u[0] * L) / 2, az + (u[1] * L) / 2, half, L / 2 + 1, Math.atan2(u[0], u[1])]);
      return { at: (s: number, side: number): [number, number] => [ax + u[0] * s - u[1] * side, az + u[1] * s + u[0] * side], u, L };
    });
    const stand = (r: number, side: 1 | -1, from: number, kinds: [string, number][]) => {
      let s = from;
      for (const [kind, tint] of kinds) {
        const [W, D] = NEAR[kind];
        const { at, u } = runs[r];
        // (Its left, seen from the front, is further along on the near side and nearer on the other.)
        const [x, z] = at(s + W / 2 + side * (ASIDE[kind] ?? 0), side * (half + D / 2));
        const ry = Math.atan2(u[1] * side, -u[0] * side);
        this.put(this.out.build, kind, x, z, { ry, tint: WALLS[kind][tint] });
        this.taken.push([x, z, W / 2, D / 2 + 1.4, ry]);
        s += W + 0.15;
      }
    };
    stand(0, 1, -0.4, [["brickTower", 0], ["carvedHouse", 0]]);
    stand(1, 1, 0.3, [["screenHouse", 0], ["leaningHouse", 3]]);
    stand(2, 1, 0.3, [["courtHouse", 0]]);
    // (The corner shop looks at you, not at the street.)
    {
      const [x, z] = runs[0].at(10.4, -8.9);
      this.put(this.out.build, "timberShop", x, z, { ry: 0.42, tint: WALLS.timberShop[1] });
      this.taken.push([x, z, NEAR.timberShop[0] / 2, NEAR.timberShop[1] / 2 + 1.4, 0.42]);
    }
    stand(1, -1, 1.4, [["dyerHouse", 0]]);
    stand(2, -1, 1.6, [["leaningHouse", 2]]);
    const [ex, ez] = runs[2].at(12.4, 0);
    const end = Math.atan2(runs[2].u[0], runs[2].u[1]);
    this.put(this.out.build, "laneArch", ex, ez, { ry: end, tint: WALLS.courtHouse[0] });
    this.taken.push([ex, ez, 6.6, 1.9, end]);
    for (const [r, s, k] of [[0, 1.2, 1], [0, 6.8, 0], [0, 12.6, 1], [1, 4.2, 0], [1, 11.4, 1], [2, 5.4, 0]] as const) {
      const [x, z] = runs[r].at(s, 0);
      const ry = Math.atan2(runs[r].u[0], runs[r].u[1]);
      if (k) this.put(T, "laneLamps", x, z, { ry });
      else this.put(T, "laneCloth", x, z, { ry, tint: CLOTH[(r * 2 + 3) % 6] });
    }
    // Sellers and buyers.
    for (const [r, s, side, turn] of [[0, 4.4, 1.5, 0], [0, 10.6, -1.7, 2.6], [0, 11.4, -1.1, -0.6], [1, 3, 1.7, 0.4], [1, 8.2, -1.6, 2], [2, 3.4, 1.4, 0.2], [2, 4.2, 0.6, 3.2]]) this.out.still.push({ at: [runs[r].at(s, side)[0], 0, runs[r].at(s, side)[1]], face: turn });
    // (Clear of the steps at the first bend, and back again before the second, where the houses lean in.)
    this.way = [P[0], runs[0].at(15.6, -0.75), runs[1].at(3.4, 0.35), runs[1].at(9, 0.35)];
    this.lined = T.slice(mine);
    // (The street has its own paving, over the crossing's.)
    this.patch(px0 - 9, pz0 - 80, px0 + 1.5, pz0 - 2, 0.075, "square");
    this.at = was;
  }
  protected passersBy(px0: number, px1: number, z0: number) {
    super.passersBy(px0, px1, z0);
    if (!this.way) return;
    const go = (q: number) => this.way.map(([x, z], i) => [x + (i > 1 ? 0 : q), 0, z - (i > 1 ? q : 0)] as [number, number, number]);
    const path = [...go(0.55), ...go(-0.55).reverse()];
    for (let i = 0; i < (this.o.lean ? 2 : 5); i++) this.out.walks.push({ path, speed: 1.05, start: (i + 0.1 * Math.sin(i * 2.4)) / 5, drift: 0.7 });
  }
  protected gear() {
    return {
      yard: [["spicestall", CLOTH[0], 0.12], ["dyed", undefined, 0.05], ["brass", undefined, 0.4], ["handcart", CLOTH[1], 0.7]] as Gear[],
      green: [["brass", undefined, 0.2], ["bench", undefined, Math.PI]] as Gear[],
      side: [["spicestall", CLOTH[2], -1.57], ["handcart", CLOTH[3], 1.5]] as Gear[],
    };
  }
  protected own(i: number, j: number, w: number, d: number, r: number, v: number): boolean {
    const { type } = this.o;
    if (this.far > 1.3 + type * 0.75 + (r - 0.5) * 0.7 && !(j === 0 && Math.abs(i) < 3) && !(j === 1 && Math.abs(i) < 2) && !(type < 2 && j === 2 && i === -1)) {
      this.fields(w, d, v);
      return true;
    }
    if (j === 0 && i === -1) {
      this.stalls(w, d);
      return true;
    }
    this.patch(0, -d, w, 0, 0.03, "square");
    if (i === -1 && j === 1) {
      this.lane();
      this.street(TOWN, 0.3, w * 0.6, -1.3, 0, 5, 0, (x, z) => this.free(x, z, 0.4));
      this.street(TOWN, w * 0.4, w - 0.3, -d + 1.3, Math.PI, 3, 0, (x, z) => this.free(x, z, 0.4));
      return true;
    }
    if (i === -1 && j === 2) {
      // The Lantern Gate, over the roofs at the street's end.
      this.put(this.out.build, "lanternGate", w * 0.42, -11, { ry: 0.1, tint: 0xe2b48a });
      this.street(TOWN, 0.2, w - 0.2, -d + 1.3, Math.PI, v + 3, 0, (x, z) => this.free(x, z, 0.4));
      for (const x of [w - 6, w - 2.4]) this.tree(x, -4 - (x % 3) * 2, 0.9, 1);
      return true;
    }
    const tower = type >= 5 && TOWERS[`${i},${j}`];
    if (tower) {
      this.put(this.out.build, tower, w * 0.34, -d / 2, { tint: tower === "terraceTower" ? (v % 2 ? 0xecd6b0 : 0xe2b896) : GLASS[(v + i + 40) % 4], ry: v % 2 ? 0 : Math.PI });
      this.put(this.out.build, v % 2 ? "stepFlats" : "galleryFlats", w * 0.8, -d / 2, { tint: ROSY[v % 7], ry: Math.PI / 2, s: 0.95 });
      return true;
    }
    if ((type >= 5 && this.far > 1.6 && r < 0.72) || (type >= 3 && this.far > 1.2 && r > 0.55)) {
      // Flats on the street, old houses behind them.
      for (let q = 0; q < 2; q++) this.put(this.out.build, (v + q) % 2 ? "stepFlats" : "galleryFlats", w * (0.25 + q * 0.5), -6.8, { tint: ROSY[(v + q * 2) % 7], s: 0.98 });
      if (d > 24) this.street(TOWN, 0.2, w - 0.2, -d + 1.3, Math.PI, v + 3, 0, (x, z) => this.free(x, z, 0.4));
      return true;
    }
    // Two rows, back to back with a yard between them.
    // (On the main road, back from where people walk.)
    this.street(TOWN, 0.2, w - 0.2, j === 0 ? -2.6 : -1.3, 0, v, 0, (x, z) => this.free(x, z, 0.4));
    if (d > 24) this.street(TOWN, 0.2, w - 0.2, -d + 1.3, Math.PI, v + 3, 0, (x, z) => this.free(x, z, 0.4));
    else for (let q = 0; q < 4; q++) this.tree(4 + (q * (w - 8)) / 3, -d + 3.4, 0.8, q + v);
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
    // Between the rows: more stalls back to back, sacks, carts, benches in the shade, people choosing.
    for (let q = 0; q < 4; q++) {
      const x = w * 0.12 + q * 8.4;
      this.put(T, "spicestall", x, z + 3.9, { ry: Math.PI + (q % 2 ? 0.1 : -0.08), tint: CLOTH[(q * 3 + 1) % 6] });
      if (q % 2) this.put(T, "bed", x + 3.6, z + 4.2, { ry: Math.PI / 2 });
      this.out.still.push({ at: [S[0] + x + 1.2, 0, S[1] + z + 1.5], face: 0.3 - (q % 3) * 0.4 });
    }
    this.put(T, "canopy", w * 0.3, -d + 7.4, { tint: CLOTH[4] });
    this.put(T, "bed", w * 0.24, -d + 7.2);
    this.put(T, "brass", w * 0.36, -d + 7.6, { ry: 1 });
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
    return { kind: n % 2 ? "stepFlats" : "galleryFlats", tint: ROSY[n % 7], s: 0.98 };
  }
  /** (Towers keep well away from yours.) */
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
  walls: { under: [0.36, 0.135, 0.075], keep: 0.62 },
  glows: ["canopy", "garland", "spicestall"],
  smoke: { handcart: [[0, 1.75, 0, 0.42]] },
  wet: { body: [0.03, 0.2, 0.19], shore: [0.2, 0.46, 0.38], calm: 0.035, foam: 0.2, murk: 1.1, deep: 1 },
  water: (p) => layRiver(p.water, true, STEPS),
  land(_p, o) {
    const step = o.lean ? 11 : 7.5;
    const wide = 75 * 7.5;
    const z1 = backOf(o) + 40;
    const z0 = z1 - Math.ceil((DEEP + 60) / step) * step;
    // Dry fields beyond the last homes, each a colour of its own.
    const k = o.type >= 5 ? 1.5 : 1;
    const crops = [0xd8b25e, 0xc4924a, 0xa3a64c, 0xb98a4e, 0xe0c47a, 0x8f9f48];
    const field = (x: number, z: number) => {
      const d = footAt(o, x) - z;
      if (d < 16 || (d < 155 * k + 20 * Math.sin(x * 0.04) && Math.abs(x + 20) < 236 * k)) return 0;
      const j = Math.floor(z / (step * 3));
      const i = Math.floor((x + chance(j, 3, 71) * 60) / (step * (4 + Math.floor(chance(j, 4, 71) * 3))));
      return chance(i, j, 72) < 0.68 ? crops[Math.floor(chance(i, j, 73) * 6)] : 0;
    };
    const high = (x: number, z: number) => slope(o, x, z);
    const fields = layLand(-wide, z0, wide, z1, step, high, (x, z, y) => (y >= -0.27 && field(x, z) ? ["field", field(x, z)] : null));
    const slopes = layLand(-wide, z0, wide, z1, step, high, (x, z, y) => (y < -0.27 || field(x, z) ? null : ["grass"]), (x, z) => {
      // Trodden earth where the houses are, green higher up.
      const k = smooth(60, 170, footAt(o, x) - z + 18 * Math.sin(x * 0.05));
      const mix = (a: number, b: number) => Math.round(a + (b - a) * k);
      return (mix(0xd2, 0x93) << 16) | (mix(0xa6, 0xac) << 8) | mix(0x7a, 0x58);
    });
    return mergeGeometries([slopes, fields]);
  },
  // Dry hills behind it, one after the other, with rock showing through.
  range: { rock: [0x7a5a44, 0xc09a74], cover: [0xb3b06a, 0x94a35a], holds: 0.13, trees: { round: true, colours: [0x5f8a3e, 0x6f9440, 0x4f7a42] } },
  far() {},
  sky: { day: [0x2c86cf, 0x98cce8, 0xfdeace], dusk: [0x452a86, 0xe0507a, 0xffb04a], ground: 0xcf9f80, clouds: 7, haze: 0.8 },
  foot: { colour: 0xd9ab8c, much: 0.6, high: 0.3 },
  air: { kind: "petal", many: 70, colour: 0xf6a02c },
  globe: { land: 0xb59a55 },
};
