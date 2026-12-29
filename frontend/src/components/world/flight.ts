// Phase 30: the flight. A result sends the little plane up and the camera goes
// with it: a hop, a sweep round the building, into the clouds, or out to where
// the Earth curves. One move each, no cuts.
// Phase 32: slow and steady. An 85 and a 100 fly almost straight ahead, up
// through the clouds and down through them again, so the camera hardly turns.
// Above the clouds there is nothing to measure by, so the way down can start
// behind you and end at home without ever turning round. A 50 and a 25 are
// watched from home: the plane goes round, and the camera rises and follows.
//
// Places are written as seen from the front: x to the right, y up, z towards
// you, with the building at the middle, so they suit every building.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from "three";
import { flightTimes, type Seat } from "../../lib/rise";

export interface Site {
  radius: number;
  height: number;
  az: number; // which way the camera stands
  park: Vector3; // where the plane stands (as seen from the front)
  clouds: number; // how high the cloud tops are
}

export const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** The five questions take slightly different ways; everyone's are the same. */
const WAYS = [1, 0.86, 1.14, 0.93, 1.07];
/** The plane is still rolling to its place a little after "back". */
export const ROLL = 1.16;
/** How slowly it floats at the top, next to its speed on the way. */
const FLOAT = [0.6, 0.6, 0.72, 0.7];
const STEPS = 600;

/**
 * A way through some points, with every corner rounded off: a curve through
 * them all bends sharply at each, and a gentle glide shouldn't.
 */
class Way {
  private pts: Vector3[];
  private far: number[] = [0];
  readonly long: number;
  constructor(points: Vector3[], round: number) {
    const c = new CatmullRomCurve3(points, false, "centripetal");
    c.arcLengthDivisions = 500;
    const N = 500;
    let at = c.getSpacedPoints(N);
    const W = Math.round(N * round);
    for (let pass = 0; pass < 3; pass++) {
      const sum = [new Vector3()];
      for (const p of at) sum.push(sum[sum.length - 1].clone().add(p));
      at = at.map((_, i) => {
        const w = Math.min(W, i, N - i); // both ends stay where they are
        return sum[i + w + 1].clone().sub(sum[i - w]).divideScalar(2 * w + 1);
      });
    }
    this.pts = at;
    for (let i = 1; i < at.length; i++) this.far.push(this.far[i - 1] + at[i].distanceTo(at[i - 1]));
    this.long = this.far[at.length - 1];
  }
  /** The place so many units along. */
  at(s: number, out: Vector3) {
    const f = this.far;
    let lo = 0;
    let hi = f.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (f[m] <= s) lo = m;
      else hi = m;
    }
    const k = Math.min(1, Math.max(0, (s - f[lo]) / (f[hi] - f[lo] || 1)));
    return out.lerpVectors(this.pts[lo], this.pts[hi], k);
  }
}

export class Flight {
  /** The moment the world below may change: the middle of the top. */
  readonly swapAt: number;
  readonly long: number;
  private out: Way;
  private back: Way;
  private L1: number;
  private L2: number;
  private table = new Float64Array(STEPS + 1);
  private a = new Vector3();
  private b = new Vector3();
  private c = new Vector3();
  private m = new Matrix4();
  /** How the place it lands moved, when the new building is wider than the old one. */
  private shift = new Vector3();

  constructor(readonly tier: number, readonly q: number, readonly site: Site) {
    const T = flightTimes(tier);
    this.away = T.away;
    this.swapAt = (T.out + T.top / 2) / T.away;
    const out = this.path(true, site);
    const back = this.path(false, site);
    if (tier < 2) {
      this.out = new Way(out, 0.05);
      this.back = new Way(back, 0.05);
      this.L1 = this.out.long;
      this.L2 = this.back.long;
    } else {
      // Round and home again: one way.
      this.out = this.back = new Way([...out, ...back.slice(1)], tier === 2 ? 0.09 : 0.11);
      this.L1 = this.L2 = this.out.long / 2;
    }
    this.long = this.L1 + this.L2;
    this.time(T.out / T.away, (T.out + T.top) / T.away);
  }

  /** The new building stands: from here on the way home ends at its own place. */
  land(site: Site) {
    if (this.tier < 2) this.back = new Way(this.path(false, site), 0.05);
    else this.shift.copy(this.world(site, site.park)).sub(this.world(this.site, this.site.park));
  }
  private world = (s: Site, v: Vector3) => v.clone().applyAxisAngle(new Vector3(0, 1, 0), s.az);

  private path(out: boolean, site: Site) {
    const { radius: R, height: h, park: p, clouds: C } = site;
    const k = WAYS[(this.q - 1) % 5];
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
    let way: Vector3[];
    if (this.tier === 1) {
      // One wide turn to the left: up over the town, along the far side with the clouds below, and home again past your
      // building's other side. It is the same place in the air all the way, so nothing has to be hidden but what is built.
      const o = this.site;
      const [top, z, x, side] = [o.clouds + 19, -1.2 * o.radius - 150, 1.1 * o.radius + 9 * k, o.park.x - 5];
      const mid = (x + side) / 2;
      const w = Math.max(52, (x - side) / 2 + 12);
      const zs = -1.2 * R - 20;
      way = out
        ? [p.clone(), v(p.x + 5, 0.45, p.z + 0.4), v(p.x + 12, 2.6, p.z + 1), v(0.35 * R, 9 + 0.06 * h, p.z - 1), v(0.86 * x, 17 + 0.12 * h, p.z - 0.55 * R - 7), v(x + 2, 0.36 * C, zs), v(mid + w, 0.76 * C, z + 72), v(mid + w - 4, top - 5, z + 30), v(mid + 0.55 * w, top, z + 4), v(mid + 14, top, z), v(mid, top, z)]
        : [v(mid, top, z), v(mid - 14, top, z), v(mid - 0.55 * w, top, z + 4), v(mid - w + 4, top - 4, z + 32), v(mid - w, 0.8 * C + 4, z + 76), v(p.x - 12, 0.5 * C + 4, zs + 6), v(p.x - 9, 0.24 * C + 6, p.z - 0.6 * R - 16), v(p.x - 11, 13, p.z - 4), v(p.x - 9.5, 5.5, p.z + 6), v(p.x - 5.5, 1.1, p.z + 5.2), v(p.x - 2.6, 0.08, p.z + 1), p.clone()];
    } else if (this.tier === 0) {
      const top = C + 26;
      const x = 1.1 * R + 9 * k;
      const far = 195;
      if (out) {
        const z = -1.2 * R - 20;
        way = [p.clone(), v(p.x + 5, 0.45, p.z + 0.4), v(p.x + 12, 2.6, p.z + 1), v(0.35 * R, 9 + 0.06 * h, p.z - 1), v(0.86 * x, 17 + 0.12 * h, p.z - 0.55 * R - 7), v(x, 0.36 * C, z), v(x - 5, 0.72 * C, z - far * 0.36), v(x - 9, 0.96 * C + 4, z - far * 0.7), v(x - 11, top, z - far), v(x - 11, top, z - far - 84)];
      } else {
        // From behind you, over your shoulder, down to the grass.
        const z = p.z + 34;
        const near = far * 0.8;
        const side = p.x - 13;
        way = [v(side + 26, top, z + near + 84), v(side + 26, top, z + near), v(side + 22, 0.93 * C + 2, z + near * 0.72), v(side + 13, 0.56 * C, z + near * 0.42), v(side + 4, 0.22 * C + 3, z + near * 0.16), v(side, 7.5, z - 6), v(side + 3.4, 1.7, p.z + 7), v(p.x - 4.5, 0.1, p.z + 0.6), p.clone()];
      }
    } else if (this.tier === 2) {
      const H = Math.min(h + 5, 0.3 * h + 20);
      const r = 1.1 * R + 7 * k;
      way = out
        ? [p.clone(), v(p.x + 5, 0.45, p.z + 0.5), v(p.x + 12, 2.8, p.z + 2), v(0.45 * r, 0.42 * H, p.z + 3), v(0.98 * r, 0.72 * H, 0.15 * r), v(0.75 * r, 0.95 * H, -0.72 * r), v(0, H, -r)]
        : [v(0, H, -r), v(-0.8 * r, 0.93 * H, -0.68 * r), v(-1.12 * r - 4, 0.66 * H, 0.05 * r), v(Math.min(p.x - 13, -0.95 * r), 0.24 * H, p.z - 4), v(p.x - 7, 1.1, p.z - 0.2), v(p.x - 2.5, 0.08, p.z), p.clone()];
    } else {
      const H = Math.max(6, Math.min(17, 0.4 * h)) + 5;
      const w = 13 * k + 0.35 * R;
      const c = p.x + w * 0.75;
      way = out
        ? [p.clone(), v(p.x + 4.5, 0.5, p.z + 0.2), v(c + 0.55 * w, 0.5 * H, p.z + 1.5), v(c + 0.98 * w, 0.86 * H, p.z + 0.42 * w), v(c + 0.4 * w, H, p.z + 0.86 * w)]
        : [v(c + 0.4 * w, H, p.z + 0.86 * w), v(c - 0.5 * w, 0.92 * H, p.z + 0.84 * w), v(c - 1.15 * w, 0.52 * H, p.z + 0.4 * w), v(p.x - 7, 0.16 * H, p.z + 0.4), v(p.x - 2.5, 0.08, p.z), p.clone()];
    }
    return way.map((w) => this.world(site, w));
  }
  /**
   * How far along by when. The speed builds slowly from standing, stays even,
   * floats a little at the top and eases to nothing at home; the two halves'
   * speeds melt into each other across the top.
   */
  private time(a: number, b: number) {
    const mid = this.swapAt;
    const air = this.tier < 2 ? 0.34 : 0.4;
    const shape = (t: number) => {
      const start = smooth(span(t, -0.02, air));
      const end = 1 - smooth(span(t, this.tier < 2 ? 0.74 : 0.7, ROLL));
      const wide = (b - a) / 2 + 0.13;
      const top = 1 - (1 - FLOAT[this.tier]) * (1 - smooth(Math.min(1, Math.abs(t - mid) / wide)));
      return start * end * top;
    };
    const mix = (t: number) => smooth(span(t, a - 0.06, b + 0.06));
    // Two unknown speeds, two known lengths.
    let i11 = 0, i12 = 0, i21 = 0, i22 = 0;
    const n = 2400;
    const d = ROLL / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * d;
      const s = shape(t) * d;
      const m = mix(t);
      if (t < mid) (i11 += s * (1 - m)), (i12 += s * m);
      else (i21 += s * (1 - m)), (i22 += s * m);
    }
    const det = i11 * i22 - i12 * i21;
    const even = this.long / (i11 + i12 + i21 + i22);
    const v1 = this.tier >= 2 ? even : (this.L1 * i22 - i12 * this.L2) / det;
    const v2 = this.tier >= 2 ? even : (i11 * this.L2 - i21 * this.L1) / det;
    this.speeds = [v1, v2];
    let s = 0;
    const per = 8;
    for (let i = 1; i <= STEPS; i++) {
      for (let j = 0; j < per; j++) {
        const t = ((i - 1 + (j + 0.5) / per) / STEPS) * ROLL;
        s += (shape(t) * (v1 + (v2 - v1) * mix(t)) * ROLL) / STEPS / per;
      }
      this.table[i] = s;
    }
    this.half = this.gone(mid);
  }
  /** How far the clock says it is where the way out meets the way home: exactly there, or the plane would twitch. */
  private half = 0;
  /** Units a flight's length: out and back (for the tests). */
  speeds: [number, number] = [0, 0];

  private gone(t: number) {
    const x = (Math.min(ROLL, Math.max(0, t)) / ROLL) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(x));
    return this.table[i] + (this.table[i + 1] - this.table[i]) * (x - i);
  }

  /** Where the clouds stand: round the place it comes up through them, and the same distance on after the change. */
  clouds(after: boolean, C: number, at: Vector3) {
    if (this.tier === 1) return void this.furthest(at);
    this.out.at(this.L1, at);
    if (after) this.back.at(0, at);
    at.add(this.a.set(0, 0, 124).applyAxisAngle(this.b.set(0, 1, 0), this.site.az));
    at.y = C;
  }

  /** The furthest point, where the way out meets the way home. */
  furthest(out: Vector3) {
    return this.out.at(this.L1, out);
  }

  /** How much of the camera is with the plane (0 at home, 1 in flight). A 50 and a 25 are watched from home. */
  joined(t: number) {
    return this.tier < 2 ? smooth(span(t, 0.02, 0.45)) * (1 - smooth(span(t, 0.72, this.tier === 0 ? 1.12 : 1.14))) : 0;
  }
  /** The camera at home, for a 50 and a 25: it rises, leans round after the plane, and settles. */
  view(t: number): { rise: number; turn: number; lift: number; pull: number; pan: number } {
    const k = smooth(span(t, 0, this.swapAt)) * (1 - smooth(span(t, this.swapAt, 1.06)));
    const late = smooth(span(t, 0.05, 0.4)) * (1 - smooth(span(t, 0.3, 0.8))) - smooth(span(t, 0.45, 0.8)) * (1 - smooth(span(t, 0.75, 1.08)));
    if (this.tier === 2) return { rise: 0.13 * k, turn: 0.13 * late, lift: Math.min(14, 3 + this.site.height * 0.16) * k, pull: 1 + 0.28 * k, pan: 0 };
    return { rise: 0.05 * k, turn: 0.03 * late, lift: 2.4 * k, pull: 1 - 0.06 * k, pan: this.site.park.x * 0.3 * k };
  }

  /**
   * The plane at a moment (t runs from 0 to 1 while you are away, and a little on). Which way it points is a mean of
   * the moments just before and after, so its nose never twitches, not even as the wheels touch.
   */
  plane(t: number, at: Vector3, turn: Quaternion): { bank: number; climb: number; speed: number } {
    const [lo, hi] = this.tier > 0 ? [0, ROLL] : t < this.swapAt ? [0, this.swapAt - 1e-6] : [this.swapAt, ROLL]; // (above the clouds the place changes)
    let [x, y, z, w, bank, climb, all] = [0, 0, 0, 0, 0, 0, 0];
    for (let i = -4; i <= 4; i++) {
      const k = 1 + Math.cos((i / 5) * Math.PI);
      const m = this.moment(Math.min(hi, Math.max(lo, t + (i * 0.06) / this.away)), this.raw, this.rawTurn);
      const q = this.rawTurn;
      const s = x * q.x + y * q.y + z * q.z + w * q.w < 0 ? -k : k;
      x += q.x * s;
      y += q.y * s;
      z += q.z * s;
      w += q.w * s;
      bank += m.bank * k;
      climb += m.climb * k;
      all += k;
    }
    const { speed } = this.moment(t, at, this.rawTurn);
    turn.set(x, y, z, w).normalize();
    return { bank: bank / all, climb: climb / all, speed };
  }
  private raw = new Vector3();
  private rawTurn = new Quaternion();
  private moment(t: number, at: Vector3, turn: Quaternion): { bank: number; climb: number; speed: number } {
    const s = this.gone(t);
    const away = t < this.swapAt;
    const curve = away ? this.out : this.back;
    const one = this.out === this.back;
    const L = one ? this.long : curve.long;
    // (A new building may have made the way home a little longer or shorter.)
    const u = Math.min(L, Math.max(0, one ? s : away ? (s / this.half) * L : ((s - this.half) / (this.table[STEPS] - this.half)) * L));
    curve.at(u, at);
    if (this.tier >= 2 && !away) at.addScaledVector(this.shift, smooth(span(t, this.swapAt, 1)));
    // Its nose follows the path, looked at over a few units so nothing twitches; its wings tilt with the bend.
    const f = this.dir(curve, u, 3, L, this.a);
    const p = this.dir(curve, u - 5, 5, L, this.b);
    const n = this.dir(curve, u + 5, 5, L, this.c);
    const bend = (p.x * n.z - p.z * n.x) / 10; // turning right is above zero
    const speed = (this.gone(t + 0.004) - this.gone(t - 0.004)) / 0.008;
    const air = smooth(span(at.y, 0.3, 5));
    const bank = 0.5 * Math.tanh(bend * 14) * air;
    if (at.y < 1) f.y *= smooth(span(at.y, 0.05, 1));
    f.y *= 0.8; // its nose is never as steep as its way
    f.normalize();
    const side = new Vector3().crossVectors(f, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(side, f);
    up.applyAxisAngle(f, bank);
    side.crossVectors(f, up);
    turn.setFromRotationMatrix(this.m.makeBasis(f, up, side));
    return { bank, climb: f.y, speed };
  }
  private dir(c: Way, u: number, e: number, L: number, out: Vector3) {
    const a = Math.max(0, Math.min(L - e, u - e / 2));
    c.at(a + e, out);
    return out.sub(c.at(a, this.p)).normalize();
  }

  private q4 = new Quaternion();
  private q5 = new Quaternion();
  private c5 = new Vector3();
  private lag = new Vector3();
  private away: number; // seconds from home to home
  private p = new Vector3();
  /** The camera when it is wholly with the plane (85 and 100). */
  camera(t: number, seat: Seat, scale: number, at: Vector3, turn: Quaternion) {
    this.plane(t, at, this.q4);
    const X = new Vector3(1, 0, 0).applyQuaternion(this.q4);
    const Y = new Vector3(0, 1, 0).applyQuaternion(this.q4);
    if (seat === "behind") {
      // It comes round softly, a little after the plane: it goes by the way the plane pointed over the last moments.
      const least = t < this.swapAt || this.tier > 0 ? 0 : this.swapAt; // (never across a 100's change: that is another place)
      for (let i = 1; i <= 6; i++) {
        this.plane(Math.max(least, t - i * (0.1 / this.away)), this.lag, this.q5);
        const k = 1 - i / 7;
        X.addScaledVector(this.c5.set(1, 0, 0).applyQuaternion(this.q5), k);
        Y.addScaledVector(this.c5.set(0, 1, 0).applyQuaternion(this.q5), k);
      }
      X.normalize();
      Y.normalize();
    }
    if (seat === "inside") {
      const from = at.clone();
      at.addScaledVector(X, -0.95 * scale).addScaledVector(Y, 3.05 * scale);
      this.m.lookAt(at, new Vector3().copy(from).addScaledVector(X, 20).addScaledVector(Y, 1.4), new Vector3(0, 1, 0).lerp(Y, 0.6).normalize());
    } else {
      // Behind it on the way it is mostly going, not on every little turn.
      const ahead = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), this.site.az);
      const flat = new Vector3(X.x, 0, X.z).normalize().lerp(ahead, this.tier === 1 ? 0.8 : 0.72).normalize();
      // (An 85 looks a little down all the way: the ground it flies over is the point of it.)
      const climb = this.tier === 1 ? -0.12 + 0.3 * X.y : Math.max(-0.42, Math.min(0.42, X.y * 0.62));
      const way = flat.multiplyScalar(Math.cos(climb)).setY(Math.sin(climb));
      const up = new Vector3(0, 1, 0).lerp(Y, 0.24).normalize();
      const look = new Vector3().copy(at).addScaledVector(way, 16 * scale).addScaledVector(up, 1.6 * scale);
      at.addScaledVector(way, -15 * scale).addScaledVector(up, 5.2 * scale);
      at.y = Math.max(1.6, at.y);
      this.m.lookAt(at, look, up);
    }
    turn.setFromRotationMatrix(this.m);
  }
}
