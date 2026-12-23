import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import { MATS } from "./kit";
import { FIT, Mesher } from "./mesher";

// Phase 26, the coin pile: big pretend gold coins beside the building, the
// score you can see. Coins are instanced; each lands on a fixed slot of a
// heap that grows as nested cones, so a handful is a small mound and a full
// day stands taller than the shop. Nothing is random: every slot, tilt and
// fall path comes from the coin's number. Once coins land they stay still.
// No currency sign, no reels, nothing that looks like betting.

/** Coins added per result (tier 0 = 100 points .. tier 4 = 0). Five 100s make the biggest pile. */
export const COINS_FOR_TIER = [160, 90, 12, 1, 0] as const;
const MAX = COINS_FOR_TIER[0] * 5;
const R0 = 6.2; // the full pile's radius
const H = 8.4; // the full pile's height
const COIN_R = 0.72;
const COIN_T = 0.2;

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Slot {
  pos: Vector3;
  tilt: Euler;
  p: number; // which nested cone it lies on
}

/** Slots on nested cones: filled in order, the heap keeps its shape as it grows. */
export function slots(): Slot[] {
  const out: Slot[] = [];
  const layers = Math.round(H / (COIN_T * 1.25));
  for (let k = 0; k < layers; k++) {
    const y = k * COIN_T * 1.25 + COIN_T / 2;
    const r = R0 * (1 - y / H);
    const n = Math.max(1, Math.floor((Math.PI * r * r) / 1.12));
    for (let i = 0; i < n; i++) {
      const id = k * 977 + i;
      const a = i * 2.39996 + k * 0.7;
      const rr = Math.sqrt((i + 0.5) / n) * r;
      const pos = new Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
      const tilt = new Euler((hash(id) - 0.5) * 0.5, hash(id + 1) * Math.PI, (hash(id + 2) - 0.5) * 0.5);
      out.push({ pos, tilt, p: y + rr * (H / R0) });
    }
  }
  return out.sort((a, b) => a.p - b.p).slice(0, MAX);
}

/** One coin: a raised rim, a milled edge you can see up close, a star in the middle. */
export function coinShape(size: number, seg: number) {
  const m = new Mesher();
  const r = COIN_R * size;
  const h = (COIN_T * size) / 2;
  m.use({ c: 0xffc23a, r: 0.24, m: 1 });
  if (FIT.coarse) {
    // A thick eight-sided disc: from the camera a coin is a few pixels.
    const n = 8;
    const at = (i: number) => (i / n) * Math.PI * 2;
    const rims = [1, -1].map((s) => Array.from({ length: n }, (_, i) => m.vert(Math.cos(at(i)) * r, s * h, Math.sin(at(i)) * r, 0, s, 0)));
    for (let i = 2; i < n; i++) {
      m.tri(rims[0][0], rims[0][i], rims[0][i - 1]);
      m.tri(rims[1][0], rims[1][i - 1], rims[1][i]);
    }
    const edge = Array.from({ length: n }, (_, i) => [1, -1].map((s) => m.vert(Math.cos(at(i)) * r, s * h, Math.sin(at(i)) * r, Math.cos(at(i)), 0, Math.sin(at(i)))));
    edge.forEach(([a, b], i) => {
      const [c, d] = edge[(i + 1) % n];
      m.tri(a, c, d);
      m.tri(a, d, b);
    });
    return m.build();
  }
  const side = (s: 1 | -1): [number, number, number, number][] => [[r, s * h * 0.8, 1, 0], [r * 0.96, s * h, 0, s], [r * 0.82, s * h, 0, s], [r * 0.78, s * h * 0.6, 0, s], [0, s * h * 0.6, 0, s]];
  m.lathe(0, 0, 0, [...side(-1).reverse(), ...side(1)], seg);
  if (seg > 14)
    for (const s of [1, -1]) {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const q = (i % 2 ? 0.24 : 0.54) * r;
        const a = (i / 10) * Math.PI * 2;
        pts.push([Math.cos(a) * q, Math.sin(a) * q]);
      }
      m.push(0, s * h * 0.55, 0).tilt((-s * Math.PI) / 2).prism(pts, 0, h * 0.4).pop();
    }
  return m.build();
}

export class CoinPile {
  readonly root = new Group();
  readonly mesh: InstancedMesh;
  private slots = slots();
  private tops = this.slots.reduce<number[]>((a, s) => (a.push(Math.max(a[a.length - 1] ?? 0, s.pos.y)), a), []);
  private shown = 0;
  private m = new Matrix4();
  private q = new Quaternion();
  private one = new Vector3(1, 1, 1);
  private e = new Euler();
  private v = new Vector3();
  private hidden = new Vector3(0, -50, 0);
  /** Slow machines get half the coins per pour (the speed rule: cut coins first). */
  thin = false;
  private cracks: Mesh[] = [];
  readonly warmers: Mesh[] = [];

  constructor(light: boolean) {
    this.mesh = new InstancedMesh(coinShape(1, light ? 12 : 22), MATS.current!.hero, MAX);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.castShadow = !light;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    // The crack's two materials, compiled at the start under the lawn, so
    // the first 85 or 100 doesn't stall a slow machine while shaders build.
    const dot = crackTexture(0, false, false);
    for (const glow of [false, true]) {
      const warm = new Mesh(
        new PlaneGeometry(0.01, 0.01),
        new MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, opacity: 0.01, ...(glow ? { blending: AdditiveBlending } : {}) })
      );
      warm.position.set(0, -40, 0);
      this.warmers.push(warm);
      this.root.add(warm);
    }
    // And a searchlight's.
    const beam = new Mesh(new PlaneGeometry(0.01, 0.01), new MeshBasicMaterial({ transparent: true, opacity: 0.01, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    beam.position.set(0, -40, 0);
    this.warmers.push(beam);
    this.root.add(beam);
  }

  /** Simpler coins, or full ones, when the quality changes. */
  reshape(light: boolean) {
    this.mesh.geometry.dispose();
    this.mesh.geometry = coinShape(1, light ? 12 : 22);
    this.mesh.castShadow = !light;
    this.thin = light;
    this.set(this.shown);
  }

  get count() {
    return this.shown;
  }

  /** How far the pile reaches from its centre now (for framing). */
  get size() {
    if (!this.shown) return 1.5;
    return Math.max(1.5, Math.sqrt(this.shown / MAX) * R0 + COIN_R);
  }

  get height() {
    if (!this.shown) return 0;
    return this.tops[this.shown - 1] + 0.6;
  }

  private place(i: number, at: Vector3, tilt: Euler, spin = 0, flip = tilt.x) {
    this.q.setFromEuler(this.e.set(flip, tilt.y + spin, tilt.z));
    this.m.compose(at, this.q, this.one);
    this.mesh.setMatrixAt(i, this.m);
  }

  /** Which slot each drawn coin lies in. */
  private ids: number[] = [];
  /** The coins at rest. On Low, only those you could see: the outside of the heap, on your side. */
  private lay(n: number) {
    const top = this.slots[n - 1]?.p ?? 0;
    this.ids = [];
    for (let i = 0; i < n; i++) {
      const s = this.slots[i];
      if (s.p < top - 1.7) continue; // buried
      if (this.thin && (s.p < top - 1.25 || s.pos.x * 0.47 + s.pos.z * 0.88 < -0.42 * Math.hypot(s.pos.x, s.pos.z) - 0.6)) continue;
      this.place(this.ids.length, s.pos, s.tilt);
      this.ids.push(i);
    }
  }

  /** Straight to a number of coins (a refresh, reduced motion, or skipping). */
  set(n: number) {
    const to = Math.min(this.slots.length, Math.max(0, n));
    this.lay(to);
    this.shown = to;
    this.mesh.count = this.ids.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }

  /**
   * Coins fall from the sky onto their slots over `ms`. Returns a step
   * function for the engine's animation loop (t from 0 to 1).
   */
  pour(add: number, landslide: boolean): (t: number) => void {
    const from = this.shown;
    const to = Math.min(this.slots.length, from + (this.thin ? Math.ceil(add / 2) : add));
    this.lay(from);
    const base = this.ids.length - from; // where coin i is drawn, less i
    for (let i = from; i < to; i++) this.ids.push(i);
    this.mesh.count = to + base;
    const fall = landslide ? 0.32 : 0.4;
    return (t: number) => {
      for (let i = from; i < to; i++) {
        const s = this.slots[i];
        const at = ((i - from) / Math.max(1, to - from)) * (1 - fall);
        const k = Math.min(1, Math.max(0, (t - at) / fall));
        const h = hash(i + 9);
        // A landslide pours from up the hill behind; ordinary drops fall from straight above.
        const sx = landslide ? s.pos.x - 6 - h * 4 : s.pos.x + (h - 0.5) * 2;
        const sy = s.pos.y + 14 + h * 8;
        const e = k * k;
        const bounce = k >= 1 ? 0 : Math.max(0, Math.sin(Math.min(1, (k - 0.82) / 0.18) * Math.PI)) * 0.25;
        if (k >= 1 && t < 1) {
          this.place(i + base, s.pos, s.tilt);
          continue;
        }
        this.v.set(sx + (s.pos.x - sx) * (landslide ? 1 - (1 - k) ** 2 : k), sy + (s.pos.y - sy) * e + bounce, s.pos.z);
        this.place(i + base, k <= 0 ? this.hidden : this.v, s.tilt, (1 - k) * 9 * (h + 0.5));
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      if (t >= 1) {
        this.set(to);
      }
    };
  }

  /** A tapped coin hops and spins, then settles back on its slot. */
  spin(i: number): (t: number) => void {
    const s = this.slots[this.ids[i]];
    if (!s) return () => {};
    return (t: number) => {
      const hop = Math.sin(Math.PI * t) * 0.9;
      this.v.set(s.pos.x, s.pos.y + hop, s.pos.z);
      this.place(i, this.v, s.tilt, t * Math.PI * 4, (Math.PI / 2) * Math.sin(Math.PI * t));
      this.mesh.instanceMatrix.needsUpdate = true;
    };
  }

  /** A crack in the lawn beside the pile. Small for 85, big and gold-lit for 100. It stays for the day. */
  crack(big: boolean, index: number): { mesh: Mesh; glow: Mesh | null } {
    const size = big ? 14 : 7;
    const seed = index * 31 + (big ? 7 : 3);
    const tex = crackTexture(seed, big, false);
    const mesh = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = hash(seed) * Math.PI * 2;
    mesh.position.set((hash(seed + 1) - 0.5) * 3, 0.06 + this.cracks.length * 0.002, R0 * 0.6 + (hash(seed + 2) - 0.2) * 3);
    mesh.renderOrder = 1;
    this.root.add(mesh);
    this.cracks.push(mesh);
    let glow: Mesh | null = null;
    if (big) {
      glow = new Mesh(
        new PlaneGeometry(size, size),
        new MeshBasicMaterial({ map: crackTexture(seed, true, true), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 })
      );
      glow.rotation.copy(mesh.rotation);
      glow.position.copy(mesh.position).setY(mesh.position.y + 0.01);
      glow.renderOrder = 2;
      this.root.add(glow);
    }
    return { mesh, glow };
  }
}

/** Jagged branching lines from the centre; fixed by the seed. */
function crackTexture(seed: number, big: boolean, glow: boolean): CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (g) {
    g.lineCap = "round";
    g.lineJoin = "round";
    const arms = big ? 7 : 4;
    let n = seed;
    const rnd = () => hash(n++);
    const draw = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      let px = x;
      let py = y;
      const steps = 5;
      for (let s = 0; s < steps; s++) {
        a += (rnd() - 0.5) * 0.9;
        px += Math.cos(a) * (len / steps);
        py += Math.sin(a) * (len / steps);
        g.lineTo(px, py);
      }
      g.stroke();
      if (depth > 0) draw(px, py, a + (rnd() - 0.5) * 1.4, len * 0.55, w * 0.6, depth - 1);
    };
    if (glow) {
      g.strokeStyle = "rgba(255, 205, 70, 1)";
      g.shadowColor = "rgba(255, 190, 40, 1)";
      g.shadowBlur = 10;
    } else g.strokeStyle = "rgba(40, 26, 14, 0.85)";
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + rnd();
      draw(S / 2, S / 2, a, (big ? 0.4 : 0.3) * S * (0.7 + rnd() * 0.3), glow ? 3 : big ? 6 : 4, 2);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
