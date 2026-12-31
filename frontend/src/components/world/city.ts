// Phase 31: a whole town out of copies. Each kind of house, tree and car is
// modelled once, in three sizes (models/town.py, green.py, traffic.py), and
// drawn as many times as the town needs in a single call. For every picture
// each copy is asked how large it looks: close, usual, far, or not in sight at
// all, and then it isn't drawn.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, FrontSide, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Sphere, Vector3, type Camera, type Object3D } from "three";
import type { Lux, Skin } from "./lux";
import type { Model } from "./real";
import { apart, comes, goes, smooth, span, when, type Rect } from "./wave";

export interface Piece {
  kind: string;
  x: number;
  z: number;
  y?: number;
  ry?: number;
  s?: number;
  tint?: number; // the wall's or the paint's colour
}

interface Part {
  geo: BufferGeometry;
  skin: Skin;
}
interface Kind {
  parts: Part[][]; // by size
  own: boolean[]; // or stood in for by another
  r: number; // a ball round it, and its middle
  mid: number;
  half: number; // how far it reaches sideways
  sets: Set_[][];
}
interface Set_ {
  mesh: InstancedMesh;
  tint: InstancedBufferAttribute;
  ids: Int32Array;
  n: number;
  was: number;
}
export interface Parcel {
  sizes: (Model | null)[];
  rooms?: boolean;
  moves?: boolean;
  /** Its cloth stirs in the wind. */
  cloth?: boolean;
  rust?: boolean;
  aged?: { under: [number, number, number]; keep: number } | null;
}

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const UP = new Vector3(0, 1, 0);
/** From nothing to full size, a touch over just before the end. */
const swell = (k: number) => (k >= 1 ? 1 : k * (1 + 0.35 * Math.sin(k * Math.PI) * k));
const SWAP = 0.4; // seconds

/** The same shape under another name: its lists are the very same ones, so neither the page nor the graphics card holds them twice. */
function share(from: BufferGeometry): BufferGeometry {
  const g = new BufferGeometry();
  g.index = from.index;
  for (const k in from.attributes) g.setAttribute(k, from.attributes[k]);
  g.boundingBox = from.boundingBox;
  g.boundingSphere = from.boundingSphere;
  return g;
}

/** The meshes called `name` in a model, in real sizes and back in the middle (they are baked standing in a row). */
export function partsOf(m: Model, name: string): Part[] {
  const out: Part[] = [];
  m.root.updateMatrixWorld(true);
  m.root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    let up: Object3D | null = o;
    while (up && up.name !== `${name}-body`) up = up.parent;
    if (!up) return;
    const from = o.geometry as BufferGeometry;
    // (Only the corners' places and directions are worked out anew: everything else is shared, not copied. It is a lot of memory on a phone.)
    const g = share(from);
    const p = from.getAttribute("position");
    const n = from.getAttribute("normal");
    const pos = new Float32Array(p.count * 3);
    const nor = new Float32Array(p.count * 3);
    const v = new Vector3();
    const base = new Vector3().setFromMatrixPosition(up.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).sub(base);
      v.toArray(pos, i * 3);
      v.fromBufferAttribute(n, i).transformDirection(o.matrixWorld);
      v.toArray(nor, i * 3);
    }
    g.setAttribute("position", new BufferAttribute(pos, 3));
    g.setAttribute("normal", new BufferAttribute(nor, 3));
    const skin = (((o.material as { name?: string }).name ?? "").replace("lux-", "").split(".")[0] || "solid") as Skin;
    out.push({ geo: g, skin });
  });
  return out;
}

/**
 * One entry of a list the graphics card keeps. Only what differs is written and sent again: sending is dear, in Safari
 * above all, and most of the town is where it was a picture ago. (What was sent is cleared by three once it has gone.)
 */
export function write(a: InstancedBufferAttribute, at: number, size: number, v: (j: number) => number) {
  const to = a.array;
  const o = at * size;
  let same = true;
  for (let j = 0; j < size; j++) {
    const x = Math.fround(v(j));
    if (to[o + j] !== x) {
      to[o + j] = x;
      same = false;
    }
  }
  if (same) return;
  const r = a.updateRanges[0];
  if (r) {
    const end = Math.max(r.start + r.count, o + size);
    r.start = Math.min(r.start, o);
    r.count = end - r.start;
  } else a.addUpdateRange(o, size);
  a.needsUpdate = true;
}

interface One {
  k: Kind;
  m: Matrix4;
  c: Vector3;
  r: number;
  size: number;
  tint: [number, number, number, number];
  tall: number;
  from: number;
  part: number;
  seen: number;
  /** While the town grows (wave.ts): when it folds away, or when it comes up. */
  off?: [number, number];
  on?: [number, number];
  /** Or it stands in both towns, a little aside: it glides over as the wave goes by. */
  glide?: { from: Piece; to: Piece; at: [number, number] };
  /** How much of it stands just now. */
  up: number;
}
/** The same thing in the same place in both towns: it stays as it is. */
const mark = (p: Piece) => `${p.kind} ${Math.round(p.x * 20)} ${Math.round((p.y ?? 0) * 20)} ${Math.round(p.z * 20)} ${Math.round((p.ry ?? 0) * 50)} ${Math.round((p.s ?? 1) * 50)} ${p.tint ?? 0}`;

/**
 * What stands in both towns but not quite in the same place: which of the old ones each new one is. A landmark, the
 * only one of its kind, may be a good way off; a house or a tree is another one if it is more than a few steps away.
 */
export function pairs(old: Piece[], next: Piece[]): Map<Piece, Piece> {
  const by = (l: Piece[]) => {
    const m = new Map<string, Piece[]>();
    for (const p of l) m.get(p.kind)?.push(p) ?? m.set(p.kind, [p]);
    return m;
  };
  const had = by(old);
  const out = new Map<Piece, Piece>();
  for (const [kind, list] of by(next)) {
    const from = had.get(kind) ?? [];
    if (list.length === 1 && from.length === 1) {
      if (Math.hypot(list[0].x - from[0].x, list[0].z - from[0].z) < 70) out.set(list[0], from[0]);
      continue;
    }
    const C = STEP;
    const cells = new Map<string, Piece[]>();
    for (const p of from) {
      const k = `${Math.round(p.x / C)} ${Math.round(p.z / C)}`;
      cells.get(k)?.push(p) ?? cells.set(k, [p]);
    }
    const used = new Set<Piece>();
    for (const p of list) {
      let best: Piece | null = null;
      let d = STEP;
      const [i, j] = [Math.round(p.x / C), Math.round(p.z / C)];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cells.get(`${i + a} ${j + b}`) ?? []) {
        const e = Math.hypot(p.x - q.x, p.z - q.z, ((p.y ?? 0) - (q.y ?? 0)) * 2);
        if (e < d && !used.has(q) && (p.tint ?? 0) === (q.tint ?? 0) && Math.abs(Math.sin(((p.ry ?? 0) - (q.ry ?? 0)) / 2)) < 0.3) [best, d] = [q, e];
      }
      if (!best) continue;
      used.add(best);
      out.set(p, best);
    }
  }
  return out;
}
const STEP = 7;

/** Far off and as large as hills: the shadow picture is too coarse for what these would throw over the town. */
const AFAR = ["stoneArch"];
/** Pieces of a wood stand far off, hundreds of them: their plainest shape is shadow enough (it was 26 million triangles in the jungle). */
const WOODS = /^(canopy|wood(red|amber|gold|pink|white|green)|palmshore|flattrees)/;

export class Crowd {
  readonly root = new Group();
  /** The same things, plainer, seen only by the sun and the moon. */
  readonly shade = new Group();
  private kinds = new Map<string, Kind>();
  private list: One[] = [];
  private frustum = new Frustum();
  private m4 = new Matrix4();
  private ball = new Sphere();
  private nothing = Object.assign(new MeshBasicMaterial(), { shadowSide: FrontSide }); // (as everything else, so there is one shader for all their shadows)
  /** One unit of length looks taller than this many pixels: the close version. Less than the second: the far one. */
  px: [number, number] = [24, 6.5];
  /** While a result is flown, what lies farther off goes past too fast to study: the plainest version takes over this much sooner. */
  hurry = 1;
  /** Your plot and across the street (x0, z0, x1, z1): the close version from much further off. */
  home = [0, 0, 0, 0];
  /** Its walls come up brick by brick; everything else grows. */
  bricks = false;
  /** Slow machines: never the close ones. */
  plain = false;
  drawn = [0, 0, 0];

  constructor(private parcel: Parcel, private names: string[], private lux: Lux, readonly max: number, private casts: "still" | "live" | "none" = "still") {
    parcel.sizes = [...parcel.sizes];
    this.fill();
  }

  private mats = new Map<Skin, ReturnType<Lux["material"]>>();
  private mat(s: Skin) {
    const m = this.mats.get(s) ?? this.lux.material(s, null, { tint: true, rooms: this.parcel.rooms, moves: this.parcel.moves, cloth: this.parcel.cloth, rust: this.parcel.rust, aged: this.parcel.aged });
    this.mats.set(s, m);
    return m;
  }

  /** A size that has just arrived (the close ones come last), one kind at a time so no picture waits for it. */
  *give(q: number, m: Model): Generator<void> {
    this.parcel.sizes[q] = m;
    for (const name of this.names) {
      const k = this.kinds.get(name);
      const parts = partsOf(m, name);
      if (!k || !parts.length) continue;
      k.parts[q] = parts;
      k.sets[q] = parts.map((p) => this.setOf(p));
      k.own[q] = true;
      this.old = true;
      yield;
    }
  }

  private shown = new Set<unknown>();
  /** One copy for each finish: what must be made ready before the first of them comes into sight. */
  samples(): Object3D[] {
    const seen = new Map<unknown, Object3D>();
    // Real panes come only with the close size: a stand-in, so they too are ready when it arrives.
    const any = this.kinds.values().next().value?.parts.flat()[0];
    if (this.parcel.rooms && any && !this.mats.has("glass")) {
      const pane = this.setOf({ geo: any.geo, skin: "glass" }).mesh;
      seen.set(pane.material, pane);
    }
    for (const k of this.kinds.values()) for (const q of k.sets) for (const s of q) if (!this.shown.has(s.mesh.material) && !seen.has(s.mesh.material)) seen.set(s.mesh.material, s.mesh);
    for (const m of seen.keys()) this.shown.add(m);
    return [...seen.values()];
  }

  private setOf(p: Part): Set_ {
    const g = share(p.geo);
    const tint = new InstancedBufferAttribute(new Float32Array(this.max * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    g.setAttribute("iTint", tint);
    const mesh = new InstancedMesh(g, this.mat(p.skin), this.max);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = this.casts === "live" && p.skin !== "glass";
    if (p.skin === "glass") mesh.renderOrder = 3;
    this.root.add(mesh);
    return { mesh, tint, ids: new Int32Array(this.max).fill(-1), n: 0, was: -1 };
  }

  private fill() {
    for (const name of this.names) {
      const parts = this.parcel.sizes.map((m) => (m ? partsOf(m, name) : []));
      const own = parts.map((p) => p.length > 0);
      if (!own.some(Boolean)) continue;
      const base = parts[1].length ? parts[1] : parts.find((p) => p.length)!;
      let r = 0.1;
      let top = 0;
      let half = 0.1;
      for (const p of base) {
        p.geo.computeBoundingBox();
        top = Math.max(top, p.geo.boundingBox!.max.y);
      }
      for (const p of base) {
        const at = p.geo.getAttribute("position");
        for (let i = 0; i < at.count; i++) {
          r = Math.max(r, Math.hypot(at.getX(i), at.getY(i) - top / 2, at.getZ(i)));
          half = Math.max(half, Math.hypot(at.getX(i), at.getZ(i)));
        }
      }
      const made = parts.map((ps) => ps.map((p) => this.setOf(p)));
      // Whatever hasn't arrived is stood in for by the nearest size that has.
      const stand = [0, 1, 2].map((q) => (made[q]?.length ? q : [1, 0, 2].find((i) => made[i]?.length)!));
      this.kinds.set(name, { parts: stand.map((q) => parts[q]), own, r, mid: top / 2, half, sets: stand.map((q) => made[q]) });
    }
  }

  private pieces: Piece[] = [];
  private before: { pieces: Piece[]; plot: Rect } | null = null;
  /** The clock of wave.ts while the town grows. */
  private at = 0;
  /** From now on two towns stand here: what there was, and what `set` gives next. */
  grow(plot: Rect) {
    this.before = { pieces: this.pieces, plot };
    this.at = -1;
  }
  /** How far it has come. */
  wave(t: number) {
    if (!this.before) return;
    this.at = t;
    for (const o of this.list) {
      if (o.glide) this.slide(o);
      else o.up = this.stands(o);
    }
    this.old = true;
  }
  private q = new Quaternion();
  private s = new Vector3();
  private slide(o: One) {
    const { from, to, at } = o.glide!;
    const k = smooth(span(this.at, ...at));
    const mix = (a: number, b: number) => a + (b - a) * k;
    const turn = (to.ry ?? 0) - (from.ry ?? 0);
    const s = mix(from.s ?? 1, to.s ?? 1);
    o.c.set(mix(from.x, to.x), mix(from.y ?? 0, to.y ?? 0), mix(from.z, to.z));
    o.m.compose(o.c, this.q.setFromAxisAngle(UP, (from.ry ?? 0) + (turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2) * k), this.s.setScalar(s));
    o.c.y += o.k.mid * s;
    o.tall = s;
    o.r = o.k.r * s;
  }
  private stands(o: One) {
    if (o.off) return 1 - smooth(span(this.at, ...o.off));
    return o.on ? smooth(span(this.at, ...o.on)) : 1;
  }
  /** The new town stands alone. */
  grown() {
    if (!this.before) return;
    this.before = null;
    this.list = this.list.filter((o) => !o.off);
    for (const o of this.list) {
      if (o.glide) {
        this.at = 1e3;
        this.slide(o);
      }
      o.on = o.glide = undefined;
      o.up = 1;
    }
    this.old = true;
    if (this.casts === "still") this.cast();
  }

  /** Cars, wheels, boats: all of them smaller and gone, or back (0 to 1); those marked to stay don't change. */
  big = 1;
  stay: boolean[] = [];

  set(pieces: Piece[]) {
    this.list = [];
    this.pieces = pieces;
    const { before } = this;
    const had = new Set(before?.pieces.map(mark));
    const has = new Set(before ? pieces.map(mark) : []);
    const news = before ? pieces.filter((p) => !had.has(mark(p))) : [];
    const gone = before ? before.pieces.filter((p) => !has.has(mark(p))) : [];
    const both = pairs(gone, news);
    const isNew = new Set(news);
    for (const p of pieces) this.stand(p, isNew.has(p) ? "on" : null, both.get(p));
    const moved = new Set(both.values());
    for (const p of gone) if (!moved.has(p)) this.stand(p, "off");
    this.old = true;
    if (this.casts === "still") this.cast();
  }
  private stand(p: Piece, how: "on" | "off" | null, from?: Piece) {
      const q = new Quaternion();
      const i = this.list.length;
      const k = this.kinds.get(p.kind);
      if (!k) return;
      const s = p.s ?? 1;
      const m = new Matrix4().compose(new Vector3(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(UP, p.ry ?? 0), new Vector3(s, s, s));
      const t = p.tint ?? 0xffffff;
      // (By where it stands, so its lit windows are the same ones whatever stands beside it. What moves is told apart by its number.)
      const seed = this.casts === "still" ? Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1 : (i * 0.618034 + 0.31) % 1;
      const o: One = { k, m, c: new Vector3(p.x, (p.y ?? 0) + k.mid * s, p.z), r: k.r * s, size: 1, tint: [lin(((t >> 16) & 255) / 255), lin(((t >> 8) & 255) / 255), lin((t & 255) / 255), Math.min(0.998, seed)], tall: s, from: -1, part: 1, seen: -1, up: 1 };
      if (how) {
        const d = apart(this.before!.plot, p.x, p.z);
        if (from) {
          const at = Math.max(0, when(Math.max(0, Math.min(d, apart(this.before!.plot, from.x, from.z)))) - 0.12);
          // (What stands on your plot has to make room for the building: at once.)
          const now = apart(this.before!.plot, from.x, from.z) - k.half * s < 0;
          o.glide = { from, to: p, at: now ? [-1, -0.4] : [at, at + 0.5] };
          this.slide(o);
        } else if (how === "off") o.off = goes(d, k.half * s, seed);
        else o.on = comes(d, k.mid * 2 * s, seed);
        if (!from) o.up = this.stands(o);
      }
      this.list.push(o);
  }
  has(kind: string) {
    return this.kinds.has(kind);
  }
  get count() {
    return this.list.length;
  }

  /** Move one of them (cars). */
  move(i: number, x: number, y: number, z: number, ry: number) {
    const o = this.list[i];
    if (!o) return;
    const c = Math.cos(ry) * o.tall;
    const s = Math.sin(ry) * o.tall;
    o.m.set(c, 0, s, x, 0, o.tall, 0, y, -s, 0, c, z, 0, 0, 0, 1);
    o.c.set(x, y + o.k.mid * o.tall, z);
    this.old = true;
  }
  /** Any way up: wheels. */
  put(i: number, m: Matrix4) {
    const o = this.list[i];
    if (!o) return;
    o.m.copy(m);
    o.c.setFromMatrixPosition(m);
    this.old = true;
  }

  private last = new Matrix4();
  private lastPx = 0;
  private old = true;
  private look = 0;
  /**
   * px: how many pixels tall something one unit high is, one unit away. dt: seconds since the last picture. A nearer or
   * plainer version takes over by a short dissolve while you watch, and at once where nothing moves (dt 0) or it wasn't in sight.
   */
  see(camera: Camera, px: number, dt = 0) {
    this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.old && this.lastPx === px * this.hurry && this.m4.equals(this.last)) return;
    this.last.copy(this.m4);
    this.lastPx = px * this.hurry;
    this.frustum.setFromProjectionMatrix(this.m4);
    for (const k of this.kinds.values()) for (const s of k.sets) for (const x of s) x.n = 0; // (sizes may share one)
    this.drawn = [0, 0, 0];
    const look = ++this.look;
    let busy = false;
    const eye = camera.position;
    this.list.forEach((o, i) => {
      if (o.up <= 0 || (this.big <= 0 && !this.stay[i])) return;
      this.ball.set(o.c, o.r);
      if (!this.frustum.intersectsSphere(this.ball)) return;
      // (From the nearest part of it: the foot of a tower may be close while its middle is far.)
      const dy = Math.max(0, Math.abs(eye.y - o.c.y) - o.k.mid * o.tall);
      const one = px / Math.max(1, Math.hypot(eye.x - o.c.x, dy, eye.z - o.c.z) - o.k.half * o.tall);
      if (one * o.r < 1.2) return;
      // (A little slack, so nothing flickers between two sizes.)
      const home = o.c.x > this.home[0] && o.c.x < this.home[2] && o.c.z > this.home[1] && o.c.z < this.home[3];
      const a = this.px[0] * (o.size === 0 ? 0.92 : 1.04) * (home ? 0.4 : 1);
      const b = this.px[1] * this.hurry * (o.size === 2 ? 1.04 : 0.92);
      const size = one > a && !this.plain ? 0 : one > b ? 1 : 2;
      if (size !== o.size) {
        // (Turned round half way: carry on from there.)
        o.part = o.from === size && o.part < 1 ? 1 - o.part : 0;
        o.from = o.size;
        o.size = size;
      }
      if (o.seen !== look - 1 || !dt || this.plain || o.up < 1) o.part = 1;
      else if (o.part < 1) o.part += dt / SWAP;
      o.seen = look;
      this.drawn[o.size]++;
      if (o.part >= 1 || o.k.sets[o.from] === o.k.sets[o.size]) {
        o.part = 1;
        o.from = -1;
        for (const x of o.k.sets[o.size]) this.add(x, o, i, 0);
        return;
      }
      busy = true;
      const n = Math.min(31, Math.max(1, Math.round(o.part * 32)));
      for (const x of o.k.sets[o.size]) this.add(x, o, i, n);
      for (const x of o.k.sets[o.from]) this.add(x, o, i, 32 + n);
    });
    for (const k of this.kinds.values()) for (const s of k.sets) for (const x of s) this.close(x);
    this.old = busy;
  }
  private add(x: Set_, o: (typeof this.list)[number], i: number, part: number) {
    if (x.n >= this.max) return;
    x.ids[x.n] = i;
    const e = o.m.elements;
    // Coming up or folding away: walls brick by brick (lux.ts reads how high), everything small by growing.
    const big = this.stay[i] ? 1 : this.big;
    const wall = o.up < 1 && this.bricks && !this.plain;
    const s = wall ? 1 : swell(o.up) * swell(big);
    if (wall) part = 64 + Math.round(o.up * (o.k.mid * 2 * o.tall + 1.7) * 10);
    write(x.mesh.instanceMatrix, x.n, 16, (j) => (j < 12 ? e[j] * s : e[j]));
    write(x.tint, x.n, 4, (j) => o.tint[j] + (j === 3 ? part * 2 : 0)); // (lux.ts reads it back)
    x.n++;
  }
  private close(x: Set_) {
    x.mesh.count = x.n;
    x.mesh.visible = x.n > 0;
  }

  /** What stands still throws its shadow once: the usual size, on a layer only the shadow picture sees. */
  private cast() {
    for (const o of [...this.shade.children] as InstancedMesh[]) {
      o.removeFromParent();
      o.dispose();
    }
    const by = new Map<Kind, One[]>();
    const none = AFAR.map((n) => this.kinds.get(n));
    for (const o of this.list) if (!none.includes(o.k)) by.get(o.k)?.push(o) ?? by.set(o.k, [o]);
    const plain = new Set([...this.kinds].filter(([n]) => WOODS.test(n)).map(([, k]) => k));
    for (const [k, os] of by)
      for (const p of k.parts[plain.has(k) ? 2 : 1]) {
        const mesh = new InstancedMesh(p.geo, this.nothing, os.length);
        os.forEach((o, i) => mesh.setMatrixAt(i, o.up < 1 ? this.short(o) : o.m));
        mesh.userData.of = os;
        mesh.frustumCulled = false;
        mesh.castShadow = p.skin !== "glass";
        mesh.layers.set(1);
        this.shade.add(mesh);
      }
  }

  private low = new Matrix4();
  /** As much of it as stands, for its shadow: walls that high, or all of it that small. */
  private short(o: One) {
    const up = Math.max(1e-4, o.up);
    const [a, b] = this.bricks ? [1, up] : [up, up];
    return this.low.copy(o.m).scale(this.by.set(o.up > 0 ? a : 1e-4, b, o.up > 0 ? a : 1e-4));
  }
  private by = new Vector3();
  /** The shadows of what is coming up or folding away. */
  recast() {
    if (!this.before) return;
    for (const mesh of this.shade.children as InstancedMesh[]) {
      let any = false;
      (mesh.userData.of as One[]).forEach((o, i) => {
        if (!o.on && !o.off && !o.glide) return;
        any = true;
        mesh.setMatrixAt(i, this.short(o));
      });
      if (any) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const k of this.kinds.values()) {
      for (const s of new Set(k.sets)) for (const x of s) {
        x.mesh.geometry.dispose();
        x.mesh.dispose();
      }
      for (const ps of new Set(k.parts)) for (const p of ps) p.geo.dispose();
    }
    for (const o of this.shade.children as InstancedMesh[]) o.dispose();
    this.nothing.dispose();
  }
}
