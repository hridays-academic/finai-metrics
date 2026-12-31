// Phase 46, day 5: the sky islands. Your plot is its own island, with its edge
// and the drop beyond it in sight from the first picture. Bridges go to the
// others, at every height, packed with stone and timber houses; streams run off
// them and fall into cloud. Below is more sky, with banks of brick cloud in it.
// Nobody drives up here: people walk, and airships do the rest.
import { Matrix4, type BufferGeometry } from "three";
import { fallsOf, type Fall } from "../falls";
import { Sheet } from "../ground";
import { chance, FRONT, stroll } from "../plan";
import type { TownPlan, TownSize } from "../plan";
import { crag, isleOf, ropeBridge, stoneBridge, through, type Isle } from "./crag";
import { noWater } from "./dry";
import { pose, track } from "./moves";
import type { Place } from "./place";
import { Quarter, type Spec } from "./quarter";
import { cutOff, squarish } from "./shore";

const TAU = Math.PI * 2;
const STONE = [0xb8b2ba, 0xc9beb2, 0xa7a3b0, 0xd2c8bc, 0xb4a89e];
const SHIPS = [0xf3ead6, 0xdfe9f2, 0xf0e2c4, 0xc9dcea];
const SIZE: Record<string, [number, number]> = { stoneHouse: [10.1, 10.1], cliffHouse: [8.3, 9.4], turretHome: [10, 9.6], airDock: [12.4, 10.2], bellHouse: [9.2, 9.6], longHouse: [13, 8.8], shopHouse: [10.1, 10] };
const SPEC: Spec = {
  town: {
    size: SIZE,
    order: ["stoneHouse", "longHouse", "cliffHouse", "shopHouse", "turretHome", "stoneHouse", "airDock", "cliffHouse", "bellHouse"],
    walls: Object.fromEntries(Object.keys(SIZE).map((k) => [k, STONE])),
  },
  towers: ["keepTower", "stepTower", "mastTower"],
  glass: [0xc4e0f0, 0xe6dccc, 0xb8d4ea],
  flats: ["slateFlats", "terraceFlats"],
  walls: STONE,
  hall: ["guildHall", 0xc4bcc0],
  trees: ["skytree", "skypine", "skytree", "skyblossom", "skypine"],
  hedge: ["cloudbush", 1.9, 0.8, "green"],
  small: ["baskets", "skylamp", "skyrock"],
  behind: ["baskets", "skybench", "skyrock"],
  yard: [["skybench", undefined, 0.2], ["baskets", undefined, 0.1], ["skylamp"], ["skyrock", undefined, 0.3]],
  green: [["skybench", undefined, 0.15], ["skylamp"]],
  side: [["skylamp"], ["baskets", undefined, 1.4]],
  round: { skytree: 1.6, skypine: 1.5, skyblossom: 1.1, cloudbush: 1, skygrass: 0.8, skylamp: 0.6, skybench: 1.3, baskets: 1.5, skyrock: 1.3 },
  swap: { bed: "cloudbush", topiary: "skyblossom", bush: "cloudbush", lamp: "skylamp", roadlight: "skylamp", pole: "skylamp", bench: "skybench", table: "skybench", pump: "baskets", fence: "whiterail", veg: "skygrass", bridgeS: null, bridgeM: null, arch: null, station: null },
  floor: "square",
  path: "gravel",
  cars: 9,
};

/** One of the others: its direction from yours (degrees, 180 straight behind), how high, how large, how far off, how you get there, whether a stream falls from it. */
type Other = { a: number; y: number; k: number; gap: number; from?: number; falls?: number; hall?: boolean; way?: "rope" | "stone" };
const OTHERS: Other[] = [
  { a: 250, y: 1.6, k: 1, gap: 10, from: -1, falls: 40, way: "stone" },
  { a: 203, y: 6.5, k: 1.12, gap: 15, from: 0, falls: 14, hall: true },
  { a: 150, y: -3.5, k: 0.96, gap: 11, from: -1, falls: -30 },
  { a: 227, y: 13, k: 0.86, gap: 40, from: 1 },
  { a: 176, y: 15, k: 1.1, gap: 46, from: 2, falls: 24 },
  { a: 268, y: -7, k: 1.05, gap: 52, from: 0, falls: 30 },
  { a: 120, y: 3, k: 0.8, gap: 38, from: 2 },
  { a: 214, y: 24, k: 1.2, gap: 96, falls: 8 },
  { a: 190, y: 5, k: 1.3, gap: 120, from: 4 },
  { a: 240, y: 9, k: 1.25, gap: 116, falls: 26 },
  { a: 158, y: 26, k: 1.2, gap: 118, falls: -10 },
  { a: 226, y: 33, k: 1.0, gap: 185 },
];
const MANY = [6, 6, 7, 8, 9, 10, 11, 12, 12];
const HALF = [19, 20, 21, 24, 27, 33, 38, 44, 52];

interface World { home: Isle; isles: (Isle & { of: Other; hw: number; hd: number })[]; ways: { a: [number, number, number]; b: [number, number, number]; stone: boolean }[]; falls: Fall[] }
let last: [string, World] | null = null;
/** Where everything floats: worked out once for each size of building. */
export function world(o: TownSize): World {
  const id = `${o.type} ${o.foot} ${o.lean}`;
  if (last?.[0] === id) return last[1];
  const [x0, z0, x1] = o.foot;
  const F = Math.max(o.foot[3], o.door.z);
  const [px0, px1] = [Math.min(x0 - 16, o.door.x - 27.5), x1 + ([16, 16, 16, 16, 20, 25, 16, 26, 16][o.type] ?? 16)];
  const pz0 = z0 - 9.5;
  const small = o.type < 4;
  const f = F + (!o.type ? 13 : small ? FRONT + 2.9 : FRONT + 3.6); // (question 5's garden reaches nearly to the walk)
  const [cx, cz] = [(px0 + px1) / 2, (pz0 + f) / 2];
  const d = o.door.x;
  const edge: [number, number][] = small
    ? [[d - 9, f + 0.9], ...((o.type ? [[d + 3.4, f + 0.6], [Math.max(d + 9, x1 + 6), f - 0.2], [x1 + 11.5, F + 10.5], [px1 - 1.4, F + 3.4], [px1 + 1, z0 + 0.5]] : [[d - 1.4, F + 9.5], [d + 3.4, F + 5.1], [d + 7.9, F + 2.5], [d + 10.4, F - 0.9], [d + 12.4, F - 5], [d + 14.4, F - 10.5]]) as [number, number][]), [o.type ? px1 + 0.4 : d + 13.4, pz0 - 2.6], [(px1 + x0) / 2, pz0 - 4.6], [px0 + 5, pz0 - 3.6], [px0 - 2.6, pz0 + 2], [px0 - 4, F + 2], ...((o.type ? [[px0 - 3.4, F + 10.6], [px0 + 3, f + 0.2]] : [[px0 - 2.4, F + 10.4]]) as [number, number][])]
    : [[d - 12, f + 1.2], [d + 14, f], [px1 - 6, f + 0.8], [px1 + 3.4, f - 5], [px1 + 4.4, (pz0 + f) / 2], [px1 + 3.4, pz0 - 1], [px1 - 8, pz0 - 5], [cx, pz0 - 6.4], [px0 + 8, pz0 - 5], [px0 - 4, pz0], [px0 - 5, (pz0 + f) / 2], [px0 - 3.6, f - 4], [px0 + 7, f + 0.6]];
  const home = isleOf(cx, cz, 0, through(cx, cz, edge), 1, small ? 1.35 : 1.15);
  const isles: World["isles"] = [];
  const high = [1, 1, 1, 1.1, 1.3, 1.6, 1.8, 2.1, 2.3][o.type];
  const far = [1, 1, 1.05, 1.15, 1.3, 1.5, 1.7, 2, 2.2][o.type];
  OTHERS.slice(0, o.lean ? Math.min(7, MANY[o.type]) : MANY[o.type]).forEach((of, i) => {
    const [hw, hd] = [HALF[o.type] * of.k, HALF[o.type] * of.k * (0.7 + 0.1 * chance(i, 2))];
    const base = squarish(hw, hd, 2.7);
    const rim = (a: number) => base(a) * (1 + 0.05 * Math.sin(a * 3 + i * 1.7) + 0.035 * Math.sin(a * 5 + i)) + 0.3 * Math.sin(a * 19 + i) + 0.2 * Math.sin(a * 31 + i);
    const t = (of.a * Math.PI) / 180;
    let r = 0;
    const clear = (x: number, z: number) => [home, ...isles].every((q, n) => {
      // (A bridge up to it needs length: nobody climbs a ladder of planks.)
      const need = n ? Math.max(11, of.from === n - 1 ? Math.abs(of.y * high - q.y) * 2.8 : 0) : Math.max(of.gap * far, of.from === -1 ? Math.abs(of.y * high) * 2.2 : 0);
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * TAU;
        if (-q.inside(x + Math.sin(a) * rim(a), z + Math.cos(a) * rim(a)) < need) return false;
      }
      return q.inside(x, z) < 0;
    });
    while (!clear(home.cx + Math.sin(t) * r, home.cz + Math.cos(t) * r) && r < 900) r += 2;
    isles.push({ ...isleOf(home.cx + Math.sin(t) * r, home.cz + Math.cos(t) * r, of.y * high, rim, i + 2, 1.5), of, hw, hd });
  });
  // The ways between them: from edge to edge, a step in from each.
  const ways: World["ways"] = [];
  const foot = (I: Isle, x: number, z: number): [number, number, number] => {
    const a = Math.atan2(x - I.cx, z - I.cz);
    const q = I.rim(a) - 0.7;
    return [I.cx + Math.sin(a) * q, I.y, I.cz + Math.cos(a) * q];
  };
  isles.forEach((I) => {
    const { from, way } = I.of;
    if (from === undefined) return;
    if (from >= 0) {
      const J = isles[from];
      ways.push({ a: foot(J, I.cx, I.cz), b: foot(I, J.cx, J.cz), stone: false });
      return;
    }
    // (From your own island a way leaves by the walk along its front, or by the back on the right.)
    const a: [number, number, number] = I.cx < home.cx ? foot(home, px0 - 30, F + (small && !o.type ? 7.5 : 12.8)) : foot(home, px1 + 14, z0 - (o.type ? 2 : 9));
    ways.push({ a, b: foot(I, a[0], a[2]), stone: way === "stone" && o.type >= 3 });
  });
  // Each stream falls on the side you see.
  const az = (o.radius > 30 ? 17 : 28) * (Math.PI / 180);
  const eye = [Math.sin(az) * o.dist, Math.cos(az) * o.dist];
  const falls: Fall[] = isles.filter((I) => I.of.falls !== undefined).map((I) => {
    const a = Math.atan2(eye[0] - I.cx, eye[1] - I.cz) + (I.of.falls! * Math.PI) / 180;
    const [q, w] = [I.rim(a) - 0.4, Math.min(5.4, I.size * 0.13)];
    return { x: I.cx + Math.sin(a) * q, y: I.y, z: I.cz + Math.cos(a) * q, dx: Math.sin(a), dz: Math.cos(a), w, h: I.deep * 1.5 + 14, from: [I.cx + Math.sin(a) * (q - I.size * 0.42), I.cz + Math.cos(a) * (q - I.size * 0.42)] as [number, number] };
  });
  last = [id, { home, isles, ways, falls }];
  return last[1];
}

/** Banks of cloud: the same ones whatever your building is, so they only drift. */
const BANKS = Array.from({ length: 150 }, (_, i) => {
  const a = i * 2.39996;
  const r = 46 + 950 * Math.sqrt((i + 0.5) / 150) ** 1.2;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r - 120, y: -30 - 34 * chance(i, 5) - r * 0.02, kind: ["banka", "bankb", "bankc"][i % 3], s: 0.9 + chance(i, 8) * 0.7 + r / 900, ry: (chance(i, 9) - 0.5) * 0.7 };
});

class Skies extends Quarter {
  protected get spec() {
    return SPEC;
  }
  protected side() {
    return 60;
  }
  protected river(wide: number): TownPlan["water"] {
    return { a: -wide, b: wide, z: 3000, w: 4, bend: 0, path: this.o.door.x };
  }
  protected base() {}
  /** No blocks and no roads: each island has its own street. */
  protected dry() {
    return false;
  }
  protected commons() {}
  protected backStreet() {}
  protected crossStreets() {}
  protected bridges() {}
  protected nearBank() {}
  protected mainRoad(_a: number, _b: number, z0: number, _z1: number, px0: number, px1: number) {
    // The walk along your island's front.
    const F = z0 - FRONT;
    const { type, door, foot } = this.o;
    const small = type < 4;
    if (!type) this.patch(px0 - 3, F + 6.5, door.x + 1.4, F + 8.5, 0.06, "gravel");
    else if (small) this.patch(px0 - 3, F + 12, door.x + 4.6, F + 14.2, 0.06, "gravel");
    else this.patch(px0 - 5, F + 10.9, px1 + 5, F + 14.9, 0.06, "square");
    this.out.front = !type ? [Math.max(px0 + 2, foot[0] - 12), door.x - 2.4, F + 7.1, F + 7.9] : small ? [Math.max(px0 + 2, foot[0] - 12), door.x + 1.4, F + 12.6, F + 13.5] : [Math.max(px0 + 2, foot[0] - 12), Math.min(px1 - 2, foot[2] + 13), F + 12.6, F + 13.5];
  }
  protected bank() {}
  /** No stepping stones and no crates where your island ends. */
  protected plot(px0: number, px1: number, pz0: number, front: number) {
    super.plot(px0, px1, pz0, front);
    const [, , x1, z1] = this.o.foot;
    if (this.o.type < 4) this.out.ground = this.out.ground.filter((g) => !(g.tone === "stone" && g.x0 > x1 + 2 && g.z0 > z1 + 1) && !(g.tone === "soil" && !this.o.type));
    if (!this.o.type) this.out.things = this.out.things.filter((g) => g.kind !== "skygrass");
  }
  /** Whoever lives on the other islands, up and down their street; and a few on the bridges. */
  protected passersBy() {
    const { isles, ways } = world(this.o);
    const { lean } = this.o;
    isles.slice(0, lean ? 3 : 7).forEach((I, i) => {
      const z = this.streets[i];
      if (z === undefined) return;
      const half = this.reach(I, z, 3.4);
      const n = lean ? 2 : 3 + (i % 2);
      for (let q = 0; q < n; q++) {
        const w = stroll(I.cx - half[0], I.cx + half[1], z - 0.6, z + 0.6, q, n, 1.1 + i * 0.05);
        this.out.walks.push({ ...w, path: w.path.map(([x, , zz]) => [x, I.y + 0.07, zz]) });
      }
    });
    ways.slice(0, lean ? 1 : 3).forEach(({ a, b, stone }, i) => {
      const over = (stone ? stoneBridge : ropeBridge)(new Sheet(), a, b, stone ? 5 : 2.2);
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const [nx, nz] = [((b[2] - a[2]) / L) * 0.45, (-(b[0] - a[0]) / L) * 0.45];
      const path = [...over.map(([x, y, z]) => [x + nx, y, z + nz]), ...over.reverse().map(([x, y, z]) => [x - nx, y, z - nz])] as [number, number, number][];
      for (let q = 0; q < 2; q++) this.out.walks.push({ path, speed: 1, start: q / 2 + i * 0.13 });
    });
  }
  /** How far a street may run each way along z before the edge is `keep` away. */
  private reach(I: Isle, z: number, keep: number): [number, number] {
    const end = (s: 1 | -1) => {
      let x = 0;
      while (x < 120 && I.inside(I.cx + s * (x + 1), z - 1.6) > keep && I.inside(I.cx + s * (x + 1), z + 1.6) > keep) x++;
      return x;
    };
    return [end(-1), end(1)];
  }
  private get streets(): number[] {
    return world(this.o).isles.map((I) => I.cz + I.hd * 0.93 - 14.6);
  }
  protected behind() {
    const o = this.o;
    const { type, lean } = o;
    const { home, isles, ways, falls } = world(o);
    cutOff(this.out, home.inside, 1.1, 6);
    this.out.road = [3000, 3007]; // (there is none)
    const [G, T, B, M] = [this.out.green, this.out.things, this.out.build, this.out.movers];
    const wayFrom = (x: number, z: number, r: number) => ways.some(({ a, b }) => {
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const L = Math.hypot(dx, dz);
      // (And a few steps on from each end, where people come off it.)
      const k = Math.min(1 + 4 / L, Math.max(-4 / L, ((x - a[0]) * dx + (z - a[2]) * dz) / (L * L)));
      return Math.hypot(x - a[0] - dx * k, z - a[2] - dz * k) < Math.min(r, 4.2);
    });
    const wet = (x: number, z: number, r: number) => falls.some((f) => {
      const [dx, dz] = [f.x - f.from![0], f.z - f.from![1]];
      const t = Math.min(1, Math.max(0, ((x - f.from![0]) * dx + (z - f.from![1]) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - f.from![0] - dx * t, z - f.from![1] - dz * t) < r + f.w * 0.5;
    });
    // A rail along your edge, except where a bridge leaves.
    const rail = (I: Isle, on: (a: number, x: number, z: number) => boolean) => {
      for (let a = 0; a < TAU; ) {
        const p = (b: number) => [I.cx + Math.sin(b) * (I.rim(b) - 1.05), I.cz + Math.cos(b) * (I.rim(b) - 1.05)];
        const [x, z] = p(a);
        let b = a;
        while (Math.hypot(p(b)[0] - x, p(b)[1] - z) < 4) b += 0.004;
        const [x2, z2] = p(b);
        const m = [(x + x2) / 2, (z + z2) / 2];
        if (b <= TAU + 0.02 && on((a + b) / 2, m[0], m[1])) this.put(T, "whiterail", m[0], m[1], { ry: Math.atan2(-(z2 - z), x2 - x), y: I.y });
        a = b;
      }
    };
    // (None at the corner nearest you: there you look straight down.)
    rail(home, (_a, x, z) => !wayFrom(x, z, 4.2) && z > o.foot[1] - 6 && !(type < 4 && x > o.door.x + (type ? 4 : -4) && z > (type ? 0 : -7)));
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + 0.1;
      const q = home.rim(a) - 2.1 - chance(i, 3) * 0.7;
      const [x, z] = [home.cx + Math.sin(a) * q, home.cz + Math.cos(a) * q];
      if (wayFrom(x, z, 4)) continue;
      if (z < o.foot[1] - 8.4) this.put(G, "skypine", x, z, { ry: i, s: 0.6 + chance(i, 6) * 0.35 });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.3 + chance(i, 71) * 0.3;
      const q = home.rim(a) - 0.3;
      const [x, z] = [home.cx + Math.sin(a) * q, home.cz + Math.cos(a) * q];
      if (!wayFrom(x, z, 3)) this.put(T, "skyroots", x, z, { y: -0.95, ry: a, s: 0.8 + 0.7 * chance(i, 72) });
    }
    // The other islands: rows of houses with a street between, trees where there is room, a lamp here and there.
    isles.forEach((I, n) => {
      const { cx, cz, y, hd } = I;
      const free = (x: number, z: number, w: number, d: number, keep: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => I.inside(x + (i * w) / 2, z + (j * d) / 2) > keep) && !wet(x, z, Math.hypot(w, d) * 0.36) && !wayFrom(x, z, Math.hypot(w, d) / 2 + 0.6);
      const street = this.streets[n];
      const rows: number[] = [street + 7.6, street - 7.8];
      for (let z = street - 7.8 - 14.6; z > cz - hd; z -= 14.6) rows.push(z);
      const lanes = [street, ...rows.slice(2).map((z) => z + 7.4)];
      for (const z of lanes) {
        const [l, r] = this.reach(I, z, 1.7);
        if (l + r < 9) continue;
        this.patch(cx - l, z - 1.9, cx + r, z + 1.9, y + 0.035, type >= 3 ? "square" : "gravel");
        for (let x = -l + 3, i = 0; x < r - 2; x += 11, i++) {
          const q = [cx + x, z + (i % 2 ? 2.4 : -2.4)] as const;
          if (!wet(q[0], q[1], 1)) this.put(T, "skylamp", q[0], q[1], { y, ry: i * 1.3 });
        }
      }
      let k = n * 4 + 1;
      rows.forEach((z, j) => {
        let x = -I.hw;
        while (x < I.hw) {
          const grown = type >= 5 && j > 0 && chance(k, n, 61) < 0.2 + type * 0.045;
          const tall = grown && chance(k, n, 62) < (type - 4) * 0.085;
          const hall = I.of.hall && type >= 3 && j === 1 && x < 3 && !B.some((b) => b.kind === "guildHall");
          const kind = hall ? "guildHall" : tall ? SPEC.towers[k % 3] : grown ? SPEC.flats[k % 2] : SPEC.town.order[k % 9];
          const [w, d] = hall ? [27, 15.5] : tall ? [14, 13.4] : grown ? [15.6, 11] : SIZE[kind];
          const s = tall ? (0.42 + type * 0.045) * (0.66 + 0.5 * chance(k, n, 69)) : hall ? 0.86 : 1;
          const at = [cx + x + (w * s) / 2, z - (hall || tall ? 1 : 0)] as const;
          if (!free(at[0], at[1], w * s, d * s, j ? 1.2 : 0.7)) {
            x += 1;
            if (chance(k, Math.round(x), 63) > 0.8) k++;
            continue;
          }
          this.put(B, kind, at[0], at[1], { y, s, tint: tall ? SPEC.glass[k % 3] : STONE[(k * 3 + n) % 5], ry: hall || tall || grown ? 0 : (chance(k, n, 64) - 0.5) * 0.1 });
          x += w * s + 0.5 + chance(k, n, 65) * 2.4;
          k++;
        }
      });
      // Trees and bushes near the edge and behind the houses.
      const want = Math.round(I.size * (lean ? 0.7 : 1.9));
      const mine: [number, number][] = [];
      for (let i = 0; i < want; i++) {
        const a = i * 2.4 + n;
        const q = I.rim(a) * (0.5 + 0.44 * chance(i, n, 66) ** 0.6);
        const [x, z] = [cx + Math.sin(a) * q, cz + Math.cos(a) * q];
        if (lanes.some((l) => Math.abs(z - l) < 3.4) || wet(x, z, 1.6) || wayFrom(x, z, 3.4) || I.inside(x, z) < 2.7 || mine.some(([p, q2]) => Math.hypot(p - x, q2 - z) < 4.3)) continue;
        if (B.some((b) => Math.abs(b.z - z) < 9 && Math.abs(b.x - x) < (SIZE[b.kind]?.[0] ?? 15) / 2 + 2.3 && Math.abs(b.z - z) < (SIZE[b.kind]?.[1] ?? 12) / 2 + 2.2)) continue;
        mine.push([x, z]);
        this.put(G, ["skypine", "skytree", "cloudbush", "skypine", "skyblossom"][(i + n) % 5], x, z, { y, ry: i, s: 0.8 + chance(i, n, 67) * 0.45 });
      }
      for (let i = 0; i < (lean ? 3 : 9); i++) {
        const a = i * 2.4 + n * 1.3;
        const q = I.rim(a);
        const [x, z] = [cx + Math.sin(a) * q, cz + Math.cos(a) * q];
        if (wayFrom(x, z, 3) || wet(x, z, 2)) continue;
        this.put(T, "skyroots", x - Math.sin(a) * 0.3, z - Math.cos(a) * 0.3, { y: y - 0.95, ry: a, s: 0.8 + 0.6 * chance(i, n, 68) });
      }
      if (n < 7 && n % 2) for (let i = 0; i < 3; i++) this.put(T, "skycrystal", cx + Math.sin(i * 2.1 + n) * I.size * 0.4, cz + Math.cos(i * 2.1 + n) * I.size * 0.4, { y: y - I.deep * 0.66, s: 0.6 + I.size / 40, ry: i });
      if (n < 5) rail(I, (_a, x, z) => z > cz - hd * 0.3 && !wayFrom(x, z, 3.6) && !wet(x, z, 2.4));
    });
    // Cloud below, all the way out; some of it drifts.
    BANKS.slice(0, lean ? 60 : 150).forEach((b, i) => {
      if (i % 9 === 4 && !lean) M.push({ kind: "drift", at: (t, m) => pose(m, b.x + 34 * Math.sin(t * 0.012 + i), b.y + 6, b.z, b.ry, 0, 0) });
      else this.put(B, b.kind, b.x, b.z, { y: b.y, s: b.s, ry: b.ry });
    });
    // Airships from one to the next, and birds that circle underneath.
    const big = home.size;
    for (let i = 0; i < (lean ? 2 : 4); i++) {
      const [ax, az, rx, rz, up] = [[-0.6, -2.4, 2.6, 0.9, 20], [-1.6, -4, 3.2, 1.2, 34], [1.6, -5, 3, 1.4, 44], [-0.4, -7.4, 5, 1.6, 58]][i].map((v, q) => (q < 4 ? v * big : v + big * 0.35));
      const way = track(Array.from({ length: 24 }, (_, q) => {
        const a = ((i % 2 ? -1 : 1) * q * TAU) / 24;
        return [home.cx + ax + Math.cos(a) * rx, up, home.cz + az + Math.sin(a) * rz] as [number, number, number];
      }));
      M.push({ kind: "airship", tint: SHIPS[i], at: (t, m) => {
        const u = t * (1.9 + i * 0.2) + (i * way.long) / 3.1;
        const [x, yy, z] = way.at(u);
        const [x2, , z2] = way.at(u + 14);
        pose(m, x, yy + Math.sin(t * 0.2 + i) * 1.2, z, Math.atan2(-(z2 - z), x2 - x), 0, Math.sin(t * 0.17 + i) * 0.02);
      } });
    }
    // Small rocks on their own beside the islands: they rise and sink by a hand's width, and turn a little.
    for (let i = 0; i < (lean ? 2 : 7); i++) {
      const [ax, az, up, s] = [[-1.5, 0.72, 0.5, 1.1], [-1.8, 0.1, -5, 1.7], [1.6, 0.8, -3, 1.3], [1.7, -0.2, 5, 0.9], [-1.5, -1.3, 7, 1.5], [1.9, -1.2, -7, 2], [-2.1, -0.7, 4, 0.8]][i];
      const [x, z] = [home.cx + ax * big, home.cz + az * big];
      if ([home, ...isles].some((I) => Math.hypot(x - I.cx, z - I.cz) < I.rim(Math.atan2(x - I.cx, z - I.cz)) + 5 * s)) continue;
      const at = new Matrix4();
      const size = new Matrix4().makeScale(s, s, s);
      M.push({ kind: "skypebble", at: (t, m) => {
        pose(at, x, up + Math.sin(t * 0.42 + i * 1.9) * 0.16, z, i * 1.3 + Math.sin(t * 0.09 + i) * 0.12, 0, Math.sin(t * 0.31 + i) * 0.018);
        m.multiplyMatrices(at, size);
      } });
    }
    for (let i = 0; i < (lean ? 1 : 3); i++) {
      const [ax, az, r, up] = [[0.7, 1.1, 0.8, -13], [-2, -0.6, 1.2, -18], [-1, -3.4, 1.6, 26]][i];
      const v = (i % 2 ? -1 : 1) * 0.06;
      M.push({ kind: "skybirds", at: (t, m) => {
        const a = t * v + i * 2;
        const [rx, rz] = [r * big, r * big * 0.6];
        pose(m, home.cx + ax * big + Math.cos(a) * rx, up + Math.sin(t * 0.3 + i) * 1.4, home.cz + az * big + Math.sin(a) * rz, Math.atan2(-Math.cos(a) * rz * v, -Math.sin(a) * rx * v), 0.12 * Math.sign(v));
      } });
    }
  }
}

export const place: Place = {
  id: "skies",
  hangs: true,
  base: "/models/places/skies",
  folk: { own: ["airpilot", "kitemaker", "windkeeper"], town: ["tee", "saree", "denim"] },
  movers: ["airship", "skybirds", "drift", "skypebble"],
  stirs: ["skygrass", "skytree", "skyblossom"],
  ground: {
    grass: [9, 0x8cc65c, 0.95],
    lawn: [9, 0x8cc65c, 0.95],
    meadow: [9, 0x96cc62, 0.95],
    gravel: [23, 0xdccdb0, 0.95],
    soil: [23, 0x8a6a4c, 0.95],
    square: [21, 0xd6cfc8, 0.85],
    paving: [7, 0xdcd5ca, 0.8],
    track: [3, 0xb08a5e, 0.85], // (planks: the bridges)
    stone: [2, 0xb8b2ba, 0.85],
    kerb: [29, 0xe4dccf, 0.75],
    field: [33, 0x8d8496, 0.95], // (the rock the islands are made of: crag.ts)
  },
  plan: Skies,
  water(_p, o) {
    const s = new Sheet();
    const { home, isles, ways } = world(o);
    crag(s, home, o.lean ? 0.7 : 1);
    isles.forEach((I, i) => crag(s, I, o.lean || i > 6 ? 0.55 : 0.8));
    for (const { a, b, stone } of ways) (stone ? stoneBridge : ropeBridge)(s, a, b, stone ? 5 : 2.2);
    return { banks: s.build() as BufferGeometry, water: noWater(), level: -900 };
  },
  falls: (_p, o) => fallsOf(world(o).falls),
  land: () => null,
  far() {},
  farHaze: 0.5,
  sky: { day: [0x1668dc, 0x4aa6f4, 0xb4defa], dusk: [0x3f3a9c, 0xf0809a, 0xffc88a], dawn: [0x7a9ae8, 0xf8b8c8, 0xffe6b8], ground: 0xa8c4dc, clouds: 4, lift: 0.3, haze: 0.6, below: true },
  glows: ["skylamp"],
  plot: { earth: [0x7a5439, 0x958b9c], path: "gravel" },
  globe: { land: 0x9ccc80 },
};
