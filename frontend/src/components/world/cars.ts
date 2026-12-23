// Phase 27, Part G: the four cars on the mansion's drive. All four are our
// own designs, drawn from scratch: no maker's name, badge, model name or
// shape. Each faces +x, about 8 studs long, with doors that lift, lights
// that flash and wheels with real spokes and brakes.
import { Box3, Group, Vector3, type Object3D } from "three";
import { Kit, S, type Tone } from "./kit";
import { PAT, loose, type Surf } from "./mesher";

type P3 = [number, number, number];
type Keys = [number, number][];

interface Spec {
  body: Surf;
  second: Surf; // roof, sills, mirrors
  sharp: boolean; // wedge edges, or soft ones
  crease: number;
  deck: Keys; // height along the middle
  edge: Keys; // height of the shoulder
  half: Keys; // half the width
  tuck: number; // how far the top leans in from the shoulder (0 to 1)
  axles: [number, number]; // back, front
  wheel: [number, number]; // radius back, front
  cabin: { x0: number; x1: number; roof: Keys; base: number; top: Keys };
  roofPanel: [number, number];
  door: [number, number]; // back edge, front edge
  swing: { up: number; out: number };
  rims: Tone;
  spokes: number;
  calliper: number;
}

const CARBON: Surf = { c: 0x16181d, r: 0.32 };
const GLASS: Surf = { c: 0x0e1a26, r: 0.04, p: PAT.room };
const LAMP: Surf = { c: 0xf4f9ff, r: 0.08, g: 0xdcecff, at: 0.12 };
const TAIL: Surf = { c: 0xe0241c, r: 0.15, g: 0xff2412, at: 0.12 };

function read(keys: Keys, x: number, sharp: boolean): number {
  if (x <= keys[0][0]) return keys[0][1];
  const n = keys.length;
  if (x >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (x > keys[i + 1][0]) i++;
  const [xa, a] = keys[i];
  const [xb, b] = keys[i + 1];
  const t = (x - xa) / (xb - xa);
  if (sharp) return a + (b - a) * t;
  // A smooth curve through every point that never overshoots.
  const slope = (j: number) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
  const tan = (j: number) => {
    if (j === 0) return slope(0);
    if (j === n - 1) return slope(n - 2);
    const p = slope(j - 1);
    const q = slope(j);
    return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
  };
  const h = xb - xa;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * tan(i) + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * tan(i + 1);
}

const X0 = -4;
const X1 = 4;
const SILL = 0.3;

class Shape {
  constructor(readonly s: Spec) {}
  deck = (x: number) => read(this.s.deck, x, this.s.sharp);
  edge = (x: number) => read(this.s.edge, x, this.s.sharp);
  half = (x: number) => read(this.s.half, x, this.s.sharp);
  /** The lower edge of the side: it rises over each wheel, so the arches are real openings. */
  sill(x: number) {
    let y = SILL;
    this.s.axles.forEach((a, i) => {
      const r = this.s.wheel[i] + 0.13;
      const d = Math.abs(x - a);
      if (d < r) y = Math.max(y, this.s.wheel[i] + Math.sqrt(r * r - d * d));
    });
    return y;
  }
  /** Where to cut the body: evenly, and closely round each arch. */
  stations(a: number, b: number): number[] {
    const xs = new Set<number>([a, b]);
    for (let x = Math.ceil(a / 0.3) * 0.3; x < b; x += 0.3) xs.add(+x.toFixed(3));
    this.s.axles.forEach((c, i) => {
      const r = this.s.wheel[i] + 0.13;
      for (let q = 0; q <= 12; q++) {
        const x = c - Math.cos((q / 12) * Math.PI) * r * 0.9999;
        if (x > a && x < b) xs.add(+x.toFixed(4));
      }
    });
    return [...xs].sort((p, q) => p - q).filter((x, i, l) => i === 0 || x - l[i - 1] > 0.004);
  }
  /** One side of the body at x, from the sill up to the shoulder. */
  side(x: number, s: 1 | -1, out = 0): P3[] {
    const w = this.half(x) + out;
    const e = this.edge(x);
    const y0 = Math.min(this.sill(x), e - 0.1);
    const mid = Math.max(y0 + (e - y0) * 0.45, y0 + 0.02);
    const p: P3[] = [[x, y0, s * w * 0.965], [x, mid, s * w], [x, e - (e - mid) * 0.22, s * w * 0.985], [x, e, s * w * 0.93]];
    return s > 0 ? p.reverse() : p;
  }
  /** The top at x, from one shoulder to the other. */
  top(x: number, lift = 0): P3[] {
    const w = this.half(x);
    const e = this.edge(x) + lift;
    const d = this.deck(x) + lift;
    const q = w * (0.93 - this.s.tuck);
    return [[x, e, -w * 0.93], [x, e + (d - e) * 0.72, -q], [x, d, -q * 0.45], [x, d, q * 0.45], [x, e + (d - e) * 0.72, q], [x, e, w * 0.93]];
  }
  roof = (x: number) => read(this.s.cabin.roof, x, false);
  /** The glasshouse at x: up one side, over the roof and down the other. */
  glass(x: number, lift = 0): P3[] {
    const c = this.s.cabin;
    const base = Math.min(this.edge(x) + 0.02, this.roof(x));
    const r = Math.max(this.roof(x), base) + lift;
    const wb = Math.min(c.base, this.half(x) * 0.9) + lift;
    const wt = Math.min(read(c.top, x, false), wb) + lift;
    const m = (a: number, b: number, t: number) => a + (b - a) * t;
    const half: P3[] = [[x, base, -wb], [x, m(base, r, 0.55), -m(wb, wt, 0.42)], [x, m(base, r, 0.9), -wt], [x, r, -wt * 0.62]];
    return [...half, ...half.slice().reverse().map(([a, y, z]): P3 => [a, y, -z])];
  }
}

/** A wheel facing +z when side is 1: a low tyre, a deep rim, paired spokes, a drilled disc, a painted calliper. */
function wheel(k: Kit, x: number, r: number, z: number, side: 1 | -1, o: Spec) {
  const w = 0.58;
  k.push(x, r, z, side > 0 ? 0 : Math.PI);
  k.m.push(0, 0, 0).tilt(Math.PI / 2);
  k.m.use(S.tyre).lathe(0, 0, 0, [[r * 0.93, -w / 2, 0.6, -0.8], [r, -w * 0.34, 1, -0.2], [r, w * 0.34, 1, 0.2], [r * 0.94, w / 2, 0.6, 0.8], [r * 0.77, w / 2, -0.1, 1]], 30);
  k.m.use(CARBON).lathe(0, 0, 0, [[r * 0.77, w * 0.5, -1, 0.1], [r * 0.7, w * 0.08, -1, 0.2], [0, w * 0.06, 0, 1]], 26);
  k.m.use({ c: 0xb9bfc9, r: 0.3, m: 1 }).cyl(0, w * 0.1, 0, r * 0.56, 0.05, 26);
  k.m.pop();
  k.m.use({ c: o.calliper, r: 0.3 }).box(r * 0.26, -r * 0.18, w * 0.16, r * 0.3, r * 0.5, 0.14, 0.03);
  k.m.use(o.rims as Surf).torus(0, 0, w * 0.46, r * 0.755, 0.035, 30, 6);
  for (let i = 0; i < o.spokes; i++) {
    const a = (i / o.spokes) * Math.PI * 2 + 0.2;
    for (const q of [-1, 1]) {
      k.m.push(0, 0, w * 0.3).tilt(0, a + q * 0.11);
      k.m.use(o.rims as Surf).prism([[-r * 0.05, r * 0.08], [r * 0.05, r * 0.08], [r * 0.035, r * 0.76], [-r * 0.035, r * 0.76]], 0, 0.1);
      k.m.pop();
    }
  }
  k.m.use(o.rims as Surf).push(0, 0, w * 0.34).tilt(Math.PI / 2).cyl(0, 0, 0, r * 0.17, 0.12, 14).pop();
  k.m.use({ c: o.calliper, r: 0.3 }).push(0, 0, w * 0.52).tilt(Math.PI / 2).cyl(0, 0, 0, r * 0.08, 0.05, 6).pop();
  k.pop();
}

export interface Supercar {
  group: Group;
  /** The show when it's tapped: 0 to 1 over `ms`. */
  act: (t: number) => void;
  ms: number;
  box: Box3;
}

function assemble(s: Spec, trim: (k: Kit, b: Shape) => void): Supercar {
  const b = new Shape(s);
  const k = new Kit(31);
  const [d0, d1] = s.door;
  const m = k.m;
  // The shell: the sides behind and in front of the doors, then the top.
  for (const side of [1, -1] as const) {
    for (const [a, z] of [[X0, d0], [d1, X1]]) m.use(s.body).loft(b.stations(a, z).map((x) => b.side(x, side)), s.crease);
    // Behind the door: a dark doorway with a seat in it.
    m.use({ c: 0x101216, r: 0.7 }).loft(b.stations(d0, d1).map((x) => b.side(x, side, -0.2)), 0.5);
    k.box((d0 + d1) / 2 - 0.55, 0.42, side > 0 ? b.half(0) - 0.24 : -b.half(0) + 0.02, 0.95, 0.42, 0.22, { c: s.calliper, r: 0.7 });
    k.box((d0 + d1) / 2 - 0.62, 0.7, side > 0 ? b.half(0) - 0.26 : -b.half(0) + 0.04, 0.26, 0.42, 0.22, { c: s.calliper, r: 0.7 });
    // The sill under the door.
    k.box(s.axles[0] + s.wheel[0] + 0.14, 0.16, side > 0 ? b.half(0) - 0.28 : -b.half(0) - 0.1, s.axles[1] - s.axles[0] - s.wheel[0] - s.wheel[1] - 0.28, 0.17, 0.38, s.second, { bev: 0.04 });
  }
  m.use(s.body).loft(b.stations(X0, X1).map((x) => b.top(x)), s.crease);
  // Nose and tail close to a point behind the bumpers' own parts.
  for (const [x, dir] of [[X0, -1], [X1, 1]] as const) {
    const ring = [...b.side(x, -1), ...b.top(x).slice(1, 5), ...b.side(x, 1)];
    const y = (b.deck(x) + SILL) / 2;
    const end = ring.map((): P3 => [x + dir * 0.05, y, 0]);
    m.use(s.body).loft(dir > 0 ? [ring, end] : [end, ring], 0.3);
  }
  // Floor and wheel wells.
  k.box(X0 + 0.25, 0.16, -b.half(0) + 0.2, X1 - X0 - 0.45, 0.2, b.half(0) * 2 - 0.4, CARBON, { bev: 0 });
  s.axles.forEach((a, i) => {
    const r = s.wheel[i];
    const w = b.half(a);
    const low = Math.min(b.deck(a - r), b.deck(a), b.deck(a + r), b.edge(a - r), b.edge(a + r)) - 0.07;
    for (const side of [1, -1]) k.box(a - r - 0.1, 0.22, side > 0 ? w - 0.76 : -w + 0.62, (r + 0.1) * 2, low - 0.22, 0.14, { c: 0x0b0c0f, r: 0.9 }, { bev: 0 });
    for (const side of [1, -1] as const) {
      wheel(k, a, r, side * (w - 0.29), side, s);
      // The rolled lip of the arch.
      const R = r + 0.13;
      for (let q = 0; q < 12; q++) {
        const p = (t: number): P3 => [a - Math.cos(t) * R, r + Math.sin(t) * R, side * (w * 0.975)];
        k.rod(p(0.1 + (q / 12) * (Math.PI - 0.2)), p(0.1 + ((q + 1) / 12) * (Math.PI - 0.2)), 0.035, s.body, 5);
      }
    }
  });
  // The glasshouse, the painted roof and its slim pillars.
  const c = s.cabin;
  const at: number[] = [];
  for (let i = 0; i <= 20; i++) at.push(c.x0 + ((c.x1 - c.x0) * i) / 20);
  m.use(GLASS).loft(at.map((x) => b.glass(x)), 0.8);
  const [r0, r1] = s.roofPanel;
  const over: P3[][] = [];
  for (let i = 0; i <= 8; i++) over.push(b.glass(r0 + ((r1 - r0) * i) / 8, 0.02).slice(2, 6));
  m.use(s.second).loft(over, 0.5);
  for (const side of [0, 1]) {
    const line = at.filter((x) => x >= r1 - 0.1).map((x) => b.glass(x, 0.012)[side ? 5 : 2]);
    for (let i = 0; i + 1 < line.length; i++) k.rod(line[i], line[i + 1], 0.045, s.second, 6);
    const rail = at.filter((x) => x <= r1).map((x) => b.glass(x, 0.012)[side ? 5 : 2]);
    for (let i = 0; i + 1 < rail.length; i++) k.rod(rail[i], rail[i + 1], 0.035, s.second, 6);
  }
  // Two wipers at rest.
  for (const z of [-0.5, 0.25]) {
    const x = c.x1 - 0.12;
    k.rod([x, b.roof(x) + 0.05, z], [x - 0.42, b.roof(x - 0.42) + 0.05, z + 0.5], 0.018, S.black, 4);
  }
  trim(k, b);
  k.pad(X0 + 0.5, -1.4, X1 - 0.5, 1.4, { spread: 0.75, k: 0.72 });
  const group = new Group();
  group.add(k.finish().group);

  // The doors: a skin of the side, a window frame, a mirror, a handle line.
  const doors: { o: Object3D; side: 1 | -1 }[] = [];
  for (const side of [1, -1] as const) {
    const hinge: P3 = [d1 - 0.05, b.edge(d1) - 0.1, side * b.half(d1) * 0.9];
    const q = new Kit(37);
    q.push(-hinge[0], -hinge[1], -hinge[2]);
    q.m.use(s.body).loft(b.stations(d0, d1).map((x) => b.side(x, side, 0.012)), s.crease);
    // Its inside, seen when it lifts.
    q.m.use(CARBON).loft(b.stations(d0, d1).map((x) => b.side(x, side, -0.09).reverse()), 0.5);
    const win = at.filter((x) => x > d0 - 0.1 && x < d1 + 0.05);
    const edge = win.map((x) => b.glass(x, 0.03)[side > 0 ? 5 : 2]);
    for (let i = 0; i + 1 < edge.length; i++) q.rod(edge[i], edge[i + 1], 0.04, CARBON, 5);
    const lo = win.map((x) => b.glass(x, 0.03)[side > 0 ? 7 : 0]);
    for (let i = 0; i + 1 < lo.length; i++) q.rod(lo[i], lo[i + 1], 0.03, CARBON, 5);
    if (edge.length) q.rod(edge[0], lo[0], 0.05, s.second, 5);
    const mx = d1 - 0.12;
    const mz = side * (b.half(mx) + 0.24);
    const my = b.edge(mx) + 0.3;
    q.rod([mx, b.edge(mx) + 0.02, side * b.half(mx) * 0.86], [mx - 0.05, my, mz - side * 0.08], 0.035, CARBON, 6);
    q.m.use(s.second).ball(mx - 0.05, my + 0.03, mz, 0.13, 0.11, 0.2, 12, 8);
    q.m.use(S.metal).box(mx - 0.2, my - 0.04, mz - 0.15, 0.03, 0.14, 0.3, 0);
    q.box(d0 + 0.12, b.edge(d0) - 0.24, side > 0 ? b.half(d0) * 0.99 : -b.half(d0) * 0.99 - 0.03, 0.36, 0.05, 0.03, CARBON, { bev: 0 });
    q.pop();
    const g = q.finish().group;
    g.position.set(...hinge);
    group.add(g);
    doors.push({ o: g, side });
  }

  // The flash: brighter lamps that show only while it's on.
  const f = new Kit(41);
  const hot = (c2: number, g2: number): Surf => ({ c: c2, r: 0.2, g: g2, at: 0 });
  for (const z of [-1, 1]) {
    f.m.use(hot(0xffffff, 0xffffff)).ball(X1 - 0.45, b.edge(X1 - 0.45) + 0.05, z * b.half(X1 - 0.45) * 0.85, 0.3, 0.13, 0.22, 10, 6);
    f.m.use(hot(0xff5a48, 0xff2a18)).ball(X0 - 0.02, b.edge(X0) - 0.1, z * b.half(X0) * 0.7, 0.1, 0.12, 0.4, 10, 6);
  }
  const flash = f.finish({ shadow: false }).group;
  flash.visible = false;
  group.add(flash);

  const ease = (t: number) => t * t * (3 - 2 * t);
  const act = (t: number) => {
    // Two flashes, the doors go up, the car trembles as it revs, the doors come down.
    flash.visible = t < 0.99 && ((t > 0.02 && t < 0.09) || (t > 0.14 && t < 0.2) || (t > 0.42 && t < 0.72));
    const up = ease(Math.max(0, Math.min(1, (t - 0.14) / 0.24))) * (1 - ease(Math.max(0, Math.min(1, (t - 0.78) / 0.2))));
    for (const d of doors) {
      d.o.rotation.set(d.side * s.swing.out * up, 0, -s.swing.up * up);
    }
    const rev = Math.max(0, Math.sin(Math.max(0, Math.min(1, (t - 0.42) / 0.3)) * Math.PI));
    group.position.y = (group.userData.y ?? 0) + Math.sin(t * 420) * 0.016 * rev;
    group.rotation.x = Math.sin(t * 300) * 0.004 * rev;
  };
  return { group, act, ms: 3600, box: new Box3(new Vector3(X0, 0, -1.9), new Vector3(X1, 2.4, 1.9)) };
}

const paint = (c: number, r = 0.22): Surf => ({ c, r, p: PAT.paint });

/** A slatted grille or vent: dark, with thin blades. Faces +x or -x at x. */
function slats(k: Kit, x: number, y: number, z: number, h: number, w: number, dir: 1 | -1, n = 4) {
  k.box(x - (dir > 0 ? 0.05 : 0.01), y, z - w / 2, 0.06, h, w, { c: 0x07080a, r: 0.8 }, { bev: 0 });
  for (let i = 0; i < n; i++) k.box(x + (dir > 0 ? 0 : -0.05), y + ((i + 0.5) * h) / n - 0.012, z - w / 2, 0.05, 0.024, w, S.iron, { bev: 0 });
}
/** Fins under the tail. */
function diffuser(k: Kit, w: number, n: number) {
  k.m.use(CARBON).push(X0 - 0.02, 0.16, 0).box(-0.02, 0, -w, 0.7, 0.05, w * 2, 0).pop();
  for (let i = 0; i <= n; i++) k.m.use(CARBON).push(X0 - 0.1, 0.12, -w + (i * w * 2) / n - 0.02).prism([[0, 0], [0.9, 0], [0.9, 0.12], [0, 0.42]], 0, 0.04).pop();
}
const pipe = (k: Kit, y: number, z: number, r = 0.1) => {
  const tip: Surf = { c: 0x4a4e57, r: 0.35, m: 0.9 };
  k.m.use(tip).push(X0 + 0.02, y, z).tilt(0, Math.PI / 2).cyl(0, 0, 0, r, 0.18, 18).pop();
  k.m.use({ c: 0x050506, r: 0.95 }).push(X0 - 0.165, y, z).tilt(0, Math.PI / 2).cyl(0, 0, 0, r * 0.84, 0.03, 16).pop();
};
/** A thin glowing line through points. */
const line = (k: Kit, pts: P3[], tone: Surf, r = 0.028) => {
  for (let i = 0; i + 1 < pts.length; i++) k.rod(pts[i], pts[i + 1], r, tone, 6);
};

/** Red: a hybrid with a teardrop cabin, deep channels in its sides and doors that rise and lean out. */
export function redHybrid(): Supercar {
  const red = paint(0xdc2200);
  return assemble(
    {
      body: red,
      second: { ...CARBON, p: PAT.paint },
      sharp: false,
      crease: 0.86,
      deck: [[-4, 1.16], [-3.4, 1.3], [-2.4, 1.36], [-1.2, 1.34], [0.4, 1.26], [1.5, 1.1], [2.4, 1.0], [3.3, 0.8], [4, 0.52]],
      edge: [[-4, 1.06], [-3.3, 1.36], [-2.5, 1.5], [-1.6, 1.28], [-0.5, 1.0], [0.8, 0.98], [1.6, 1.22], [2.4, 1.4], [3.1, 1.2], [3.7, 0.78], [4, 0.52]],
      half: [[-4, 1.42], [-3.3, 1.72], [-2.5, 1.8], [-1.4, 1.62], [-0.2, 1.5], [1.1, 1.58], [2.4, 1.75], [3.2, 1.62], [3.7, 1.3], [4, 0.92]],
      tuck: 0.26,
      axles: [-2.45, 2.4],
      wheel: [0.63, 0.6],
      cabin: { x0: -2.5, x1: 1.75, roof: [[-2.5, 1.36], [-1.6, 1.72], [-0.6, 1.98], [0.1, 2.0], [0.8, 1.72], [1.75, 1.06]], base: 1.28, top: [[-2.5, 0.42], [-1.2, 0.66], [0, 0.82], [0.8, 0.86], [1.75, 1.0]] },
      roofPanel: [-1.3, 0.35],
      door: [-0.95, 1.1],
      swing: { up: 1.0, out: 0.62 },
      rims: { c: 0x3a3e47, r: 0.25, m: 0.9 },
      spokes: 5,
      calliper: 0xf5c21a,
    },
    (k, b) => {
      // The side channels: a dark blade that feeds the engine.
      for (const s of [1, -1] as const) {
        const z = (x: number, o = 0) => s * (b.half(x) + o);
        k.m.use({ c: 0x08090b, r: 0.7 }).loft([-1.75, -1.5, -1.25, -1.02].map((x, i): P3[] => {
          const h = [0.06, 0.2, 0.26, 0.05][i];
          const p: P3[] = [[x, 0.78 - h, z(x, 0.012)], [x, 0.78 + h, z(x, 0.012)]];
          return s > 0 ? p.reverse() : p;
        }));
        k.rod([-1.8, 0.62, z(-1.7, 0.04)], [-0.98, 0.98, z(-0.98, 0.05)], 0.035, CARBON, 6);
        // Three-bar lamps in the wings.
        k.m.use({ c: 0x0a0b0e, r: 0.12 }).loft([3.0, 3.2, 3.4, 3.6, 3.74].map((x, i): P3[] => {
          const w = [0.02, 0.13, 0.17, 0.13, 0.02][i];
          const e = b.edge(x) + 0.012;
          return [[x, e + w * 0.35, s * b.half(x) * 0.93 - s * w * 1.7], [x, e - w * 0.5, s * (b.half(x) * 0.93 + w * 0.2)]].sort((p, q) => p[2] - q[2]) as P3[];
        }), 0.3);
        for (let i = 0; i < 3; i++) line(k, [3.12, 3.3, 3.5, 3.66].map((x): P3 => [x, b.edge(x) + 0.03 + i * 0.022, s * (b.half(x) * 0.93 - 0.02 - i * 0.09)]), LAMP, 0.022);
        // The nose's outer openings.
        slats(k, 4.02, 0.26, s * 0.56, 0.18, 0.56, 1, 3);
        // Tail: two glowing rings a side.
        for (const q of [0.62, 1.08]) {
          k.m.use(TAIL).push(-4.05, 0.92, s * q, -Math.PI / 2).torus(0, 0, 0, 0.17, 0.035, 20, 6).pop();
          k.m.use({ c: 0x4a0b0b, r: 0.2 }).push(-4.02, 0.92, s * q).tilt(0, Math.PI / 2).cyl(0, 0, 0, 0.15, 0.03, 16).pop();
        }
        k.m.use(CARBON).push(3.2, 0.34, s * 1.52).box(0, 0, s > 0 ? 0 : -0.24, 0.55, 0.03, 0.24, 0);
        k.m.pop();
      }
            k.box(3.1, 0.14, -1.3, 1.06, 0.06, 2.6, CARBON, { bev: 0.02 });
      // Bonnet outlets, the engine under its louvres, the fixed tail.
      for (const s of [-1, 1]) k.m.use({ c: 0x08090b, r: 0.6 }).push(2.55, b.deck(2.55) + 0.012, s * 0.52, 0).tilt(0, -0.2).box(-0.32, 0, -0.24, 0.62, 0.02, 0.48, 0).pop();
      for (let i = 0; i < 6; i++) k.m.use(CARBON).push(-2.62 - i * 0.2, b.deck(-2.6 - i * 0.2) + 0.02, 0).tilt(0, 0.3).box(0, 0, -0.72 + i * 0.03, 0.15, 0.03, 1.44 - i * 0.06, 0).pop();
      k.box(-4.16, 1.22, -1.36, 0.5, 0.05, 2.72, CARBON, { bev: 0.02 });
      slats(k, -4.05, 0.5, 0, 0.26, 1.7, -1, 4);
      for (const s of [-1, 1]) pipe(k, 0.4, s * 0.3, 0.1);
      diffuser(k, 1.25, 6);
      // A roof intake.
      k.m.use(CARBON).push(-0.2, 2.0, -0.26).prism([[-1.0, -0.12], [0, 0], [0.02, 0.16], [-0.15, 0.17]], 0, 0.52).pop();
      k.box(-0.19, 2.03, -0.2, 0.02, 0.1, 0.4, { c: 0x050506, r: 0.9 }, { bev: 0 });
    }
  );
}

/** Orange: a twelve-cylinder wedge, all flat planes and hard edges. Its doors stand straight up. */
export function orangeWedge(): Supercar {
  return assemble(
    {
      body: paint(0xf86400),
      second: { ...CARBON, p: PAT.paint },
      sharp: true,
      crease: 0.985,
      deck: [[-4, 1.22], [-3.3, 1.4], [-1.9, 1.44], [0.6, 1.26], [2.2, 0.98], [4, 0.44]],
      edge: [[-4, 1.2], [-3.2, 1.5], [-1.8, 1.42], [-0.7, 1.02], [1.0, 1.0], [1.9, 1.34], [2.9, 1.3], [3.5, 0.84], [4, 0.44]],
      half: [[-4, 1.6], [-3.0, 1.8], [-1.6, 1.76], [-0.5, 1.56], [1.2, 1.58], [2.5, 1.76], [3.3, 1.62], [4, 1.06]],
      tuck: 0.2,
      axles: [-2.5, 2.45],
      wheel: [0.64, 0.6],
      cabin: { x0: -2.7, x1: 2.0, roof: [[-2.7, 1.42], [-1.5, 1.72], [-0.5, 1.92], [0.0, 1.92], [0.9, 1.55], [2.0, 1.04]], base: 1.26, top: [[-2.7, 0.72], [-0.5, 0.78], [0.2, 0.8], [2.0, 1.02]] },
      roofPanel: [-1.2, 0.15],
      door: [-0.8, 1.25],
      swing: { up: 1.28, out: 0.06 },
      rims: { c: 0x23262d, r: 0.3, m: 0.8 },
      spokes: 6,
      calliper: 0xff7a14,
    },
    (k, b) => {
      for (const s of [1, -1] as const) {
        // A six-sided intake behind each door.
        const z = s * (b.half(-1.35) + 0.015);
        const hex: [number, number][] = [[-1.75, 0.62], [-1.2, 0.5], [-0.86, 0.72], [-0.98, 1.08], [-1.5, 1.2], [-1.82, 0.98]];
        k.m.use({ c: 0x07080a, r: 0.7 }).prism(hex, s > 0 ? z - 0.02 : z - 0.02, 0.04);
        for (let i = 0; i < 3; i++) k.rod([-1.74 + i * 0.03, 0.72 + i * 0.13, z + s * 0.03], [-0.98, 0.66 + i * 0.16, z + s * 0.03], 0.02, S.iron, 4);
        // Arrow lamps.
        const on = (x: number, q: number, lift = 0.03): P3 => {
          const e = b.edge(x);
          const w = b.half(x);
          const t = Math.max(0, (0.93 - q) / b.s.tuck);
          return [x, e + (b.deck(x) - e) * 0.72 * Math.min(1, t) + lift, s * w * q];
        };
        k.m.use({ c: 0x0a0b0e, r: 0.12 }).loft([[on(3.62, 0.72, 0.012), on(3.62, 0.94, 0.012)], [on(3.3, 0.74, 0.012), on(3.3, 0.93, 0.012)], [on(3.02, 0.84, 0.012), on(3.02, 0.93, 0.012)]].map((r) => (s > 0 ? r : r.slice().reverse())).reverse(), 0.3);
        line(k, [on(3.66, 0.7), on(3.32, 0.84), on(3.02, 0.92)], LAMP, 0.03);
        line(k, [on(3.32, 0.84), on(3.5, 0.93)], LAMP, 0.03);
        slats(k, 4.01, 0.22, s * 0.62, 0.16, 0.74, 1, 2);
        k.m.use(CARBON).push(3.9, 0.2, s * 1.28).prism([[-0.5, 0], [0.12, 0], [0.12, 0.05], [-0.1, 0.34]], 0, 0.05).pop();
        // Tail lamps: three chevrons.
        for (let i = 0; i < 3; i++) line(k, [[-4.04, 1.02, s * (0.5 + i * 0.34)], [-4.04, 0.88, s * (0.66 + i * 0.34)], [-4.04, 0.74, s * (0.5 + i * 0.34)]], TAIL, 0.034);
        // Small upright fins at the tail.
        k.m.use({ ...CARBON, p: PAT.paint }).push(-3.9, 1.26, s * 1.36 - 0.03).prism([[0, 0], [0.7, 0.1], [0.24, 0.5], [0, 0.5]], 0, 0.06).pop();
      }
      k.box(-4.06, 1.72, -1.56, 0.42, 0.05, 3.12, { ...CARBON, p: PAT.paint }, { bev: 0.02 });
      // The engine cover: three stepped glass slats.
      for (let i = 0; i < 4; i++) k.m.use(i % 2 ? GLASS : CARBON).push(-2.62 - i * 0.24, b.deck(-2.62 - i * 0.24) + 0.03 + (i === 0 ? 0.02 : 0), 0).tilt(0, 0.16).prism([[0, 0], [0.22, 0], [0.22, 0.05], [0.04, 0.07]], -0.74, 1.48).pop();
      k.box(3.0, 0.12, -1.46, 1.16, 0.06, 2.92, CARBON, { bev: 0.02 });
      k.m.use({ c: 0xd85200, r: 0.25, p: PAT.paint }).push(0, 0, 0);
      for (const s of [-1, 1]) k.rod([1.9, b.deck(1.9) + 0.01, s * 0.62], [3.9, b.deck(3.9) + 0.02, s * 0.3], 0.02, { c: 0xb34300, r: 0.3 }, 4);
      k.m.pop();
      slats(k, -4.05, 0.44, 0, 0.3, 2.2, -1, 4);
      pipe(k, 0.36, -0.2, 0.12);
      pipe(k, 0.36, 0.2, 0.12);
      diffuser(k, 1.4, 7);
    }
  );
}

/** Black: a long grand tourer with a calm, rounded body and bright metal trim. */
export function blackTourer(): Supercar {
  return assemble(
    {
      body: paint(0x14161c, 0.16),
      second: paint(0x14161c, 0.16),
      sharp: false,
      crease: 0.8,
      deck: [[-4, 1.08], [-3.4, 1.34], [-2.4, 1.44], [-1.2, 1.44], [0.4, 1.44], [1.6, 1.4], [2.8, 1.28], [3.5, 1.06], [4, 0.74]],
      edge: [[-4, 1.0], [-3.3, 1.34], [-2.45, 1.5], [-1.3, 1.28], [0.4, 1.18], [1.6, 1.32], [2.5, 1.44], [3.2, 1.28], [3.7, 0.98], [4, 0.72]],
      half: [[-4, 1.36], [-3.3, 1.64], [-2.4, 1.74], [-1, 1.6], [0.6, 1.57], [2.4, 1.7], [3.2, 1.58], [3.7, 1.32], [4, 0.98]],
      tuck: 0.2,
      axles: [-2.45, 2.5],
      wheel: [0.64, 0.64],
      cabin: { x0: -3.3, x1: 0.95, roof: [[-3.3, 1.34], [-2.3, 1.86], [-1.5, 2.12], [-0.8, 2.14], [-0.1, 1.96], [0.95, 1.42]], base: 1.26, top: [[-3.3, 0.8], [-1.5, 0.88], [0, 0.92], [0.95, 1.02]] },
      roofPanel: [-2.3, -0.35],
      door: [-1.45, 0.75],
      swing: { up: 0.62, out: 0.5 },
      rims: { c: 0xd5d9e0, r: 0.18, m: 1 },
      spokes: 10,
      calliper: 0xd8b04a,
    },
    (k, b) => {
      const chrome = S.metal;
      // A wide oval grille with upright bars.
      k.m.use({ c: 0x060709, r: 0.8 }).push(4.0, 0.58, 0).ball(0, 0, 0, 0.09, 0.27, 0.86, 22, 10).pop();
      for (let i = -7; i <= 7; i++) {
        const h = 0.25 * Math.sqrt(1 - (i / 8) ** 2);
        k.rod([4.09, 0.58 - h, i * 0.105], [4.09, 0.58 + h, i * 0.105], 0.016, chrome, 5);
      }
      const oval = (t: number): P3 => [4.06, 0.58 + Math.sin(t) * 0.29, Math.cos(t) * 0.9];
      for (let i = 0; i < 24; i++) k.rod(oval((i / 24) * 6.2832), oval(((i + 1) / 24) * 6.2832), 0.028, chrome, 5);
      for (const s of [1, -1] as const) {
        // Round double lamps under clear covers.
        for (const [x, r] of [[3.72, 0.15], [3.46, 0.12]]) {
          const z = b.half(x) * 0.88;
          k.m.use(chrome as Surf).push(x, b.edge(x) - 0.06, s * z).tilt(0, -1.05).cyl(0, 0, 0, r + 0.035, 0.16, 18).pop();
          k.m.use(LAMP).push(x + 0.13, b.edge(x) + 0.0, s * z).ball(0, 0, 0, r * 0.7, r * 0.86, r * 0.86, 12, 8).pop();
        }
        // A side vent with a bright blade, and a line along the body.
        k.m.use({ c: 0x060709, r: 0.7 }).box(1.42, 0.78, s > 0 ? b.half(1.5) + 0.0 : -b.half(1.5) - 0.03, 0.26, 0.34, 0.03, 0.01);
        k.rod([1.3, 0.94, s * (b.half(1.4) + 0.03)], [1.86, 0.94, s * (b.half(1.7) + 0.03)], 0.025, chrome, 5);
        line(k, [[-1.4, 0.42, s * (b.half(-1.4) + 0.0)], [0.2, 0.42, s * (b.half(0.2) + 0.0)], [1.5, 0.42, s * (b.half(1.5) + 0.0)]], chrome as Surf, 0.022);
        // The window line in metal.
        const win: P3[] = [];
        for (let x = -2.5; x <= 0.75; x += 0.32) win.push([x, b.edge(x) + 0.05, s * Math.min(1.29, b.half(x) * 0.92)]);
        line(k, win, chrome as Surf, 0.02);
        line(k, [[-4.03, 0.94, s * 0.35], [-4.03, 0.98, s * 0.95], [-3.86, 1.02, s * 1.32]], TAIL, 0.036);
        for (const q of [0.62, 0.92]) pipe(k, 0.4, s * q, 0.1);
      }
      // A crease down the bonnet and a small lip on the tail.
      k.rod([1.4, 1.42, 0], [3.7, 0.96, 0], 0.02, S.black, 4);
      k.box(-4.0, 1.13, -1.1, 0.3, 0.06, 2.2, paint(0x14161c, 0.16), { bev: 0.02 });
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.m.use({ c: 0x060709, r: 0.6 }).box(2.2 + i * 0.24, b.deck(2.3 + i * 0.24) + 0.0, s * 0.62 - 0.16, 0.12, 0.02, 0.32, 0);
      slats(k, -4.04, 0.42, 0, 0.18, 0.8, -1, 2);
      k.box(3.3, 0.18, -1.2, 0.78, 0.06, 2.4, chrome, { bev: 0.02 });
      diffuser(k, 1.0, 4);
    }
  );
}

/** White: a track car with stripes, a deep splitter, a roof scoop and a tall wing. */
export function whiteTrack(): Supercar {
  const white = paint(0xf6f7f5, 0.2);
  const blue: Surf = { c: 0x1f5fe0, r: 0.28, p: PAT.paint };
  return assemble(
    {
      body: white,
      second: { ...CARBON, p: PAT.paint },
      sharp: false,
      crease: 0.9,
      deck: [[-4, 1.42], [-3.3, 1.56], [-2.2, 1.54], [-0.9, 1.42], [0.8, 1.24], [2.0, 1.08], [3.1, 0.92], [4, 0.58]],
      edge: [[-4, 1.34], [-3.2, 1.56], [-2.4, 1.6], [-1.4, 1.26], [-0.2, 1.04], [0.9, 1.04], [1.6, 1.3], [2.4, 1.5], [3.1, 1.28], [3.7, 0.82], [4, 0.56]],
      half: [[-4, 1.66], [-3.2, 1.86], [-2.4, 1.88], [-1.4, 1.68], [0, 1.56], [1.5, 1.68], [2.4, 1.86], [3.2, 1.74], [3.7, 1.44], [4, 1.06]],
      tuck: 0.24,
      axles: [-2.4, 2.4],
      wheel: [0.66, 0.62],
      cabin: { x0: -2.4, x1: 1.6, roof: [[-2.4, 1.54], [-1.5, 1.88], [-0.6, 2.1], [0.1, 2.1], [0.8, 1.78], [1.6, 1.16]], base: 1.3, top: [[-2.4, 0.66], [-0.6, 0.86], [0.2, 0.88], [1.6, 1.02]] },
      roofPanel: [-1.5, 0.3],
      door: [-0.9, 1.15],
      swing: { up: 0.85, out: 0.55 },
      rims: { c: 0x1f5fe0, r: 0.25, m: 0.4 },
      spokes: 7,
      calliper: 0xe33a22,
    },
    (k, b) => {
      // Two blue stripes from nose to tail, over the roof.
      for (const s of [-1, 1]) {
        const strip = (a: number, z: number, y: (x: number) => number) => {
          const rings: P3[][] = [];
          for (let i = 0; i <= 12; i++) {
            const x = a + ((z - a) * i) / 12;
            rings.push([[x, y(x) + 0.02, s * 0.28 - 0.13], [x, y(x) + 0.02, s * 0.28 + 0.13]]);
          }
          k.m.use(blue).loft(rings, 0.5);
        };
        strip(1.62, 3.9, b.deck);
        strip(-3.95, -2.45, b.deck);
        strip(-1.5, 0.3, (x) => b.roof(x) + 0.022);
        // A round white plate on each door, for a number that isn't there.
        k.m.use(blue).push(0.1, 0.72, s * (b.half(0.1) + 0.022), s > 0 ? 0 : Math.PI).tilt(Math.PI / 2).cyl(0, 0, 0, 0.27, 0.012, 22).pop();
        // Lamps: four dots and a brow.
        for (let i = 0; i < 4; i++) {
          const x = 3.68 - i * 0.15;
          k.m.use({ c: 0x0a0b0e, r: 0.12 }).ball(x, b.edge(x) - 0.01, s * b.half(x) * 0.84, 0.13, 0.08, 0.13, 12, 7);
          k.m.use(LAMP).ball(x + 0.03, b.edge(x) + 0.03, s * b.half(x) * 0.84, 0.075, 0.07, 0.075, 10, 6);
        }
        slats(k, 4.02, 0.24, s * 0.58, 0.22, 0.72, 1, 3);
        // Winglets at the front corners.
        for (const y of [0.5, 0.68]) k.m.use(CARBON).push(3.36, y, s > 0 ? 1.62 : -1.92).tilt(0, 0.22).box(-0.2, 0, 0, 0.5, 0.03, 0.3, 0).pop();
        // Louvres over the front wheels.
        for (let i = 0; i < 5; i++) k.m.use({ c: 0x08090b, r: 0.6 }).box(2.0 + i * 0.17, b.edge(2.1 + i * 0.17) + 0.02, s * 1.42 - 0.22, 0.09, 0.03, 0.44, 0);
        // The intake behind the door.
        k.m.use({ c: 0x07080a, r: 0.7 }).prism([[-1.62, 0.6], [-1.08, 0.66], [-1.02, 1.0], [-1.5, 1.12]], s > 0 ? b.half(-1.4) - 0.0 : -b.half(-1.4) - 0.03, 0.03);
        line(k, [[-4.05, 1.12, s * 0.5], [-4.05, 1.12, s * 1.46], [-3.98, 0.86, s * 1.56]], TAIL, 0.034);
        // Swan necks holding the wing from above.
        k.m.use(CARBON).push(-3.7, 1.5, s * 0.78 - 0.03).prism([[0.3, 0], [0.62, 0], [0.34, 0.8], [-0.02, 1.18], [-0.3, 1.18], [-0.3, 1.08], [-0.06, 1.06], [0.12, 0.74]], 0, 0.06).pop();
        k.m.use(CARBON).push(-4.36, 2.34, s * 1.82 - 0.025).prism([[-0.08, -0.12], [0.62, -0.12], [0.62, 0.34], [0.06, 0.34]], 0, 0.05).pop();
      }
      k.m.use(CARBON).push(-4.3, 2.5, -1.8).prism([[0, 0], [0.55, 0.02], [0.56, 0.06], [0.3, 0.1], [0, 0.05]], 0, 3.6).pop();
      k.m.use(blue).push(-4.36, 2.62, -1.8).tilt(0, 0.35).box(0, 0, 0, 0.2, 0.04, 3.6, 0.01).pop();
      // The splitter and its stays, the scoop, the tail.
      k.box(2.9, 0.1, -1.72, 1.36, 0.07, 3.44, CARBON, { bev: 0.02 });
      for (const s of [-1, 1]) k.rod([4.16, 0.17, s * 0.6], [3.92, 0.44, s * 0.55], 0.018, S.metal, 5);
      k.m.use(CARBON).push(-0.3, 2.1, -0.32).prism([[-1.5, -0.16], [0, 0], [0.05, 0.26], [-0.2, 0.28]], 0, 0.64).pop();
      k.box(-0.27, 2.14, -0.25, 0.03, 0.18, 0.5, { c: 0x050506, r: 0.9 }, { bev: 0 });
      for (let i = 0; i < 5; i++) k.m.use(CARBON).push(-2.6 - i * 0.22, b.deck(-2.6 - i * 0.22) + 0.03, 0).tilt(0, 0.28).box(0, 0, -0.66, 0.16, 0.03, 1.32, 0).pop();
      slats(k, -4.05, 0.62, 0, 0.36, 2.1, -1, 5);
      pipe(k, 0.42, 0, 0.13);
      pipe(k, 0.42, 0.34, 0.09);
      pipe(k, 0.42, -0.34, 0.09);
      diffuser(k, 1.5, 8);
    }
  );
}

/** All four, side by side. */
export const supercars = () => loose(() => [redHybrid(), orangeWedge(), blackTourer(), whiteTrack()]);
