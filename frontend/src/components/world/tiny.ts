// Home's little world (phase 41): a block of land floating in a clear sky,
// with the shed, a tree and the plane on it and nothing else, in the day's
// place. The shed and the plane are the game's own and stand where they always
// stand; this is what they stand on, and the plane's short round trip. When
// you press Play the engine lets the whole town roll out from under it
// (engine.ts, enter).
import { Box3, CatmullRomCurve3, Group, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import { layGround } from "./ground";
import type { Lux } from "./lux";
import { chance, type Patch, type Tone } from "./plan";
import type { Place } from "./places/place";
import type { Plane } from "./plane";
import { loadModel } from "./real";
import { piece, scrap } from "./kit";
import { seaSheet, Water } from "./water";

/** What a place's block is like: which tree, what the land is made of under its top, and whether it ends in the sea. */
export interface Plot {
  /** How large its tree stands. */
  tree?: number;
  /** Under the top: earth, then rock. */
  earth?: [number, number];
  /** What the path to the door is. */
  path?: Tone;
  /** A beach in front, and the sea. */
  sea?: boolean;
}

/** The block's edges: left, back, right, front. The door faces the front. */
export const EDGE = [-15.6, -8, 13, 11] as const;
/** The block's middle, which the camera turns round. */
export const MIDDLE = { x: (EDGE[0] + EDGE[2]) / 2, z: (EDGE[1] + EDGE[3]) / 2 };
/** What the camera takes in: how wide and how high. */
export const TINY = { radius: 18.5, height: 17.5, pitch: 15 };

export class Tiny {
  readonly root = new Group();
  private water: Water | null = null;
  readonly still: Object3D[] = [];

  static async load(lux: Lux, place: Place | null) {
    const tree = await loadModel(place ? `${place.base}-tree.glb` : "/models/tree.glb", lux);
    return new Tiny(lux, place, tree.root);
  }

  private constructor(lux: Lux, place: Place | null, tree: Object3D) {
    const plot = place?.plot ?? {};
    const [x0, z0, x1] = EDGE;
    const z1 = plot.sea ? 14.4 : EDGE[3];
    const [soil, rock] = plot.earth ?? [0x8a6242, 0x9a948c];
    const shore = plot.sea ? 8 : z1;
    const p: Patch[] = [];
    p.push({ x0, z0, x1, z1: plot.sea ? 3.2 : z1, y: -0.8, h: 0.8, tone: "lawn" });
    p.push({ x0: -1.5, z0: 1.4, x1: 1.5, z1: plot.sea ? 3.2 : z1 - 0.02, y: 0, h: 0.05, tone: plot.path ?? "gravel" });
    if (plot.sea) {
      // Sand, falling in steps under the water.
      p.push({ x0, z0: 3.2, x1, z1: shore, y: -0.8, h: 0.72, tone: "sand" });
      p.push({ x0, z0: shore, x1, z1: shore + 1.6, y: -2, h: 1.1, tone: "sand" });
      p.push({ x0, z0: shore + 1.6, x1, z1, y: -2.6, h: 1.1, tone: "sand", c: 0xcdb98c });
    }
    // Under the top: blocks of earth, then of rock, hanging lower towards the middle.
    const under = piece((k) => {
      const [nx, nz] = [13, 9];
      const [w, d] = [(x1 - x0 - 0.6) / nx, (z1 - z0 - 0.6) / nz];
      const shade = (c: number, much: number) => {
        const f = 1 + (much - 0.5) * 0.26;
        return [16, 8, 0].reduce((a, s) => a | (Math.min(255, Math.round(((c >> s) & 255) * f)) << s), 0);
      };
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const deep = Math.min(i, nx - 1 - i, j, nz - 1 - j);
          const [a, b] = [chance(i * 7 + j, 11), chance(i + j * 13, 5)];
          const [x, z] = [x0 + 0.3 + i * w, z0 + 0.3 + j * d];
          const top = plot.sea && z + d > shore ? -2.6 : -0.8;
          const mid = Math.min(top - 0.6, -2.5 - Math.floor(a * 3) * 0.45);
          const low = mid - (deep === 0 ? Math.floor(b * 3) * 0.7 : 0.9 + Math.min(deep, 3) * 1.25 + Math.floor(b * 3) * 0.6);
          k.m.use({ c: shade(soil, a), r: 0.95 }).box(x, mid, z, w, top - mid, d, 0);
          if (low < mid) k.m.use({ c: shade(rock, b), r: 0.9 }).box(x + 0.12, low, z + 0.12, w - 0.24, mid - low, d - 0.24, 0);
        }
    }, 5);
    this.root.add(under);
    this.still.push(under);
    const land = layGround(p, lux, lux.material("solid", null, { ground: true, stays: true }));
    land.castShadow = land.receiveShadow = true;
    this.root.add(land);
    this.still.push(land);
    if (plot.sea) {
      // The sea, cut clean through.
      const side = piece((k) => {
        k.m.use({ c: 0x2b9fc0, r: 0.25 });
        k.m.box(x0 - 0.06, -2.5, z1 - 0.05, x1 - x0 + 0.12, 2.06, 0.12, 0);
        for (const x of [x0 - 0.06, x1 - 0.06]) k.m.box(x, -2.5, shore + 0.3, 0.12, 2.06, z1 - shore - 0.3, 0);
      });
      this.root.add(side);
      this.still.push(side);
      this.water = new Water(seaSheet(x0, x1, shore - 0.2, z1), -0.42, { ...place?.wet, body: [0.03, 0.4, 0.5], calm: 0.06, swell: undefined, shelter: undefined, open: false, foam: 0 });
      this.water.mesh.position.y = -0.42;
      this.root.add(this.water.mesh);
    }
    const box = new Box3().setFromObject(tree);
    const mid = box.getCenter(new Vector3());
    const own = new Group();
    tree.position.sub(new Vector3(mid.x, box.min.y, mid.z));
    own.add(tree);
    own.position.set(9.6, 0, -3.2);
    own.scale.setScalar(plot.tree ?? 1);
    this.root.add(own);
    this.still.push(own);
    this.tree = own;
  }
  private tree: Object3D;

  /** The town comes: the tree makes way, and what is left is under the new ground. */
  leave(k: number) {
    this.tree.scale.setScalar(Math.max(0.001, (this.tree.userData.full ??= this.tree.scale.x) * (1 - k)));
    this.root.position.y = -0.12;
  }

  dispose() {
    this.root.removeFromParent();
    scrap(this.root);
    (this.water?.mesh.material as { dispose(): void } | undefined)?.dispose();
  }
}

/** The plane's round trip: along the front, up, once round the block, and down where it began. */
const P3 = (list: [number, number, number][]) => list.map((p) => new Vector3(...p));
const UP = P3([[-12, 0.02, 5.8], [-8, 0.02, 5.8], [-3, 0.35, 5.8], [4, 2.6, 6], [12, 5.6, 4.6]]);
const DOWN = P3([[-20.5, 7.4, -6.5], [-24, 4.6, 0.6], [-21.8, 2.4, 5.2], [-17, 0.5, 5.85], [-14.2, 0.02, 5.8], [-12, 0.02, 5.8]]);
const ROUND = P3([[17, 7.8, -2], [13.5, 9.2, -10.5], [2, 10, -14.5], [-11, 9.4, -13]]);
/** Clear of the block before it turns away. */
const OUT = new Vector3(20, 9.6, 3.4);
const line = (p: Vector3[]) => new CatmullRomCurve3(p, false, "centripetal");
const WAY = line([...UP, ...ROUND, ...DOWN]);
const LONG = 11.5; // seconds
const REST = 13;
const FIRST = 3.5;
const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Now and then the plane takes off, goes round once and lands again. When the block faces you it goes the long way, out between the islands (phase 43). */
export class Circuit {
  private t = REST - FIRST;
  private a = new Vector3();
  private b = new Vector3();
  private c = new Vector3();
  private m = new Matrix4();
  private q = new Quaternion();
  private lean = 0;
  bank = 0;
  climb = 0;
  /** Where it is parked (a phone sees less to the side, so it stands nearer). */
  readonly home = WAY.points[0].clone();
  /** Home is left: it lands if it is in the air, and doesn't go again. */
  last = false;
  /** The way between the islands, as you see it now, and how far the block is turned from you. */
  lanes: (() => { at: Vector3[]; turned: number } | null) | null = null;
  private way = WAY;
  private far: Vector3[] | null = null;
  private long = LONG;
  get flying() {
    return this.t > REST;
  }
  /** It is on the long way. */
  get out() {
    return this.flying && !!this.far;
  }

  private begin() {
    const l = this.lanes?.();
    this.far = l && Math.abs(Math.atan2(Math.sin(l.turned), Math.cos(l.turned))) < 0.6 ? l.at.map((p) => p.clone()) : null;
    this.way = this.far ? line([...UP, OUT, ...this.far, ...DOWN]) : WAY;
    this.long = this.far ? Math.min(25, Math.max(16, this.way.getLength() / 14)) : LONG;
  }

  /** dt in seconds. True while it moves. */
  tick(plane: Plane, dt: number): boolean {
    if (this.last && this.t <= REST) return false;
    const still = this.t <= REST;
    this.t += dt;
    const s = this.t - REST;
    if (still && s > 0) this.begin();
    plane.throttle = s > -1.6 && s < (s > 0 ? this.long : LONG) - 0.8 ? 1 : 0;
    if (s <= 0) return false;
    if (this.far && !this.last) {
      // The islands keep their place on the page while the block turns: the way to them bends along, without a jerk.
      const l = this.lanes?.();
      if (l) this.far.forEach((p, i) => p.lerp(l.at[i], 1 - Math.exp(-dt * 2)));
      this.way.updateArcLengths();
    }
    // Gently away and gently to a stop.
    const u = Math.min(1, s / this.long);
    const e = this.far ? 0.1 : 0.16;
    const k = u < e ? (u * u) / (2 * e * (1 - e)) : u > 1 - e ? 1 - (1 - u) ** 2 / (2 * e * (1 - e)) : (u - e / 2) / (1 - e);
    const at = this.way.getPointAt(Math.min(1, k), plane.root.position);
    const near = Math.min(1, Math.min(k, 1 - k) / 0.22);
    at.addScaledVector(this.b.copy(this.home).sub(WAY.points[0]), 1 - near * near * (3 - 2 * near));
    // (If you turn the block meanwhile, the way back may lead over it: then it stays above the roof and the tree.)
    if (this.far) at.y += Math.max(0, 12 - at.y) * (1 - step(19, 30, Math.hypot(at.x - MIDDLE.x, at.z - MIDDLE.z))) * step(0.09, 0.15, k) * (1 - step(0.74, 0.84, k));
    at.y = Math.max(0.02, at.y); // (its wheels are never in the ground)
    const f = this.way.getTangentAt(Math.min(0.9999, k), this.a);
    const by = this.far ? 0.018 : 0.03;
    const before = this.way.getTangentAt(Math.max(0, k - by), this.b);
    const after = this.way.getTangentAt(Math.min(1, k + by), this.c);
    const air = Math.min(1, Math.max(0, (at.y - 0.3) / 2.5));
    const want = Math.max(-0.6, Math.min(0.6, (before.x * after.z - before.z * after.x) * 1.25)) * air;
    this.lean += (want - this.lean) * (1 - Math.exp(-dt * 5));
    if (at.y < 0.6) f.y *= Math.max(0, (at.y - 0.02) / 0.58);
    f.normalize();
    const right = this.b.set(-f.z, 0, f.x).normalize();
    const up = this.c.crossVectors(right, f).normalize();
    plane.root.quaternion.setFromRotationMatrix(this.m.makeBasis(f, up, right)).multiply(this.q.setFromAxisAngle(X, this.lean));
    plane.pad.visible = at.y < 0.6;
    this.bank = this.lean * 1.6;
    this.climb = f.y;
    if (u >= 1) {
      this.t = 0;
      this.lean = this.bank = this.climb = 0;
    }
    return true;
  }
}
const X = new Vector3(1, 0, 0);
