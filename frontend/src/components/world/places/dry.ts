// Phase 41: a dry gap before the town instead of a stream: a gully in the moon's
// dust, a trench in the reef. Its sides are stepped with rock.
import { BufferAttribute, BufferGeometry } from "three";
import { Sheet } from "../ground";
import { chance, type Tone, type TownPlan } from "../plan";

/** Nothing to draw where the engine asks for water. */
export function noWater(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0, 0.1]), 3));
  g.setIndex([0, 2, 1]);
  return g;
}
/** Its sides: from the edge inwards, how far, how deep, what colour. The last one goes on to the middle. */
export type Steps = [number, number, number?][];
export function layGully(w: TownPlan["water"], steps: Steps, top: Tone, side: Tone, floor: number, lim = 460): BufferGeometry {
  const s = new Sheet();
  const step = 4;
  const last = steps[steps.length - 1];
  const line = (x: number, k: number) => w.z + w.w / 2 + Math.sin(x * 0.045 + 1) * 1.6 + (k ? 1 : -1) * (w.w / 2 - 0.4 + Math.sin(x * 0.21 + k * 2) * 0.7);
  for (let x = -Math.min(-w.a, lim); x < Math.min(-w.a, lim); x += step) {
    const [xa, xb] = [x, x + step];
    const [ea, eb, fa, fb] = [line(xa, 0), line(xb, 0), line(xa, 1), line(xb, 1)];
    s.quad([xa, 0, ea], [xb, 0, eb], [xb, -0.03, w.z - 9], [xa, -0.03, w.z - 9], top);
    s.quad([xa, -0.03, w.z + w.w + 9], [xb, -0.03, w.z + w.w + 9], [xb, 0, fb], [xa, 0, fa], top);
    const j = (v: number, i: number) => (i > 0 ? (chance(Math.round(v), i, 5) - 0.5) * 0.5 : 0);
    for (let q = 1; q < steps.length; q++) {
      const [o0, y0] = steps[q - 1];
      const [o1, y1, c] = steps[q];
      s.quad([xa, y1 + j(xa, q), ea + o1], [xb, y1 + j(xb, q), eb + o1], [xb, y0 + j(xb, q - 1), eb + o0], [xa, y0 + j(xa, q - 1), ea + o0], side, c, q > 2);
      s.quad([xa, y0 + j(xa + 7, q - 1), fa - o0], [xb, y0 + j(xb + 7, q - 1), fb - o0], [xb, y1 + j(xb + 7, q), fb - o1], [xa, y1 + j(xa + 7, q), fa - o1], side, c, q > 2);
    }
    const n = steps.length - 1;
    s.quad([xa, last[1] + j(xa + 7, n), fa - last[0]], [xb, last[1] + j(xb + 7, n), fb - last[0]], [xb, last[1] + j(xb, n), eb + last[0]], [xa, last[1] + j(xa, n), ea + last[0]], side, floor);
  }
  return s.build();
}
