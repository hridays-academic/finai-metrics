// Phase 31: the town's people (models/folk.py), all of them drawn together.
//
// A walk is worked out from the feet up. A foot lands somewhere and stays on
// that very spot until it lifts, so nobody ever slides; the knees bend as they
// must, hips and shoulders turn against each other, the head looks about.
// Standing, waving, cheering and sitting are blends of the same body, so one
// thing flows into the next. Everyone is somewhere else in their step.
//
// Everybody's bones are rows of one small picture that the graphics card
// reads, so a crowd is a handful of draw calls.
import { BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DynamicDrawUsage, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, NearestFilter, type MeshDepthMaterial, PlaneGeometry, RGBAFormat, ShaderMaterial, SrcColorFactor, Vector3, ZeroFactor, type Camera } from "three";
import { write } from "./city";
import { boneDepth, type Lux } from "./lux";
import type { Model } from "./real";

export interface FolkInfo {
  looks: [string, number][];
  bones: [string, [number, number, number]][];
}
type P3 = [number, number, number];
export interface Goer {
  path?: P3[];
  at?: P3;
  face?: number;
  speed?: number;
  drift?: number;
  start?: number; // how far round the path they begin, 0 to 1
  cheer?: number;
  jump?: number;
  sit?: number; // how high the seat is
  wave?: boolean;
  look?: number; // which of the eighteen
}

const B = ["hips", "spine", "chest", "neck", "head", "eyes", "arm_l", "arm_r", "elb_l", "elb_r", "fore_l", "fore_r", "hand_l", "hand_r", "leg_l", "leg_r", "knee_l", "knee_r", "shin_l", "shin_r", "foot_l", "foot_r"] as const;
type Bone = (typeof B)[number];
const WIDE = B.length * 3;
const HIP = 1.02;
const THIGH = 0.42;
const SHIN = 0.4;
const ANKLE = 0.2;
const LX = 0.235;
/** How far one whole cycle (two steps) carries somebody of full height. */
export const STRIDE = 1.16;
const STANCE = 0.6;
const HALF = (STRIDE * STANCE) / 2;

/** Where the ankle goes, forward and up, as the foot turns about the part that touches the ground: the heel, or the ball. */
export function rolled(a: number): [number, number] {
  const c = Math.cos(a) - 1;
  const s = Math.sin(a);
  return a > 0 ? [0.2 * s - 0.2 * c, 0.2 * s + 0.2 * c] : [0.2 * s + 0.1 * c, 0.2 * c - 0.1 * s];
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A path with its corners rounded off, measured along its length. */
class Way {
  private x: number[] = [];
  private y: number[] = [];
  private z: number[] = [];
  private d: number[] = [0];
  readonly length: number;
  constructor(p: P3[]) {
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n];
      const b = p[i];
      const c = p[(i + 1) % n];
      const la = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const lc = Math.hypot(c[0] - b[0], c[2] - b[2]) || 1;
      const r = Math.min(1.1, la * 0.49, lc * 0.49);
      const ax = b[0] + ((a[0] - b[0]) / la) * r;
      const az = b[2] + ((a[2] - b[2]) / la) * r;
      const cx = b[0] + ((c[0] - b[0]) / lc) * r;
      const cz = b[2] + ((c[2] - b[2]) / lc) * r;
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const u = 1 - t;
        this.x.push(u * u * ax + 2 * u * t * b[0] + t * t * cx);
        this.z.push(u * u * az + 2 * u * t * b[2] + t * t * cz);
        this.y.push(b[1]);
      }
    }
    this.x.push(this.x[0]);
    this.y.push(this.y[0]);
    this.z.push(this.z[0]);
    for (let i = 1; i < this.x.length; i++) this.d.push(this.d[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]));
    this.length = this.d[this.d.length - 1] || 1;
  }
  private hint = 0;
  at(s: number, out: { x: number; y: number; z: number; dir: number }) {
    const d = ((s % this.length) + this.length) % this.length;
    let lo = 0;
    let hi = this.d.length - 1;
    if (this.d[this.hint] <= d && d <= (this.d[this.hint + 1] ?? -1)) lo = this.hint;
    else
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (this.d[m] <= d) lo = m;
        else hi = m;
      }
    this.hint = lo;
    const j = Math.min(lo + 1, this.x.length - 1);
    const k = clamp((d - this.d[lo]) / Math.max(1e-5, this.d[j] - this.d[lo]));
    out.x = this.x[lo] + (this.x[j] - this.x[lo]) * k;
    out.y = this.y[lo] + (this.y[j] - this.y[lo]) * k;
    out.z = this.z[lo] + (this.z[j] - this.z[lo]) * k;
    if (j > lo && this.d[j] - this.d[lo] > 1e-5) out.dir = Math.atan2(this.x[j] - this.x[lo], this.z[j] - this.z[lo]);
  }
}

interface Foot {
  x: number; // where it is, in the world
  z: number;
  y: number;
  turn: number; // which way it points
  toe: number;
  fx: number; // where it left from
  fz: number;
  ft: number;
  up: boolean;
  t: number; // a step taken while standing: how far along
}

interface One {
  look: number;
  h: number;
  seed: number;
  drift: number;
  own: number; // their own time: it stands still while they do
  close: boolean; // near enough to your plot to notice what happens there
  way: Way | null;
  go: Goer;
  gone: number;
  x: number;
  y: number;
  z: number;
  dir: number;
  speed: number;
  k: number; // 0 standing, 1 walking
  cheer: number;
  wave: number;
  sit: number;
  feet: [Foot, Foot];
  fresh: boolean;
}

/** A turning, kept as nine numbers by rows. */
type R3 = Float64Array;
const r3 = (): R3 => new Float64Array(9);
function euler(o: R3, x: number, y: number, z: number) {
  // Turned about z first, then x, then y.
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  o[0] = cy * cz + sy * sx * sz;
  o[1] = -cy * sz + sy * sx * cz;
  o[2] = sy * cx;
  o[3] = cx * sz;
  o[4] = cx * cz;
  o[5] = -sx;
  o[6] = -sy * cz + cy * sx * sz;
  o[7] = sy * sz + cy * sx * cz;
  o[8] = cy * cx;
}
function mul(o: R3, a: R3, b: R3) {
  for (let i = 0; i < 3; i++) {
    const p = a[i * 3], q = a[i * 3 + 1], r = a[i * 3 + 2];
    o[i * 3] = p * b[0] + q * b[3] + r * b[6];
    o[i * 3 + 1] = p * b[1] + q * b[4] + r * b[7];
    o[i * 3 + 2] = p * b[2] + q * b[5] + r * b[8];
  }
}

export class Folk {
  readonly root = new Group();
  readonly bones: { value: DataTexture };
  readonly shade: Mesh;
  private data: Float32Array<ArrayBuffer>;
  private nothing = new MeshBasicMaterial();
  private sets: { mesh: Mesh; geo: InstancedBufferGeometry; who: InstancedBufferAttribute; n: number }[][] = []; // [size][look]
  /** The usual size again, drawn for shadows only, for people whose close version is on screen. */
  private under: { mesh: Mesh; geo: InstancedBufferGeometry; who: InstancedBufferAttribute; n: number }[] = [];
  private shadeAt!: InstancedBufferAttribute;
  private list: One[] = [];
  private rest: Record<Bone, Vector3>;
  private R = Object.fromEntries(B.map((b) => [b, r3()])) as Record<Bone, R3>;
  private P = Object.fromEntries(B.map((b) => [b, new Float64Array(3)])) as Record<Bone, Float64Array>;
  private body = r3();
  private tmp = r3();
  private spot = { x: 0, y: 0, z: 0, dir: 0 };
  /** 0 to 1: everyone throws their arms up and hops. */
  joy = 0;
  /** Something worth looking at: heads turn to it, and with `stop` people stand still and face it. */
  gaze: { x: number; z: number; stop: boolean } | null = null;
  private seen = { x: 0, z: 0, stop: false }; // what they last looked at, while they turn back
  private heed = 0;
  private turnNo = 0;

  /** sizes: the close, usual and far versions, whichever have arrived (the rest stand in for each other). */
  constructor(sizes: (Model | null)[], readonly info: FolkInfo, lux: Lux, readonly max: number, casts = true, own: (Model | null)[] = []) {
    this.data = new Float32Array(WIDE * max * 4);
    const t = new DataTexture(this.data, WIDE, max, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter;
    t.needsUpdate = true;
    this.bones = { value: t };
    this.rest = Object.fromEntries(info.bones.map(([n, p]) => [n, new Vector3(...p)])) as Record<Bone, Vector3>;
    const mat = lux.material("solid", null, { bones: this.bones });
    const depth = casts ? boneDepth(this.bones) : null;
    // The bones' order in the models may differ from ours: the picture keeps the models' order.
    this.order = info.bones.map(([n]) => B.indexOf(n as Bone));
    this.mat = mat;
    this.depth = depth;
    sizes.forEach((m, q) => {
      this.sets[q] = [];
      if (m) this.give(q, m);
      const more = own[q];
      if (more) this.give(q, more);
    });
    // The soft dark patch under each of them.
    this.shade = this.patch();
    this.root.add(this.shade);
  }
  private mat: ShaderMaterial;
  private depth: MeshDepthMaterial | null;

  /** A size that has just arrived. What is new to draw is returned. */
  give(q: number, m: Model): Mesh[] {
      const { info, max, mat, depth } = this;
      const casts = !!depth;
      const out: Mesh[] = [];
      info.looks.forEach(([name], i) => {
        const src = m.root.getObjectByName(`${name}-body-mesh`) as Mesh | undefined;
        if (!src) return;
        src.updateWorldMatrix(true, false);
        const g = new InstancedBufferGeometry();
        const from = src.geometry as BufferGeometry;
        g.index = from.index;
        for (const k of ["normal", "uv", "color", "_mat", "_bone"]) g.setAttribute(k, from.getAttribute(k));
        // Real sizes, and back in the middle (they are baked standing in a row).
        const p = from.getAttribute("position");
        const pos = new Float32Array(p.count * 3);
        const v = new Vector3();
        const off = Math.round(new Vector3().setFromMatrixPosition(src.parent!.matrixWorld).x / 6) * 6;
        for (let j = 0; j < p.count; j++) {
          v.fromBufferAttribute(p, j).applyMatrix4(src.matrixWorld);
          pos[j * 3] = v.x - off;
          pos[j * 3 + 1] = v.y;
          pos[j * 3 + 2] = v.z;
        }
        g.setAttribute("position", new BufferAttribute(pos, 3));
        const who = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
        who.setUsage(DynamicDrawUsage);
        g.setAttribute("iWho", who);
        g.instanceCount = 0;
        const mesh = new Mesh(g, mat);
        mesh.frustumCulled = false;
        // (Up close their shadow is cast by the usual size, which nobody could tell apart: see tick.)
        mesh.castShadow = casts && q > 0;
        mesh.visible = false;
        if (depth) mesh.customDepthMaterial = depth;
        this.root.add(mesh);
        out.push(mesh);
        this.sets[q][i] = { mesh, geo: g, who, n: 0 };
        if (q === 1 && casts) {
          const g2 = new InstancedBufferGeometry();
          g2.index = g.index;
          for (const k of ["position", "_bone"]) g2.setAttribute(k, g.getAttribute(k));
          const who2 = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
          who2.setUsage(DynamicDrawUsage);
          g2.setAttribute("iWho", who2);
          const m2 = new Mesh(g2, this.nothing);
          m2.frustumCulled = false;
          m2.castShadow = true;
          m2.layers.set(1); // (only the shadow picture sees it: lux.ts)
          m2.visible = false;
          m2.customDepthMaterial = depth!;
          this.root.add(m2);
          this.under[i] = { mesh: m2, geo: g2, who: who2, n: 0 };
        }
      });
      return out;
  }

  private patch(): Mesh {
    const max = this.max;
    const quad = new PlaneGeometry(2.4, 2.1).rotateX(-Math.PI / 2);
    const sg = new InstancedBufferGeometry();
    sg.index = quad.index;
    sg.setAttribute("position", quad.getAttribute("position"));
    this.shadeAt = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.shadeAt.setUsage(DynamicDrawUsage);
    sg.setAttribute("iAt", this.shadeAt);
    sg.instanceCount = 0;
    const shade = new Mesh(
      sg,
      new ShaderMaterial({
        vertexShader: "attribute vec4 iAt; varying vec2 vP; varying float vK; void main(){ vP = position.xz; vK = iAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(position.x * iAt.y + iAt.x, 0.075, position.z * iAt.y + iAt.z, 1.0); }",
        fragmentShader: "varying vec2 vP; varying float vK; void main(){ float d = length(vP / vec2(1.0, 0.82)); float a = 1.0 - smoothstep(0.16, 1.1, d); gl_FragColor = vec4(vec3(1.0 - 0.5 * a * a * vK), 1.0); }",
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: ZeroFactor,
        blendDst: SrcColorFactor,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      })
    );
    shade.frustumCulled = false;
    shade.renderOrder = 1;
    return shade;
  }
  private order: number[];
  /** Who is about, when it isn't simply everybody: a place's own people come round more often. */
  pick: number[] = [];

  set(list: Goer[]) {
    const n = this.pick.length || this.info.looks.length;
    this.list = list.slice(0, this.max).map((go, i) => {
      const turn = ((i * 7 + (i / n) * 3) | 0) % n;
      const look = go.look !== undefined ? go.look % this.info.looks.length : (this.pick[turn] ?? turn);
      const way = go.path && go.path.length > 1 ? new Way(go.path) : null;
      const foot = (): Foot => ({ x: 0, z: 0, y: 0, turn: 0, toe: 0, fx: 0, fz: 0, ft: 0, up: false, t: 1 });
      const o: One = { look, h: this.info.looks[look][1], seed: (i * 0.618034 + 0.137) % 1, way, go, gone: (go.start ?? 0) * (way?.length ?? 0), x: go.at?.[0] ?? 0, y: go.at?.[1] ?? 0, z: go.at?.[2] ?? 0, dir: go.face ?? 0, speed: 0, drift: 0, own: 0, close: false, k: way ? 1 : 0, cheer: go.cheer ?? 0, wave: 0, sit: go.sit ? 1 : 0, feet: [foot(), foot()], fresh: true };
      return o;
    });
    const [x0, z0, x1, z1] = this.home;
    for (const o of this.list) o.close = (o.go.path ?? [o.go.at ?? [1e6, 0, 0]]).some((p) => p[0] > x0 - 6 && p[0] < x1 + 6 && p[2] > z0 && p[2] < z1 + 4);
    this.tick(0, 0, null, true);
  }
  get people(): readonly One[] {
    return this.list;
  }

  /** Somebody the studio moves by hand. */
  walk(i: number, x: number, z: number, dir: number, gone: number, speed: number) {
    const o = this.list[i];
    Object.assign(o, { x, z, dir, speed });
    o.gone = gone;
  }

  /** Your plot and across the street (x0, z0, x1, z1). */
  home = [0, 0, 0, 0];
  /** They step aside while the town grows: 0 nobody, 1 all of them. */
  big = 1;
  /** px: how many pixels tall something one unit high is, one unit away. */
  tick(t: number, dt: number, camera: Camera | null, all = false, px = 1600) {
    this.turnNo++;
    const every = [...this.sets.flat(), ...this.under].filter((x) => !!x);
    for (const x of every) x.n = 0;
    const cam = camera?.position;
    if (this.gaze) Object.assign(this.seen, this.gaze);
    this.heed += clamp((this.gaze ? 1 : 0) - this.heed, -dt / 0.9, dt / 0.6);
    const heed = smooth(this.heed);
    let sn = 0;
    this.list.forEach((o, i) => {
      if (o.way) {
        // Everyone on the same way round goes at the same pace, a little faster and slower by turns. They stop together too.
        const go = (1 - this.joy) * (o.close && this.seen.stop ? 1 - heed : 1);
        o.own += dt * go;
        const w = 0.23 + 0.11 * o.seed;
        const at = (o.go.drift ?? 0) * Math.sin(o.own * w + o.seed * 40);
        o.speed = ((o.go.speed ?? 1.6) * 0.93 + (o.go.drift ?? 0) * w * Math.cos(o.own * w + o.seed * 40)) * go;
        o.gone += (o.go.speed ?? 1.6) * 0.93 * go * dt + at - o.drift;
        o.drift = at;
        this.spot.dir = o.dir;
        o.way.at(o.gone, this.spot);
        o.x = this.spot.x;
        o.y = this.spot.y;
        o.z = this.spot.z;
        // The body comes round a little after the feet set off.
        if (o.speed < 0.05 && o.close && this.seen.stop && heed > 0.9) this.spot.dir = Math.atan2(this.seen.x - o.x, this.seen.z - o.z);
        let d = this.spot.dir - o.dir;
        d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
        o.dir = o.fresh || !dt ? this.spot.dir : o.dir + d * (1 - Math.exp(-dt * (o.speed < 0.6 ? 3.5 : 9)));
      } else if (o.close && this.seen.stop && !o.go.sit && (this.heed > 0 || o.dir !== (o.go.face ?? 0))) {
        // Somebody standing turns round to it, and back again.
        const d = wrap((this.heed > 0.5 ? Math.atan2(this.seen.x - o.x, this.seen.z - o.z) : (o.go.face ?? 0)) - o.dir);
        o.dir = Math.abs(d) < 0.01 && this.heed === 0 ? (o.go.face ?? 0) : o.dir + d * (1 - Math.exp(-dt * 3));
      }
      if (this.big <= 0) return;
      const away = cam ? Math.hypot(cam.x - o.x, cam.y - o.y - 1.5, cam.z - o.z) : 40;
      const tall = (3 * o.h * px) / Math.max(away, 0.5);
      // Tiny figures are worked out every second picture; nobody can tell.
      if (all || tall > 34 || ((i + this.turnNo) & 1) === 0) this.pose(o, i, t, tall > 34 ? dt : dt * 2);
      // (On your plot and across the street the full figure, from much further off.)
      const near = o.x > this.home[0] && o.x < this.home[2] && o.z > this.home[1] && o.z < this.home[3] ? 110 : 330;
      const q = tall > near ? 0 : tall > 74 ? 1 : 2;
      const set = this.sets[q]?.[o.look] ?? this.sets[1]?.[o.look] ?? this.sets[2]?.[o.look] ?? this.sets[0]?.[o.look];
      if (!set) return;
      write(set.who, set.n++, 4, (j) => (j === 0 ? i : j === 1 ? o.seed : 0));
      if (set === this.sets[0]?.[o.look]) {
        const u = this.under[o.look];
        if (u) write(u.who, u.n++, 4, (j) => (j === 0 ? i : j === 1 ? o.seed : 0));
      }
      this.shadeAt.setXYZW(sn++, o.x, o.h, o.z, o.y < 0.6 ? this.big : 0);
    });
    for (const x of every) {
      x.geo.instanceCount = x.n;
      x.mesh.visible = x.n > 0;
    }
    (this.shade.geometry as InstancedBufferGeometry).instanceCount = sn;
    this.shadeAt.needsUpdate = true;
    this.bones.value.needsUpdate = true;
  }

  private pose(o: One, row: number, t: number, dt: number) {
    const near = (rate: number) => (o.fresh ? 1 : 1 - Math.exp(-dt * rate));
    const s = o.seed * 40;
    const walking = o.speed > 0.05;
    o.k += ((walking ? 1 : 0) - o.k) * near(6);
    const joy = Math.max(o.go.cheer ?? 0, this.joy);
    o.cheer += (joy - o.cheer) * near(7);
    // Somebody standing gives a wave now and then.
    const wants = o.go.wave || (!walking && !o.go.sit && (t * 0.11 + o.seed * 7) % 1 < 0.16 && o.seed > 0.4) ? 1 : 0;
    o.wave += (wants * (1 - o.cheer) - o.wave) * near(5);
    o.sit += ((o.go.sit ? 1 : 0) - o.sit) * near(4);
    const k = o.k;
    const h = o.h;
    const cyc = o.gone / (STRIDE * h) + o.seed * 3.7;
    const w = cyc * Math.PI * 2;
    const idle = (1 - k) * (1 - o.sit * 0.6);
    const breathe = Math.sin(t * 1.7 + s);
    const sway = Math.sin(t * 0.43 + s) * idle;
    const hop = Math.max(o.go.jump ?? 0, this.joy) * Math.abs(Math.sin(t * 5.2 + s)) * 0.55;
    const { R, P, rest, body, tmp } = this;
    euler(body, 0, o.dir, 0);

    // ---- Feet first: each stays where it landed. In the world's own numbers.
    const fx = Math.sin(o.dir);
    const fz = Math.cos(o.dir);
    const sideX = fz;
    const sideZ = -fx;
    const ahead = o.sit * 0.46 * h;
    o.feet.forEach((f, i) => {
      const sd = i ? -1 : 1;
      const u = (((cyc + (i ? 0.5 : 0)) % 1) + 1) % 1;
      const out = (LX + idle * 0.035) * h * sd;
      const homeX = o.x + sideX * out + fx * (ahead + 0.02 * sd * h);
      const homeZ = o.z + sideZ * out + fz * (ahead + 0.02 * sd * h);
      const splay = o.dir + sd * (0.06 + idle * 0.12);
      if (o.fresh) {
        const z = walking ? (u < STANCE ? HALF * (1 - (2 * u) / STANCE) : HALF * (-1 + (2 * (u - STANCE)) / (1 - STANCE))) * h : 0;
        f.x = f.fx = homeX + fx * z;
        f.z = f.fz = homeZ + fz * z;
        f.turn = f.ft = splay;
        f.up = walking && u >= STANCE;
        f.t = 1;
      }
      f.toe = 0;
      f.y = 0;
      if (walking) {
        f.t = 1;
        if (u >= STANCE) {
          if (!f.up) {
            f.up = true;
            f.fx = f.x;
            f.fz = f.z;
            f.ft = f.turn;
          }
          const v = (u - STANCE) / (1 - STANCE);
          // It lands a half step ahead of where the body will be by then.
          const reach = (HALF + (1 - v) * (1 - STANCE) * STRIDE) * h;
          const e = smooth(clamp(v * 1.04));
          f.x = f.fx + (homeX + fx * reach - f.fx) * e;
          f.z = f.fz + (homeZ + fz * reach - f.fz) * e;
          f.turn = f.ft + wrap(splay - f.ft) * e;
          f.y = 0.15 * Math.sin(Math.PI * v) * h;
          f.toe = 0.78 * (1 - smooth(clamp(v * 1.8))) - 0.34 * smooth(clamp(v * 1.8 - 0.8));
        } else {
          f.up = false;
          const v = u / STANCE;
          // Down on the heel, flat, then off the toe: it turns about the part that touches.
          f.toe = v < 0.18 ? -0.34 * (1 - v / 0.18) : v > 0.5 ? 0.78 * smooth((v - 0.5) / 0.5) : 0;
        }
      } else {
        // Coming to a stand, one foot at a time steps back under the body.
        const other = o.feet[1 - i];
        if (f.t >= 1 && other.t >= 1 && (Math.hypot(f.x - homeX, f.z - homeZ) > 0.07 * h || Math.abs(wrap(f.turn - splay)) > 0.3)) {
          f.t = 0;
          f.fx = f.x;
          f.fz = f.z;
          f.ft = f.turn;
        }
        if (f.t < 1) {
          f.t = Math.min(1, f.t + dt / 0.28);
          const e = smooth(f.t);
          f.x = f.fx + (homeX - f.fx) * e;
          f.z = f.fz + (homeZ - f.fz) * e;
          f.turn = f.ft + wrap(splay - f.ft) * e;
          f.y = Math.sin(Math.PI * f.t) * 0.09 * h;
        }
        f.up = false;
      }
    });

    // ---- The body: up over each planted foot, hips and shoulders turning against each other.
    const seat = o.go.sit ? Math.max(0.2, o.go.sit / h + 0.1) : HIP;
    const bob = (0.05 * Math.abs(Math.sin(w - 0.3)) - 0.055) * k;
    let lift = bob + breathe * 0.004 - Math.abs(sway) * 0.012 - 0.05 * o.cheer * (1 - hop) + hop + (seat - HIP) * o.sit;
    const yaw = 0.17 * Math.sin(w + 0.35) * k;
    const roll = 0.05 * Math.cos(w - 0.2) * k + sway * 0.035;
    const side = (0.035 * Math.cos(w - 0.2) * k + sway * 0.045) * h;
    // Never so high that a planted foot is out of the leg's reach.
    if (o.sit < 0.5 && hop < 0.01)
      o.feet.forEach((f, i) => {
        if (f.up) return;
        const sd = i ? -1 : 1;
        const [rf, ru] = rolled(f.toe);
        const j = side + LX * h * sd;
        const wide = Math.hypot(f.x + Math.sin(f.turn) * rf * h - o.x - sideX * j - fx * LX * h * -sd * yaw, f.z + Math.cos(f.turn) * rf * h - o.z - sideZ * j - fz * LX * h * -sd * yaw) / h;
        const most = Math.sqrt(Math.max(0.2, (THIGH + SHIN - 0.004) ** 2 - wide * wide)) + ANKLE + ru + f.y / h;
        lift = Math.min(lift, most - HIP - 0.012);
      });
    const put = (b: Bone, up: Bone, x: number, y: number, z: number) => {
      const a = P[up];
      const m = R[up];
      const r = rest[b];
      const q = rest[up];
      const dx = (r.x - q.x) * h, dy = (r.y - q.y) * h, dz = (r.z - q.z) * h;
      P[b][0] = a[0] + m[0] * dx + m[1] * dy + m[2] * dz;
      P[b][1] = a[1] + m[3] * dx + m[4] * dy + m[5] * dz;
      P[b][2] = a[2] + m[6] * dx + m[7] * dy + m[8] * dz;
      euler(tmp, x, y, z);
      mul(R[b], m, tmp);
    };
    P.hips[0] = o.x + sideX * side;
    P.hips[1] = o.y + (rest.hips.y + lift) * h;
    P.hips[2] = o.z + sideZ * side;
    euler(tmp, 0.03 * k - 0.1 * o.sit, yaw, roll);
    mul(R.hips, body, tmp);
    put("spine", "hips", 0.035 * k + breathe * 0.006 + 0.05 * o.sit, -yaw * 0.95, -roll * 0.9);
    put("chest", "spine", 0.02 * k - breathe * 0.014 - 0.1 * o.cheer, -yaw * 1.15, -roll * 0.7);
    // Looking about: a glance held for a moment, then another way.
    const g = t * 0.32 + o.seed * 9;
    const gi = Math.floor(g);
    const glance = (n: number) => Math.sin((gi + n) * 12.9898 + s) * 0.62;
    const e = smooth(clamp((g - gi) * 5));
    const free = (glance(0) + (glance(1) - glance(0)) * e) * (1 - 0.55 * k) * (1 - 0.6 * o.wave);
    const to = o.close ? smooth(this.heed) : 0;
    const look = free + (clamp(wrap(Math.atan2(this.seen.x - o.x, this.seen.z - o.z) - o.dir), -1.25, 1.25) - free) * to;
    const nod = Math.sin((gi + e) * 4.7 + s) * 0.05 - 0.16 * o.cheer;
    put("neck", "chest", -0.02 * k + nod * 0.4, yaw * 0.55 + look * 0.35, roll * 0.4);
    put("head", "neck", -0.03 * k + nod * 0.6, yaw * 0.6 + look * 0.65, roll * 0.3 + Math.sin(t * 0.6 + s) * 0.03 * idle + o.wave * 0.07);
    put("eyes", "head", 0, 0, 0);
    const blink = (t + s) % 3.9;
    const shut = blink < 0.14 ? Math.max(0.08, Math.abs(blink / 0.07 - 1)) : 1;
    if (shut < 1) for (const n of [1, 4, 7]) R.eyes[n] *= shut;

    // ---- Arms: each swings with the other leg; the elbow gives as it comes forward.
    for (const [n, sd] of [["l", 1], ["r", -1]] as const) {
      const sw = Math.sin(w + (sd > 0 ? Math.PI : 0) + 0.35);
      const raise = o.cheer;
      const hi = sd < 0 ? o.wave : 0;
      const x = (-sw * 0.52 * k + 0.02 + breathe * 0.01) * (1 - raise) * (1 - hi) - 0.55 * o.sit * (1 - raise) - 0.1 * hi;
      const z = sd * (0.035 + 0.05 * idle) + sd * raise * (2.72 + 0.16 * Math.sin(t * 9 + s + sd)) + sd * hi * 2.5;
      put(`arm_${n}`, "chest", x, 0, z);
      const bend = -(0.14 + (0.34 - 0.26 * sw) * k) * (1 - raise * 0.6) * (1 - hi) - 0.55 * o.sit * (1 - raise);
      const wag = hi * (0.35 + 0.42 * Math.sin(t * 7.5 + s)) * sd + raise * 0.12 * Math.sin(t * 9 + s) * sd;
      put(`elb_${n}`, `arm_${n}`, bend / 2, 0, wag / 2);
      put(`fore_${n}`, `arm_${n}`, bend, 0, wag);
      put(`hand_${n}`, `fore_${n}`, -0.05 - 0.1 * sw * k, 0, wag * 0.3);
    }

    // ---- Legs: from the hip to the foot, the knee wherever that puts it.
    o.feet.forEach((f, i) => {
      const n = i ? "r" : "l";
      const m = R.hips;
      const r = rest[`leg_${n}`];
      const q = rest.hips;
      const dx = r.x * h, dy = (r.y - q.y) * h;
      const px = P.hips[0] + m[0] * dx + m[1] * dy;
      const py = P.hips[1] + m[3] * dx + m[4] * dy;
      const pz = P.hips[2] + m[6] * dx + m[7] * dy;
      const [rf, ru] = rolled(f.toe);
      const ax = f.x + Math.sin(f.turn) * rf * h - px, az = f.z + Math.cos(f.turn) * rf * h - pz;
      const fwd = ax * fx + az * fz;
      const lat = ax * sideX + az * sideZ;
      const down = py - (o.y + f.y + (hop + ANKLE + ru) * h);
      const L = Math.hypot(down, lat);
      const A = THIGH * h, C = SHIN * h;
      const far = Math.min(A + C - 0.002, Math.hypot(L, fwd));
      const knee = Math.PI - Math.acos(clamp((A * A + C * C - far * far) / (2 * A * C), -1, 1));
      const lead = Math.acos(clamp((A * A + far * far - C * C) / (2 * A * far), -1, 1));
      const thigh = -(Math.atan2(fwd, L) + lead);
      const spread = Math.atan2(lat, Math.max(down, 0.01));
      const turn = wrap(f.turn - o.dir);
      const leg = P[`leg_${n}`];
      leg[0] = px;
      leg[1] = py;
      leg[2] = pz;
      // Sideways first, then forwards, so the leg stays under the hip.
      euler(tmp, 0, 0, spread);
      mul(R[`knee_${n}`], body, tmp);
      euler(tmp, thigh, 0, 0);
      mul(R[`leg_${n}`], R[`knee_${n}`], tmp);
      put(`knee_${n}`, `leg_${n}`, knee / 2, 0, 0);
      put(`shin_${n}`, `leg_${n}`, knee, 0, 0);
      put(`foot_${n}`, `shin_${n}`, 0, 0, 0);
      // The sole lies flat on the ground, whatever the leg does.
      euler(tmp, f.toe, turn, 0);
      mul(R[`foot_${n}`], body, tmp);
    });

    // ---- Into the picture the graphics card reads.
    const d = this.data;
    const { big } = this;
    let at = row * WIDE * 4;
    for (const bi of this.order) {
      const b = B[bi];
      const m = R[b];
      const p = P[b];
      const r = rest[b];
      for (let j = 0; j < 3; j++) {
        const a = m[j * 3] * h, c = m[j * 3 + 1] * h, e2 = m[j * 3 + 2] * h;
        const foot = j === 0 ? o.x : j === 1 ? o.y : o.z;
        d[at++] = a * big;
        d[at++] = c * big;
        d[at++] = e2 * big;
        d[at++] = foot + (p[j] - (a * r.x + c * r.y + e2 * r.z) - foot) * big;
      }
    }
    o.fresh = false;
  }

  dispose() {
    for (const x of [...this.sets.flat(), ...this.under]) x?.geo.dispose();
    this.nothing.dispose();
    this.shade.geometry.dispose();
    (this.shade.material as ShaderMaterial).dispose();
    this.bones.value.dispose();
  }
}

const wrap = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

