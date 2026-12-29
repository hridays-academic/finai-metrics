// Phase 30: the building coming apart and going up again, when you are home.
// Scaffolding goes up, the old one goes from the roof down, brick by brick,
// and the new one comes up from the ground a floor at a time, its roof last. The bricks you
// see fly are the ones that land.
import { Box3, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, ShaderMaterial, Vector3, Vector4 } from "three";
import type { Built } from "./buildings";
import { LUX } from "./lux";
import { LIGHT, type Materials } from "./materials";
import { FIT, Mesher, PAT } from "./mesher";

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (t: number) => t * t * (3 - 2 * t);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const BRICKS = 220;
const POLES = 420;

/** Shapes made at full detail, whatever the camera's distance. */
function shape(draw: (m: Mesher) => void) {
  const was = FIT.on;
  FIT.on = false;
  const m = new Mesher();
  draw(m);
  FIT.on = was;
  return m.build();
}
/** One brick: worn edges, two studs like the ones on the roofs. */
const brick = () =>
  shape((m) => {
    m.use({ c: 0xffffff, r: 0.62, p: PAT.panels }).box(-0.5, -0.5, -0.5, 1, 0.92, 1, 0.055);
    m.use({ c: 0xffffff, r: 0.5, p: PAT.none });
    for (const x of [-0.25, 0.25]) m.cyl(x, 0.4, 0, 0.17, 0.2, 14, 0.155);
  });
/** A length of scaffolding pole, one unit tall, with a clamp at its foot. */
const pole = () =>
  shape((m) => {
    m.use({ c: 0xffffff, r: 0.32, m: 0.85, p: PAT.none }).cyl(0, -0.5, 0, 0.5, 1, 10);
    m.use({ c: 0x8a8f97, r: 0.4, m: 0.7, p: PAT.none }).cyl(0, -0.5, 0, 0.85, 0.05, 8);
  });
const LONG = 4;
/** Two boards side by side, bound at the ends. */
const planks = () =>
  shape((m) => {
    m.use({ c: 0xffffff, r: 0.75, p: PAT.wood });
    for (const z of [-0.5, 0.02]) m.box(-LONG / 2, -0.5, z, LONG, 1, 0.48, 0.03);
    m.use({ c: 0x7d838c, r: 0.4, m: 0.6, p: PAT.none });
    for (const x of [-LONG / 2 + 0.02, LONG / 2 - 0.1]) m.box(x, -0.56, -0.51, 0.08, 1.12, 1.02, 0);
  });

const COLOURS: number[][] = [
  [0x9a6a3c, 0x7c5230, 0xb9854f],
  [0x9a6a3c, 0x2468e0, 0xf6efdd],
  [0xb5533a, 0xf6efdd, 0x8a3b2a],
  [0xf3ead6, 0xe6d9bd, 0x2468e0],
  [0xb5533a, 0x8a3b2a, 0xd9cdb9],
  [0x6f9fd6, 0xd8e4f0, 0x40608c],
  [0xf6efdd, 0xe9d9b0, 0xc9a86a],
  [0x3d6fb8, 0xd8e4f0, 0x1c3f86],
  [0x3d6fb8, 0xf6efdd, 0xffd23f],
];

/** Where a building's walls really are, and the colours they are made of, read from the building itself. */
interface Walls {
  x0: number;
  x1: number;
  z1: number;
  top: number;
  tones: Color[];
}
export function wallsOf(b: Built): Walls {
  const kept = b.group.userData.walls as Walls | undefined;
  if (kept) return kept;
  const xs: number[] = [];
  const zs: number[] = [];
  const ys: number[] = [];
  const tones: Color[] = [];
  const v = new Vector3();
  const f = b.foot;
  b.group.updateMatrixWorld(true);
  const home = b.group.matrixWorld.clone().invert();
  b.group.traverse((o) => {
    if (!(o instanceof Mesh) || o instanceof InstancedMesh || !o.geometry.getAttribute("_mat")) return;
    const p = o.geometry.getAttribute("position");
    const c = o.geometry.getAttribute("color");
    const m = home.clone().multiply(o.matrixWorld);
    const by = Math.max(1, Math.floor(p.count / 1500));
    for (let i = 0; i < p.count; i += by) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      if (v.y < Math.min(4, b.height * 0.3) || v.x < f[0] || v.x > f[2]) continue;
      xs.push(v.x);
      ys.push(v.y);
      zs.push(v.z);
      if (tones.length < 400 && c.getW(i) > 0.35) tones.push(new Color(c.getX(i), c.getY(i), c.getZ(i)));
    }
  });
  const at = (a: number[], k: number) => a.sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(a.length * k))] ?? 0;
  const w = xs.length > 40 ? { x0: at(xs, 0.02), x1: at(xs, 0.98), z1: at(zs, 0.97), top: at(ys, 0.985), tones } : { x0: f[0], x1: f[2], z1: f[3], top: b.height, tones };
  b.group.userData.walls = w;
  return w;
}

/** Parts of the whole of coming home. */
const DOWN = [0.02, 0.36];
const UP = [0.24, 0.8];

interface Part {
  cut: { value: Vector4 };
  group: Object3D;
  height: number;
  was: Map<Mesh, ShaderMaterial>;
  signs: { o: Object3D; y: number }[]; // names and pictures: there once their wall is
  wet: Object3D[]; // water and spray: there only once the walls are
}

export class Rebuild {
  readonly root = new Group();
  private bricks: InstancedMesh;
  private poles: InstancedMesh;
  private boards: InstancedMesh;
  private wash = { value: new Vector4(0, 0, 0, -99) };
  private none = { value: new Vector4(0, 0, 0, -99) };
  private olds: Part | null = null;
  private news: Part | null = null;
  private low = 0; // how far the old one comes down
  private poleAt: { y: number; m: Matrix4 }[] = [];
  private boardAt: { y: number; m: Matrix4 }[] = [];
  private brickAt: { from: Vector3; up: Vector3; yOut: number; yIn: number; spin: number; tOut: number; tIn: number }[] = [];
  private size = 1;
  private m = new Matrix4();
  private q = new Quaternion();
  private v = new Vector3();
  private s = new Vector3();
  private axis = new Vector3(0.4, 0.8, 0.45).normalize();

  constructor(private mats: Materials) {
    this.bricks = new InstancedMesh(brick(), mats.hero, BRICKS);
    this.poles = new InstancedMesh(pole(), mats.hero, POLES);
    this.boards = new InstancedMesh(planks(), mats.hero, POLES);
    const c = new Color(1, 1, 1);
    for (const [m, n] of [[this.bricks, BRICKS], [this.poles, POLES], [this.boards, POLES]] as const) {
      for (let i = 0; i < n; i++) m.setColorAt(i, c);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      m.count = 0;
      this.root.add(m);
    }
    this.root.visible = false;
  }

  private part(group: Object3D, height: number, wash: { value: Vector4 }): Part {
    const p: Part = { cut: wash === this.none ? this.oldCut : this.newCut, group, height, was: new Map(), signs: [], wet: (group.userData.wet as Object3D[]) ?? [] };
    p.cut.value.set(1e5, this.edge / (this.size * 0.6), this.size, height);
    group.traverse((o) => {
      if (o instanceof Mesh && o.visible && !o.geometry.getAttribute("_mat") && !p.wet.some((w) => w === o || w.getObjectById(o.id))) p.signs.push({ o, y: new Box3().setFromObject(o).max.y });
      if (!(o instanceof Mesh) || !(o.material instanceof ShaderMaterial) || !o.geometry.getAttribute("_mat")) return;
      p.was.set(o, o.material);
      o.material = this.cutOf(o.material)[wash === this.none ? 0 : 1];
      o.customDepthMaterial = wash === this.none ? this.oldDark : this.newDark;
    });
    return p;
  }
  private oldCut = { value: new Vector4(1e5, 1.6, 1, 1) };
  private newCut = { value: new Vector4(1e5, 1.6, 1, 1) };
  // Shadows end where the walls do: a building still to come must not darken the one that stands there.
  private oldDark = Rebuild.dark(this.oldCut);
  private newDark = Rebuild.dark(this.newCut);
  private static dark(cut: { value: Vector4 }) {
    return new ShaderMaterial({
      uniforms: { uCut: cut },
      vertexShader: "varying float vY; void main(){ mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvec4 w = m * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "varying float vY; uniform vec4 uCut; void main(){ if (vY > uCut.x) discard; gl_FragColor = vec4(1.0); }",
      side: DoubleSide,
    });
  }
  private cuts = new Map<ShaderMaterial, [ShaderMaterial, ShaderMaterial]>();
  private cutOf(m: ShaderMaterial) {
    let c = this.cuts.get(m);
    if (!c) {
      c = [this.mats.cutting(m, this.oldCut, this.none), this.mats.cutting(m, this.newCut, this.wash)];
      this.cuts.set(m, c);
    }
    return c;
  }
  /**
   * Get everything a building will need ahead of time. Returns small stand-ins
   * to draw once, unseen, so the graphics card has its programs ready.
   */
  prepare(b: Built): Mesh[] {
    wallsOf(b);
    const out: Mesh[] = [];
    b.group.traverse((o) => {
      if (!(o instanceof Mesh) || !(o.material instanceof ShaderMaterial) || !o.geometry.getAttribute("_mat")) return;
      const many = o instanceof InstancedMesh;
      const key = `${o.material.uuid} ${many} ${many && !!o.instanceColor} ${o.receiveShadow}`;
      if (this.ready.has(key)) return;
      this.ready.add(key);
      const cut = this.cutOf(o.material)[0];
      const s = many ? new InstancedMesh(this.bricks.geometry, cut, 1) : new Mesh(this.bricks.geometry, cut);
      if (s instanceof InstancedMesh) {
        s.setMatrixAt(0, this.m.identity());
        if (many && o.instanceColor) s.setColorAt(0, new Color(1, 1, 1));
      }
      s.castShadow = o.castShadow;
      s.customDepthMaterial = this.oldDark;
      s.receiveShadow = o.receiveShadow;
      s.visible = false;
      this.standIns.add(s);
      out.push(s);
    });
    return out;
  }
  private ready = new Set<string>();
  readonly standIns = new Group();
  private restore(p: Part | null) {
    for (const o of p?.wet ?? []) o.visible = true;
    for (const { o } of p?.signs ?? []) o.visible = true;
    p?.was.forEach((m, o) => {
      o.material = m;
      o.customDepthMaterial = undefined;
    });
  }

  /** Nothing is built: a band of light in the result's colour runs up the walls once. `rise` with 0 to 1; `end` when done. */
  light(b: Built, colour: number, tier: number) {
    this.end();
    this.news = this.part(b.group, b.height, this.wash);
    this.news.cut.value.x = 1e5;
    this.lamp.set(colour).multiplyScalar(([1.7, 1.5, 1.25, 0.95][tier] ?? 1) * (1 - 0.42 * LIGHT.uNight.value));
    this.wash.value.set(0, 0, 0, -999);
    LUX.uBandAt.value.set(...b.foot);
    LUX.uKeen.value = [1.6, 1.35, 1.15, 0.85][tier] ?? 1;
  }
  private lamp = new Color();
  rise(t: number) {
    if (!this.news) return;
    const h = this.news.height;
    // It comes in at the foot, runs up evenly, and is gone past the top.
    const k = smooth(span(t, 0, 0.14)) * (1 - smooth(span(t, 0.78, 1)));
    this.wash.value.set(this.lamp.r * k, this.lamp.g * k, this.lamp.b * k, -h * 0.06 + h * 1.16 * (0.6 * t + 0.4 * smooth(t)));
    const low = smooth(span(t, 0, 0.18)) * (1 - smooth(span(t, 0.3, 1))) * 0.5;
    LUX.uBand.value.set(this.lamp.r * low, this.lamp.g * low, this.lamp.b * low);
  }

  /** Ready to start: the old building stands, the new one is there but unseen. */
  begin(old: Built | null, now: Built, type: number, colour: number) {
    this.end();
    const f = now.foot;
    const h = now.height;
    const w = wallsOf(now);
    const was = old && old !== now ? wallsOf(old) : w;
    this.size = Math.max(0.8, Math.min(2.6, h / 17));
    this.edge = Math.max(1.6, h * 0.14);
    (this.wash.value as Vector4).set(...(new Color(colour).toArray() as [number, number, number]), -99);
    if (old && old !== now) {
      this.olds = this.part(old.group, old.height, this.none);
      this.low = -2;
    } else this.low = h * 0.3;
    this.news = this.part(now.group, h, this.wash);
    this.news.cut.value.x = this.olds ? -9 : h + 4 + this.edge;

    // Scaffolding: posts and planks just clear of the walls, on the front and both sides.
    const pad = 0.9 + this.size * 0.3;
    const x0 = Math.max(Math.min(w.x0, was.x0), -26) - pad;
    const x1 = Math.min(Math.max(w.x1, was.x1), 26) + pad;
    const z1 = Math.max(w.z1, was.z1) + pad;
    const z0 = Math.max(f[1], z1 - 26) - pad * 0.2;
    const step = Math.max(2.6, (x1 - x0) / 9);
    const tip = Math.min(h, w.top + 1);
    const floor = Math.max(2.8, tip / 9);
    const floors = Math.min(9, Math.ceil(tip / floor));
    this.poleAt = [];
    this.boardAt = [];
    const t = 0.09 * this.size + 0.06;
    const none = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const side = new Quaternion().setFromAxisAngle(up, Math.PI / 2);
    /** A pole from one point to another. */
    const rod = (a: Vector3, b: Vector3, thick: number, at: number) => {
      if (this.poleAt.length >= POLES) return;
      const d = b.clone().sub(a);
      this.poleAt.push({ y: at, m: new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(up, d.clone().normalize()), new Vector3(thick, d.length(), thick)) });
    };
    const lay = (x: number, y: number, z: number, long: number, turn: boolean, at: number) => this.boardAt.length < POLES && this.boardAt.push({ y: at, m: new Matrix4().compose(new Vector3(x, y, z), turn ? side : none, new Vector3(long / LONG, 0.1 + 0.02 * this.size, 0.62 + t)) });
    const nx = Math.max(2, Math.round((x1 - x0) / step));
    const nz = Math.max(1, Math.round((z1 - z0) / (step * 1.4)));
    const wx = (x1 - x0) / nx;
    const wz = (z1 - z0) / nz;
    for (let i = 0; i < floors; i++) {
      const y = i * floor;
      const v = (x: number, h: number, z: number) => new Vector3(x, h, z);
      for (let a = 0; a <= nx; a++) rod(v(x0 + wx * a, y, z1), v(x0 + wx * a, y + floor, z1), t, y);
      for (let a = 0; a < nz; a++) for (const x of [x0, x1]) rod(v(x, y, z0 + wz * a), v(x, y + floor, z0 + wz * a), t, y);
      const high = y + floor - 0.05;
      for (let a = 0; a < nx; a++) lay(x0 + wx * (a + 0.5), high, z1 - 0.1, wx * 0.985, false, y + floor * 0.6);
      for (let a = 0; a < nz; a++) for (const x of [x0 + 0.1, x1 - 0.1]) lay(x, high, z0 + wz * (a + 0.5), wz * 0.985, true, y + floor * 0.6);
      // A hand rail along each floor, and a slanting brace in every third bay.
      rod(v(x0, high + floor * 0.36, z1 + t * 0.6), v(x1, high + floor * 0.36, z1 + t * 0.6), t * 0.6, y + floor * 0.7);
      for (const x of [x0 - t * 0.6, x1 + t * 0.6]) rod(v(x, high + floor * 0.36, z0), v(x, high + floor * 0.36, z1), t * 0.6, y + floor * 0.7);
      for (let a = i % 3; a < nx; a += 3) rod(v(x0 + wx * a, y, z1 + t * 0.6), v(x0 + wx * (a + 1), y + floor, z1 + t * 0.6), t * 0.6, y + floor * 0.3);
    }
    this.poles.count = this.poleAt.length;
    this.boards.count = this.boardAt.length;
    const wood = [0xd9a35e, 0xc98f4a, 0xe2b578, 0xb98650].map((c) => new Color(c));
    const steel = [0xc3c9d2, 0xb2b9c4].map((c) => new Color(c));
    this.poleAt.forEach((_, i) => this.poles.setColorAt(i, steel[i % 2]));
    this.boardAt.forEach((_, i) => this.boards.setColorAt(i, wood[Math.floor(hash(i) * 4)]));
    this.poles.instanceColor!.needsUpdate = this.boards.instanceColor!.needsUpdate = true;

    // The bricks: each leaves the old wall as it goes, lies on the grass, and lands on the new one.
    const spare = (COLOURS[type] ?? COLOURS[3]).map((c) => new Color(c));
    const tones = was.tones.length > 30 && w.tones.length > 30 ? null : spare;
    this.brickAt = [];
    const wide = x1 - x0;
    const deep = z1 - z0;
    const tall = old?.height ?? h;
    for (let i = 0; i < BRICKS; i++) {
      const a = hash(i) * (wide + deep * 2);
      const wall = a < wide ? new Vector3(x0 + a, 0, z1 - pad) : a < wide + deep ? new Vector3(x0 + pad, 0, z0 + (a - wide)) : new Vector3(x1 - pad, 0, z0 + (a - wide - deep));
      const out = 3 + hash(i + 500) * (6 + this.size * 4);
      const from = a < wide ? new Vector3(wall.x + (hash(i + 90) - 0.5) * 8, 0, z1 + out) : new Vector3(a < wide + deep ? x0 - out : x1 + out, 0, wall.z + (hash(i + 90) - 0.5) * 6);
      const k = i / BRICKS;
const yOut = this.olds ? tall * (1 - hash(i + 40)) : this.low + (h - this.low) * hash(i + 40);
      const yIn = Math.max(0.3, this.olds ? h * k : this.low + (h - this.low) * k);
      const row = this.olds ? yIn / h : (yIn - this.low) / Math.max(0.1, h - this.low);
      this.brickAt.push({
        from: from.setY(this.size * 0.3 + (i % 3) * this.size * 0.5),
        up: wall,
        yOut,
        yIn,
        spin: 3 + hash(i + 7) * 7,
        tOut: DOWN[0] + (DOWN[1] - DOWN[0]) * (1 - Math.min(1, yOut / tall)) * 0.85,
        tIn: UP[0] + (UP[1] - UP[0]) * this.reached(Math.min(0.98, Math.max(0.1, row * 0.88 + 0.1))),
      });
      // Half are the old one's colours, half the new one's.
      const of = i % 2 ? was.tones : w.tones;
      this.bricks.setColorAt(i, tones ? tones[i % 5 === 0 ? 1 : i % 7 === 0 ? 2 : 0] : of[Math.floor(hash(i + 12) * of.length)]);
    }
    this.bricks.instanceColor!.needsUpdate = true;
    this.bricks.count = BRICKS;
    this.root.visible = true;
    this.floors = Math.max(2, Math.min(6, Math.round(h / 6)));
    this.at(0);
  }

  /** How many times you hear bricks on the way up. */
  floors = 3;
  /**
   * How far up the walls are at a moment. Phase 35: one wave from the ground, never a floor and a pause. Its edge is
   * deep: bricks low in it are down while the ones above are still coming, so everything overlaps.
   */
  private raised(u: number) {
    return 0.55 * u + 0.45 * smooth(u);
  }
  /** When a height is reached: the other way round, for the bricks that land there. */
  private reached(row: number) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2;
      if (this.raised(m) < row) lo = m;
      else hi = m;
    }
    return lo;
  }
  private edge = 4; // how deep the wave's edge is (units)

  /** The moment (0 to 1 over the whole of coming home). Returns how far up the new one is, 0 to 1. */
  at(t: number): number {
    const h = this.news!.height;
    const tall = this.olds?.height ?? h;
    const [A, B] = DOWN; // down between these
    const [C, D] = UP; // up between these: it starts before the last of the old one is gone
    const down = smooth(span(t, A, B));
    const up = span(t, C, D);
    const raised = up < 1 ? this.raised(up) : 1;
    if (this.olds) {
      this.olds.cut.value.x = tall + 3 + this.edge - (tall + 6 + this.edge) * down;
      this.olds.group.visible = down < 1;
      this.news!.cut.value.x = -2 + (h + 6 + this.edge) * raised;
    } else {
      // (One line for both ways, so it turns round softly at the bottom.)
      const top = h + 3 + this.edge;
      this.news!.cut.value.x = top - (top - this.low) * down * (1 - raised);
    }
    const edge = this.news!.cut.value.x - this.edge / 2;
    for (const p of [this.olds, this.news]) for (const o of p?.wet ?? []) o.visible = p!.cut.value.x > 6;
    for (const p of [this.olds, this.news]) for (const { o, y } of p?.signs ?? []) o.visible = p!.cut.value.x - this.edge > y;
    const wash = span(t, D - 0.02, 1);
    this.wash.value.w = wash > 0 && wash < 1 ? -h * 0.1 + h * 1.35 * wash : -999;

    // Scaffolding, floor by floor; it comes down once the roof is on.
    const gone = span(t, D + 0.02, 0.97);
    for (const [mesh, list] of [[this.poles, this.poleAt], [this.boards, this.boardAt]] as const) {
      list.forEach((p, i) => {
        const k = smooth(span(t, 0.02 + (p.y / h) * 0.17, 0.02 + (p.y / h) * 0.17 + 0.09)) * (1 - smooth(span(gone, (1 - p.y / h) * 0.6, (1 - p.y / h) * 0.6 + 0.4)));
        this.m.copy(p.m);
        if (k < 0.999) this.m.scale(this.s.setScalar(Math.max(0.0001, k)));
        mesh.setMatrixAt(i, this.m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }

    const S = this.size;
    this.brickAt.forEach((b, i) => {
      const { tOut, tIn } = b;
      const fly = 0.17;
      let k = 0;
      if (t > tOut && t < tIn - fly) {
        const u = span(t, tOut, tOut + 0.17);
        this.v.copy(b.up).setY(b.yOut).lerp(b.from, u);
        this.v.y = b.yOut + (b.from.y - b.yOut) * u * u + Math.sin(u * Math.PI) * 1.2 * S;
        this.q.setFromAxisAngle(this.axis, (1 - u) * b.spin);
        k = 1;
      } else if (t >= tIn - fly && t < tIn) {
        const u = (t - tIn + fly) / fly;
        const e = u * u * (3 - 2 * u);
        const lift = Math.max(b.yIn - b.from.y, 0) * 0.25 + 2 * S;
        this.v.copy(b.from).lerp(b.up, e);
        this.v.y = b.from.y + (b.yIn - b.from.y) * Math.sin((e * Math.PI) / 2) + Math.sin(e * Math.PI) * lift;
        this.q.setFromAxisAngle(this.axis, (1 - e) * b.spin * 0.7);
        k = 1;
      }
      this.s.set(S * 1.05, S * 0.6, S * 0.7).multiplyScalar(k || 0.0001);
      this.m.compose(this.v, this.q, this.s);
      this.bricks.setMatrixAt(i, this.m);
    });
    this.bricks.instanceMatrix.needsUpdate = true;
    return Math.min(1, Math.max(0, edge / h));
  }

  end() {
    LUX.uBand.value.set(0, 0, 0);
    LUX.uKeen.value = 0;
    this.restore(this.olds);
    this.restore(this.news);
    this.olds = this.news = null;
    this.root.visible = false;
    this.bricks.count = this.poles.count = this.boards.count = 0;
  }

  dispose() {
    this.end();
    for (const c of this.cuts.values()) for (const m of c) m.dispose();
    this.oldDark.dispose();
    this.newDark.dispose();
    for (const m of [this.bricks, this.poles, this.boards]) {
      m.geometry.dispose();
      m.dispose();
    }
  }
}
