// Phase 27: the small things of the world: people, vans, lorries, the
// bicycle, trees, smoke, flags, fountains. Our own shapes throughout.
import { Color, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, DynamicDrawUsage, type BufferGeometry } from "three";
import { BufferAttribute } from "three";
import { Kit, MAKES, MATS, S, piece, type Tone } from "./kit";
import { FIT, Mesher, PAT, loose, type Surf } from "./mesher";

export type P3 = [number, number, number];

// ---------- People ----------

let personGeo: BufferGeometry | null = null;
let personLow = false;
/** One figure, 3 units tall: shoes, legs, a rounded body, arms that swing, a head with hair and eyes. */
function person(): BufferGeometry {
  if (personGeo && personLow === FIT.coarse) return personGeo;
  personLow = FIT.coarse;
  const m = new Mesher();
  const tags: [number, number, number][] = []; // up to vertex, limb, colour
  const part = (limb: number, colour: number, draw: () => void) => {
    draw();
    tags.push([m.nv, limb, colour]);
  };
  const w = { c: 0xffffff, r: 0.6 };
  for (const [limb, x] of [[1, 0.24], [2, -0.24]] as const) {
    part(limb, 1, () => m.use(w).box(x - 0.2, 0.14, -0.2, 0.4, 0.9, 0.42, 0.08));
    part(limb, 4, () => m.use({ c: 0x24262e, r: 0.5 }).box(x - 0.21, 0, -0.22, 0.42, 0.2, 0.62, 0.06));
  }
  part(0, 1, () => m.use(w).box(-0.45, 0.92, -0.26, 0.9, 0.28, 0.52, 0.08));
  part(0, 0, () => m.use(w).box(-0.48, 1.1, -0.29, 0.96, 1.08, 0.58, 0.13));
  part(0, 4, () => m.use({ c: 0xf6f6f2, r: 0.6 }).box(-0.14, 2.02, 0.2, 0.28, 0.16, 0.12, 0.03));
  for (const [limb, s] of [[3, 1], [4, -1]] as const) {
    part(limb, 0, () => m.use(w).box(s * 0.6 - 0.14, 1.42, -0.16, 0.28, 0.74, 0.32, 0.07));
    part(limb, 2, () => m.use(w).box(s * 0.6 - 0.12, 1.12, -0.13, 0.24, 0.32, 0.27, 0.07));
  }
  part(5, 2, () => m.use(w).box(-0.13, 2.14, -0.12, 0.26, 0.14, 0.24, 0));
  part(5, 2, () => m.use(w).box(-0.33, 2.24, -0.3, 0.66, 0.66, 0.6, 0.16));
  part(5, 4, () => {
    m.use({ c: 0x2a1c14, r: 0.7 }).box(-0.36, 2.66, -0.34, 0.72, 0.32, 0.66, 0.12);
    m.box(-0.36, 2.36, -0.35, 0.72, 0.42, 0.24, 0.08);
    m.use({ c: 0x1a1a20, r: 0.3 }).box(-0.18, 2.54, 0.29, 0.09, 0.12, 0.03, 0).box(0.09, 2.54, 0.29, 0.09, 0.12, 0.03, 0);
    m.use({ c: 0x8c3f34, r: 0.5 }).box(-0.1, 2.38, 0.29, 0.2, 0.045, 0.03, 0);
  });
  const g = m.build();
  const limb = new Float32Array(m.nv * 2);
  let v = 0;
  for (const [to, l, c] of tags)
    for (; v < to; v++) {
      limb[v * 2] = l;
      limb[v * 2 + 1] = c === 4 ? 3 : c;
    }
  g.setAttribute("limb", new BufferAttribute(limb, 2));
  personGeo = g;
  return g;
}

const SHIRTS = [0xe8b93a, 0x2f6fe0, 0xd4452f, 0x37a35a, 0x8f63cc, 0xf4f3ee, 0x2bb0a4, 0xf08a3c, 0xe86a9a];
const TROUSERS = [0x2c3550, 0x4a4f5c, 0x7a6a50, 0x23262e, 0x3f5a86];
const SKINS = [0xc68a5e, 0x8d5a3b, 0xe3b78c, 0xa86b45, 0x6f452c];

export interface Walker {
  /** Where they are: a standing spot, or a loop of points they walk around. */
  at?: P3;
  face?: number;
  path?: P3[];
  speed?: number;
  start?: number;
  cheer?: number;
  jump?: number;
}

/** Everyone in the scene: one draw call. Standing people cost nothing per frame. */
export class People {
  readonly mesh: InstancedMesh;
  /** A soft round shade under each person (so they need no place in the shadow map). */
  readonly shade: InstancedMesh;
  private list: Walker[] = [];
  private mood: InstancedBufferAttribute;
  private m = new Matrix4();
  private q = new Quaternion();
  private v = new Vector3();
  private s = new Vector3(1, 1, 1);
  private up = new Vector3(0, 1, 0);
  /** 0 to 1: everyone throws their arms up and jumps. */
  joy = 0;
  private lastJoy = -1;

  constructor(readonly max: number) {
    const base = loose(person);
    const g = base.clone();
    const col = (from: number[], i: number, k: number) => new Color(from[(i * k + (i >> 2)) % from.length]);
    const shirt = new Float32Array(max * 3);
    const skin = new Float32Array(max * 3);
    const legs = new Float32Array(max * 3);
    // The shader turns screen colours into light itself, so these stay as written.
    const put = (a: Float32Array, i: number, c: Color) => {
      const h = c.getHex();
      a[i * 3] = ((h >> 16) & 255) / 255;
      a[i * 3 + 1] = ((h >> 8) & 255) / 255;
      a[i * 3 + 2] = (h & 255) / 255;
    };
    for (let i = 0; i < max; i++) {
      put(shirt, i, col(SHIRTS, i, 5));
      put(skin, i, col(SKINS, i, 3));
      put(legs, i, col(TROUSERS, i, 2));
    }
    this.mood = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.mood.setUsage(DynamicDrawUsage);
    g.setAttribute("mood", this.mood);
    g.setAttribute("cShirt", new InstancedBufferAttribute(shirt, 3));
    g.setAttribute("cSkin", new InstancedBufferAttribute(skin, 3));
    g.setAttribute("cLegs", new InstancedBufferAttribute(legs, 3));
    this.mesh = new InstancedMesh(g, MATS.current!.people, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    const d = new Mesher().use({ c: 0x0c1422, r: 0.55 });
    const c = d.vert(0, 0.09, 0, 0, 1, 0, 1);
    const rim = Array.from({ length: 13 }, (_, i) => d.vert(Math.cos((i / 12) * 6.2832) * 0.95, 0.09, Math.sin((i / 12) * 6.2832) * 0.8, 0, 1, 0, 0));
    for (let i = 0; i < 12; i++) d.tri(c, rim[i + 1], rim[i]);
    this.shade = new InstancedMesh(d.build(), MATS.current!.pad, max);
    this.shade.count = 0;
    this.shade.frustumCulled = false;
    this.shade.renderOrder = 1;
  }

  set(list: Walker[]) {
    this.list = list.slice(0, this.max);
    this.mesh.count = this.shade.count = this.list.length;
    this.lastJoy = -1;
    this.tick(0, true);
  }

  get spots(): Walker[] {
    return this.list;
  }

  private place(i: number, x: number, y: number, z: number, ry: number) {
    this.q.setFromAxisAngle(this.up, ry);
    this.m.compose(this.v.set(x, y, z), this.q, this.s);
    this.mesh.setMatrixAt(i, this.m);
    this.shade.setMatrixAt(i, this.m);
  }

  tick(t: number, all = false) {
    let moved = all;
    this.list.forEach((w, i) => {
      if (w.path) {
        const n = w.path.length;
        let len = 0;
        const seg = w.path.map((p, k) => {
          const q = w.path![(k + 1) % n];
          const d = Math.hypot(q[0] - p[0], q[2] - p[2]);
          len += d;
          return d;
        });
        let d = ((t * (w.speed ?? 1.6) + (w.start ?? 0) * len) % len + len) % len;
        let k = 0;
        while (d > seg[k] && k < n - 1) d -= seg[k++];
        const a = w.path[k];
        const b = w.path[(k + 1) % n];
        const f = seg[k] ? d / seg[k] : 0;
        this.place(i, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, Math.atan2(b[0] - a[0], b[2] - a[2]));
        moved = true;
      } else if (all && w.at) this.place(i, w.at[0], w.at[1], w.at[2], w.face ?? 0);
    });
    if (moved) this.mesh.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = true;
    if (this.joy !== this.lastJoy) {
      this.lastJoy = this.joy;
      this.list.forEach((w, i) => this.mood.setXYZW(i, (i * 0.618) % 1, w.path ? 1 - this.joy : 0, Math.max(w.cheer ?? 0, this.joy), Math.max(w.jump ?? 0, this.joy)));
      this.mood.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

// ---------- Smoke, steam and dust: soft white balls ----------

let puffGeo: BufferGeometry | null = null;
export class Puffs {
  readonly mesh: InstancedMesh;
  private m = new Matrix4();
  private q = new Quaternion();
  constructor(readonly n: number, private from: P3[], private rise = 7, private size = 1, private drift = 3, colour = 0xf1f3f6, private speed = 0.22) {
    if (!puffGeo) puffGeo = new Mesher().use({ c: 0xffffff, r: 0.95, g: 0x20242c, at: 0 }).ball(0, 0, 0, 1, 1, 1, 12, 8).build();
    this.mesh = new InstancedMesh(puffGeo, MATS.current!.town, n);
    this.mesh.frustumCulled = false;
    this.mesh.userData.sharedGeo = true;
    const c = new Color().setRGB(((colour >> 16) & 255) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255);
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, c);
    this.tick(3);
  }
  tick(t: number) {
    for (let i = 0; i < this.n; i++) {
      const p = this.from[i % this.from.length];
      const k = (t * this.speed + i / this.n) % 1;
      const s = this.size * (0.35 + k * 1.25) * (k > 0.8 ? (1 - k) / 0.2 : 1);
      this.m.compose(new Vector3(p[0] + k * k * this.drift + Math.sin(i * 7 + k * 5) * 0.25, p[1] + k * this.rise, p[2] - k * this.drift * 0.3), this.q, new Vector3(s, s, s));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Dust thrown out where there is no air (the moon base, phase 48): it goes up, spreads and is back on the ground at once; then a pause. */
export class Spurts {
  readonly mesh: InstancedMesh;
  private m = new Matrix4();
  private q = new Quaternion();
  private v = new Vector3();
  private s = new Vector3();
  constructor(private from: P3[], private each = 9, private every = 3.4) {
    if (!puffGeo) puffGeo = new Mesher().use({ c: 0xffffff, r: 0.95, g: 0x20242c, at: 0 }).ball(0, 0, 0, 1, 1, 1, 12, 8).build();
    const n = from.length * each;
    this.mesh = new InstancedMesh(puffGeo, MATS.current!.town, n);
    this.mesh.frustumCulled = false;
    this.mesh.userData.sharedGeo = true;
    const greys = [0xb9b8bd, 0xa5a4aa, 0xcbcacf].map((c) => new Color(c));
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, greys[i % 3]);
    this.tick(0.55);
  }
  tick(t: number) {
    this.from.forEach((p, j) => {
      // (One after the other, never both at once.)
      const k = (t / this.every + j / this.from.length) % 1;
      for (let i = 0; i < this.each; i++) {
        const u = (k * this.every - i * 0.035) / 1.5; // 0 at the mouth, 1 as it is gone
        const a = i * 2.4 + j;
        const out = 0.5 + 0.9 * ((i * 0.618) % 1);
        const size = u <= 0 || u >= 1 ? 0 : (0.3 + 0.26 * ((i * 0.37) % 1)) * Math.min(1, u * 6) * Math.min(1, (1 - u) * 3);
        this.v.set(p[0] + Math.cos(a) * out * 2.3 * u, p[1] + 7.4 * u - 9.4 * u * u, p[2] + Math.sin(a) * out * 2.3 * u);
        this.m.compose(this.v, this.q, this.s.setScalar(size));
        this.mesh.setMatrixAt(j * this.each + i, this.m);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Trees ----------

export type TreeKind = "round" | "tall" | "pine" | "blossom" | "birch" | "palm";
/** A tree drawn into a kit; `far` uses fewer corners. */
export function tree(k: Kit, x: number, z: number, s = 1, kind: TreeKind = "round", far = false) {
  const m = k.m;
  const seg = far ? 10 : 20;
  const ring = far ? 7 : 13;
  const r = () => m.random();
  const trunk = (h: number, w = 0.42, tone: Tone = S.trunk) => {
    k.cyl(x, 0, z, w * 1.5 * s, 0.5 * s, tone, { seg: far ? 6 : 10, top: w * s });
    k.cyl(x, 0.4 * s, z, w * s, h * s, tone, { seg: far ? 6 : 10, top: w * 0.75 * s });
  };
  if (kind === "pine") {
    trunk(2);
    for (let i = 0; i < 4; i++) {
      m.use(i % 2 ? S.pine : S.leafDark, 0.12);
      const y = (1.5 + i * 1.75) * s;
      const w = (2.7 - i * 0.58) * s;
      m.cyl(x, y, z, w, 2.5 * s, seg, w * 0.18);
      m.cyl(x, y - 0.18 * s, z, w * 0.92, 0.2 * s, seg, w);
    }
    return;
  }
  if (kind === "tall") {
    trunk(1.6, 0.34);
    m.use(S.leafDark, 0.12).ball(x, 5 * s, z, 1.35 * s, 4.1 * s, 1.35 * s, seg, ring + 2);
    k.cyl(x, 9.05 * s, z, 0.3, 0.2, S.leafDark, { seg: 10 });
    return;
  }
  if (kind === "palm") {
    for (let i = 0; i < 6; i++) k.cyl(x + i * i * 0.03 * s, i * 1.05 * s, z, 0.34 * s, 1.1 * s, S.trunk, { seg: 8, top: 0.28 * s });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      m.use(S.leaf, 0.15).push(x + 1.0 * s, 6.3 * s, z, a).tilt(0, -0.35).ball(1.7 * s, 0, 0, 1.8 * s, 0.14 * s, 0.42 * s, 8, 5).pop();
    }
    return;
  }
  const tone = kind === "blossom" ? { c: 0xf6a9c4, r: 0.8, p: PAT.leaf } : kind === "birch" ? S.leafLime : S.leaf;
  const hi = kind === "blossom" ? { c: 0xffd0df, r: 0.8, p: PAT.leaf } : kind === "birch" ? S.leafLime : S.leafHi;
  trunk(3.4, kind === "birch" ? 0.3 : 0.42, kind === "birch" ? { c: 0xe9e6de, r: 0.7, p: PAT.wood } : S.trunk);
  if (!far) k.rod([x, 2.4 * s, z], [x + 1.2 * s, 4.0 * s, z + 0.3 * s], 0.16 * s, S.trunk, 6);
  const a0 = r() * 6;
  m.use(tone, 0.1).ball(x, 5.3 * s, z, 2.2 * s, 2.0 * s, 2.2 * s, seg, ring);
  for (let i = 0; i < (far ? 3 : 5); i++) {
    const a = a0 + (i / (far ? 3 : 5)) * Math.PI * 2;
    const q = (1.05 + 0.35 * r()) * s;
    m.use(i % 2 ? hi : tone, 0.14).ball(x + Math.cos(a) * 1.55 * s, (4.5 + r() * 1.5) * s, z + Math.sin(a) * 1.55 * s, q * 1.15, q, q * 1.15, seg - 2, ring - 2);
  }
  m.use(hi, 0.1).ball(x + 0.3 * s, 6.9 * s, z, 1.25 * s, 1.05 * s, 1.25 * s, seg - 2, ring - 2);
  if (!far) {
    k.studCap(x + 0.3 * s, 6.9 * s, z, 1.25 * s, 1.05 * s, hi);
    for (let i = 0; i < 5; i += 2) {
      const a = a0 + (i / 5) * Math.PI * 2;
      k.studCap(x + Math.cos(a) * 1.55 * s, 5.4 * s, z + Math.sin(a) * 1.55 * s, 1.2 * s, 1.0 * s, tone, 4);
    }
  }
}

export function bush(k: Kit, x: number, z: number, s = 1, tone: Tone = S.leaf) {
  for (const [dx, dz, q] of [[0, 0, 1], [0.8, 0.2, 0.72], [-0.75, 0.15, 0.7]]) {
    k.ball(x + dx * s, 0.55 * q * s, z + dz * s, 0.85 * q * s, tone, 0.85);
    k.cyl(x + dx * s, (0.55 + 0.7) * q * s, z + dz * s, 0.2, 0.16, tone, { seg: 10 });
  }
}

/** Tufts of long grass. */
export function weeds(k: Kit, x: number, z: number, s = 1, tone: Tone = S.leafHi) {
  for (let i = 0; i < 5; i++) {
    const a = k.rnd() * 6.28;
    k.m.use({ c: (tone as { c: number }).c, r: 0.8 }, 0.2).rod([x + Math.cos(a) * 0.12 * s, 0, z + Math.sin(a) * 0.12 * s], [x + Math.cos(a) * 0.5 * s, (0.6 + k.rnd() * 0.6) * s, z + Math.sin(a) * 0.5 * s], 0.075 * s, 4, 0.01);
  }
}

// ---------- Vehicles (facing +x; wheels on the ground) ----------

const glassDark: Surf = { c: 0x1b2c3c, r: 0.05, p: PAT.room };
const headlight = { c: 0xfffbe8, r: 0.15, g: 0xfff0c0, at: 0.2 };
const taillight = { c: 0xd8251c, r: 0.2, g: 0xff3018, at: 0.2 };

/** Paint with a clear coat. */
export const paint = (c: number) => ({ c, r: 0.3, p: PAT.paint });

/** A delivery van: a rounded cab with a real windscreen, side door, mirrors, lights, bumpers. */
export function van(colour = S.blue.c, band = 0xffffff): Group {
  return piece((k) => {
    const c = paint(colour);
    const side: [number, number][] = [[-3, 0.62], [3.05, 0.62], [3.1, 1.5], [2.95, 1.95], [2.15, 2.2], [1.3, 3.5], [1.05, 3.62], [-2.85, 3.62], [-3, 3.45]];
    k.m.use(c).prism(side, -1.2, 2.4);
    k.box(-3.06, 0.5, -1.24, 6.2, 0.36, 2.48, S.dark, { bev: 0.08 });
    for (const s of [1, -1]) {
      const z = s * 1.2;
      const d = 0.03 * s;
      k.m.use(glassDark);
      const pane = (p: [number, number][]) => (s > 0 ? k.m.prism(p, z, d) : k.m.prism(p, z + d, -d));
      pane([[0.35, 2.25], [1.95, 2.25], [1.2, 3.35], [0.35, 3.35]]);
      k.m.use({ c: band, r: 0.4 });
      pane([[-2.7, 1.75], [0.05, 1.75], [0.05, 2.75], [-2.7, 2.75]]);
      k.m.use({ c: colour, r: 0.4 });
      pane([[-2.4, 2.1], [-0.3, 2.1], [-0.3, 2.4], [-2.4, 2.4]]);
      k.mid(0.2, 0.85, z, 0.05, 2.6, 0.05, S.dark, { bev: 0 });
      k.mid(0.55, 1.75, z + 0.04 * s, 0.34, 0.09, 0.08, S.metal, { bev: 0 });
      k.box(1.75, 2.2, z + (s > 0 ? 0 : -0.36), 0.16, 0.42, 0.36, S.dark);
      k.m.use(headlight).box(3.0, 1.12, s * 0.95 - 0.24, 0.16, 0.34, 0.48);
      k.m.use(taillight).box(-3.08, 1.3, s * 1.0 - 0.13, 0.1, 0.7, 0.26);
      for (const x of [-1.85, 1.85]) k.disc(x, 0.62, s * 1.08, 0.62, 0.34);
    }
    k.studsOn(-2.8, 3.62, -1, 3.8, 2, c);
    // The windscreen lies on the slope between bonnet and roof.
    k.m.use(glassDark).quad([2.18, 2.26, 1.02], [2.18, 2.26, -1.02], [1.38, 3.45, -1.02], [1.38, 3.45, 1.02]);
    k.box(3.06, 0.95, -0.55, 0.08, 0.3, 1.1, S.dark, { bev: 0 });
    k.pad(-2.9, -1.1, 2.9, 1.1, { spread: 0.7, k: 0.62 });
  });
}

/** A lorry: a cab, a white box with the company's band, six wheels. */
export function lorry(cab = S.blue.c, box = 0xf7f7f4): Group {
  return piece((k) => {
    k.m.use(paint(cab)).prism([[2.6, 0.7], [4.9, 0.7], [4.95, 2.2], [4.6, 4.0], [4.3, 4.2], [2.6, 4.2]], -1.3, 2.6);
    k.m.use(glassDark).quad([4.94, 2.4, 1.1], [4.94, 2.4, -1.1], [4.66, 3.8, -1.1], [4.66, 3.8, 1.1]);
    k.box(-4.6, 1.15, -1.45, 7.0, 3.9, 2.9, { c: box, r: 0.45, p: PAT.corrugated }, { studs: true });
    k.box(-4.7, 0.85, -1.3, 9.6, 0.35, 2.6, S.dark);
    k.box(4.7, 0.6, -1.32, 0.4, 0.6, 2.64, S.steel);
    for (const s of [1, -1]) {
      k.box(-4.4, 2.6, s > 0 ? 1.45 : -1.5, 6.6, 0.9, 0.05, { c: cab, r: 0.4 }, { bev: 0 });
      k.box(3.0, 2.5, s > 0 ? 1.3 : -1.34, 1.2, 1.2, 0.04, glassDark, { bev: 0 });
      k.m.use(headlight).box(4.98, 1.25, s * 1.0 - 0.22, 0.12, 0.34, 0.44);
      k.m.use(taillight).box(-4.72, 1.0, s * 1.15 - 0.15, 0.08, 0.3, 0.3);
      for (const x of [-3.4, -1.9, 3.7]) k.disc(x, 0.72, s * 1.2, 0.72, 0.4);
    }
    k.pad(-4.6, -1.3, 4.9, 1.3, { spread: 0.8, k: 0.62 });
  });
}

/** An ordinary car for streets and car parks: bonnet, cabin, boot, lights. */
export function carInto(k: Kit, colour: number, far = false) {
  const c = paint(colour);
  k.m.use(c).prism([[-2.2, 0.45], [2.2, 0.45], [2.25, 0.95], [2.1, 1.18], [0.95, 1.32], [-1.5, 1.38], [-2.15, 1.3], [-2.25, 1.0]], -0.95, 1.9);
  k.m.use(glassDark).prism([[-1.75, 1.34], [1.05, 1.3], [0.35, 1.98], [-1.15, 2.02]], -0.8, 1.6);
  k.m.use(c).box(-1.1, 1.95, -0.78, 1.45, 0.12, 1.56, 0.05);
  if (!far) for (const x of [-0.74, 0]) for (const z of [-0.38, 0.38]) k.cyl(x, 2.05, z, 0.24, 0.14, c, { seg: 10 });
  if (!far) {
    for (const x of [-0.35]) k.mid(x, 1.34, 0, 0.12, 0.66, 1.63, c, { bev: 0 });
    for (const s of [1, -1]) k.box(0.7, 1.32, s > 0 ? 0.93 : -1.15, 0.18, 0.18, 0.22, c);
    k.box(-2.28, 0.42, -0.92, 0.2, 0.3, 1.84, S.dark);
    k.box(2.12, 0.42, -0.92, 0.2, 0.3, 1.84, S.dark);
  }
  for (const s of [1, -1]) {
    k.m.use(headlight).box(2.12, 0.82, s * 0.68 - 0.2, 0.14, 0.2, 0.4, 0);
    k.m.use(taillight).box(-2.26, 0.92, s * 0.7 - 0.18, 0.1, 0.18, 0.36, 0);
    for (const x of [-1.35, 1.35]) k.disc(x, 0.46, s * 0.86, 0.46, 0.26);
  }
}
export const CAR_COLOURS = [0xd8362a, 0xf4f4f0, 0x2f6fe0, 0x2b2f38, 0xf2b632, 0x9aa3ad, 0x2b9a7a];
export function car(colour: number): Group {
  return piece((k) => {
    carInto(k, colour);
    k.pad(-2.1, -0.85, 2.1, 0.85, { spread: 0.6, k: 0.62 });
  });
}

/** The delivery bicycle, front wheel toward +x: spokes, chain, basket, bell. */
export function bicycle(load = true): { group: Group; bell: Group } {
  const r = 1.5;
  const rear: P3 = [0, r, 0];
  const front: P3 = [4.5, r, 0];
  const crank: P3 = [1.9, r - 0.1, 0];
  const seat: P3 = [1.45, r + 2.1, 0];
  const head: P3 = [3.85, r + 2.1, 0];
  const frame = { c: 0x17408f, r: 0.25, p: PAT.paint };
  const group = piece((k) => {
    for (const w of [rear, front]) {
      k.m.use(S.tyre).torus(w[0], w[1], 0, r - 0.11, 0.12, 36, 8);
      k.m.use(S.metal).torus(w[0], w[1], 0, r - 0.25, 0.06, 36, 6);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        k.rod([w[0], w[1], i % 2 ? 0.08 : -0.08], [w[0] + Math.cos(a) * (r - 0.26), w[1] + Math.sin(a) * (r - 0.26), 0], 0.018, S.metal, 4);
      }
      k.m.use(S.metal).push(w[0], w[1], -0.16).tilt(Math.PI / 2).cyl(0, 0, 0, 0.13, 0.32, 10).pop();
    }
    const T = 0.1;
    for (const [a, b] of [[crank, seat], [crank, head], [seat, head]] as const) k.rod(a, b, T, frame, 10);
    for (const s of [0.13, -0.13]) {
      k.rod([rear[0], rear[1], s], [crank[0], crank[1], s * 0.6], 0.055, frame);
      k.rod([rear[0], rear[1], s], [seat[0], seat[1], s * 0.6], 0.055, frame);
      k.rod([head[0] + 0.05, head[1] - 0.35, s], [front[0], front[1], s], 0.065, frame);
    }
    k.rod(seat, [seat[0] - 0.14, seat[1] + 0.55, 0], 0.07, S.metal);
    k.m.use({ c: 0x5a3620, r: 0.45 }).ball(seat[0] - 0.3, seat[1] + 0.62, 0, 0.62, 0.16, 0.34, 12, 7);
    k.rod(head, [head[0] - 0.14, head[1] + 0.62, 0], 0.07, S.metal);
    k.rod([head[0] - 0.14, head[1] + 0.62, -0.75], [head[0] - 0.14, head[1] + 0.62, 0.75], 0.06, S.metal);
    for (const s of [1, -1]) k.rod([head[0] - 0.14, head[1] + 0.62, s * 0.72], [head[0] - 0.62, head[1] + 0.55, s * 0.85], 0.085, S.black);
    k.m.use(S.metal).push(crank[0], crank[1], 0.12).tilt(Math.PI / 2).cyl(0, 0, 0, 0.42, 0.05, 18).pop();
    k.rod([crank[0], crank[1], 0.2], [crank[0] + 0.45, crank[1] - 0.45, 0.24], 0.05, S.metal);
    k.box(crank[0] + 0.32, crank[1] - 0.56, 0.2, 0.34, 0.09, 0.34, S.black, { bev: 0 });
    k.rod([crank[0], crank[1] + 0.4, 0.15], [rear[0], rear[1] + 0.12, 0.15], 0.025, S.dark, 4);
    k.rod([crank[0], crank[1] - 0.4, 0.15], [rear[0], rear[1] - 0.12, 0.15], 0.025, S.dark, 4);
    k.rod([crank[0] - 0.3, crank[1], 0.2], [crank[0] - 0.7, 0.05, 0.75], 0.05, S.metal, 6);
    // Mudguards.
    for (const w of [rear, front])
      for (let i = 0; i < 7; i++) {
        const a = 0.55 + (i / 7) * 1.9;
        const b = 0.55 + ((i + 1) / 7) * 1.9;
        k.rod([w[0] + Math.cos(a) * (r + 0.1), w[1] + Math.sin(a) * (r + 0.1), 0], [w[0] + Math.cos(b) * (r + 0.1), w[1] + Math.sin(b) * (r + 0.1), 0], 0.09, frame, 6);
      }
    if (load) {
      for (const s of [0.4, -0.4]) k.rod([rear[0], rear[1], s * 0.4], [rear[0] - 0.4, r + 1.75, s], 0.04, S.metal, 5);
      k.box(-1.3, r + 1.75, -0.6, 2.2, 0.12, 1.2, S.dark);
      crate(k, -1.25, r + 1.87, -0.65, 2.05, 0.95, 1.3);
      for (let i = 0; i < 3; i++) packet(k, -1.12 + i * 0.63, r + 2.1, -0.5, 0.52, 1.05, 0.95);
    }
    k.pad(-0.6, -0.2, 5.1, 0.2, { spread: 0.7, k: 0.4 });
  });
  const bell = piece((k) => k.ball(head[0] - 0.18, head[1] + 0.76, 0.32, 0.15, S.brass));
  group.add(bell);
  return { group, bell };
}

// ---------- Goods ----------

/** A slatted wooden crate, open at the top. */
export function crate(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(x + 0.08, y, z + 0.08, w - 0.16, h * 0.55, d - 0.16, S.woodDark, { bev: 0 });
  const n = Math.max(2, Math.round(h / 0.45));
  for (let i = 0; i < n; i++) {
    const yy = y + (i * h) / n + 0.03;
    const hh = h / n - 0.09;
    k.box(x, yy, z + d - 0.1, w, hh, 0.1, S.woodHi, { shade: 0.12 });
    k.box(x, yy, z, w, hh, 0.1, S.woodHi, { shade: 0.12 });
    k.box(x, yy, z, 0.1, hh, d, S.woodHi, { shade: 0.12 });
    k.box(x + w - 0.1, yy, z, 0.1, hh, d, S.woodHi, { shade: 0.12 });
  }
  for (const cx of [x + 0.02, x + w - 0.16]) for (const cz of [z + 0.02, z + d - 0.16]) k.box(cx, y, cz, 0.14, h, 0.14, S.wood);
}
/** One of the company's goods. Washing powder: a white box with a blue wave and a sun. */
export function packet(k: Kit, x: number, y: number, z: number, w = 1.15, h = 1.35, d = 0.7) {
  if (MAKES.now === "sweets") return sweets(k, x, y, z, w, h, d);
  if (MAKES.now === "toys") return toyBox(k, x, y, z, w, h, d);
  k.box(x, y, z, w, h, d, S.packet, { bev: 0.04 });
  k.box(x - 0.012, y + h * 0.08, z - 0.012, w + 0.024, h * 0.32, d + 0.024, S.blue, { bev: 0.03 });
  k.box(x + w * 0.18, y + h * 0.52, z + d, w * 0.64, h * 0.1, 0.02, S.blueDark, { bev: 0 });
  k.m.use({ c: 0xffc93c, r: 0.4 }).push(x + w * 0.5, y + h * 0.78, z + d).tilt(Math.PI / 2).cyl(0, 0, 0, w * 0.15, 0.025, 12).pop();
}

/** Sweets: a jar of chocolates with a cloth lid, or a box tied with a ribbon. */
function sweets(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number) {
  const cx = x + w / 2;
  const cz = z + d / 2;
  if (d > 0.5 && Math.round(Math.abs(x * 7 + y * 3)) % 2) {
    const r = Math.min(w, d) / 2;
    k.cyl(cx, y, cz, r * 0.94, h * 0.72, { c: 0x6a3d22, r: 0.16 }, { seg: 16 });
    k.box(cx - r * 0.5, y + h * 0.2, cz + r * 0.62, r, h * 0.3, r * 0.36, S.cream, { bev: 0.02 });
    k.cyl(cx, y + h * 0.72, cz, r, h * 0.16, S.blue, { seg: 16 });
    k.cyl(cx, y + h * 0.88, cz, r * 0.8, h * 0.05, S.white, { seg: 16, top: r * 0.7 });
    return;
  }
  k.box(x, y, z, w, h * 0.7, d, { c: 0x7a4a2c, r: 0.42 }, { bev: 0.04 });
  k.box(x - 0.03, y + h * 0.7, z - 0.03, w + 0.06, h * 0.24, d + 0.06, S.cream, { bev: 0.04 });
  k.box(cx - w * 0.08, y, z - 0.045, w * 0.16, h * 0.955, d + 0.09, S.blue, { bev: 0.02 });
  for (const s of [-1, 1]) k.m.use(S.blue).ball(cx + s * w * 0.15, y + h * 1.0, cz, w * 0.15, h * 0.075, w * 0.1, 10, 7);
}

/** Toys: a bright box with a card's diamond on it, or one with a ball in its window. */
function toyBox(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number) {
  const odd = Math.round(Math.abs(x * 7 + y * 3)) % 2;
  k.box(x, y, z, w, h, d, odd ? S.blue : S.cream, { bev: 0.04 });
  k.box(x - 0.012, y + h * 0.8, z - 0.012, w + 0.024, h * 0.13, d + 0.024, odd ? S.cream : S.blueDark, { bev: 0.02 });
  const face = z + d;
  if (odd) {
    k.box(x + w * 0.16, y + h * 0.14, face - 0.01, w * 0.68, h * 0.56, 0.03, { c: 0xfbe6b4, r: 0.4 }, { bev: 0 });
    k.m.use({ c: 0x2f9a8a, r: 0.3 }).push(x + w / 2, y + h * 0.42, face + 0.02).tilt(Math.PI / 2).cyl(0, 0, 0, w * 0.22, 0.05, 14).pop();
  } else {
    k.m.use(S.blueDark).push(x + w / 2, y + h * 0.42, face).prism([[0, -h * 0.27], [w * 0.25, 0], [0, h * 0.27], [-w * 0.25, 0]], 0, 0.03).pop();
  }
}

/** What the company makes, big enough to read from the street: it stands on a corner of the sign (day 1 has none). */
export function emblem(k: Kit, x: number, y: number, z: number, s = 1) {
  if (MAKES.now === "sweets") {
    // A sweet in its twisted wrapper.
    k.m.use(S.blue).ball(x, y + 0.42 * s, z, 0.5 * s, 0.42 * s, 0.42 * s, 14, 10);
    for (const q of [-1, 1]) k.m.use(S.cream).push(x + q * 0.44 * s, y + 0.42 * s, z).prism([[0, -0.08 * s], [q * 0.42 * s, -0.36 * s], [q * 0.42 * s, 0.36 * s], [0, 0.08 * s]].map((p) => p as [number, number]), -0.06, 0.12).pop();
    k.m.use(S.cream).push(x, y + 0.42 * s, z).box(-0.09 * s, -0.43 * s, -0.43 * s, 0.18 * s, 0.86 * s, 0.86 * s, 0.05).pop();
  } else if (MAKES.now === "toys") {
    // A dice, turned a little.
    k.m.use(S.cream).push(x, y, z, 0.5);
    k.m.box(-0.42 * s, 0, -0.42 * s, 0.84 * s, 0.84 * s, 0.84 * s, 0.1);
    k.m.use(S.blueDark);
    for (const [u, v] of [[-0.2, 0.22], [0, 0.42], [0.2, 0.62]]) k.m.ball(u * s, v * s, 0.42 * s, 0.085 * s, 0.085 * s, 0.03, 8, 6);
    for (const [u, v] of [[-0.2, 0.22], [0.2, 0.62]]) k.m.ball(-0.42 * s, v * s, u * s, 0.03, 0.085 * s, 0.085 * s, 8, 6);
    k.m.ball(0, 0.84 * s, 0, 0.1 * s, 0.03, 0.1 * s, 8, 6).pop();
  }
}

/** Loose fruit in a crate: a heap of balls. */
export function heap(k: Kit, x: number, y: number, z: number, w: number, d: number, colour: number, r = 0.2) {
  const nx = Math.floor(w / (r * 2.05));
  const nz = Math.floor(d / (r * 2.05));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.m.use({ c: colour, r: 0.4 }, 0.14).ball(x + (i + 0.5) * (w / nx), y + k.rnd() * r * 0.7, z + (j + 0.5) * (d / nz), r, r, r, 9, 6);
}

export function barrel(k: Kit, x: number, z: number, s = 1, y = 0) {
  k.cyl(x, y, z, 0.62 * s, 0.9 * s, S.wood, { seg: 16, top: 0.74 * s });
  k.cyl(x, y + 0.88 * s, z, 0.74 * s, 0.9 * s, S.wood, { seg: 16, top: 0.62 * s });
  for (const h of [0.22, 0.86, 1.44]) k.cyl(x, y + h * s, z, (h === 0.86 ? 0.77 : 0.7) * s, 0.12 * s, S.iron, { seg: 16 });
}
export function sack(k: Kit, x: number, z: number, y = 0, s = 1) {
  k.m.use({ c: 0xcbb184, r: 0.9 }).ball(x, y + 0.62 * s, z, 0.6 * s, 0.66 * s, 0.48 * s, 12, 8);
  k.cyl(x, y + 1.12 * s, z, 0.2 * s, 0.24 * s, { c: 0xbfa274, r: 0.9 }, { seg: 9, top: 0.32 * s });
}
export function bench(k: Kit, x: number, z: number, ry = 0) {
  k.push(x, 0, z, ry);
  for (const s of [-1.3, 1.3]) {
    k.box(s - 0.1, 0, -0.4, 0.2, 0.95, 0.8, S.iron);
    k.box(s - 0.08, 0.9, -0.48, 0.16, 0.95, 0.14, S.iron);
  }
  for (const d of [-0.32, 0, 0.32]) k.box(-1.6, 0.9, d - 0.13, 3.2, 0.13, 0.26, S.woodHi);
  for (const h of [1.25, 1.6]) k.box(-1.6, h, -0.5, 3.2, 0.24, 0.12, S.woodHi);
  k.pop();
}
/** A flag that waves: the pole stands still, the cloth is one moving piece. */
export function flag(h: number, w: number, a: number, b: number): { group: Group; tick: (t: number) => void } {
  const group = piece((k) => k.pole(0, 0, 0, h));
  const n = 6;
  const bits: Group[] = [];
  const fh = w * 0.6;
  for (let i = 0; i < n; i++) {
    const g = piece((k) => {
      k.box(0, 0, -0.03, w / n + 0.03, fh, 0.06, { c: a, r: 0.7, p: PAT.none }, { bev: 0 });
      k.box(0, fh * 0.36, -0.035, w / n + 0.03, fh * 0.28, 0.07, { c: b, r: 0.7, p: PAT.none }, { bev: 0 });
    });
    bits.push(g);
    group.add(g);
  }
  const tick = (t: number) => {
    let x = 0.1;
    let z = 0;
    bits.forEach((g, i) => {
      const a0 = Math.sin(t * 3.2 - i * 0.85) * 0.34 * Math.min(1, 0.35 + i * 0.22);
      g.position.set(x, h - fh - 0.1, z);
      g.rotation.y = a0;
      x += Math.cos(a0) * (w / n);
      z -= Math.sin(a0) * (w / n);
    });
  };
  tick(0);
  return { group, tick };
}

/** A round fountain: basin with a lip, water, a stem with a bowl, and arcs of drops. */
export function fountain(r: number, stone: Tone = S.marble, tiers = 1): { group: Group; tick: (t: number) => void } {
  const h = r * 0.95;
  const group = piece((k) => {
    k.cyl(0, 0, 0, r, 0.35, stone, { seg: 36 });
    k.m.use(stone as typeof S.marble).lathe(0, 0.3, 0, [[r * 0.92, 0, 1, 0], [r * 0.98, 0.75, 1, 0], [r * 0.94, 0.9, 0.3, 1], [r * 0.8, 0.9, -0.3, 1], [r * 0.78, 0.8, -1, 0], [r * 0.76, 0.2, -1, 0]], 36);
    k.m.use(S.water).cyl(0, 0.75, 0, r * 0.8, 0.12, 36);
    k.cyl(0, 0.8, 0, r * 0.2, 0.4, stone, { seg: 18, top: r * 0.14 });
    k.cyl(0, 1.1, 0, r * 0.12, h * 0.8, stone, { seg: 16, top: r * 0.09 });
    k.m.use(stone as typeof S.marble).lathe(0, 1.0 + h * 0.75, 0, [[r * 0.1, 0, 0.5, -0.8], [r * 0.4, 0.4, 0.7, -0.7], [r * 0.46, 0.55, 0.6, 0.6], [r * 0.36, 0.5, -0.2, 1], [0, 0.42, 0, 1]], 26);
    k.m.use(S.water).cyl(0, 1.0 + h * 0.75 + 0.42, 0, r * 0.37, 0.05, 24);
    if (tiers > 1) {
      k.cyl(0, 1.4 + h * 0.75, 0, r * 0.07, h * 0.55, stone, { seg: 14 });
      k.m.use(stone as typeof S.marble).lathe(0, 1.3 + h * 1.25, 0, [[r * 0.06, 0, 0.5, -0.8], [r * 0.22, 0.3, 0.7, -0.7], [r * 0.25, 0.4, 0.4, 0.8], [0, 0.34, 0, 1]], 20);
    }
    k.pad(-r * 0.7, -r * 0.7, r * 0.7, r * 0.7, { spread: r * 0.55, k: 0.45 });
  });
  // The water: beads on parabolas, always the same drops in the same places.
  const N = 90;
  const geo = new Mesher().use({ c: 0xd9f1ff, r: 0.08, g: 0x2a4a62, at: 0 }).ball(0, 0, 0, 1, 1, 1, 7, 5).build();
  const drops = new InstancedMesh(geo, MATS.current!.town, N);
  drops.frustumCulled = false;
  group.add(drops);
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const top = 1.0 + h * 0.75 + 0.5 + (tiers > 1 ? h * 0.55 : 0);
  const tick = (t: number) => {
    for (let i = 0; i < N; i++) {
      const arm = i % 12;
      const inner = i % 3 === 0;
      const k = (t * 0.75 + i * 0.0843) % 1;
      const a = (arm / 12) * Math.PI * 2;
      const reach = inner ? r * 0.12 * k : r * 0.68 * k;
      const y = inner ? top + h * 0.75 * 4 * k * (1 - k) : top + h * 0.35 * 4 * k * (1 - k) - (top - 0.9) * k * k;
      const s = (inner ? 0.11 : 0.09) * Math.sqrt(r / 2.4) * (0.7 + 0.5 * (1 - k));
      m.compose(new Vector3(Math.cos(a) * reach, y, Math.sin(a) * reach), q.setFromEuler(e.set(0, a, 0)), new Vector3(s, s * 1.7, s));
      drops.setMatrixAt(i, m);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
  tick(0);
  return { group, tick };
}

export interface Arc {
  at: P3; // where the water leaves
  way: number; // which way it goes, as an angle
  reach: number;
  rise: number;
  drop: number; // how far below its start it lands
  big?: number;
}
/** Water in the air: beads on arcs, always the same drops in the same places. */
export function spray(arcs: Arc[], each = 8): { mesh: InstancedMesh; tick: (t: number) => void } {
  const geo = new Mesher().use({ c: 0xd9f1ff, r: 0.08, g: 0x2a4a62, at: 0 }).ball(0, 0, 0, 1, 1, 1, 7, 5).build();
  const mesh = new InstancedMesh(geo, MATS.current!.town, arcs.length * each);
  mesh.frustumCulled = false;
  const m = new Matrix4();
  const q = new Quaternion();
  const v = new Vector3();
  const s = new Vector3();
  const tick = (t: number) => {
    arcs.forEach((a, i) => {
      for (let j = 0; j < each; j++) {
        const k = (t * 0.75 + j / each + i * 0.137) % 1;
        const y = a.at[1] + a.rise * 4 * k * (1 - k) - a.drop * k * k;
        const w = 0.075 * (a.big ?? 1) * (0.7 + 0.5 * (1 - k));
        m.compose(v.set(a.at[0] + Math.cos(a.way) * a.reach * k, y, a.at[2] + Math.sin(a.way) * a.reach * k), q, s.set(w, w * 1.7, w));
        mesh.setMatrixAt(i * each + j, m);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  tick(0);
  return { mesh, tick };
}

/** A simple standing statue on a plinth. */
export function statue(k: Kit, x: number, z: number, s = 1, tone: Tone = S.marble) {
  k.box(x - 0.75 * s, 0, z - 0.75 * s, 1.5 * s, 0.3 * s, 1.5 * s, tone);
  k.box(x - 0.6 * s, 0.3 * s, z - 0.6 * s, 1.2 * s, 1.5 * s, 1.2 * s, tone);
  k.box(x - 0.72 * s, 1.75 * s, z - 0.72 * s, 1.44 * s, 0.2 * s, 1.44 * s, tone);
  const y = 1.95 * s;
  k.cyl(x, y, z, 0.42 * s, 1.5 * s, tone, { seg: 12, top: 0.28 * s });
  k.m.use(tone as typeof S.marble).ball(x, y + 1.75 * s, z, 0.36 * s, 0.5 * s, 0.27 * s, 12, 8);
  k.ball(x, y + 2.5 * s, z, 0.23 * s, tone, 1.2);
  k.rod([x - 0.3 * s, y + 2.0 * s, z], [x - 0.5 * s, y + 1.2 * s, z + 0.25 * s], 0.1 * s, tone);
  k.rod([x + 0.3 * s, y + 2.0 * s, z], [x + 0.62 * s, y + 2.75 * s, z + 0.1 * s], 0.1 * s, tone);
}
