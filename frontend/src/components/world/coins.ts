import {
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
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
/** At most this many are seen falling, so you can follow each one. */
const FALLING = 20;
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
  m.use({ c: 0xffb629, r: 0.3, m: 0.78 });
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
  if (seg > 14) {
    m.use({ c: 0xffd467, r: 0.2, m: 0.8 });
    for (const s of [1, -1]) {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const q = (i % 2 ? 0.27 : 0.62) * r;
        const a = (i / 10) * Math.PI * 2;
        pts.push([Math.cos(a) * q, Math.sin(a) * q]);
      }
      m.push(0, s * h * 0.55, 0).tilt((-s * Math.PI) / 2).prism(pts, 0, h * 0.5).pop();
    }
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
  /** Slow machines get half the coins per pour (the speed rule: cut coins first). */
  thin = false;

  constructor(light: boolean) {
    this.mesh = new InstancedMesh(coinShape(1, light ? 12 : 16), MATS.current!.hero, MAX);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.castShadow = !light;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
  }

  /** Simpler coins, or full ones, when the quality changes. */
  reshape(light: boolean) {
    this.mesh.geometry.dispose();
    this.mesh.geometry = coinShape(1, light ? 12 : 16);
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
      if (s.p < top - 1.35) continue; // buried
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
   * New coins fall one by one: each speeds up all the way down, bounces once
   * and lies still. A big win still falls as single coins you can follow, and
   * the heap grows a little with each. Returns how many have landed.
   */
  pour(add: number): (t: number) => number {
    const from = this.shown;
    const to = Math.min(this.slots.length, from + (this.thin ? Math.ceil(add / 2) : add));
    const n = to - from;
    const seen = Math.min(n, FALLING);
    const long = 0.4; // each one's fall, as a part of the whole
    const slotOf = (k: number) => from + Math.round(((k + 1) / seen) * n) - 1;
    const starts = (k: number) => (seen > 1 ? (k / (seen - 1)) * (1 - long) : 0);
    return (t: number) => {
      if (n <= 0) return 0;
      if (t >= 1) {
        this.set(to);
        return seen;
      }
      let down = 0;
      while (down < seen && t - starts(down) >= long * 0.8) down++;
      const lie = down ? slotOf(down - 1) + 1 - from : 0;
      // The last few still have their little bounce to do.
      this.lay(from + lie);
      let i = this.ids.length;
      for (let k = Math.max(0, down - 4); k < seen && i < MAX; k++) {
        const u = (t - starts(k)) / long;
        if (u <= 0) break;
        const s = this.slots[slotOf(k)];
        const fall = u < 0.8 ? 1 - (u / 0.8) ** 2 : 0.05 * Math.sin(((Math.min(1, u) - 0.8) / 0.2) * Math.PI);
        const at = u < 0.8 ? i++ : this.ids.indexOf(slotOf(k));
        if (at < 0) continue;
        this.v.set(s.pos.x * (1 + 0.25 * fall), s.pos.y + fall * 15, s.pos.z * (1 + 0.25 * fall));
        this.place(at, this.v, s.tilt, fall * 5 * (k % 2 ? 1 : -1), s.tilt.x + fall * 7);
      }
      this.shown = from + lie;
      this.mesh.count = i;
      this.mesh.instanceMatrix.needsUpdate = true;
      return down;
    };
  }

  /** New coins come up quietly in their places, from the bottom of the pile to the top (t from 0 to 1). */
  grow(add: number): (t: number) => void {
    const from = this.shown;
    const to = Math.min(this.slots.length, from + (this.thin ? Math.ceil(add / 2) : add));
    let was = from;
    return (t: number) => {
      const n = from + Math.round((to - from) * t);
      if (n !== was || t >= 1) this.set(n);
      was = n;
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
}
