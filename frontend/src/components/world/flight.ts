// Phase 30: the flight. A result sends the little plane up and the camera goes
// with it: a hop, a sweep round the building, through the clouds, or out to
// where the Earth curves. One curve and one camera move each, no cuts.
//
// Places are written as seen from the front: x to the right, y up, z towards
// you, with the building at the middle, so they suit every building.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from "three";
import type { Seat } from "../../lib/rise";

export interface Site {
  radius: number;
  height: number;
  az: number; // which way the camera stands
  park: Vector3; // where the plane stands (as seen from the front)
  clouds: number; // how high the cloud tops are
}

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** A curve through points that never overshoots: used for "how far along, by when". */
function easeThrough(xs: number[], ys: number[]) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = ys.map((_, i) => (i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    return (1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * ys[i + 1] + t * t * (t - 1) * h * m[i + 1];
  };
}

/** The five questions take slightly different ways; everyone's are the same. */
const WAYS = [1, 0.86, 1.14, 0.93, 1.07];

export class Flight {
  readonly curve: CatmullRomCurve3;
  /** How far along the path at the top. */
  readonly top: number;
  private along: (t: number) => number;
  private toWorld: Matrix4;
  private a = new Vector3();
  private b = new Vector3();
  private c = new Vector3();
  private m = new Matrix4();

  constructor(readonly tier: number, q: number, readonly site: Site) {
    const { radius: R, height: h, park: p, clouds: C } = site;
    const k = WAYS[(q - 1) % 5];
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const go = [p.clone(), v(p.x + 5, 0.5, p.z + 0.7), v(p.x + 11, 3.2, p.z + 2)];
    const back = [v(p.x - 15, 4.6, p.z - 1.5), v(p.x - 6, 0.9, p.z - 0.2), p.clone()];
    let way: Vector3[];
    let top: number;
    if (tier === 0) {
      way = [...go, v(0.45 * R, 0.35 * h + 10, p.z + 6), v(1.5 * R + 12 * k, 0.7 * h + 30, -0.2 * R), v(1.15 * R + 4, C * 0.72, -1.5 * R - 26), v(0.1 * R, C + 34, -1.8 * R - 78 * k), v(-14 * k, C + 118, -190), v(-26 * k, C + 150, -330), v(-52 * k, C + 146, -450), v(-150, C + 66, -400), v(-1.6 * R - 120, C * 0.8, -190), v(-1.7 * R - 58, 0.3 * C, -50), ...back];
      top = 8.35;
    } else if (tier === 1) {
      way = [...go, v(0.45 * R, 0.35 * h + 9, p.z + 6), v(1.5 * R + 10 * k, 0.6 * h + 22, -0.2 * R), v(1.1 * R + 2, C * 0.66, -1.4 * R - 20), v(-0.1 * R, C + 17, -1.5 * R - 58 * k), v(-0.9 * R - 22, C + 29, -1.5 * R - 96 * k), v(-1.7 * R - 66, C + 16, -1.1 * R - 78), v(-1.8 * R - 62, 0.4 * C, -24), ...back];
      top = 6.7;
    } else if (tier === 2) {
      const H = h + 9;
      way = [...go, v(0.5 * R, 0.5 * H + 4, p.z + 7), v(1.45 * R + 8 * k, 0.95 * H, 0), v(0.7 * R, H + 5, -1.35 * R - 12 * k), v(-0.8 * R - 5, H + 3, -1.3 * R - 14), v(-1.6 * R - 20, 0.62 * H, -0.5 * R), ...back];
      top = 5.1;
    } else {
      const H = Math.max(6, 0.34 * h) + 6;
      way = [p.clone(), v(p.x + 5, 0.5, p.z + 1.6), v(p.x + 12, 3.4, p.z + 6), v(p.x + 21, 0.75 * H, p.z + 14), v(p.x + 19 * k, H + 1.5, p.z + 27), v(p.x + 3, H - 1, p.z + 31), v(p.x - 15, 0.8 * H, p.z + 22), v(p.x - 22, 0.5 * H, p.z + 8), ...back];
      top = 4.5;
    }
    this.toWorld = new Matrix4().makeRotationY(site.az);
    this.curve = new CatmullRomCurve3(way.map((w) => w.applyMatrix4(this.toWorld)), false, "centripetal");
    this.curve.arcLengthDivisions = 400;
    const L = this.curve.getLengths();
    this.top = L[Math.round((top / (way.length - 1)) * 400)] / L[400];
    const T = this.top;
    // Slow, then pulling hard, floating at the top, diving, settling.
    this.along =
      tier === 0
        ? easeThrough([0, 0.07, 0.17, 0.46, 0.64, 0.88, 1, 1.16], [0, 0.004, 0.045, T - 0.05, T + 0.045, 0.9, 0.985, 1])
        : tier === 1
          ? easeThrough([0, 0.09, 0.22, 0.5, 0.66, 0.9, 1, 1.2], [0, 0.006, 0.07, T - 0.045, T + 0.055, 0.91, 0.98, 1])
          : easeThrough([0, 0.12, 0.28, 0.55, 0.88, 1, 1.25], [0, 0.012, 0.13, T, 0.9, 0.97, 1]);
  }

  /** How much of the camera is with the plane (0 at home, 1 in flight). */
  joined(t: number) {
    const [a, b, c, d] = this.tier === 0 ? [0.03, 0.27, 0.68, 0.99] : this.tier === 1 ? [0.03, 0.33, 0.66, 0.99] : this.tier === 2 ? [0.03, 0.4, 0.6, 0.99] : [0.02, 0.42, 0.55, 0.98];
    return smooth(span(t, a, b)) * (1 - smooth(span(t, c, d)));
  }

  /** The plane at a moment (t runs from 0 to 1 while you are away, and a little on). */
  plane(t: number, at: Vector3, turn: Quaternion): { bank: number; climb: number; speed: number } {
    const u = this.along(t);
    this.curve.getPointAt(u, at);
    // Its nose follows the path; its wings tilt with how sharply the path bends and how fast it goes.
    const e = 0.006;
    const f = this.curve.getTangentAt(Math.min(1, u + 0.003), this.a);
    const p = this.curve.getTangentAt(Math.max(0, u - e), this.b);
    const n = this.curve.getTangentAt(Math.min(1, u + e * 2.4), this.c);
    const bend = p.x * n.z - p.z * n.x; // turning right is above zero
    const speed = (this.along(t + 0.012) - this.along(t - 0.012)) / 0.024;
    const air = smooth(span(at.y, 0.3, 3.5));
    const wobble = this.tier === 3 ? Math.sin(t * 21) * 0.17 * air : 0;
    const bank = Math.max(-1.05, Math.min(1.05, bend * (0.9 + speed * 0.8))) * air + wobble;
    // On the ground it stays level.
    if (at.y < 1) f.y *= smooth(span(at.y, 0.05, 1));
    f.normalize();
    const side = new Vector3().crossVectors(f, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(side, f);
    up.applyAxisAngle(f, bank);
    side.crossVectors(f, up);
    turn.setFromRotationMatrix(this.m.makeBasis(f, up, side));
    return { bank, climb: f.y, speed };
  }

  private q = new Quaternion();
  private p = new Vector3();
  /** The camera when it is wholly with the plane. */
  camera(t: number, seat: Seat, scale: number, at: Vector3, turn: Quaternion) {
    const inside = seat === "inside" && this.tier < 2;
    // A little behind in time as well as in place, so it swings wide in the turns.
    this.plane(inside ? t : t - 0.012, this.p, this.q);
    const X = new Vector3(1, 0, 0).applyQuaternion(this.q);
    const Y = new Vector3(0, 1, 0).applyQuaternion(this.q);
    if (inside) {
      at.copy(this.p).addScaledVector(X, -0.95 * scale).addScaledVector(Y, 3.05 * scale);
      const look = new Vector3().copy(at).addScaledVector(X, 20).addScaledVector(Y, -1.6);
      this.m.lookAt(at, look, Y);
    } else {
      const up = new Vector3(0, 1, 0).lerp(Y, 0.38).normalize();
      const far = this.tier === 3 ? 17 : 15;
      at.copy(this.p).addScaledVector(X, -far * scale).addScaledVector(up, 5.2 * scale);
      at.y = Math.max(1.6, at.y);
      const look = new Vector3().copy(this.p).addScaledVector(X, 16 * scale).addScaledVector(up, 1.6 * scale);
      this.m.lookAt(at, look, up);
    }
    turn.setFromRotationMatrix(this.m);
  }
}
