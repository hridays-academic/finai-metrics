// Phase 27: everything around your building. A village at first: a road, a
// few houses with gardens, small shops, fields, a stream, a windmill. It
// fills in as the company grows, until it's a city to the horizon.
//
// The land is a grid of blocks around your plot: columns run left to right
// (0 is yours), rows run away from the road. How far a block is from yours,
// and how far the company has come, decide what stands on it. The same
// building always gets the same town.
import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, Mesh } from "three";
import { Kit, MATS, S, piece, type Tap } from "./kit";
import { PAT, loose } from "./mesher";
import { farLand } from "./sky";
import { bench, bush, carInto, CAR_COLOURS, tree, type P3, type TreeKind, type Walker } from "./props";
import * as T from "./street";

export interface TownTree {
  x: number;
  z: number;
  s: number;
}
export interface TownSize {
  type: number; // 0 (shed) to 8 (the skyline)
  foot: [number, number, number, number];
  door: Vector3;
  radius: number;
  height: number;
  dist: number; // how far back the camera stands
  lean: boolean; // slow machines: fewer, simpler things
}

const KINDS: TreeKind[] = ["round", "birch", "pine", "blossom", "tall"];
const ROAD = 7;
const LANE = 5;
const BLOCK_W = 36;
const BLOCK_D = 27;
/** How many blocks out the built-up part reaches, for each building. */
const REACH = [1.25, 1.35, 1.6, 2.1, 2.8, 4.2, 5.2, 7.5, 30];
/** How many blocks out the tall offices reach. */
const TALL = [0, 0, 0, 0, 0, 1.7, 2.4, 5.2, 11];

const chance = (i: number, j: number, n = 0) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Mover {
  mesh: InstancedMesh;
  i: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  from: number;
  span: number;
}

export class Town {
  readonly root = new Group();
  taps: Tap[] = [];
  trees: TownTree[] = [];
  lamps: Vector3[] = [];
  walkers: Walker[] = [];
  private near = new Kit(501);
  private far = new Kit(733);
  private movers: Mover[] = [];
  private spin: { o: Group; k: number }[] = [];
  private train: { o: Group; from: number; span: number; y: number; z: number } | null = null;
  private aside: Group[] = [];
  private lean = false;
  /** Stands where the third question's upgrade goes, until it comes. */
  spare: Group | null = null;
  private lod = 0; // how far out the block being drawn is
  private cam = new Vector3();
  private m4 = new Matrix4();
  private q = new Quaternion();
  private v = new Vector3();
  private one = new Vector3(1, 1, 1);

  static build(o: TownSize): Town {
    const g = Town.plan(o);
    for (;;) {
      const r = g.next();
      if (r.done) return r.value;
    }
  }

  /** The same, in small steps, so the next town can be made while you think. */
  static *plan(o: TownSize): Generator<void, Town> {
    const t = new Town();
    yield* t.lay(o);
    return t;
  }

  // ---------- The plan ----------

  private *lay(o: TownSize): Generator<void, void> {
    const { type, foot, door, radius: R, dist } = o;
    const k = this.near;
    const f = this.far;
    this.lean = o.lean;
    const [x0, z0, x1, z1] = foot;
    const F = Math.max(z1, door.z);
    const city = type >= 5;
    const town = type >= 3;
    const az = (R > 30 ? 17 : 28) * (Math.PI / 180);
    this.cam.set(Math.sin(az) * dist, 0, Math.cos(az) * dist);

    // Your plot, and the streets around it.
    const px0 = x0 - 13;
    const px1 = x1 + 14;
    const pz0 = z0 - 7;
    const m0 = F + (R > 30 ? 15 : 10.5); // the main road's near kerb
    const m1 = m0 + ROAD;
    const colX = (i: number) => (i > 0 ? px1 + LANE + 2 + (i - 1) * (BLOCK_W + ROAD) : px0 - LANE - 2 - BLOCK_W + (i + 1) * (BLOCK_W + ROAD));
    const rowZ = (j: number) => pz0 - LANE - 2 - (j - 1) * (BLOCK_D + LANE); // the front edge of a block behind

    // Everything lies on this.
    f.m.use(type >= 7 ? { ...S.grass, c: 0x86a878 } : S.grass).ground(-1100, -1100, 1100, 620, 0);
    farLand(f);

    const wide = Math.min(560, Math.max(190, dist * 1.7));
    this.mainRoad(-wide, wide, m0, m1, door.x, type, px0, px1);
    this.plot(o, px0, px1, pz0, m0 - 2.6);
    this.water(-wide, wide, m1 + (city ? 15 : 10), city ? 34 : town ? 12 : 8, door.x, type, colX);

    yield;

    // The blocks.
    const nx = Math.ceil((wide * (type < 5 ? 0.92 : 1)) / (BLOCK_W + ROAD));
    const nz = Math.min(o.lean ? 9 : 13, Math.ceil((dist * 0.9 + 170) / (BLOCK_D + LANE)));
    let turn = 0;
    for (let j = 0; j <= nz; j++) {
      // The street in front of each row, and the lanes between blocks.
      const street = j > 0 ? rowZ(j) : 0;
      const paved = j <= Math.max(1, REACH[type]);
      yield;
      if (j > 0 && paved) this.backStreet(j === 1 ? k : f, [px0, px1], -Math.min(wide, (REACH[type] + 0.6) * (BLOCK_W + ROAD) + px1), Math.min(wide, (REACH[type] + 0.6) * (BLOCK_W + ROAD) + px1), street, type);
      for (let i = -nx; i <= nx; i++) {
        if (i === 0 && j === 0) continue;
        const w = i === 0 ? px1 - px0 : BLOCK_W;
        const left = i === 0 ? px0 : colX(i);
        const front = j === 0 ? m0 - 3 : street;
        const deep = j === 0 ? m0 - 3 - pz0 : BLOCK_D;
        // Beside a deep plot (the estate) there is room for several blocks.
        const parts = j === 0 ? Math.max(1, Math.round(deep / 36)) : 1;
        const d = (deep - (parts - 1) * LANE) / parts;
        for (let s = 0; s < parts; s++) {
          const jj = j + s * 0.55;
          const away = Math.hypot(Math.abs(i) * 0.94, jj * 0.94);
          const z = front - s * (d + LANE);
          // Only what the camera can see: a wedge that opens with distance.
          if (!this.inView(left + w / 2, z - d / 2, az, dist)) continue;
          const kit = away < 2.2 ? k : f;
          kit.layer(j === 0 && i < 0 ? "aside" : "a");
          kit.push(left, 0, z);
          this.lod = away * (o.lean ? 1.6 : 1);
          this.block(kit, i, jj, w, d, away, o, left, z);
          kit.pop();
          kit.layer("a");
          if (s && paved) T.patch(kit, left - 2, z + 0.5, left + w + 2, z + LANE - 0.5, S.asphalt, 0.045);
        }
        if (turn++ % 4 === 3) yield;
      }
    }
    T.patch(f, -wide, pz0, px0 - LANE - 2, m0 - 2.6, city ? S.paving : { ...S.grass, c: 0x82ba5c }, 0.015);
    this.lod = 0;
    this.crossStreets(f, nx, colX, rowZ, m0, type, px0, px1);
    if (type >= 4) this.rails(f, rowZ(3) - BLOCK_D - 2.5, wide, type);
    if (type < 5) this.mill(o, az);

    yield;

    // Into the scene. Only what's near throws a shadow.
    const near = k.finish({ town: true });
    yield;
    const away = f.finish({ town: true, shadow: false });
    for (const part of [near, away]) {
      const g = part.sections.get("aside");
      if (g) this.aside.push(g);
    }
    this.spare = near.sections.get("spare") ?? null;
    this.root.add(near.group, away.group);
    this.lamps.push(...k.lamps, ...f.lamps);
    yield;
    this.traffic(-wide * 0.9, wide * 0.9, m0, type, o.lean);
    this.passersBy(px0, px1, m0, type, o.lean);
  }

  private inView(x: number, z: number, az: number, dist: number) {
    // Depth and side as the camera sees them.
    const dx = x - this.cam.x;
    const dz = z - this.cam.z;
    const depth = -(dx * Math.sin(az) + dz * Math.cos(az));
    const side = dx * Math.cos(az) - dz * Math.sin(az);
    return depth > dist * 0.25 && Math.abs(side) < depth * 0.72 + 46 && depth < Math.max(420, dist * 2.9);
  }
  /** Tall things stay out of the space between you and your building. */
  private clear(x: number, z: number, o: TownSize) {
    if (z < o.foot[1]) return true;
    const d = Math.hypot(this.cam.x, this.cam.z);
    const ux = this.cam.x / d;
    const uz = this.cam.z / d;
    const along = x * ux + z * uz;
    const side = Math.abs(x * uz - z * ux);
    return along < d * 0.45 && side > o.radius * (z > o.foot[3] ? 1.15 : 1);
  }

  // ---------- Roads ----------

  private mainRoad(a: number, b: number, z0: number, z1: number, path: number, type: number, px0: number, px1: number) {
    const k = this.near;
    T.patch(k, a, z0 - 2.6, b, z0, S.paving, 0.06);
    T.patch(k, a, z1, b, z1 + 2.6, S.paving, 0.06);
    T.patch(k, a, z0, b, z1, S.asphalt, 0.04);
    k.box(a, 0, z0 - 0.3, b - a, 0.17, 0.32, S.kerb, { bev: 0 });
    k.box(a, 0, z1, b - a, 0.17, 0.32, S.kerb, { bev: 0 });
    const mid = (z0 + z1) / 2;
    for (let x = a; x < b; x += 5) if (Math.abs(x + 1.2 - path) > 4) T.patch(k, x, mid - 0.09, x + 2.4, mid + 0.09, S.line, 0.07);
    // The crossing at your path.
    for (let i = 0; i < 6; i++) T.patch(k, path - 2.4, z0 + 0.55 + i * 1.04, path + 2.4, z0 + 1.1 + i * 1.04, S.line, 0.07);
    // Lights once it's a town; telephone poles before that.
    const step = type >= 3 ? 19 : 21;
    if (type >= 2) {
      for (let x = px1 + LANE + 3.4; x < Math.min(b, 230); x += step) this.lamp(T.roadLight(k, x, z0 - 1.6, 1), x < px1 + 90);
      for (let x = px0 - LANE - 3.4; x > Math.max(a, -230); x -= step) this.lamp(T.roadLight(k, x, z0 - 1.6, 1), x > px0 - 90);
    }
  }
  private lamp(p: P3, near: boolean) {
    if (near) this.lamps.push(new Vector3(...p));
  }

  /** The streets that run away from the main road, between the columns of blocks. */
  private crossStreets(k: Kit, nx: number, colX: (i: number) => number, rowZ: (j: number) => number, m0: number, type: number, px0: number, px1: number) {
    const reach = REACH[type];
    const back = rowZ(Math.min(13, Math.ceil(reach) + 1)) + LANE;
    const tone = type >= 2 ? S.asphalt : { ...S.gravel, c: 0xd2bd94 };
    const one = (a: number, b: number) => {
      T.patch(k, a + 0.8, back, b - 0.8, m0 - 2.6, tone, 0.028);
      if (type < 2) return;
      T.patch(k, a, back, a + 0.8, m0 - 2.6, S.paving, 0.04);
      T.patch(k, b - 0.8, back, b, m0 - 2.6, S.paving, 0.04);
      const mid = (a + b) / 2;
      for (let z = m0 - 6; z > back; z -= 6) T.patch(k, mid - 0.08, z - 2.4, mid + 0.08, z, S.line, 0.038);
    };
    one(px1, px1 + LANE + 2);
    one(px0 - LANE - 2, px0);
    for (let i = 1; i < Math.min(nx, reach); i++) {
      one(colX(i) + BLOCK_W, colX(i) + BLOCK_W + ROAD);
      one(colX(-i) - ROAD, colX(-i));
    }
  }

  private backStreet(k: Kit, own: [number, number], a: number, b: number, z: number, type: number) {
    const tone = type >= 2 ? S.asphalt : { ...S.gravel, c: 0xd2bd94 };
    T.patch(k, a, z + 0.6, b, z + LANE + 0.8, tone, 0.045);
    if (type >= 2) {
      T.patch(k, a, z - 0.6, b, z + 0.6, S.paving, 0.05);
      for (let x = a; x < b; x += 6) T.patch(k, x, z + 3.1, x + 2.4, z + 3.24, S.line, 0.06);
    }
    if (type < 4 && k === this.near) {
      // Telephone poles along the lane behind you.
      const at: [number, number][] = [];
      const [p0, p1] = own;
      for (const x of [p0 - 52, p0 - 30, p0 - LANE - 3, p0 + 1.4, (p0 + p1) / 2 + 5, p1 - 1.4, p1 + LANE + 3, p1 + 30, p1 + 52]) at.push([x, z + LANE + 1.3]);
      for (const [x, q] of at) T.phonePole(k, x, q, 8.4);
      if (!this.lean) T.wires(k, at, 8.4);
    }
    // Parked cars.
    if (type >= 3)
      for (let x = a + 8, i = 0; x < b; x += 11 + chance(i, 3) * 16, i++) {
        k.push(x, 0, z + 1.7);
        carInto(k, CAR_COLOURS[i % CAR_COLOURS.length], true);
        k.pop();
      }
  }

  // ---------- Your plot ----------

  /** A yard on one side, a paved corner on the other, a hedge and trees round the back: never a bare lawn. */
  private plot(o: TownSize, px0: number, px1: number, pz0: number, front: number) {
    const k = this.near;
    const { foot, door, type, radius } = o;
    const [x0, z0, x1, z1] = foot;
    const grand = type === 6 || type === 8;
    const pathW = type === 0 ? 1.4 : type < 4 ? 1.9 : 3;
    if (type >= 4 && !grand) {
      T.patch(k, px0, pz0, px1, front, S.paving, 0.022);
      // Lawns set into the paving, with low hedges.
      const lawn = (a: number, b: number, c: number, d: number) => {
        if (b - a < 3 || d - c < 2) return;
        T.patch(k, a, c, b, d, { ...S.grass, c: 0x86bd62 }, 0.04);
        k.box(a - 0.2, 0, d, b - a + 0.4, 0.55, 0.5, S.hedge, { bev: 0.12 });
      };
      lawn(x1 + 2, px1 - 1.5, z1 + 0.5, front - 1.6);
      lawn(px0 + 1.5, door.x - 12, z1 + 5, front - 1.6);
    } else if (!grand) {
      // Real studs on the lawn round your building, in step with the painted ones further out.
      const clear: [number, number, number, number][] = [[px0 + 0.3, z0 - 3.2, x0 - 0.6, z1 + 0.7], [x1 + 0.8, z0 + 0.3, px1 - 0.6, z1], [x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4], [door.x - pathW - 0.4, door.z - 0.6, door.x + pathW + 0.4, front], [px0, front - 1.8, px1, front]];
      for (let x = Math.ceil(px0); x < px1 - 1; x++)
        for (let z = Math.ceil(pz0); z < front - 0.5; z++) if (!clear.some((c) => x + 1 > c[0] && x < c[2] && z + 1 > c[1] && z < c[3])) k.studAt(x + 0.5, 0.02, z + 0.5, { ...S.grass, c: 0x84bc62 });
      T.patch(k, px0 + 0.5, z0 - 3, x0 - 0.8, z1 + 0.5, S.gravel, 0.022);
      T.patch(k, x1 + 1, z0 + 0.5, px1 - 0.8, z1 - 0.2, type < 2 ? { ...S.soil, p: PAT.field, c: 0x8a6a4a } : S.paving, 0.022);
      if (type < 2) {
        // A kitchen garden in rows.
        const w = px1 - 2 - (x1 + 2);
        for (let i = 0; i < Math.floor(w / 1.5); i++)
          for (let z = z0 + 1.2; z < z1 - 1; z += 1.05) k.ball(x1 + 2.2 + i * 1.5, 0.22, z, 0.42, [S.leafHi, S.leafLime, S.leaf][i % 3], 0.8);
      }
    }
    if (!grand) {
      T.patch(k, door.x - pathW, door.z - 0.4, door.x + pathW, front + 0.1, type >= 4 ? S.stone : S.gravel, 0.05);
      // Flower beds either side of the path, along the front.
      for (const s of [-1, 1]) {
        const a = s < 0 ? Math.max(px0 + 2, door.x - pathW - 9) : door.x + pathW + 1.2;
        const w = Math.min(7.5, s < 0 ? door.x - pathW - 1.2 - a : px1 - a - 2);
        if (w > 2) {
          k.box(a, 0, front - 1.5, w, 0.28, 1.1, S.soil, { bev: 0.08 });
          k.flowers(a + 0.3, 0.26, front - 1.25, w - 0.6, 0.6, Math.round(w * (o.lean ? 1.4 : 2.6)));
        }
      }
    }
    if (type < 4) {
      // The front right: a hand pump on its stone slab, shrubs, stepping stones.
      const wx = px1 - 5;
      const wz = z1 + 2.6;
      k.box(wx - 1.5, 0, wz - 1.3, 3, 0.22, 2.6, S.stone);
      k.cyl(wx, 0.2, wz, 0.26, 2.1, S.blueDark, { seg: 10 });
      k.ball(wx, 2.35, wz, 0.34, S.blueDark);
      k.rod([wx, 1.6, wz], [wx - 0.8, 1.35, wz + 0.3], 0.13, S.blueDark, 7);
      k.rod([wx, 2.3, wz], [wx + 1.2, 1.2, wz + 0.1], 0.07, S.iron, 6);
      k.cyl(wx - 0.85, 0.2, wz + 0.3, 0.34, 0.6, S.steel, { seg: 12, top: 0.44 });
      for (let i = 0; i < 4; i++) k.m.use(S.stone).cyl(x1 + 3.4 + i * 2.1, 0.01, z1 + 2.2 + (i % 2) * 0.5, 0.72, 0.1, 9);
      for (const [x, z, q] of [[px1 - 2.2, front - 3, 1], [x1 + 2.6, front - 3.2, 0.8], [px0 + 2.4, front - 3.4, 1], [px0 + 5.2, z1 + 1.6, 0.8]] as const) bush(k, x, z, q, q < 1 ? S.leafHi : S.leaf);
    }
    if (!grand && type >= 2) {
      // Tables under parasols, until an upgrade needs the space.
      k.layer("spare");
      const cx = x1 + 7.5;
      const cz = Math.min(z0 + 6, -2);
      for (const [dx, dz, c] of [[-2.6, -1.6, 0xd8432f], [2.4, 0.6, 0xf0a52e], [-1.6, 3.4, 0x2f9a78]] as const) {
        const x = cx + dx;
        const z = cz + dz;
        k.cyl(x, 0, z, 0.5, 0.1, S.iron, { seg: 10 });
        k.cyl(x, 0.1, z, 0.07, 3.3, S.white, { seg: 6 });
        k.cyl(x, 1.25, z, 0.95, 0.1, S.white, { seg: 16 });
        k.m.use({ c, r: 0.7 }).cyl(x, 2.9, z, 1.9, 0.8, 8, 0.08);
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + dx;
          const sx = x + Math.cos(a) * 1.5;
          const sz = z + Math.sin(a) * 1.5;
          k.cyl(sx, 0, sz, 0.05, 0.75, S.iron, { seg: 5 });
          k.cyl(sx, 0.75, sz, 0.36, 0.1, S.woodHi, { seg: 10 });
        }
        k.pad(x - 0.6, z - 0.6, x + 0.6, z + 0.6, { spread: 1.1, k: 0.4 });
      }
      k.layer("a");
    }
    // The boundary: a hedge down each side and along the back, and trees behind it.
    const h = type < 2 ? 1 : 1.4;
    if (!grand) {
      T.hedgeRow(k, px0, pz0, 0.9, z1 - pz0 - 2, h);
      T.hedgeRow(k, px1 - 0.9, pz0, 0.9, z1 - pz0 - 2, h);
      if (type < 2) T.fence(k, px0 + 1, px1 - 1, pz0 + 0.6);
      else T.hedgeRow(k, px0 + 0.9, pz0, px1 - px0 - 1.8, 0.9, h);
    } else {
      T.patch(k, px0, pz0, px1, front, { ...S.grass, c: 0x82b860 }, 0.015);
      T.patch(k, px0 + 1.4, z1 + 0.6, px1 - 1.4, front, S.paving, 0.035);
      T.hedgeRow(k, px0, pz0, 1.4, front - pz0 - 1, 2.2);
      T.hedgeRow(k, px1 - 1.4, pz0, 1.4, front - pz0 - 1, 2.2);
      if (type === 8) {
        // Round the tower's foot: a paved square, a tennis court and trees.
        T.patch(k, -24, pz0 + 6, 24, -22, S.paving, 0.03);
        const cx = 32;
        const cz = -40;
        T.patch(k, cx - 7, cz - 13, cx + 7, cz + 13, { c: 0x2f7fb0, r: 0.8 }, 0.04);
        for (const q of [-5.4, 5.2]) T.patch(k, cx + q, cz - 11, cx + q + 0.25, cz + 11, S.line, 0.06);
        for (const q of [-11, -5.5, 5.3, 10.8]) T.patch(k, cx - 5.4, cz + q, cx + 5.4, cz + q + 0.25, S.line, 0.06);
        k.box(cx - 6, 0, cz - 0.06, 12, 1.2, 0.1, S.white, { bev: 0 });
        for (let i = 0; i < 7; i++) for (const s of [-1, 1]) this.plant(k, s * (s > 0 ? 44 : 34 + (i % 2) * 8), pz0 + 12 + i * 8, 1 + (i % 3) * 0.15, KINDS[(i + 1) % 5]);
      }
      // An avenue down each side of the estate: gravel, clipped trees, low hedges.
      for (const a of [px0 + 3, px1 - 11]) {
        T.patch(k, a + 2.4, a > 0 ? 9 : pz0 + 8, a + 5.6, front - 1.5, S.gravel, 0.03);
        for (let z = a > 0 ? 14 : pz0 + 12, i = 0; z < z1 - 5; z += 8.5, i++) {
          for (const q of [a + 0.6, a + 7.4]) {
            if (i % 2) k.topiary(q, z, 1.15);
            else {
              k.box(q - 1.2, 0, z - 1.2, 2.4, 1.2, 2.4, S.hedge, { bev: 0.16 });
              k.cyl(q, 1.1, z, 0.75, 3.4, S.leafDark, { seg: 10, top: 0.12 });
            }
          }
        }
      }
    }
    const n = grand ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const x = px0 + 2.5 + ((i + 0.5) * (px1 - px0 - 5)) / n + (chance(i, type) - 0.5) * 3;
      this.plant(k, x, pz0 + 3 + chance(i, 7) * 1.4, (0.85 + chance(i, 2) * 0.35) * (radius > 30 ? 1.3 : 1), KINDS[(i * 2 + type) % 5], true);
    }
    for (const [x, z] of [[px0 + 3, z0 + 0.5], [px1 - 2.6, z0 - 1.5]] as const) this.plant(k, x, z, grand ? 1.3 : 0.95, KINDS[(type + (x > 0 ? 1 : 0)) % 5], true);
  }

  /** A tree you can tap, if it's near. */
  private plant(k: Kit, x: number, z: number, s: number, kind: TreeKind, near = false) {
    if (near) {
      tree(k, x, z, s, kind, true);
      const p = k.m.world(x, 0, z);
      this.trees.push({ x: p.x, z: p.z, s });
    } else if (k === this.far && this.lod > 3.4) T.dotTree(k, x, z, s, kind);
    else T.smallTree(k, x, z, s, kind);
  }

  // ---------- Water ----------

  /** A stream at first, a river with boats and tall bridges later, on the far side of the road. */
  private water(a: number, b: number, z: number, w: number, path: number, type: number, colX: (i: number) => number) {
    const k = this.near;
    const m1 = z - (type >= 5 ? 15 : 10) + 2.6;
    // The green between the road and the water: a walk, low hedges, flowers, seats.
    T.patch(k, a, z - 3.4, b, z - 1.4, type >= 5 ? S.paving : S.gravel, 0.05);
    for (let x = Math.max(a, -170), i = 0; x < Math.min(b, 170); x += 15, i++) {
      if (Math.abs(x + 4 - path) < 7) continue;
      k.box(x, 0, m1 + 1, 7.5, 0.7, 0.8, S.hedge, { bev: 0.14 });
      if (i % 2) bench(k, x + 11, m1 + 2.2, Math.PI);
      else {
        k.box(x + 9, 0, m1 + 1, 4, 0.25, 1.5, S.soil, { bev: 0.06 });
        k.flowers(x + 9.2, 0.2, m1 + 1.2, 3.6, 1.1, 9);
      }
    }
    // A bending ribbon of water with stone or grass banks.
    const n = 40;
    const bend = type >= 5 ? 2 : 3.2;
    const mid = (x: number) => z + w / 2 + Math.sin(x * 0.035 + 1) * bend * (Math.abs(x - path) < 10 ? 0.2 : 1);
    const strip = (half: number, y: number, tone: typeof S.water | typeof S.stone | typeof S.gravel) => {
      k.m.use(tone);
      for (let i = 0; i < n; i++) {
        const xa = a + ((b - a) * i) / n;
        const xb = a + ((b - a) * (i + 1)) / n;
        k.m.quad([xa, y, mid(xa) + half], [xb, y, mid(xb) + half], [xb, y, mid(xb) - half], [xa, y, mid(xa) - half]);
      }
    };
    strip(w / 2 + (type >= 5 ? 1.1 : 0.7), 0.055, type >= 5 ? S.stone : { ...S.gravel, c: 0xcdb98c });
    strip(w / 2, 0.08, S.water);
    // Beyond it: meadow or a tree-lined bank.
    for (let x = Math.max(a, -200), i = 0; x < Math.min(b, 200); x += type >= 5 ? 13 : 17, i++) {
      const q = z + w + 5 + chance(i, 1) * 5;
      if (Math.hypot(x - this.cam.x, q - this.cam.z) > this.cam.length() * 0.7 && this.cam.length() > 120) this.plant(k, x, q, 0.8 + chance(i, 4) * 0.4, KINDS[i % 5]);
    }
    this.nearBank(z + w + (type >= 5 ? 2.4 : 2), path, type);
    if (type < 5) {
      T.stoneBridge(k, path, z - 1.6, z + w + 1.6, 4.4, type >= 3 ? 1.8 : 1.4);
      T.patch(k, path - 1.6, m1 - 0.1, path + 1.6, z - 1.4, S.gravel, 0.045);
      T.patch(k, path - 1.6, z + w + 1.4, path + 1.6, z + w + 60, S.gravel, 0.045);
    } else {
      T.cableBridge(k, colX(-1) + BLOCK_W + (LANE + 2) / 2, z, z + w, 9, 24);
      T.cableBridge(k, colX(-4) - ROAD / 2 - 8, z, z + w, 9, 24);
      for (let i = 0; i < 4; i++) T.boat(k, path - 64 + i * 41, z + w * (0.35 + (i % 2) * 0.3), [0xd8432f, 0x2f6fe0, 0xf0a52e, 0x2f9a78][i], i % 2 ? 0.12 : Math.PI - 0.1);
      k.box(a, 0.05, z - 1.5, b - a, 0.9, 0.35, S.stone, { bev: 0 });
    }
  }

  /** The bank closest to you: low crops and wild flowers, or a riverside garden. Nothing tall, so it never blocks the view. */
  private nearBank(z: number, path: number, type: number) {
    const k = this.near;
    const crops = [0x9cc254, 0xd9bf62, 0x6fae4c, 0xe6d27a, 0x8fbe62];
    const city = type >= 5;
    const w = city ? 26 : 15;
    const d = city ? 20 : 12;
    for (let j = 0; j < (this.lean ? 3 : 5); j++)
      for (let i = -6; i <= 5; i++) {
        const x = path + 2.4 + i * w + (i < 0 ? -2.8 : 0);
        const q = z + j * (d + 2.2);
        const v = Math.floor(chance(i, j, 21) * 5);
        const side = Math.abs(x + w / 2 - path) / (30 + j * 14 + (city ? 90 : 0));
        if (side > 1.6) continue;
        if (!city) {
          T.patch(k, x, q + 1, x + w - 1.4, q + d, v === 4 ? { ...S.grass, c: 0x86bb5c } : { c: crops[v], r: 0.9, p: PAT.field }, 0.03);
          T.hedgeRow(k, x, q + d + 0.4, w - 1.4, 0.8, 0.8);
          if (v === 4 || j === 0) k.flowers(x + 0.6, 0.02, q + 1.4, w - 3, v === 4 ? d - 3 : 1.4, this.lean ? 8 : v === 4 ? 34 : 16);
          if (v === 1) for (let h = 0; h < 3; h++) k.m.use({ c: 0xe2c25a, r: 0.9 }).push(x + 3 + h * 4, 0.8, q + 5 + (h % 2) * 2.6, 0.4).tilt(Math.PI / 2).cyl(0, -0.7, 0, 0.85, 1.4, 12).pop();
          if (v === 2) for (let h = 0; h < 5; h++) for (let r = 0; r < 4; r++) k.ball(x + 1.8 + h * 2.6, 0.3, q + 2.4 + r * 2.4, 0.62, h % 2 ? S.leafHi : S.leaf, 0.75);
        } else {
          T.patch(k, x - 1.4, q - 1.2, x + w - 1.4, q + d + 1, S.paving, 0.02);
          T.patch(k, x, q + 0.6, x + w - 2.8, q + d - 1, { ...S.grass, c: [0x82b860, 0x8cc065, 0x7bb25a][v % 3] }, 0.04);
          const cx = x + w / 2 - 1.4;
          const cz = q + d / 2;
          if (v === 0) {
            // A court with its lines.
            T.patch(k, cx - 8, cz - 5, cx + 8, cz + 5, { c: 0x3f86b8, r: 0.8 }, 0.06);
            for (const [a, b, c2, e] of [[-7.4, -4.4, 7.4, -4.2], [-7.4, 4.2, 7.4, 4.4], [-7.4, -4.4, -7.2, 4.4], [7.2, -4.4, 7.4, 4.4], [-0.1, -4.4, 0.1, 4.4]]) T.patch(k, cx + a, cz + b, cx + c2, cz + e, S.line, 0.08);
            k.box(cx - 0.05, 0, cz - 4.8, 0.1, 1.1, 9.6, S.white, { bev: 0 });
          } else {
            k.m.use(S.gravel).cyl(cx, 0.03, cz, 5, 0.05, 24);
            k.m.use(S.soil).cyl(cx, 0.03, cz, 3.1, 0.35, 22);
            k.flowers(cx - 2, 0.35, cz - 2, 4, 4, this.lean ? 7 : 16);
            for (const s of [-1, 1]) {
              k.box(cx + s * 8.6 - 1.8, 0, cz - 6, 3.6, 0.8, 1, S.hedge, { bev: 0.14 });
              k.box(cx + s * 8.6 - 1.8, 0, cz + 5, 3.6, 0.8, 1, S.hedge, { bev: 0.14 });
            }
            bench(k, cx, cz - 6.6, 0);
          }
          const far = Math.hypot(x - this.cam.x, q - this.cam.z);
          if (type >= 7 && far > this.cam.length() * 0.55) for (const [a, b] of [[1.4, 2.4], [w - 4.4, 2.4], [1.4, d - 3], [w - 4.4, d - 3]]) T.smallTree(k, x + a, q + b, 0.62, KINDS[(v + i + 9) % 5]);
        }
      }
  }

  // ---------- Blocks ----------

  private block(k: Kit, i: number, j: number, w: number, d: number, away: number, o: TownSize, left: number, front: number) {
    const { type } = o;
    const r = chance(i, j);
    const v = Math.floor(chance(i, j, 5) * 97);
    const near = away < 2.4 && !o.lean ? true : away < 1.6;
    if (away > REACH[type] + (r - 0.5) * 0.7) return this.country(k, w, d, r, v, o, left, front);
    // Places that stay put as everything around them changes.
    if (i === -1 && j === 0) return this.park(k, w, d, o, left, front);
    if (i === -1 && j === 1) return type >= 3 ? this.market(k, w, d, type) : this.pond(k, w, d, v);
    if (away < TALL[type]) return this.towers(k, i, j, w, d, away, o, v);
    if (i === 1 && j === 0) return this.shops(k, w, d, type, v, near);
    if (type >= 5 || (type >= 3 && r > 0.45)) return this.flatsRow(k, w, d, away < 1.7 ? Math.max(2, Math.floor((o.height * 0.42) / 3.3)) : 12, type, v, near);
    if (type >= 2 && r > 0.62) return this.shops(k, w, d, type, v, near);
    if (r < 0.12) return this.park(k, w, d, o, left, front);
    // Houses in gardens.
    const n = Math.max(2, Math.round(w / 13));
    for (let q = 0; q < n; q++) {
      k.push((q * w) / n, 0, 0);
      T.homeAndGarden(k, w / n, Math.min(d, 17), v + q * 3 + (j + 4), near);
      k.pop();
    }
    if (d > 20) {
      T.patch(k, 0, -d, w, -17, { ...S.grass, c: 0x7fb45c }, 0.03);
      for (let q = 0; q < 4; q++) this.plant(k, 3 + ((q + r) * (w - 5)) / 4, -d + 4, 0.8 + chance(q, v) * 0.35, KINDS[(q + v) % 5], away < 1.6);
    }
  }

  /** Fields, orchards, barns and far rooftops: the land outside town. */
  private country(k: Kit, w: number, d: number, r: number, v: number, o: TownSize, left: number, front: number) {
    const crops = [0xd9bf62, 0x9cc254, 0xb98d52, 0xe6d27a, 0x6fae4c, 0xc7cf66];
    const tall = (x: number, z: number) => this.clear(left + x, front + z, o);
    if (r < 0.62) {
      // Two or three fields side by side, with hedges between.
      const n = 1 + (v % 3);
      for (let q = 0; q < n; q++) T.patch(k, (q * w) / n + 0.4, -d + 0.4, ((q + 1) * w) / n - 0.4, -0.4, { c: crops[(v + q * 2) % crops.length], r: 0.9, p: PAT.field }, 0.03);
      if (v % 4 === 0) for (let q = 0; q < 6; q++) k.m.use({ c: 0xe2c25a, r: 0.9 }).push(3 + ((q * 7.3) % (w - 5)), 0.9, -4 - ((q * 9.1) % (d - 8)), 0.4).tilt(Math.PI / 2).cyl(0, -0.8, 0, 0.95, 1.6, 10).pop();
      T.hedgeRow(k, 0, -0.6, w, 0.7, 1);
      T.hedgeRow(k, 0, -d, 0.7, d, 1);
      if (tall(w * 0.8, -d * 0.9)) this.plant(k, w * 0.8, -d * 0.9, 1, KINDS[v % 5]);
      if (v % 3 === 0 && tall(3, -d + 3)) this.plant(k, 3, -d + 3, 1.1, "round");
    } else if (r < 0.76) {
      // An orchard.
      T.patch(k, 0, -d, w, 0, { ...S.grass, c: 0x86ba5e }, 0.03);
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if (tall(3 + (a * (w - 6)) / 4, -4 - (b * (d - 8)) / 2)) T.smallTree(k, 3 + (a * (w - 6)) / 4, -4 - (b * (d - 8)) / 2, 0.66, v % 2 ? "blossom" : "round");
    } else if (r < 0.9) {
      // A farm: a barn, a house, a yard.
      T.patch(k, 0, -d, w, 0, { ...S.grass, c: 0x8fbe62 }, 0.03);
      T.patch(k, 5, -13, 29, -3, S.gravel, 0.05);
      if (tall(12, -14)) {
        k.box(6, 0, -20, 11, 5.4, 8, { c: 0xb5432e, r: 0.7, p: PAT.corrugated });
        k.pitched(6, 5.4, -20, 11, 3.4, 8, S.roof, { c: 0xb5432e, r: 0.7 }, 0.5);
        k.box(9.4, 0, -12.05, 4.2, 4, 0.2, S.white, { bev: 0 });
        k.box(9.7, 0, -11.9, 3.6, 3.7, 0.12, S.woodDark, { bev: 0 });
        k.cyl(20, 0, -17, 1.9, 9, S.steel, { seg: 12 });
        k.ball(20, 9, -17, 1.9, S.steel, 0.7);
        k.push(23, 0, -12);
        T.house(k, 8, 6, 1, v);
        k.pop();
      }
      T.hedgeRow(k, 0, -0.6, w, 0.7, 1);
    } else {
      // A small wood.
      T.patch(k, 0, -d, w, 0, { ...S.grass, c: 0x6da552 }, 0.03);
      const n = o.lean ? 8 : 14;
      for (let q = 0; q < n; q++) {
        const x = 2 + chance(q, v) * (w - 4);
        const z = -2 - chance(q, v, 3) * (d - 4);
        if (tall(x, z)) this.plant(k, x, z, 0.85 + chance(q, v, 6) * 0.5, KINDS[(q * 3 + v) % 5]);
      }
    }
  }

  private pond(k: Kit, w: number, d: number, v: number) {
    T.patch(k, 0, -d, w, 0, { ...S.grass, c: 0x86bb60 }, 0.03);
    k.m.use({ ...S.gravel, c: 0xcdb98c }).push(w * 0.5, 0.05, -d * 0.45).stretch(1.7, 1, 1).cyl(0, 0, 0, 8.3, 0.06, 32).pop();
    k.m.use(S.water).push(w * 0.5, 0.09, -d * 0.45).stretch(1.7, 1, 1).cyl(0, 0, 0, 7.5, 0.06, 32).pop();
    // Reeds, stepping stones, ducks and a little landing stage.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28;
      if (i % 4 === 3) continue;
      const x = w * 0.5 + Math.cos(a) * 13.4;
      const z = -d * 0.45 + Math.sin(a) * 7.9;
      if (i % 2) k.ball(x, 0.3, z, 0.7, S.stone, 0.6);
      else for (let q = 0; q < 4; q++) k.m.use(S.leafDark, 0.2).rod([x + q * 0.3, 0, z], [x + q * 0.34, 1.6 + (q % 2) * 0.5, z + 0.2], 0.07, 4, 0.03);
    }
    for (let i = 0; i < 4; i++) {
      const x = w * 0.42 + i * 1.8;
      const z = -d * 0.42 + (i % 2) * 1.5;
      k.m.use(i ? { c: 0xf4c43a, r: 0.6 } : S.white).ball(x, 0.42, z, i ? 0.38 : 0.62, i ? 0.26 : 0.4, i ? 0.28 : 0.42, 9, 6);
      k.ball(x + (i ? 0.3 : 0.5), i ? 0.78 : 1.05, z, i ? 0.2 : 0.28, i ? 0xf4c43a : S.white);
      k.box(x + (i ? 0.46 : 0.72), i ? 0.72 : 0.98, z - 0.08, 0.24, 0.1, 0.16, 0xf08a2a, { bev: 0 });
    }
    k.box(w * 0.5 - 1, 0.3, -d * 0.45 + 5, 2, 0.16, 5, S.woodHi, { bev: 0 });
    bench(k, w * 0.24, -2.2, 0);
    for (let q = 0; q < 5; q++) this.plant(k, 2 + (q * (w - 4)) / 4, -d + 2.4, 0.9 + chance(q, v) * 0.3, q % 2 ? "round" : "birch", true);
  }

  private park(k: Kit, w: number, d: number, o: TownSize, left: number, front: number) {
    const tall = (x: number, z: number) => this.clear(left + x, front + z, o);
    T.patch(k, 0, -d, w, 0, { ...S.grass, c: 0x82ba5c }, 0.03);
    T.patch(k, 0, -d * 0.52, w, -d * 0.52 + 2, S.gravel, 0.05);
    T.patch(k, w * 0.5 - 1, -d, w * 0.5 + 1, 0, S.gravel, 0.052);
    k.m.use(S.gravel).cyl(w * 0.5, 0.02, -d * 0.52 + 1, 4.4, 0.05, 28);
    // A bandstand in the middle.
    const cx = w * 0.5;
    const cz = -d * 0.52 + 1;
    k.cyl(cx, 0, cz, 2.8, 0.7, S.stone, { seg: 8 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.2832;
      k.cyl(cx + Math.cos(a) * 2.4, 0.7, cz + Math.sin(a) * 2.4, 0.1, 3, S.white, { seg: 6 });
    }
    k.m.use(S.roofBlue).cyl(cx, 3.7, cz, 3.2, 1.8, 8, 0.1);
    k.ball(cx, 5.6, cz, 0.2, S.gold);
    for (const [x, z, ry] of [[w * 0.24, -d * 0.52 - 1, 0], [w * 0.76, -d * 0.52 - 1, 0], [w * 0.27, -d * 0.52 + 3.2, Math.PI]] as const) bench(k, x, z, ry);
    for (const [x, z] of [[w * 0.2, -d * 0.24], [w * 0.8, -d * 0.24], [w * 0.8, -d * 0.8]] as const) {
      k.m.use(S.soil).cyl(x, 0, z, 2, 0.24, 18);
      k.flowers(x - 1.2, 0.2, z - 1.2, 2.4, 2.4, o.lean ? 9 : 18);
    }
    // Swings and a slide.
    const sx = w * 0.16;
    const sz = -d * 0.78;
    T.patch(k, sx - 3.4, sz - 2, sx + 6, sz + 2.4, { c: 0xe8d29a, r: 0.95, p: PAT.gravel }, 0.05);
    for (const x of [-2.6, 1.4]) for (const s of [-1, 1]) k.rod([sx + x, 3, sz], [sx + x, 0, sz + s * 1.1], 0.09, S.red, 6);
    k.rod([sx - 2.8, 3, sz], [sx + 1.6, 3, sz], 0.1, S.blue, 6);
    for (const x of [-1.6, 0.4]) {
      for (const s of [-0.35, 0.35]) k.rod([sx + x + s, 3, sz], [sx + x + s, 0.8, sz], 0.025, S.iron, 4);
      k.box(sx + x - 0.45, 0.74, sz - 0.2, 0.9, 0.1, 0.4, S.dark, { bev: 0 });
    }
    k.rod([sx + 3, 0, sz - 1], [sx + 3, 2.4, sz - 1], 0.08, S.iron, 5);
    k.m.use({ c: 0xf0b22e, r: 0.3 }).push(sx + 2.6, 2.4, sz - 0.9).tilt(0.75).box(0, 0, 0, 1, 0.1, 3.3, 0).pop();
    for (let i = 0; i < 7; i++) {
      const x = 2.5 + (i * (w - 5)) / 6;
      if (tall(x, -d + 2.4)) this.plant(k, x, -d + 2.4, 0.85 + chance(i, 9) * 0.3, KINDS[i % 5], true);
    }
    if (tall(3, -3.4)) this.plant(k, 3, -3.4, 0.8, "blossom", true);
    for (const x of [0.2, w * 0.5 + 1.6]) T.hedgeRow(k, x, -0.8, w * 0.5 - 1.8, 0.7, 0.9);
  }

  private shops(k: Kit, w: number, d: number, type: number, v: number, near: boolean) {
    T.patch(k, 0, -d, w, 0, S.paving, 0.03);
    const n = 5;
    const sw = (w - 1) / n;
    // Small places first; more floors as the town grows.
    for (let q = 0; q < n; q++) {
      k.push(0.5 + q * sw, 0, -2.4);
      T.shop(k, sw - 0.12, 8, 1 + ((v + q * 3) % (type >= 4 ? 3 : 2)) + (type >= 5 ? 1 : 0), v + q * 2, near);
      k.pop();
    }
    // Behind them: a yard, or a second row.
    if (d > 19) {
      for (let q = 0; q < 4; q++) this.plant(k, 4 + q * ((w - 8) / 3), -d + 3.4, 0.9, KINDS[(q + v) % 5], near);
      if (type >= 3) {
        k.push(3, 0, -d + 8.5);
        T.flats(k, w - 6, 6, 3 + (v % 2), v + 1, false);
        k.pop();
      }
    }
  }

  private flatsRow(k: Kit, w: number, d: number, most: number, type: number, v: number, near: boolean) {
    T.patch(k, 0, -d, w, 0, S.paving, 0.03);
    const n = 2 + (v % 2);
    const fw = (w - 2) / n;
    for (let q = 0; q < n; q++) {
      k.push(1 + q * fw, 0, -2.2);
      T.flats(k, fw - 1.2, Math.min(9, d - 6), Math.min(most, 3 + ((v + q * 5) % 3) + (type >= 6 ? 2 : 0) + (type >= 7 ? 1 : 0)), v + q, near);
      k.pop();
    }
    T.patch(k, 1, -d + 1, w - 1, -13.4, { ...S.grass, c: 0x82b860 }, 0.045);
    for (let q = 0; q < 4; q++) this.plant(k, 4 + q * ((w - 8) / 3), -d + 6, 0.85 + (q % 2) * 0.25, KINDS[(q + v) % 5]);
    if (near) for (let q = 0; q < 3; q++) this.plant(k, 6 + q * ((w - 12) / 2), -1, 0.5, "round");
  }

  private towers(k: Kit, i: number, j: number, w: number, d: number, away: number, o: TownSize, v: number) {
    const { type } = o;
    T.patch(k, 0, -d, w, 0, S.paving, 0.03);
    // Highest a few blocks behind you; beside you they stay low, so yours is the hero.
    const ridge = Math.max(0, 1 - Math.abs(away - (type >= 8 ? 4.6 : 3)) / (type >= 8 ? 8 : 4));
    const top = type >= 8 ? 92 : type === 7 ? 62 : type === 6 ? 30 : 36;
    const low = 13 + type * 1.2;
    const beside = j === 0 ? 0.42 : Math.abs(i) <= 1 && j <= 1.2 ? 0.55 : 1;
    const n = 2 + (v % 2);
    const tw = (w - 1.5) / n;
    for (let q = 0; q < n; q++) {
      const r = chance(i * 3 + q, j, 8);
      const h = (low + (top - low) * ridge * (0.25 + 0.75 * r)) * beside;
      const bw = tw - 2.2 - r * 2;
      const bd = Math.min(d - 6, 11 + chance(i, j * 3 + q, 9) * 7);
      k.push(1.4 + q * tw + r, 0, -3 - chance(q, i + j) * 3);
      T.tower(k, bw, bd, h, v + q * 3 + i, away < 2.4);
      k.pop();
    }
    const trees = o.lean ? 2 : 4;
    for (let q = 0; q < trees; q++) this.plant(k, 3 + q * ((w - 6) / (trees - 1)), -1.5, 0.55, q % 2 ? "round" : "birch");
    if (away < 3) for (let q = 0; q < 3; q++) this.plant(k, 5 + q * ((w - 10) / 2), -d + 2.6, 0.75, KINDS[(q + v) % 5]);
  }

  private market(k: Kit, w: number, d: number, type: number) {
    T.patch(k, 0, -d, w, 0, { ...S.paving, c: 0xe4d7bf }, 0.03);
    T.clockTower(k, w * 0.52, -d * 0.52);
    let v = 0;
    for (const z of [-5, -d + 9.5]) for (let q = 0; q < 6; q++) if (q !== 3 || z < -8) T.marketStall(k, 1.6 + q * 5.6, z, v++);
    for (const x of [w * 0.22, w * 0.82]) {
      k.m.use(S.stone).cyl(x, 0, -d * 0.52, 1.6, 0.7, 12);
      this.plant(k, x, -d * 0.52, 0.7, "round", true);
    }
    // The hall along the back.
    k.push(2, 0, -d + 6.6);
    T.flats(k, w - 4, 6, type >= 5 ? 5 : 2, 1, true);
    k.pop();
  }

  // ---------- Landmarks ----------

  private rails(k: Kit, z: number, wide: number, type: number) {
    const h = type >= 6 ? 6.5 : 3.6;
    k.box(-wide, 0, z - 2.4, wide * 2, h, 4.8, { c: 0xb98a6a, r: 0.7, p: PAT.brick, k: 0.6 }, { bev: 0 });
    // Arches along the wall.
    for (let x = -wide; x < wide; x += 9) k.m.use({ c: 0x3d4350, r: 0.9 }).push(x + 4.5, 0, z + 2.42).prism([[-2.6, 0], [2.6, 0], [2.6, h * 0.45], [1.6, h * 0.72], [0, h * 0.82], [-1.6, h * 0.72], [-2.6, h * 0.45]], 0, 0.06).pop();
    k.box(-wide, h, z - 2.7, wide * 2, 0.4, 5.4, S.stoneHi, { bev: 0 });
    for (const s of [-0.7, 0.7]) k.box(-wide, h + 0.4, z + s - 0.08, wide * 2, 0.16, 0.16, S.steel, { bev: 0 });
    const o = piece((p) => {
      for (let c = 0; c < 6; c++) {
        const x = -c * 13.4;
        p.box(x - 6.3, 0.7, -1.4, 12.6, 3.5, 2.8, c ? { c: 0xf4f4f0, r: 0.35 } : { c: 0xf0b22e, r: 0.35 });
        p.box(x - 6.32, 0.7, -1.43, 12.64, 0.9, 2.86, c ? S.blue : S.red, { bev: 0 });
        p.box(x - 6.2, 4.2, -1.2, 12.4, 0.3, 2.4, S.steel);
        for (const s of [1, -1]) for (let i = 0; i < 6; i++) p.m.use({ c: 0x22303e, r: 0.1, g: 0xffd9a0, at: 0.2 }).box(x - 5.5 + i * 1.95, 2.3, s > 0 ? 1.4 : -1.44, 1.4, 1.2, 0.04, 0);
        for (const w of [-4.4, 4.4]) p.box(x + w - 1.2, 0, -1, 2.4, 0.8, 2, S.black, { bev: 0 });
      }
      p.m.use({ c: 0x1b2c3c, r: 0.05 }).box(6.28, 2.4, -1.1, 0.06, 1.3, 2.2, 0);
    });
    o.position.set(-wide, h + 0.5, z);
    this.root.add(o);
    this.train = { o, from: -wide - 90, span: wide * 2 + 260, y: h + 0.5, z };
  }

  /** The windmill on its hill, to the left of your building as you look at it. */
  private mill(o: TownSize, az: number) {
    const a = az + (o.radius > 20 ? 0.3 : 0.24);
    const d = 74 + o.dist * 0.55;
    const x = -Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const k = this.far;
    k.m.use({ ...S.grass, c: 0x8cc065 }).ball(x, -1, z, 34, 9, 24, 28, 8, 0);
    const hub = T.windmill(k, x, 7.6, z, 1);
    for (let i = 0; i < 5; i++) T.smallTree(k, x - 24 + i * 11 + (i > 1 ? 6 : 0), z + 14 - Math.abs(i - 2) * 2, 0.7, KINDS[i % 5]);
    const g = piece((p) => T.sails(p));
    g.position.set(...hub);
    g.rotation.y = 0;
    this.root.add(g);
    this.spin.push({ o: g, k: 0.35 });
  }

  // ---------- Things that move, slowly ----------

  private traffic(a: number, b: number, z0: number, type: number, lean: boolean) {
    const n = Math.min(lean ? 6 : 14, 3 + type * 2);
    const shapes: BufferGeometry[] = [];
    loose(() => {
      const taxi = new Kit(9);
      carInto(taxi, 0xffffff, false);
      shapes.push(geometry(taxi), geometry(autoRickshaw()), geometry(bus()));
    });
    const tones = [CAR_COLOURS, [0xffffff], [0xffffff, 0xffb0a4, 0xbfd6ff]];
    const kinds = [0, 1, 0, 2, 0, 1, 0, 0, 1, 2, 0, 0, 1, 0].slice(0, n);
    shapes.forEach((g, s) => {
      const count = kinds.filter((q) => q === s).length;
      if (!count) return g.dispose();
      const mesh = new InstancedMesh(g, MATS.current!.town, count);
      mesh.frustumCulled = false;
      const c = new Color();
      let at = 0;
      kinds.forEach((q, i) => {
        if (q !== s) return;
        const h = tones[s][i % tones[s].length];
        mesh.setColorAt(at, c.setRGB(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255));
        const dir = i % 2 ? -1 : 1;
        this.movers.push({ mesh, i: at++, z: z0 + (dir > 0 ? 1.85 : ROAD - 1.85), dir, speed: s === 1 ? 4.6 : s === 2 ? 4.2 : 5.4, from: a + ((i * 0.618 + 0.12) % 1) * (b - a) - a, span: b - a });
      });
      mesh.userData.start = a;
      this.root.add(mesh);
    });
    this.tick(0);
  }

  private passersBy(px0: number, px1: number, z0: number, type: number, lean: boolean) {
    const n = Math.min(lean ? 5 : 14, 4 + type * 2);
    const z = z0 - 1.7;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const a = s < 0 ? px0 - 44 : px1 + 3;
      const b = s < 0 ? px0 - 3 : px1 + 44;
      const far = i % 4 > 1 ? ROAD + 3.2 : 0;
      this.walkers.push({ path: [[a, 0, z + far], [b, 0, z + far], [b, 0, z + far + 0.7], [a, 0, z + far + 0.7]], speed: 1.3 + (i % 3) * 0.2, start: (i * 0.37) % 1 });
    }
  }

  /** The left side makes way for the street of your earlier buildings at the end. */
  side(on: boolean) {
    for (const g of this.aside) g.visible = on;
  }

  tick(t: number) {
    for (const m of this.movers) {
      const start = m.mesh.userData.start as number;
      const d = (((m.from + t * m.speed * m.dir) % m.span) + m.span) % m.span;
      this.m4.compose(this.v.set(start + d, 0.05, m.z), this.q.setFromAxisAngle(UP, m.dir > 0 ? 0 : Math.PI), this.one);
      m.mesh.setMatrixAt(m.i, this.m4);
      m.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const s of this.spin) s.o.rotation.z = -t * s.k;
    if (this.train) this.train.o.position.x = this.train.from + ((t * 13 + this.train.span * 0.42) % this.train.span);
  }
}

const UP = new Vector3(0, 1, 0);

/** One mesh's shape out of a kit, for drawing many times. */
function geometry(k: Kit): BufferGeometry {
  const { group } = k.finish();
  return (group.children[0].children[0] as Mesh).geometry;
}

/** A three-wheeler: yellow top, green body, open sides. */
function autoRickshaw(): Kit {
  const k = new Kit(11);
  const green = { c: 0x2f8f4e, r: 0.3, p: PAT.paint };
  const yellow = { c: 0xf6c630, r: 0.4 };
  k.m.use(green).prism([[-1.5, 0.45], [1.2, 0.45], [1.6, 0.8], [1.45, 1.5], [1.0, 1.55], [0.8, 0.75], [-0.5, 0.75], [-0.6, 1.4], [-1.5, 1.4]], -0.75, 1.5);
  k.m.use(yellow).prism([[-1.55, 2.2], [-1.4, 2.5], [0.9, 2.55], [1.25, 2.25], [1.2, 2.15], [-1.55, 2.1]], -0.8, 1.6);
  k.m.use(yellow).box(-1.55, 1.4, -0.75, 0.12, 0.8, 1.5, 0);
  for (const s of [-0.72, 0.66]) {
    k.box(1.05, 1.5, s, 0.07, 0.7, 0.06, S.dark, { bev: 0 });
    k.box(-0.6, 1.35, s, 0.07, 0.8, 0.06, S.dark, { bev: 0 });
    k.disc(-0.95, 0.4, s, 0.4, 0.2);
  }
  k.m.use({ c: 0x1b2c3c, r: 0.05 }).quad([1.42, 1.5, 0.66], [1.42, 1.5, -0.66], [1.16, 2.2, -0.66], [1.16, 2.2, 0.66]);
  k.box(-0.5, 0.9, -0.65, 0.9, 0.22, 1.3, S.black);
  k.disc(1.2, 0.4, 0.02, 0.4, 0.2);
  k.m.use({ c: 0xfffbe8, r: 0.15, g: 0xfff0c0, at: 0.2 }).ball(1.62, 1.0, 0, 0.14, 0.14, 0.14, 8, 6);
  return k;
}

/** A single-deck town bus: red and white, a row of windows. */
function bus(): Kit {
  const k = new Kit(13);
  k.box(-4.4, 0.5, -1.25, 8.8, 1.3, 2.5, { c: 0xd23a28, r: 0.3, p: PAT.paint });
  k.box(-4.4, 1.8, -1.25, 8.8, 1.7, 2.5, { c: 0xf6f3ea, r: 0.35 });
  k.box(-4.2, 3.45, -1.1, 8.4, 0.22, 2.2, S.steel);
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) k.m.use({ c: 0x22303e, r: 0.08, g: 0xffe0a8, at: 0.2 }).box(-4.0 + i * 1.3, 2.05, s > 0 ? 1.24 : -1.28, 1.08, 1.05, 0.04, 0);
    for (const x of [-2.7, 2.7]) k.disc(x, 0.58, s * 1.12, 0.58, 0.3);
    k.m.use({ c: 0xfffbe8, r: 0.15, g: 0xfff0c0, at: 0.2 }).box(4.36, 0.85, s * 0.85 - 0.2, 0.1, 0.28, 0.4, 0);
    k.m.use({ c: 0xd8251c, r: 0.2, g: 0xff3018, at: 0.2 }).box(-4.46, 0.85, s * 0.9 - 0.15, 0.1, 0.34, 0.3, 0);
  }
  k.m.use({ c: 0x1b2c3c, r: 0.05 }).box(4.37, 1.9, -1.08, 0.06, 1.3, 2.16, 0);
  return k;
}
