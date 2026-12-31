// Phase 46: animals that really walk. Where each foot stands is worked out first:
// it is put down once and stays on that spot of ground while the body passes over
// it, then swings to the next spot. Hip and foot being known, there is only one
// way the knee can be. Everything follows from the time alone, so it is the same
// at any speed of drawing. Now and then a herd slows down, stands and grazes.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Mover } from "../plan";
import { pose, track } from "./moves";

export interface Beast {
  /** The body's model; its neck, upper leg and lower leg are <kind>neck, <kind>leg, <kind>shin. */
  kind: string;
  /** Hips: how far forward, how high, how far to the side. Front, then back. */
  hips: [number, number, number][];
  /** The two halves of a leg. */
  upper: number;
  lower: number;
  /** One whole step with all four feet, and how high a foot is lifted. */
  stride: number;
  lift: number;
  /** Where the neck turns, and how far down it goes to graze. */
  neck: [number, number];
  graze: number;
  tail: [number, number];
  /** How fast it walks, metres a second. */
  pace: number;
}
export const BEASTS: Record<"giraffe" | "elephant" | "zebra", Beast> = {
  giraffe: { kind: "giraffe", hips: [[0.72, 2.29, 0.27], [-0.8, 2.27, 0.27]], upper: 1.2, lower: 1.24, stride: 2.4, lift: 0.28, neck: [0.8, 2.8], graze: -0.34, tail: [-1.3, 2.45], pace: 1.0 },
  elephant: { kind: "elephant", hips: [[0.85, 1.55, 0.5], [-1.0, 1.55, 0.5]], upper: 0.84, lower: 0.84, stride: 1.8, lift: 0.15, neck: [2.0, 2.4], graze: -0.3, tail: [-1.68, 2.25], pace: 0.75 },
  zebra: { kind: "zebra", hips: [[0.55, 1.02, 0.19], [-0.62, 1.02, 0.19]], upper: 0.55, lower: 0.57, stride: 1.24, lift: 0.14, neck: [0.66, 1.34], graze: -1.32, tail: [-1.0, 1.36], pace: 0.72 },
};

const DOWN = 0.66; // (how much of a step a foot stands still)
/** A walk has four beats: back left, front left, back right, front right. */
const BEAT = [[0.75, 0.25], [0.5, 0]];
const ease = (u: number) => u * u * (3 - 2 * u);
const REST = 11;
const WALK = 34;
const SLOW = 3.5; // (seconds to start and to stop)

/** How far a herd has gone after t seconds, how fast it is going (0 to 1) and how much it stands (0 to 1). */
function gone(t: number, pace: number): [number, number] {
  const all = WALK + REST;
  const k = Math.floor(t / all);
  const u = t - k * all;
  const each = pace * (WALK - SLOW);
  if (u >= WALK) return [(k + 1) * each, 0];
  // Speeds up along half a smooth step, holds, slows down the same way.
  const run = (a: number) => a * a * a - (a * a * a * a) / 2; // (the distance covered while the speed is 3a² - 2a³)
  if (u < SLOW) return [k * each + pace * SLOW * run(u / SLOW), ease(u / SLOW)];
  if (u > WALK - SLOW) return [(k + 1) * each - pace * SLOW * run((WALK - u) / SLOW), ease((WALK - u) / SLOW)];
  return [k * each + pace * (SLOW / 2 + (u - SLOW)), 1];
}

const Z = new Vector3(0, 0, 1);
const TURN = new Quaternion();
const PART = new Matrix4();
const SIZE = new Vector3(1, 1, 1);
const AT = new Vector3();

/** One animal on a way of its own: its body, neck, tail and eight halves of legs. `behind`: metres behind the first; `late`: seconds later. */
export function walker(b: Beast, road: ReturnType<typeof track>, behind: number, late: number, s: number, side: number, still = false): Mover[] {
  const heading = (d: number) => {
    const [p, q] = [road.at(d + 0.9), road.at(d - 0.9)];
    return Math.atan2(-(p[2] - q[2]), p[0] - q[0]);
  };
  /** A point `f` ahead of and `l` beside where the animal is after d metres, on the ground. */
  const beside = (d: number, l: number): [number, number, number] => {
    const p = road.at(d);
    const ry = heading(d);
    return [p[0] - Math.sin(ry) * l, p[1], p[2] - Math.cos(ry) * l];
  };
  // (All parts of one animal ask for the same moment: worked out once.)
  let when = NaN;
  let d = 0;
  let v = 0;
  let ry = 0;
  let where: [number, number, number] = [0, 0, 0];
  let bob = 0;
  const now = (t: number) => {
    if (t === when) return;
    when = t;
    [d, v] = still ? [0, 0] : gone(t - late + 400, b.pace);
    d -= behind;
    where = beside(d, side);
    ry = heading(d);
    bob = Math.sin((d / (b.stride * s)) * Math.PI * 4) * 0.018 * v;
  };
  const inBody = (m: Matrix4, x: number, y: number, z: number, turn: number) => {
    m.multiply(PART.compose(AT.set(x, y, z), TURN.setFromAxisAngle(Z, turn), SIZE.set(1, 1, 1)));
  };
  const body = (t: number, m: Matrix4) => {
    now(t);
    pose(m, where[0], where[1] + bob * b.hips[0][1] * s, where[2], ry, Math.sin((d / (b.stride * s)) * Math.PI * 2) * 0.012 * v, Math.sin((d / (b.stride * s)) * Math.PI * 4 + 1) * 0.008 * v);
    if (s !== 1) m.scale(SIZE.set(s, s, s));
  };
  const seed = behind * 1.7 + late;
  const out: Mover[] = [
    { kind: b.kind, at: body },
    {
      kind: `${b.kind}neck`,
      at: (t, m) => {
        body(t, m);
        const low = (1 - v) * (0.72 + 0.28 * Math.sin(t * 0.33 + seed));
        inBody(m, b.neck[0], b.neck[1], 0, b.graze * ease(Math.max(0, Math.min(1, low))) + Math.sin((d / (b.stride * s)) * Math.PI * 4 + 0.6) * 0.035 * v + Math.sin(t * 0.9 + seed) * 0.02);
      },
    },
    { kind: "tuft", at: (t, m) => { body(t, m); inBody(m, b.tail[0], b.tail[1], 0, 0.1 + Math.sin(t * 1.7 + seed) * 0.12 + Math.sin(t * 4.3 + seed) * 0.05); if (b.upper < 0.7) m.scale(SIZE.set(0.75, 0.75, 0.75)); } },
  ];
  for (let e = 0; e < 2; e++) for (let q = 0; q < 2; q++) {
    const [hx, hy, hz] = b.hips[e];
    const w = q ? 1 : -1;
    const S = b.stride * s;
    const beat = BEAT[e][q];
    /** Where its hip and its knee are, and how both halves turn: found once for the two of them. */
    let at = NaN;
    const [hip, knee] = [new Vector3(), new Vector3()];
    let [a1, a2] = [0, 0];
    const find = (t: number) => {
      if (t === at) return;
      at = t;
      now(t);
      const c = d / S + beat;
      const n = Math.floor(c);
      const u = c - n;
      // The spot this foot stands on in step n: the hip is right above it halfway through.
      const spot = (k: number) => beside((k - beat + DOWN / 2) * S + hx * s, side + hz * s * w);
      let f = spot(n);
      let up = 0;
      if (u > DOWN) {
        const g = spot(n + 1);
        const k = (u - DOWN) / (1 - DOWN);
        const e2 = ease(k);
        f = [f[0] + (g[0] - f[0]) * e2, f[1] + (g[1] - f[1]) * e2, f[2] + (g[2] - f[2]) * e2];
        up = Math.sin(Math.PI * Math.min(1, k * 1.04)) * b.lift * s * Math.min(1, v * 1.6);
      }
      body(t, PART_BODY);
      hip.set(hx, hy, hz * w).applyMatrix4(PART_BODY);
      const [cs, sn] = [Math.cos(ry), -Math.sin(ry)];
      const ahead = (f[0] - hip.x) * cs + (f[2] - hip.z) * sn;
      const down = hip.y - f[1] - up - 0.02;
      const [L1, L2] = [b.upper * s, b.lower * s];
      const D = Math.min(L1 + L2 - 0.004, Math.hypot(ahead, down));
      const way = Math.atan2(ahead, down);
      const bend = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))));
      a1 = way + (e ? -bend : bend); // (a front knee goes forward, a hind one back)
      const [kf, ky] = [Math.sin(a1) * L1, Math.cos(a1) * L1];
      knee.set(hip.x + kf * cs, hip.y - ky, hip.z + kf * sn);
      a2 = Math.atan2(Math.sin(way) * D - kf, Math.cos(way) * D - ky);
    };
    out.push(
      { kind: `${b.kind}leg`, at: (t, m) => { find(t); pose(m, hip.x, hip.y, hip.z, ry, 0, a1); if (s !== 1) m.scale(SIZE.set(s, s, s)); } },
      { kind: `${b.kind}shin`, at: (t, m) => { find(t); pose(m, knee.x, knee.y, knee.z, ry, 0, a2); if (s !== 1) m.scale(SIZE.set(s, s, s)); } },
    );
  }
  return out;
}
const PART_BODY = new Matrix4();
export const PARTS = Object.keys(BEASTS).flatMap((k) => [k, `${k}neck`, `${k}leg`, `${k}shin`]).concat("tuft");
