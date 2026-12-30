import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, FrontSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Points, Quaternion, type Ray, ShaderMaterial, Vector3, type IUniform, type Material } from "three";
import { S, type Kit, piece } from "./kit";
import { FIT, Mesher } from "./mesher";

// Phase 26, made anew in phase 35: the coin pile, the score you can see. A
// shaped heap lies underneath and a few hundred real coins lie on it, so it
// looks like thousands. Every place, tilt, bounce and roll comes from a coin's
// number, never from chance: the same score always makes the same pile.
// Pretend coins: no currency sign, nothing to buy, spend, win or lose.

export const COIN_R = 1.24;
const COIN_T = 0.34;
const MAX = 430; // coins lying on the largest heap
const LOOSE = 170; // and in the air at once, at most
/** Under those lie plainer ones, close together, so that between two coins there is always another: they are counted from here. */
const UNDER = 5000;
const DEEP = 640;
const underFor = (score: number) => (score > 60 ? Math.round(DEEP * Math.min(1, (pileSize(score).r / 13.4) ** 1.6 * 1.1)) : 0);
const SCORE = 500;

/** Score, height, reach. Knee-high, a person, over the shop door, the first-floor windows, a hill, a house. */
const SIZES: [number, number, number][] = [[0, 0, 0.6], [25, 0.75, 2], [50, 1.25, 2.9], [100, 2.7, 4.2], [200, 5.3, 6.8], [300, 8.6, 9.2], [400, 11.8, 11.8], [500, 15.6, 13.4]];

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** How high and how wide the pile is for a score. */
export function pileSize(score: number): { h: number; r: number } {
  const s = clamp(score, 0, SCORE);
  let i = 1;
  while (i < SIZES.length - 1 && SIZES[i][0] < s) i++;
  const [a, b] = [SIZES[i - 1], SIZES[i]];
  const k = (s - a[0]) / (b[0] - a[0]);
  return { h: a[1] + (b[1] - a[1]) * k, r: a[2] + (b[2] - a[2]) * k };
}
/** How many coins you can see lying on it. */
export function coinsFor(score: number): number {
  if (score <= 0) return 0;
  const { h, r } = pileSize(score);
  return Math.min(MAX, Math.max(Math.round(score / 5), Math.round((2.3 * Math.PI * r * Math.hypot(r, h)) / (Math.PI * COIN_R * COIN_R))));
}
/** Coins that rolled away and lie on the ground round about: three for each whole hundred. */
export const straysFor = (score: number) => Math.floor(clamp(score, 0, SCORE) / 100) * 3;

/** How far out the heap goes in a direction. From 350 it spills towards the pavement. */
function reach(a: number, r: number, score: number) {
  const front = Math.max(0, Math.sin(a)); // (z towards you)
  return r * (1 + 0.07 * Math.sin(2 * a + 1.1) + 0.04 * Math.sin(5 * a + 2.3) + 0.14 * smooth(clamp((score - 320) / 120)) * front * front);
}
/** The heap's height, u from the middle (0) to its edge (1). */
function rise(u: number, a: number, h: number) {
  const cone = 1.07 - Math.sqrt(u * u * 0.98 + 0.026);
  const lumps = 0.035 * Math.sin(3 * a + 7 * u) + 0.028 * Math.sin(5 * a - 9 * u + 1.7);
  return h * Math.max(0, cone + lumps * Math.min(1, (1 - u) * 5) * u);
}

interface Lie {
  at: Vector3;
  turn: Quaternion;
}

/** A coin's middle and how it lies, for a pile of this score. */
const UP = new Vector3(0, 1, 0);
export function lieOf(i: number, score: number, out: Lie = { at: new Vector3(), turn: new Quaternion() }): Lie {
  const { h, r } = pileSize(score);
  // (Two steps that never line up fill a circle evenly however many there are.)
  const v = (0.5 + (i + 1) * 0.7548776662) % 1;
  // (Of those underneath, two in five lie round its foot.)
  const u = i < UNDER ? Math.sqrt(v) * 0.97 : i % 5 < 2 ? 0.86 + 0.14 * v : Math.sqrt(v);
  const a = ((0.5 + (i + 1) * 0.569840291) % 1) * Math.PI * 2;
  const at = (q: number, b: number, v: Vector3) => v.set(Math.cos(b) * q * reach(b, r, score), rise(q, b, h), Math.sin(b) * q * reach(b, r, score));
  const here = at(u, a, out.at);
  const e = 0.06;
  N.crossVectors(at(u, a + e, T1).sub(here), at(Math.min(1, u + e), a, T2).sub(here)).normalize();
  if (N.y < 0) N.negate();
  // Coins lie a little flatter than the slope, each its own way, one over another like slates.
  N.lerp(UP, 0.3).normalize();
  const w = hash(i + 5) * Math.PI * 2;
  const lean = (0.1 + 0.32 * hash(i + 9)) * (h > 1 ? 1 : 0.6);
  N.x += Math.cos(w) * lean;
  N.z += Math.sin(w) * lean;
  N.normalize();
  out.turn.setFromUnitVectors(UP, N).multiply(Q.setFromAxisAngle(UP, hash(i + 13) * 6.283));
  here.addScaledVector(N, i < UNDER ? COIN_T * (0.2 + 1.5 * ((i * 0.618034) % 1)) : -COIN_T * 0.9 * hash(i + 17));
  // None goes into the ground: its lowest edge lies on it.
  here.y = Math.max(here.y, 0.03 + (COIN_T / 2) * N.y + COIN_R * Math.sqrt(Math.max(0, 1 - N.y * N.y)));
  return out;
}
/** Where a coin that rolled away lies, and the way it took. `room`: how far in front of the middle the pavement's walkers begin. */
function strayOf(i: number, score: number, room: number, out: Lie): Lie & { a: number } {
  const own = (Math.floor(i / 3) + 1) * 100; // the hundred that brought it
  const { r } = pileSize(Math.max(own, score));
  const a = 0.35 + (((i * 0.381966) % 1) * 0.92 + 0.02) * (Math.PI - 0.7);
  const d = r * 1.22 + 1.6 + 3.4 * hash(i + 71);
  out.at.set(Math.cos(a) * d, 0.03 + COIN_T / 2, Math.min(Math.sin(a) * d, room - COIN_R - 0.3));
  out.turn.setFromAxisAngle(UP, hash(i + 77) * 6.283);
  return { ...out, a };
}
const N = new Vector3();
const T1 = new Vector3();
const T2 = new Vector3();
const Q = new Quaternion();
const Q2 = new Quaternion();

const GOLD = { c: 0xffb42a, r: 0.34, m: 0.9 };
/** One coin: thick, a raised rim with a worn edge, a stamped tower standing on a line. */
export function coinShape(light: boolean, seg = light ? 12 : 26) {
  const was = FIT.on;
  FIT.on = false;
  const m = new Mesher();
  const r = COIN_R;
  const h = COIN_T / 2;
  m.use(GOLD);
  const side = (s: 1 | -1): [number, number, number, number][] => [
    [r, s * h * 0.62, 1, 0],
    [r * 0.985, s * h * 0.9, 0.7, s * 0.7],
    [r * 0.95, s * h, 0, s],
    [r * 0.86, s * h, 0, s],
    [r * 0.81, s * h * 0.66, 0.25, s],
    [0, s * h * 0.66, 0, s],
  ];
  m.lathe(0, 0, 0, side(-1).slice(3).reverse(), seg);
  m.lathe(0, 0, 0, side(1).slice(3), seg);
  // The rim is what other coins rub against: paler and smoother than the rest.
  m.use({ c: 0xffc552, r: 0.24, m: 0.95 }).lathe(0, 0, 0, [...side(-1).slice(0, 4).reverse(), ...side(1).slice(0, 4)], seg);
  if (!light) {
    m.use({ c: 0xffd268, r: 0.32, m: 0.88 });
    // The tower on the sign of the game: three steps and a mast.
    const t: [number, number][] = [[-0.36, -0.5], [0.36, -0.5], [0.36, -0.12], [0.24, -0.12], [0.24, 0.2], [0.13, 0.2], [0.13, 0.42], [0.035, 0.42], [0.035, 0.66], [-0.035, 0.66], [-0.035, 0.42], [-0.13, 0.42], [-0.13, 0.2], [-0.24, 0.2], [-0.24, -0.12], [-0.36, -0.12]];
    for (const s of [1, -1]) {
      m.push(0, s * h * 0.6, 0).tilt((-s * Math.PI) / 2);
      m.prism(t.map(([x, y]) => [x * r * 0.86, y * r * 0.86]), 0, h * 0.44);
      m.prism([[-0.54, -0.6], [0.54, -0.6], [0.54, -0.54], [-0.54, -0.54]].map(([x, y]) => [x * r * 0.86, y * r * 0.86]), 0, h * 0.36);
      m.pop();
    }
  }
  const g = m.build();
  FIT.on = was;
  return g;
}

/** The heap under the coins: dark gold, lumpy, remade as it grows. */
const RINGS = 14;
const SPOKES = 44;
class Heap {
  readonly mesh: Mesh<BufferGeometry, Material>;
  private pos = new Float32Array((RINGS * SPOKES + 1) * 3);
  private g = new BufferGeometry();
  constructor(mat: Material) {
    const n = RINGS * SPOKES + 1;
    const col = new Float32Array(n * 4);
    const surf = new Float32Array(n * 4);
    const uv = new Float32Array(n * 2);
    const dark = new Color(0xd08a1c);
    for (let i = 0; i < n; i++) {
      const k = 0.62 + 0.3 * hash(i + 3);
      col.set([dark.r * k, dark.g * k, dark.b * k, 0.55], i * 4);
      surf.set([33.5 / 64, 0.42, 0.9, 0], i * 4);
      uv.set([hash(i), hash(i + 40)], i * 2);
    }
    const idx: number[] = [];
    for (let s = 0; s < SPOKES; s++) {
      const t = (s + 1) % SPOKES;
      idx.push(0, 1 + t, 1 + s);
      for (let q = 0; q < RINGS - 1; q++) {
        const a = 1 + q * SPOKES;
        idx.push(a + s, a + t, a + SPOKES + s, a + t, a + SPOKES + t, a + SPOKES + s);
      }
    }
    this.g.setAttribute("position", new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.g.setAttribute("color", new BufferAttribute(col, 4));
    this.g.setAttribute("_mat", new BufferAttribute(surf, 4));
    this.g.setAttribute("uv", new BufferAttribute(uv, 2));
    this.g.setIndex(idx);
    this.mesh = new Mesh(this.g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  shape(score: number, dig: (v: Vector3) => void) {
    const { h, r } = pileSize(score);
    this.mesh.visible = score > 60;
    const v = T1;
    // (A little below the coins' feet.)
    const put = (i: number, u: number, a: number) => {
      const R = reach(a, r, score) * 0.8;
      v.set(Math.cos(a) * u * R, rise(u * 0.84, a, h) * (1 - 0.1 * u) - 0.5, Math.sin(a) * u * R);
      if (u >= 1) v.y = -0.2;
      dig(v);
      v.toArray(this.pos, i * 3);
    };
    put(0, 0, 0);
    for (let q = 0; q < RINGS; q++) for (let s = 0; s < SPOKES; s++) put(1 + q * SPOKES + s, (q + 1) / RINGS, (s / SPOKES) * Math.PI * 2);
    this.g.attributes.position.needsUpdate = true;
    this.g.computeVertexNormals();
  }
  dispose() {
    this.g.dispose();
  }
}

/** A few coins at a time catch the light: which ones depends on where you and the sun are. */
const GLINTS = 90;
function glints(sun: IUniform, time: IUniform, night: IUniform) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(GLINTS * 3), 3));
  g.setAttribute("n", new BufferAttribute(new Float32Array(GLINTS * 3), 3));
  const mat = new ShaderMaterial({
    uniforms: { uSunDir: sun, uTime: time, uNight: night, uScale: { value: 800 }, uOn: { value: 1 } },
    vertexShader: `attribute vec3 n; uniform vec3 uSunDir; uniform float uTime; uniform float uScale; uniform float uNight; varying float vK;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 V = normalize(cameraPosition - w.xyz); float own = fract(position.x * 7.31 + position.z * 3.17);
        // Each has a facet of its own, turned a little by time, so a glint comes and goes slowly.
        vec3 f = normalize(n + 0.24 * vec3(sin(own * 40.0 + uTime * 0.23), 0.0, cos(own * 57.0 + uTime * 0.19))); vec3 L = normalize(mix(normalize(uSunDir + vec3(0.0, 0.25, 0.0)), vec3(-0.3, 0.7, 0.65), uNight * 0.7));
        vK = pow(max(dot(f, normalize(L + V)), 0.0), 260.0); vec4 c = viewMatrix * w; c.z += 0.9; gl_Position = projectionMatrix * c; gl_PointSize = vK < 0.03 ? 0.0 : (0.9 + 1.5 * own) * uScale / max(-c.z, 1.0); if (vK < 0.03) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying float vK; uniform float uOn; void main(){ vec2 p = abs(gl_PointCoord - 0.5) * 2.0; float star = exp(-p.x * p.x * 9.0 - p.y * 26.0) + exp(-p.y * p.y * 9.0 - p.x * 26.0) + 0.8 * exp(-dot(p, p) * 24.0); star *= smoothstep(1.0, 0.7, max(p.x, p.y)); gl_FragColor = vec4(vec3(1.0, 0.93, 0.7) * star * min(vK * 1.6, 1.0) * 2.2 * uOn, 0.0); }`,
    transparent: true,
    depthWrite: false,
    blending: 2, // light on top of light
  });
  const p = new Points(g, mat);
  p.frustumCulled = false;
  p.renderOrder = 6;
  return p;
}

/** One coin on its way: when it starts, where from, where it touches, and where it ends. */
interface Fall {
  i: number; // its place in the pile; a stray's is counted after MAX, and -1 is one the heap swallows
  from: number; // seconds
  seed: number;
}
/** Coins seen falling, and how long they pour (seconds). By tier: a cascade, a long pour, a bucketful, a handful. */
export const POUR = [
  { n: 150, s: 3.1 },
  { n: 84, s: 2.3 },
  { n: 30, s: 1.4 },
  { n: 7, s: 0.8 },
  { n: 0, s: 0 },
] as const;
const HIGH = 21; // how far above the pile they come from
const DROP = Math.sqrt((2 * HIGH) / 40); // and how long that takes, falling as things do
const DOWN = 1.55; // from leaving the air to lying still
const ROLL = 1.9;

export class CoinPile {
  readonly root = new Group();
  readonly mesh: InstancedMesh;
  private shade: InstancedMesh;
  readonly heap: Heap;
  readonly sparks: Points<BufferGeometry, ShaderMaterial>;
  /** Half buried in the largest pile: an open chest, and bars. */
  private hoard: Group | null = null;
  private score = 0;
  private m = new Matrix4();
  private one = new Vector3(1, 1, 1);
  private lie: Lie = { at: new Vector3(), turn: new Quaternion() };
  private a = new Vector3();
  private b = new Vector3();
  private n = 0;
  private fade: IUniform;
  /** Slow machines get fewer, simpler coins (the speed rule: cut coins first). */
  thin = false;
  /** Moving pictures build on each other (High): what moves by itself has to say so. */
  marks = false;
  /** How far in front of the pile's middle people walk. */
  room = 30;

  private deep: InstancedMesh; // the coins under the coins
  constructor(private light: boolean, mats: { gold: ShaderMaterial; heap: Material }, look: { sun: IUniform; time: IUniform; night: IUniform }) {
    this.fade = mats.gold.uniforms.uFade;
    this.mesh = new InstancedMesh(coinShape(light), mats.gold, MAX + 46 + LOOSE);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    const c = new Color();
    for (let i = 0; i < this.mesh.instanceMatrix.count; i++) {
      // Handled for years, each a little differently: paler, redder, darker.
      const k = hash(i + 31);
      this.mesh.setColorAt(i, c.setRGB(0.84 + 0.2 * k, 0.8 + 0.2 * hash(i + 37) * k + 0.1 * k, 0.72 + 0.4 * hash(i + 41)));
    }
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.deep = new InstancedMesh(coinShape(true, light ? 12 : 20), mats.gold, DEEP);
    this.deep.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < DEEP; i++) this.deep.setColorAt(i, c.setScalar(0.72 + 0.16 * hash(i + 51)));
    this.deep.count = 0;
    this.deep.frustumCulled = false;
    // Their shadow is thrown by plainer coins that only the shadow picture sees (lux.ts, layer 1): nobody can tell.
    this.shade = new InstancedMesh(coinShape(true), Object.assign(new MeshBasicMaterial(), { shadowSide: FrontSide }), this.mesh.instanceMatrix.count);
    this.shade.instanceMatrix = this.mesh.instanceMatrix;
    this.shade.layers.set(1);
    this.shade.castShadow = !light;
    this.shade.frustumCulled = false;
    this.heap = new Heap(mats.heap);
    this.heap.mesh.visible = false;
    this.sparks = glints(look.sun, look.time, look.night);
    this.sparks.visible = false;
    this.root.add(this.mesh, this.deep, this.shade, this.heap.mesh, this.sparks);
  }

  get count() {
    return this.score;
  }
  /** How far the pile reaches from its middle now. */
  get size() {
    return this.score ? pileSize(this.score).r * 1.1 + 0.4 : 1.5;
  }
  get height() {
    return this.score ? pileSize(this.score).h + 0.5 : 0;
  }

  /** The sprites' size: pixels for one unit, one unit away. */
  fit(px: number) {
    this.sparks.material.uniforms.uScale.value = px;
  }

  // ---------- Fingers ----------

  private dug: { x: number; z: number; t: number }[] = [];
  private hops: { x: number; z: number; t: number }[] = [];
  private now = 0;
  /** Where a line of sight meets the heap. */
  hit(ray: Ray): Vector3 | null {
    if (!this.score) return null;
    const { h, r } = pileSize(this.score);
    const o = this.root.position;
    const reachOut = r * 1.25;
    // From where the line comes near the heap to where it leaves it.
    const near = ray.distanceToPoint(T1.set(o.x, h * 0.4, o.z));
    if (near > reachOut + h) return null;
    const mid = T2.copy(T1).sub(ray.origin).dot(ray.direction);
    const p = new Vector3();
    for (let i = 0; i <= 90; i++) {
      ray.at(Math.max(0.1, mid + (i / 45 - 1) * (reachOut + h)), p);
      const [x, z] = [p.x - o.x, p.z - o.z];
      const a = Math.atan2(z, x);
      const u = Math.hypot(x, z) / reach(a, r, this.score);
      if (u < 1.06 && p.y < rise(Math.min(1, u), a, h) + 0.6) return p;
    }
    return null;
  }
  /** A finger drawn through it: a small groove, that slowly fills. */
  dig(p: Vector3) {
    const x = p.x - this.root.position.x;
    const z = p.z - this.root.position.z;
    const last = this.dug[this.dug.length - 1];
    if (last && Math.hypot(last.x - x, last.z - z) < 0.5) {
      last.t = this.now;
      return;
    }
    this.dug.push({ x, z, t: this.now });
    if (this.dug.length > 40) this.dug.shift();
  }
  /** A tap: the coins there jump. */
  jump(p: Vector3) {
    this.hops.push({ x: p.x - this.root.position.x, z: p.z - this.root.position.z, t: this.now });
  }
  /** Something is still moving after a finger. */
  get stirred() {
    return this.dug.length > 0 || this.hops.length > 0;
  }
  /** Coins are moving, for whatever reason. */
  get active() {
    return this.pouring || this.stirred;
  }
  /** Time passes for grooves and jumps. True: it has to be drawn again. */
  tick(dt: number): boolean {
    this.now += dt;
    // (Marks what moves for steady.ts: post.ts reads it from the picture's last number.)
    // (Only there: with no steady.ts the mark would reach the page itself, which then shows white through the coins.)
    this.fade.value = this.active && this.marks ? -1 : 1;
    if (!this.stirred) return false;
    this.dug = this.dug.filter((d) => this.now - d.t < FILL);
    this.hops = this.hops.filter((h) => this.now - h.t < HOP);
    if (!this.pouring) this.draw(this.score);
    return true;
  }
  private groove = (v: Vector3) => {
    let down = 0;
    let px = 0;
    let pz = 0;
    let lip = 0;
    for (const d of this.dug) {
      const dx = v.x - d.x;
      const dz = v.z - d.z;
      const q = dx * dx + dz * dz;
      if (q > 9) continue;
      const age = (this.now - d.t) / FILL;
      const k = (1 - smooth(clamp((age - 0.12) / 0.88))) * smooth(clamp(age * FILL * 9));
      const w = Math.exp(-q / 1.1) * k;
      if (w > down) down = w;
      const far = Math.sqrt(q) || 1;
      px += (dx / far) * w * 0.5;
      pz += (dz / far) * w * 0.5;
      lip = Math.max(lip, Math.exp(-((far - 1.9) ** 2) / 0.35) * k);
    }
    const y = v.y;
    v.x += clamp(px, -0.8, 0.8);
    v.z += clamp(pz, -0.8, 0.8);
    v.y = Math.max(Math.min(y, 0.2), y - down * 0.95 + lip * (1 - down) * 0.3);
  };
  private hop(at: Vector3, turn: Quaternion, i: number) {
    for (const h of this.hops) {
      const d = Math.hypot(at.x - h.x, at.z - h.z);
      if (d > 3.4) continue;
      const k = 1 - d / 3.4;
      const t = (this.now - h.t - d * 0.035) / (0.42 + 0.3 * k);
      if (t <= 0 || t >= 1.3) continue;
      const up = t < 1 ? 4 * t * (1 - t) : 0.5 * (t - 1) * (1.3 - t) * 4;
      at.y += up * (0.5 + 2.1 * k) * (0.6 + 0.4 * hash(i + 3));
      const spin = clamp(t) * Math.PI * 2 * (i % 2 ? 1 : -1);
      turn.multiply(Q2.setFromAxisAngle(this.b.set(hash(i) - 0.5, 0, hash(i + 1) - 0.5).normalize(), k > 0.35 ? spin : Math.sin(clamp(t) * Math.PI) * 0.5));
    }
  }

  // ---------- Drawing ----------

  private put(at: Vector3, turn: Quaternion, size = 1) {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.n++, this.m.compose(at, turn, this.one.setScalar(size)));
  }

  /** Everything lying still for this score (it may be between two), then whatever `more` adds. */
  private draw(score: number, lying = coinsFor(score), strays = straysFor(score), more?: () => void) {
    this.n = 0;
    const stir = this.stirred;
    const every = this.thin ? 2 : 1;
    const spark = this.sparks.geometry.attributes;
    const clear = this.clearings(score);
    for (let i = 0; i < lying; i += every) {
      const l = lieOf(i, score, this.lie);
      const gap = clear.find((c) => Math.hypot(l.at.x - c.x, l.at.z - c.z) < c.r);
      if (gap) {
        // (At the chest's foot they lie as everywhere, only a little deeper.)
        if (!gap.face || (l.at.x - gap.x) * Math.sin(gap.face) + (l.at.z - gap.z) * Math.cos(gap.face) < 1.55) continue;
        l.at.y -= 0.3;
      }
      if (stir) {
        this.groove(l.at);
        this.hop(l.at, l.turn, i);
      }
      if (i < GLINTS) {
        this.a.copy(UP).applyQuaternion(l.turn);
        spark.n.setXYZ(i, this.a.x, this.a.y, this.a.z);
        spark.position.setXYZ(i, l.at.x + this.a.x * 0.25, l.at.y + this.a.y * 0.25, l.at.z + this.a.z * 0.25);
      }
      this.put(l.at, l.turn);
    }
    const under = underFor(score);
    for (let i = 0; i < under; i++) {
      const l = lieOf(UNDER + i, score, this.lie);
      if (stir) this.groove(l.at);
      const gap = clear.some((c) => Math.hypot(l.at.x - c.x, l.at.z - c.z) < c.r);
      this.deep.setMatrixAt(i, this.m.compose(l.at, l.turn, this.one.setScalar(gap ? 0.001 : 1)));
    }
    this.deep.count = under;
    this.deep.visible = under > 0;
    this.deep.instanceMatrix.needsUpdate = true;
    if (clear.length) {
      const chest = this.hoard!.children[0];
      chest.updateMatrix();
      for (let i = 0; i < 22; i++) {
        const x = (((i * 0.618034) % 1) - 0.5) * 3.5;
        this.a.set(x, 1.75 + 0.55 * (1 - Math.abs(x) / 2.7) + 0.035 * i, (hash(i + 2) - 0.5) * 1.1).applyMatrix4(chest.matrix);
        QT.copy(chest.quaternion).multiply(Q2.setFromAxisAngle(this.b.set(hash(i + 4) - 0.5, 0, hash(i + 5) - 0.5).normalize(), 0.12 + 0.35 * hash(i + 6))).multiply(Q.setFromAxisAngle(UP, i));
        this.put(this.a, QT, 0.82);
      }
      // Against its front a row leans, so nothing bare shows between the chest and the coins below it.
      for (let i = 0; i < 9; i++) {
        this.a.set((i / 8 - 0.5) * 5.2, 0, 2.15 + 0.5 * hash(i + 21)).applyMatrix4(chest.matrix);
        const { h, r } = pileSize(score);
        const a = Math.atan2(this.a.z, this.a.x);
        this.a.y = Math.max(0.7, rise(Math.hypot(this.a.x, this.a.z) / reach(a, r, score), a, h) + 0.15 + 0.3 * hash(i + 31));
        QT.setFromAxisAngle(UP, chest.rotation.y).multiply(Q2.setFromAxisAngle(this.b.set(1, 0, (hash(i + 25) - 0.5) * 0.8).normalize(), 0.35 + 0.4 * hash(i + 27))).multiply(Q.setFromAxisAngle(UP, i));
        this.put(this.a, QT);
      }
    }
    for (let i = 0; i < strays; i++) {
      const l = strayOf(i, score, this.room, this.lie);
      if (stir) this.hop(l.at, l.turn, i);
      this.put(l.at, l.turn);
    }
    more?.();
    this.mesh.count = this.shade.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.sparks.visible = lying > 0 && !this.light && !this.thin;
    this.sparks.geometry.setDrawRange(0, Math.min(GLINTS, lying));
    spark.n.needsUpdate = spark.position.needsUpdate = true;
    this.mesh.visible = this.shade.visible = this.n > 0;
    if (score > 60) this.heap.shape(score, stir ? this.groove : () => {});
    else this.heap.mesh.visible = false;
    this.treasure(score);
  }

  /** No coins lie where the chest and the bars look out. */
  private clearings(score: number) {
    if (score < 440) return [];
    this.treasure(score);
    return this.hoard!.children.map((o) => ({ x: o.position.x + Math.sin(o.rotation.y) * (o.userData.ahead ?? 0), z: o.position.z + Math.cos(o.rotation.y) * (o.userData.ahead ?? 0), r: o.userData.r as number, face: o.userData.ahead ? o.rotation.y : 0 }));
  }

  /** The chest and the bars come up out of the heap in the last stretch. */
  private treasure(score: number) {
    const k = smooth(clamp((score - 430) / 70));
    if (this.hoard) this.hoard.visible = k > 0;
    if (!k) return;
    if (!this.hoard) {
      this.hoard = hoard();
      this.root.add(this.hoard);
    }
    const { h, r } = pileSize(score);
    for (const o of this.hoard.children) {
      const { u, a, sink, lean, turn } = o.userData as { u: number; a: number; sink: number; lean: number; turn: number };
      const R = reach(a, r, score) * u;
      o.position.set(Math.cos(a) * R, rise(u, a, h) - sink - (1 - k) * 3.4, Math.sin(a) * R);
      o.rotation.set(lean, turn, 0, "YXZ");
    }
  }

  /** Straight to a score (a refresh, reduced motion, or skipping). */
  set(score: number) {
    this.score = clamp(score, 0, SCORE);
    this.pouring = false;
    this.draw(this.score);
  }

  /** Simpler coins, or full ones, when the quality changes. */
  reshape(light: boolean) {
    if (light !== this.light) {
      this.light = light;
      this.mesh.geometry.dispose();
      this.mesh.geometry = coinShape(light);
      this.shade.castShadow = !light;
    }
    this.thin = light;
    this.draw(this.score);
  }

  private pouring = false;

  /**
   * The pour. Coins come down in a stream, strike the heap near its top, hop
   * down it, spin on their edges and lie still; the heap grows with each and
   * everything on it slides a little. After a 100 some roll out across the
   * pavement. Returns a step (seconds in, how many have struck so far).
   */
  pour(points: number, tier: number): { long: number; step: (s: number) => number } {
    const from = this.score;
    const to = clamp(from + points, 0, SCORE);
    const P = POUR[tier] ?? POUR[4];
    if (!P.n || to <= from) return { long: 0, step: () => 0 };
    const fresh = coinsFor(to) - coinsFor(from);
    const seen = Math.min(LOOSE, this.thin ? Math.ceil(P.n / 2) : P.n);
    const strays = tier === 0 ? straysFor(to) - straysFor(from) : 0;
    const falls: Fall[] = [];
    // The stream opens, runs full and thins out.
    const when = (k: number) => P.s * (k < 0.5 ? 0.5 * (2 * k) ** 0.8 : 1 - 0.5 * (2 * (1 - k)) ** 0.8);
    for (let k = 0; k < seen; k++) {
      // Coins with a place of their own are spread through the pour; the heap swallows the others.
      const before = Math.floor((k / seen) * fresh);
      const after = Math.floor(((k + 1) / seen) * fresh);
      falls.push({ i: after > before ? coinsFor(from) + after - 1 : -1, from: when((k + 0.5) / seen), seed: k + from });
    }
    for (let k = 0; k < strays; k++) falls.push({ i: MAX + straysFor(from) + k, from: P.s * (0.24 + 0.5 * ((k + 0.5) / strays)), seed: 700 + k + from });
    falls.sort((a, b) => a.from - b.from);
    const owned = new Set(falls.map((f) => f.i));
    const long = P.s + DROP + (strays ? ROLL : DOWN) + 0.15;
    const lie: Lie = { at: new Vector3(), turn: new Quaternion() };
    return {
      long,
      step: (s: number) => {
        if (s >= long) {
          this.set(to);
          return seen;
        }
        this.pouring = true;
        // The heap grows as they strike, never in steps.
        const grown = smooth(clamp((s - DROP) / (P.s + 0.5)));
        const score = from + (to - from) * grown;
        this.score = score;
        const placed = coinsFor(from);
        let hit = 0;
        const flying: Fall[] = [];
        const landed: number[] = [];
        for (const f of falls) {
          const t = s - f.from;
          if (t <= 0) continue;
          if (t > DROP) hit++;
          if (f.i >= MAX ? t < DROP + ROLL : t < DROP + DOWN) flying.push(f);
          else if (f.i >= 0) landed.push(f.i);
        }
        this.draw(score, placed, straysFor(from), () => {
          for (const i of landed) {
            const l = i >= MAX ? strayOf(i - MAX, to, this.room, lie) : lieOf(i, score, lie);
            this.put(l.at, l.turn);
          }
          // (Where several of the new ones share one step of the stream, the rest come up with the heap.)
          for (let i = placed; i < placed + fresh; i++) if (!owned.has(i) && (i - placed) / fresh < grown) this.put(lieOf(i, score, lie).at, lie.turn);
          for (const f of flying) this.fly(f, s - f.from, score, to, lie);
        });
        this.score = score;
        return hit;
      },
    };
  }

  /** From how high they come, over the finished pile. */
  private spout(to: number) {
    return pileSize(to).h + HIGH;
  }

  private fly(f: Fall, t: number, score: number, to: number, lie: Lie) {
    const { h, r } = pileSize(score);
    const e = f.seed;
    const swirl = hash(e + 2) * 6.283;
    const own = f.i >= MAX ? strayOf(f.i - MAX, to, this.room, lie) : null;
    const gone = f.i < 0;
    const end = own ?? lieOf(gone ? Math.floor(hash(e + 8) * 300) : f.i, score, lie);
    const angle = own ? own.a : Math.atan2(end.at.z, end.at.x);
    const spin = this.b.set(hash(e + 4) - 0.5, 0.25 * (hash(e + 6) - 0.5), hash(e + 5) - 0.5).normalize();
    // Where it strikes: near the top, on the side it will end up.
    const u = 0.1 + 0.26 * hash(e + 7);
    const R = reach(angle, r, score);
    const strike = this.a.set(Math.cos(angle) * u * R, rise(u, angle, h) + COIN_R * 0.5, Math.sin(angle) * u * R);
    if (t < DROP) {
      const top = this.spout(to);
      const wide = 1.3 + 0.12 * r;
      const k = t / DROP;
      T2.set(Math.cos(swirl) * wide * (0.2 + 0.8 * hash(e + 9)), top, Math.sin(swirl) * wide * (0.2 + 0.8 * hash(e + 9)));
      T2.lerp(strike, k);
      T2.y = strike.y + (top - strike.y) * (1 - k * k);
      Q2.setFromAxisAngle(spin, (5 + 4 * hash(e + 10)) * t + e);
      this.put(T2, Q2, smooth(clamp(k * 3.2))); // (small at first, far up: nothing pops out of the air)
      return;
    }
    if (own) return this.roll(t - DROP, strike, own, angle, score, r);
    // Two hops down the slope, the second smaller, then it spins down on its edge.
    const p = (t - DROP) / DOWN;
    const H1 = 0.36;
    const H2 = 0.6;
    const mid = T1.copy(strike).lerp(end.at, 0.62);
    mid.y = Math.max(mid.y, rise(clamp(Math.hypot(mid.x, mid.z) / R), angle, h) + COIN_R * 0.4);
    if (p < H1) {
      const k = p / H1;
      T2.lerpVectors(strike, mid, k);
      T2.y += 4 * k * (1 - k) * (0.9 + 0.9 * hash(e + 11));
    } else if (p < H2) {
      const k = (p - H1) / (H2 - H1);
      T2.lerpVectors(mid, end.at, k);
      T2.y += 4 * k * (1 - k) * 0.42;
    } else T2.copy(end.at);
    const left = 1 - clamp(p / H2);
    Q2.setFromAxisAngle(spin, left * left * (7 + 5 * hash(e + 10)) * (e % 2 ? 1 : -1));
    const rest = clamp((p - H2) / (1 - H2));
    // Set down on its edge, it turns faster and lower until it is flat.
    const tip = (p < H2 ? smooth(clamp(p / H2)) : (1 - rest) ** 1.6) * (0.35 + 0.5 * hash(e + 12));
    const round = swirl + (p < H2 ? 0 : 16 * (1 - (1 - rest) ** 1.7));
    const axis = this.b.set(Math.cos(round), 0, Math.sin(round));
    T2.y += Math.sin(tip) * COIN_R * 0.55;
    if (gone) T2.y -= 1.6 * smooth(clamp((p - 0.45) / 0.5));
    const q = QT.setFromAxisAngle(axis, tip).multiply(end.turn).multiply(Q2);
    if (gone && p > 0.95) return;
    this.put(T2, q);
  }

  /** Down the side, out over the ground on its edge, a curve, and it topples. */
  private roll(t: number, strike: Vector3, own: Lie & { a: number }, angle: number, score: number, r: number) {
    const p = clamp(t / ROLL);
    const foot = T1.set(Math.cos(angle) * reach(angle, r, score) * 0.98, COIN_R, Math.sin(angle) * reach(angle, r, score) * 0.98);
    const A = 0.2;
    const B = 0.74;
    const side = N.set(-Math.sin(angle), 0, Math.cos(angle));
    const bend = (hash(own.a * 90) - 0.5) * 2.4;
    if (p < A) {
      const k = p / A;
      T2.lerpVectors(strike, foot, k);
      T2.y = strike.y + (foot.y - strike.y) * k * (0.45 + 0.55 * k) + 4 * k * (1 - k) * 0.7;
    } else {
      // It slows evenly from the foot of the heap to where it stops.
      const k = 1 - (1 - clamp((p - A) / (B - A))) ** 2;
      T2.lerpVectors(foot, own.at, k).addScaledVector(side, Math.sin(k * Math.PI) * bend);
      T2.y = COIN_R;
    }
    const gone = Math.hypot(T2.x, T2.z);
    const fall = clamp((p - B) / (1 - B));
    const tip = Math.PI / 2 - (fall > 0 ? (Math.PI / 2) * (1 - (1 - fall) ** 2.2) : 0);
    const turn = fall > 0 ? 9 * fall * (2 - fall) : 0;
    // On its edge: its flat sides face left and right of the way it goes.
    this.b.set(Math.cos(angle + turn), 0, Math.sin(angle + turn));
    QT.setFromAxisAngle(this.b, tip);
    Q2.setFromAxisAngle(UP, -gone / COIN_R - own.a);
    T2.y = p < A ? T2.y : 0.03 + COIN_T / 2 + Math.sin(tip) * (COIN_R - COIN_T / 2);
    if (fall > 0) QT.multiply(Q2.slerp(own.turn, smooth(fall)));
    else QT.multiply(Q2);
    this.put(T2, QT);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shade.geometry.dispose();
    this.deep.geometry.dispose();
    (this.shade.material as Material).dispose();
    this.heap.dispose();
    this.sparks.geometry.dispose();
    this.sparks.material.dispose();
  }
}
const QT = new Quaternion();
const FILL = 7; // seconds until a groove has filled
const HOP = 1.1;

/** An open chest on the front of the heap and six bars round it, all half buried. */
function hoard(): Group {
  const g = new Group();
  const set = (o: Group, u: number, a: number, sink: number, lean: number, turn: number, r: number, ahead = 0) => {
    o.userData = { u, a, sink, lean, turn, r, ahead };
    g.add(o);
  };
  const chest = piece((k: Kit) => {
    const W = 5.4;
    const D = 3.3;
    const H = 2.3;
    const wood = S.woodDark;
    const band = { c: 0xf0b440, r: 0.38, m: 0.8 };
    k.box(-W / 2, 0, -D / 2, W, H, D, wood, { bev: 0.08 });
    // (Coins up to the brim: real ones, see brim below.)
    for (const x of [-W / 2 + 0.35, 0, W / 2 - 0.35]) {
      k.box(x - 0.22, -0.02, -D / 2 - 0.06, 0.44, H + 0.06, D + 0.12, band, { bev: 0.04 });
    }
    k.box(-W / 2 - 0.05, H - 0.3, -D / 2 - 0.05, W + 0.1, 0.32, D + 0.1, band, { bev: 0.05 });
    k.box(-0.42, H - 0.95, D / 2, 0.84, 0.95, 0.16, band, { bev: 0.05 });
    // The lid stands open behind: half a barrel.
    k.m.push(0, H, -D / 2 + 0.06, 0).tilt(-1.15);
    const arc = (r: number): [number, number][] => Array.from({ length: 13 }, (_, i) => [r - r * Math.cos((i / 12) * Math.PI), r * 0.72 * Math.sin((i / 12) * Math.PI)]);
    const outer = arc(D / 2);
    const inner = arc(D / 2 - 0.16).map(([x, y]) => [x + 0.16, y] as [number, number]).reverse();
    k.m.use(wood, 0).push(-W / 2, 0, 0, Math.PI / 2).prism([...outer, ...inner].map(([x, y]) => [-x, y] as [number, number]), 0, W).pop();
    for (const x of [-W / 2 + 0.13, -0.22, W / 2 - 0.57]) {
      const big = arc(D / 2 + 0.07).map(([px, y]) => [px - 0.07, y] as [number, number]);
      k.m.use(band).push(x, 0, 0, Math.PI / 2).prism([...big, ...outer.slice().reverse()].map(([px, y]) => [-px, y] as [number, number]), 0, 0.44).pop();
    }
    k.m.pop();
  });
  set(chest, 0.6, 1.05, 1.5, 0.24, 0.42, 2.75, 0.35);
  const bar = () =>
    piece((k: Kit) => {
      // A bar as they are cast: wider below, soft edges, a stamped field on top.
      const [w, h, l, t] = [1.35, 0.95, 3.3, 0.22];
      k.m.use({ c: 0xffbf45, r: 0.36, m: 0.85 });
      k.m.push(0, 0, -l / 2).prism([[-w / 2, 0], [w / 2, 0], [w / 2 - t, h], [-w / 2 + t, h]], 0, l).pop();
      k.box(-w / 2 + t + 0.1, h - 0.03, -l / 2 + 0.3, w - 2 * t - 0.2, 0.07, l - 0.6, { c: 0xffcb5c, r: 0.3, m: 0.85 }, { bev: 0.02 });
    });
  const at: [number, number, number, number, number][] = [[0.34, 1.9, 0, 0.45, 0.8], [0.4, 0.2, 0, 0.3, -0.5], [0.72, 1.85, 0, 0.35, 1.9], [0.82, 0.45, 0, 0.3, 0.9], [0.6, 2.35, 0, 0.35, 2.4], [0.88, 1.5, 0, 0.3, -1.1]];
  for (const [u, a, sink, lean, turn] of at) set(bar(), u, a, sink, lean, turn, 1.05);
  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      (o.material as Material).side = DoubleSide;
    }
  });
  return g;
}
