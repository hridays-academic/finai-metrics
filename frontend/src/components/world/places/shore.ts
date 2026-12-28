// Phase 41: land with a shore of its own shape. A place says how far inside its
// land a point is (metres, below 0 in the water or over the edge); the town's
// streets, yards and houses are cut off there.
import { Sheet } from "../ground";
import type { Patch, Tone, TownPlan } from "../plan";

export type Inside = (x: number, z: number) => number;

/** Cuts the town off at the edge: `keep` metres inside it streets and yards end, and houses a little before. */
export function cutOff(out: TownPlan, inside: Inside, keep = 5, house = 9) {
  const whole: Patch[] = [];
  const cut = (p: Patch, most: number) => {
    const c = [[p.x0, p.z0], [p.x1, p.z0], [p.x0, p.z1], [p.x1, p.z1]].map(([x, z]) => inside(x, z));
    const [w, d] = [p.x1 - p.x0, p.z1 - p.z0];
    // (Far enough in at every corner, and too near the edge for nothing to reach over it between them.)
    if (Math.min(...c) > keep) return void whole.push(p);
    if (Math.max(...c) < keep - Math.hypot(w, d)) return;
    if (Math.max(w, d) <= most) {
      if (inside((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2) > keep) whole.push(p);
      return;
    }
    if (w >= d) {
      const m = p.x0 + w / 2;
      cut({ ...p, x1: m }, most);
      cut({ ...p, x0: m }, most);
    } else {
      const m = p.z0 + d / 2;
      cut({ ...p, z1: m }, most);
      cut({ ...p, z0: m }, most);
    }
  };
  for (const p of out.ground) cut(p, 3);
  out.ground = whole;
  const on = (r: number) => (q: { x: number; z: number }) => inside(q.x, q.z) > r;
  out.build = out.build.filter(on(house));
  for (const k of ["green", "things", "parked", "lamps"] as const) (out[k] as { x: number; z: number }[]) = (out[k] as { x: number; z: number }[]).filter(on(keep * 0.7));
  // Whoever goes round a pavement turns back before the edge.
  out.walks = out.walks.filter((w) => {
    const xs = w.path.map((p) => p[0]);
    let [a, b] = [Math.min(...xs), Math.max(...xs)];
    const ok = (x: number) => w.path.every((p) => inside(x, p[2]) > 4);
    const [a0, b0] = [a, b];
    while (a < b && !ok(a)) a += 1;
    while (b > a && !ok(b)) b -= 1;
    if (b - a < 8) return false;
    w.path = w.path.map(([x, y, z]) => [x === a0 ? a : x === b0 ? b : Math.min(b, Math.max(a, x)), y, z]);
    return true;
  });
  out.still = out.still.filter((q) => inside(q.at[0], q.at[2]) > keep * 0.6);
}

/** One ring of such land: how far from the shore (minus: inland), how high, what it is. */
export type Ring = [number, number, Tone, number?];
/** Land of any round shape: its middle, how far the shore is each way, and the rings from its middle outwards. */
export function layIsle(s: Sheet, cx: number, cz: number, rim: (a: number) => number, rings: Ring[], n = 120) {
  const P = rings.map(([o]) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const r = Math.max(0, rim(a) + o);
      return [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    }),
  );
  for (let k = 0; k < rings.length; k++) {
    const [, y, tone, c] = rings[k];
    for (let i = 0; i < n; i++) {
      const [a, b] = [P[k][i], P[k][i + 1]];
      if (!k) s.quad([a[0], y, a[1]], [b[0], y, b[1]], [cx, y, cz], [cx, y, cz], tone, c, true, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
      else {
        const [d, e] = [P[k - 1][i], P[k - 1][i + 1]];
        const yb = rings[k - 1][1];
        const long = Math.hypot(rings[k][0] - rings[k - 1][0], yb - y) || 1;
        const up = (rings[k][0] - rings[k - 1][0]) / long;
        const out = (yb - y) / long;
        const m = ((i + 0.5) / n) * Math.PI * 2;
        const nn = [Math.sin(m) * out, up, Math.cos(m) * out];
        s.quad([a[0], y, a[1]], [b[0], y, b[1]], [e[0], yb, e[1]], [d[0], yb, d[1]], tone, c, tone === "field" || Math.abs(yb - y) < Math.abs(long) * 0.8, [nn, nn, nn, nn]); // ("field": rock with a surface of its own)
      }
    }
  }
}

/** The way out from a middle to the shore, as `inside`. */
export function insideOf(cx: number, cz: number, rim: (a: number) => number): Inside {
  return (x, z) => rim(Math.atan2(x - cx, z - cz)) - Math.hypot(x - cx, z - cz);
}
/** A square-shouldered round: half as wide as w, half as deep as d. */
export const squarish = (w: number, d: number, n = 3) => (a: number) => (Math.abs(Math.sin(a) / w) ** n + Math.abs(Math.cos(a) / d) ** n) ** (-1 / n);
