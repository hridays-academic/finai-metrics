// Phase 27: the geometry writer behind every model. Parts are written straight
// into typed arrays (no object per brick), so a whole town is one mesh and one
// draw call. Every box has slightly rounded edges: the bevel strips blend
// between the flat faces' normals, so a brick costs the same 24 corners as a
// plain cube.
//
// Each corner carries a colour (sRGB bytes, plus baked shade), a surface
// (roughness, metalness, pattern) and a glow (colour, and how dark the sky
// must be before it lights). materials.ts turns those into light.
import { BufferGeometry, BufferAttribute, ShapeUtils, Sphere, Vector2, Vector3, Box3 } from "three";

/** Procedural surface patterns drawn by the shader (materials.ts). */
export const PAT = {
  plain: 0,
  brick: 1,
  marble: 2,
  wood: 3,
  grass: 4,
  asphalt: 5,
  water: 6,
  tiles: 7,
  leaf: 8,
  office: 9, // a wall of lit offices
  homes: 10, // a wall of flats with balconies' shade
  paving: 11,
  curtain: 12, // a glass tower's skin
  field: 13,
  room: 14, // a window with a room behind it
  gravel: 15,
  corrugated: 16,
  panels: 17, // smooth stone panels with fine joints
  paint: 18, // car paint: a clear coat over colour
} as const;

export interface Surf {
  c: number; // sRGB hex
  r?: number; // roughness
  m?: number; // metalness
  p?: number; // pattern
  g?: number; // glow colour (hex)
  at?: number; // 0 always lit .. 1: lights once the night passes this value
  k?: number; // pattern scale, 0 to 1 (0.5 = as drawn)
}

type V3 = readonly [number, number, number];

// ---------- The bevelled box template ----------

interface BoxTpl {
  s: Int8Array; // corner signs (3 per vertex)
  f: Uint8Array; // the face axis of each vertex
  idx: Uint8Array; // with bevels
  flat: Uint8Array; // faces only
}
const TPL: BoxTpl = (() => {
  const s: number[] = [];
  const f: number[] = [];
  const id = (axis: number, sg: number[]) => {
    const o = [0, 1, 2].filter((a) => a !== axis);
    return axis * 8 + (sg[axis] > 0 ? 4 : 0) + (sg[o[0]] > 0 ? 2 : 0) + (sg[o[1]] > 0 ? 1 : 0);
  };
  for (let axis = 0; axis < 3; axis++)
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        for (const c of [-1, 1]) {
          const o = [0, 1, 2].filter((x) => x !== axis);
          const v = [0, 0, 0];
          v[axis] = a;
          v[o[0]] = b;
          v[o[1]] = c;
          s.push(...v);
          f.push(axis);
        }
  const at = (i: number) => {
    const p = [0, 1, 2].map((a) => s[i * 3 + a] * (f[i] === a ? 1 : 0.8));
    return new Vector3(p[0], p[1], p[2]);
  };
  const out = (tri: number[]) => {
    const [a, b, c] = tri.map(at);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    return n.dot(a.clone().add(b).add(c)) >= 0 ? tri : [tri[0], tri[2], tri[1]];
  };
  const flat: number[] = [];
  const idx: number[] = [];
  for (let axis = 0; axis < 3; axis++)
    for (const a of [-1, 1]) {
      const o = [0, 1, 2].filter((x) => x !== axis);
      const v = (b: number, c: number) => {
        const sg = [0, 0, 0];
        sg[axis] = a;
        sg[o[0]] = b;
        sg[o[1]] = c;
        return id(axis, sg);
      };
      flat.push(...out([v(-1, -1), v(1, -1), v(1, 1)]), ...out([v(-1, -1), v(1, 1), v(-1, 1)]));
    }
  idx.push(...flat);
  // Edges: along each axis, between the two faces that meet there.
  for (let axis = 0; axis < 3; axis++) {
    const [b, c] = [0, 1, 2].filter((x) => x !== axis);
    for (const sb of [-1, 1])
      for (const sc of [-1, 1]) {
        const v = (face: number, along: number) => {
          const sg = [0, 0, 0];
          sg[axis] = along;
          sg[b] = sb;
          sg[c] = sc;
          return id(face, sg);
        };
        idx.push(...out([v(b, -1), v(b, 1), v(c, 1)]), ...out([v(b, -1), v(c, 1), v(c, -1)]));
      }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) idx.push(...out([id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z])]));
  return { s: Int8Array.from(s), f: Uint8Array.from(f), idx: Uint8Array.from(idx), flat: Uint8Array.from(flat) };
})();

const byte = (v: number) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));

export class Mesher {
  private pos = new Float32Array(3 * 1024);
  private nor = new Int8Array(4 * 1024);
  private col = new Uint8Array(4 * 1024);
  private srf = new Uint8Array(4 * 1024);
  private glw = new Uint8Array(4 * 1024);
  private idx = new Uint32Array(6 * 1024);
  nv = 0;
  ni = 0;
  // The current placement: columns of a 3 x 3 and an offset.
  private m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  private stack: number[][] = [];
  private seed: number;
  // The current surface, as bytes.
  private cr = 255;
  private cg = 255;
  private cb = 255;
  private sr = 150;
  private sm = 0;
  private sp = 0;
  private sk = 128;
  private gr = 0;
  private gg = 0;
  private gb = 0;
  private ga = 0;

  constructor(seed = 7) {
    this.seed = seed;
  }

  // ---------- Placement ----------

  push(x = 0, y = 0, z = 0, ry = 0, s = 1): this {
    this.stack.push(this.m.slice());
    const c = Math.cos(ry) * s;
    const n = Math.sin(ry) * s;
    return this.mul([c, 0, -n, 0, s, 0, n, 0, c, x, y, z]);
  }
  /** Tilt about x or z, on top of the current placement. */
  tilt(rx: number, rz = 0): this {
    if (rx) this.mul([1, 0, 0, 0, Math.cos(rx), Math.sin(rx), 0, -Math.sin(rx), Math.cos(rx), 0, 0, 0]);
    if (rz) this.mul([Math.cos(rz), Math.sin(rz), 0, -Math.sin(rz), Math.cos(rz), 0, 0, 0, 1, 0, 0, 0]);
    return this;
  }
  stretch(x: number, y: number, z: number): this {
    return this.mul([x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0]);
  }
  pop(): this {
    this.m = this.stack.pop() ?? this.m;
    return this;
  }
  private mul(b: number[]): this {
    const a = this.m;
    const o = new Array<number>(12);
    for (let c = 0; c < 4; c++) {
      const x = b[c * 3];
      const y = b[c * 3 + 1];
      const z = b[c * 3 + 2];
      o[c * 3] = a[0] * x + a[3] * y + a[6] * z + (c === 3 ? a[9] : 0);
      o[c * 3 + 1] = a[1] * x + a[4] * y + a[7] * z + (c === 3 ? a[10] : 0);
      o[c * 3 + 2] = a[2] * x + a[5] * y + a[8] * z + (c === 3 ? a[11] : 0);
    }
    this.m = o;
    return this;
  }
  /** A local point in the model's space. */
  world(x: number, y: number, z: number): Vector3 {
    const a = this.m;
    return new Vector3(a[0] * x + a[3] * y + a[6] * z + a[9], a[1] * x + a[4] * y + a[7] * z + a[10], a[2] * x + a[5] * y + a[8] * z + a[11]);
  }

  // ---------- Surface ----------

  random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed % 10000) / 10000;
  }

  /** Set the surface; `shade` varies the brightness a little from piece to piece. */
  use(s: Surf, shade = 0): this {
    const k = shade ? 1 + (this.random() - 0.5) * shade : 1;
    this.cr = Math.min(255, Math.round(((s.c >> 16) & 255) * k));
    this.cg = Math.min(255, Math.round(((s.c >> 8) & 255) * k));
    this.cb = Math.min(255, Math.round((s.c & 255) * k));
    this.sr = byte(s.r ?? 0.55);
    this.sm = byte(s.m ?? 0);
    this.sp = s.p ?? 0;
    this.sk = byte(s.k ?? 0.5);
    const g = s.g ?? 0;
    this.gr = (g >> 16) & 255;
    this.gg = (g >> 8) & 255;
    this.gb = g & 255;
    this.ga = byte(s.at ?? 0);
    return this;
  }

  // ---------- Raw writing ----------

  private room(nv: number, ni: number) {
    if ((this.nv + nv) * 3 > this.pos.length) {
      const n = Math.max((this.nv + nv) * 2, (this.pos.length / 3) * 2);
      const grow = <T extends Float32Array | Int8Array | Uint8Array>(a: T, size: number): T => {
        const b = new (a.constructor as new (n: number) => T)(n * size);
        b.set(a);
        return b;
      };
      this.pos = grow(this.pos, 3);
      this.nor = grow(this.nor, 4);
      this.col = grow(this.col, 4);
      this.srf = grow(this.srf, 4);
      this.glw = grow(this.glw, 4);
    }
    if (this.ni + ni > this.idx.length) {
      const b = new Uint32Array(Math.max((this.ni + ni) * 2, this.idx.length * 2));
      b.set(this.idx);
      this.idx = b;
    }
  }

  /** One corner: a local point and normal, with baked shade (1 = none). */
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, shade = 1): number {
    this.room(1, 0);
    const a = this.m;
    const i = this.nv++;
    const p = i * 3;
    this.pos[p] = a[0] * x + a[3] * y + a[6] * z + a[9];
    this.pos[p + 1] = a[1] * x + a[4] * y + a[7] * z + a[10];
    this.pos[p + 2] = a[2] * x + a[5] * y + a[8] * z + a[11];
    // The cofactor matrix keeps normals right under any stretch.
    const wx = (a[4] * a[8] - a[5] * a[7]) * nx + (a[2] * a[7] - a[1] * a[8]) * ny + (a[1] * a[5] - a[2] * a[4]) * nz;
    const wy = (a[5] * a[6] - a[3] * a[8]) * nx + (a[0] * a[8] - a[2] * a[6]) * ny + (a[2] * a[3] - a[0] * a[5]) * nz;
    const wz = (a[3] * a[7] - a[4] * a[6]) * nx + (a[1] * a[6] - a[0] * a[7]) * ny + (a[0] * a[4] - a[1] * a[3]) * nz;
    const l = 127 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
    const q = i * 4;
    this.nor[q] = wx * l;
    this.nor[q + 1] = wy * l;
    this.nor[q + 2] = wz * l;
    this.col[q] = this.cr;
    this.col[q + 1] = this.cg;
    this.col[q + 2] = this.cb;
    this.col[q + 3] = byte(shade);
    this.srf[q] = this.sr;
    this.srf[q + 1] = this.sm;
    this.srf[q + 2] = this.sp;
    this.srf[q + 3] = this.sk;
    this.glw[q] = this.gr;
    this.glw[q + 1] = this.gg;
    this.glw[q + 2] = this.gb;
    this.glw[q + 3] = this.ga;
    return i;
  }
  tri(a: number, b: number, c: number) {
    this.room(0, 3);
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  // ---------- Parts ----------

  /** A box from its low corner, with rounded edges (bev 0 for thin or far pieces). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, bev?: number): this {
    const min = Math.min(w, h, d);
    const b = bev ?? (min < 0.16 ? 0 : Math.min(0.09, min * 0.22));
    this.room(24, 132);
    const base = this.nv;
    const hw = w / 2;
    const hh = h / 2;
    const hd = d / 2;
    const cx = x + hw;
    const cy = y + hh;
    const cz = z + hd;
    const { s, f } = TPL;
    for (let i = 0; i < 24; i++) {
      const a = f[i];
      const sx = s[i * 3];
      const sy = s[i * 3 + 1];
      const sz = s[i * 3 + 2];
      this.vert(
        cx + sx * (a === 0 ? hw : hw - b),
        cy + sy * (a === 1 ? hh : hh - b),
        cz + sz * (a === 2 ? hd : hd - b),
        a === 0 ? sx : 0, a === 1 ? sy : 0, a === 2 ? sz : 0
      );
    }
    const src = b > 0 ? TPL.idx : TPL.flat;
    // A mirrored placement (negative stretch) would turn faces inside out; none is used.
    for (let i = 0; i < src.length; i++) this.idx[this.ni++] = base + src[i];
    return this;
  }

  /** A shape turned around the y axis. Profile points: radius, height, normal out, normal up. */
  lathe(cx: number, y: number, cz: number, profile: readonly (readonly [number, number, number, number])[], seg = 16, from = 0, to = Math.PI * 2): this {
    const n = profile.length;
    this.room(n * (seg + 1), (n - 1) * seg * 6);
    const base = this.nv;
    for (let i = 0; i <= seg; i++) {
      const a = from + ((to - from) * i) / seg;
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (const [r, h, nr, ny] of profile) this.vert(cx + c * r, y + h, cz + s * r, c * nr, ny, s * nr);
    }
    for (let i = 0; i < seg; i++)
      for (let k = 0; k < n - 1; k++) {
        const p = base + i * n + k;
        const q = p + n;
        this.tri(p, p + 1, q + 1);
        this.tri(p, q + 1, q);
      }
    return this;
  }

  /** A round brick: a cylinder (or cone, with a second radius) with a softened rim. */
  cyl(cx: number, y: number, cz: number, r: number, h: number, seg = 16, top = r, cap = true): this {
    const b = Math.min(0.09, h * 0.3, Math.max(0.01, top * 0.3));
    const slope = Math.atan2(r - top, h);
    const nr = Math.cos(slope);
    const ny = Math.sin(slope);
    const p: [number, number, number, number][] = [[r, 0, nr, ny]];
    if (top < 0.02) p.push([0, h, nr, ny]);
    else if (cap) p.push([top, h - b, nr, ny], [top - b, h, 0, 1], [0, h, 0, 1]);
    else p.push([top, h, nr, ny]);
    return this.lathe(cx, y, cz, p, seg);
  }

  /** A ball, or a stretched one. */
  ball(cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx, seg = 14, rings = 9, from = -Math.PI / 2): this {
    this.stack.push(this.m.slice());
    this.mul([rx, 0, 0, 0, ry, 0, 0, 0, rz, cx, cy, cz]);
    const p: [number, number, number, number][] = [];
    for (let i = 0; i <= rings; i++) {
      const a = from + ((Math.PI / 2 - from) * i) / rings;
      p.push([Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
    this.lathe(0, 0, 0, p, seg);
    return this.pop();
  }

  /** A straight round bar between two points. */
  rod(a: V3, b: V3, r: number, seg = 8, r2 = r): this {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const d = vb.clone().sub(va);
    const len = d.length() || 1e-6;
    d.divideScalar(len);
    const u = Math.abs(d.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const s = u.clone().cross(d).normalize();
    const t = d.clone().cross(s);
    this.room(seg * 4 + 4, seg * 12);
    const base = this.nv;
    for (let i = 0; i <= seg; i++) {
      const g = (i / seg) * Math.PI * 2;
      const nx = s.x * Math.cos(g) + t.x * Math.sin(g);
      const ny = s.y * Math.cos(g) + t.y * Math.sin(g);
      const nz = s.z * Math.cos(g) + t.z * Math.sin(g);
      this.vert(va.x + nx * r, va.y + ny * r, va.z + nz * r, nx, ny, nz);
      this.vert(vb.x + nx * r2, vb.y + ny * r2, vb.z + nz * r2, nx, ny, nz);
    }
    for (let i = 0; i < seg; i++) {
      const p = base + i * 2;
      this.tri(p, p + 2, p + 3);
      this.tri(p, p + 3, p + 1);
    }
    for (const [v, r0, sg] of [[va, r, -1], [vb, r2, 1]] as const) {
      const c = this.vert(v.x, v.y, v.z, d.x * sg, d.y * sg, d.z * sg);
      const ring: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const g = (i / seg) * Math.PI * 2;
        ring.push(
          this.vert(v.x + (s.x * Math.cos(g) + t.x * Math.sin(g)) * r0, v.y + (s.y * Math.cos(g) + t.y * Math.sin(g)) * r0, v.z + (s.z * Math.cos(g) + t.z * Math.sin(g)) * r0, d.x * sg, d.y * sg, d.z * sg)
        );
      }
      for (let i = 0; i < seg; i++) sg > 0 ? this.tri(c, ring[i], ring[i + 1]) : this.tri(c, ring[i + 1], ring[i]);
    }
    return this;
  }

  /** A ring (tyre) standing in the x-y plane. */
  torus(cx: number, cy: number, cz: number, r: number, t: number, seg = 24, tube = 8, flat = 1): this {
    const base = this.nv;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      for (let k = 0; k <= tube; k++) {
        const b = (k / tube) * Math.PI * 2;
        const rr = r + Math.cos(b) * t;
        this.vert(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz + Math.sin(b) * t * flat, Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b));
      }
    }
    for (let i = 0; i < seg; i++)
      for (let k = 0; k < tube; k++) {
        const p = base + i * (tube + 1) + k;
        const q = p + tube + 1;
        this.tri(p, q, q + 1);
        this.tri(p, q + 1, p + 1);
      }
    return this;
  }

  /** A flat outline in x-y (counter-clockwise), pushed back from z to z + d; holes allowed. */
  prism(pts: readonly (readonly [number, number])[], z: number, d: number, holes: readonly (readonly (readonly [number, number])[])[] = []): this {
    const outer = pts.map(([x, y]) => new Vector2(x, y));
    if (ShapeUtils.isClockWise(outer)) outer.reverse();
    const inner = holes.map((h) => {
      const v = h.map(([x, y]) => new Vector2(x, y));
      if (!ShapeUtils.isClockWise(v)) v.reverse();
      return v;
    });
    const all = [...outer, ...inner.flat()];
    const faces = ShapeUtils.triangulateShape(outer, inner);
    const f = this.nv;
    for (const v of all) this.vert(v.x, v.y, z + d, 0, 0, 1);
    const b = this.nv;
    for (const v of all) this.vert(v.x, v.y, z, 0, 0, -1);
    for (const [p, q, r] of faces) {
      this.tri(f + p, f + q, f + r);
      this.tri(b + p, b + r, b + q);
    }
    for (const loop of [outer, ...inner])
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i];
        const q = loop[(i + 1) % loop.length];
        const nx = q.y - p.y;
        const ny = p.x - q.x;
        const l = Math.hypot(nx, ny) || 1;
        const a0 = this.vert(p.x, p.y, z + d, nx / l, ny / l, 0);
        const a1 = this.vert(p.x, p.y, z, nx / l, ny / l, 0);
        const b0 = this.vert(q.x, q.y, z + d, nx / l, ny / l, 0);
        const b1 = this.vert(q.x, q.y, z, nx / l, ny / l, 0);
        this.tri(a0, a1, b1);
        this.tri(a0, b1, b0);
      }
    return this;
  }

  /** A flat four-cornered sheet (counter-clockwise from its front). */
  quad(a: V3, b: V3, c: V3, d: V3): this {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz);
    this.vert(b[0], b[1], b[2], nx, ny, nz);
    this.vert(c[0], c[1], c[2], nx, ny, nz);
    this.vert(d[0], d[1], d[2], nx, ny, nz);
    this.tri(i, i + 1, i + 2);
    this.tri(i, i + 2, i + 3);
    return this;
  }

  /** A flat sheet on the ground. */
  ground(x0: number, z0: number, x1: number, z1: number, y: number): this {
    return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
  }

  /**
   * A skin over a run of outlines (each the same number of points), smooth
   * where neighbours bend gently and crisp where they turn more than `crease`.
   * Used for car bodies and the airship.
   */
  loft(rings: readonly (readonly V3[])[], crease = 0.72, closed = false): this {
    const R = rings.length;
    const N = rings[0].length;
    const cols = closed ? N : N - 1;
    const fn: Vector3[][] = [];
    for (let i = 0; i < R - 1; i++) {
      fn.push([]);
      for (let k = 0; k < cols; k++) {
        const a = new Vector3(...rings[i][k]);
        const b = new Vector3(...rings[i][(k + 1) % N]);
        const c = new Vector3(...rings[i + 1][(k + 1) % N]);
        const d = new Vector3(...rings[i + 1][k]);
        const n = c.clone().sub(a).cross(d.clone().sub(b));
        fn[i].push(n.lengthSq() > 1e-12 ? n.normalize() : new Vector3());
      }
    }
    const nAt = (i: number, k: number, own: Vector3) => {
      const s = own.clone();
      for (const di of [-1, 0])
        for (const dk of [-1, 0]) {
          const ii = i + di;
          let kk = k + dk;
          if (closed) kk = (kk + cols) % cols;
          const n = fn[ii]?.[kk];
          if (n && n !== own && n.dot(own) > crease) s.add(n);
        }
      return s.normalize();
    };
    for (let i = 0; i < R - 1; i++)
      for (let k = 0; k < cols; k++) {
        const own = fn[i][k];
        if (own.lengthSq() === 0) continue;
        const k1 = (k + 1) % N;
        const q: [V3, Vector3][] = [
          [rings[i][k], nAt(i, k, own)],
          [rings[i][k1], nAt(i, k + 1, own)],
          [rings[i + 1][k1], nAt(i + 1, k + 1, own)],
          [rings[i + 1][k], nAt(i + 1, k, own)],
        ];
        const v = q.map(([p, n]) => this.vert(p[0], p[1], p[2], n.x, n.y, n.z));
        this.tri(v[0], v[1], v[2]);
        this.tri(v[0], v[2], v[3]);
      }
    return this;
  }

  // ---------- Out ----------

  get empty() {
    return this.ni === 0;
  }

  /** Change the glow of a run of corners (a tapped window). */
  static glowRange(g: BufferGeometry, from: number, to: number, at: number) {
    const a = g.getAttribute("glow") as BufferAttribute;
    for (let i = from; i < to; i++) (a.array as Uint8Array)[i * 4 + 3] = byte(at);
    a.needsUpdate = true;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    const n = this.nv;
    g.setAttribute("position", new BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute("normal", new BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute("tint", new BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute("surf", new BufferAttribute(this.srf.slice(0, n * 4), 4, true));
    g.setAttribute("glow", new BufferAttribute(this.glw.slice(0, n * 4), 4, true));
    g.setIndex(new BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1));
    const box = new Box3();
    const v = new Vector3();
    for (let i = 0; i < n; i++) box.expandByPoint(v.set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new Sphere());
    return g;
  }
}
