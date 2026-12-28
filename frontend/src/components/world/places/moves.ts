// How a place's own things move (plan.ts, Mover).
import { Euler, Matrix4, Quaternion, Vector3 } from "three";

const Q = new Quaternion();
const E = new Euler();
const ONE = new Vector3(1, 1, 1);
const V = new Vector3();
const D = new Vector3();
const X = new Vector3(1, 0, 0);
/** Where something that moves is: turned to `ry`, rolling and dipping a little. */
export function pose(m: Matrix4, x: number, y: number, z: number, ry: number, roll = 0, dip = 0) {
  m.compose(V.set(x, y, z), Q.setFromEuler(E.set(roll, ry, dip, "YXZ")), ONE);
}
/** One unit along x, stretched from a to b. */
export function reach(m: Matrix4, a: [number, number, number], b: [number, number, number]) {
  const L = D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
  m.compose(V.set(...a), Q.setFromUnitVectors(X, D.divideScalar(L)), D.set(L, 1, 1));
}
/** A closed way through points, at an even speed. */
export function track(p: [number, number, number][], round = false) {
  const pts = p.slice();
  if (round) for (let i = 1; i < p.length - 1; i++) pts[i] = [0, 1, 2].map((k) => (p[i - 1][k] + 2 * p[i][k] + p[i + 1][k]) / 4) as [number, number, number];
  const at: number[] = [0];
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
    at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const long = at[at.length - 1];
  return {
    long,
    at(s: number): [number, number, number] {
      s = ((s % long) + long) % long;
      let lo = 0;
      let hi = pts.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (at[mid] <= s) lo = mid;
        else hi = mid;
      }
      const [a, b] = [pts[lo], pts[(lo + 1) % pts.length]];
      const k = (s - at[lo]) / Math.max(1e-6, at[lo + 1] - at[lo]);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    },
  };
}
/** Round and round a long loop: where something is, `q` metres round its loop: out along z0, back along z1, half a circle at each end. */
export function lap(m: Matrix4, q: number, s: number, z0: number, z1: number, t: number, shake = 1, at = 0.05, mid0 = 0) {
  const r = (z1 - z0) / 2;
  const mid = (z0 + z1) / 2;
  const L = 2 * s;
  const arc = Math.PI * r;
  const all = 2 * L + 2 * arc;
  const u = ((q / (2 * L)) * all) % all;
  const y = at + 0.03 * shake * Math.abs(Math.sin(t * 5));
  if (u < L) pose(m, mid0 - s + u, y, z0, 0, 0, 0.012 * shake * Math.sin(t * 5));
  else if (u < L + arc) {
    const a = (u - L) / r;
    pose(m, mid0 + s + Math.sin(a) * r, y, mid - Math.cos(a) * r, -a);
  } else if (u < 2 * L + arc) pose(m, mid0 + s - (u - L - arc), y, z1, Math.PI, 0, 0.012 * shake * Math.sin(t * 5));
  else {
    const a = (u - 2 * L - arc) / r;
    pose(m, mid0 - s - Math.sin(a) * r, y, mid + Math.cos(a) * r, Math.PI - a);
  }
}
