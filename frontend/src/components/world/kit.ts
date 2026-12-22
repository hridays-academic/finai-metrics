// Our own kit of studded parts (phase 25, Part B). Everything in the world
// is assembled from these: brick, plate, tile, slope, arch, round brick,
// cylinder, rod, wheel, awning, window, door and sign board.
//
// Units: one stud = 1 across; a brick is 1.2 high, a plate 0.4.
// Each piece gets flat colour (with a small shade difference from piece to
// piece), a dark outline shell for a strong edge, and studs on tops that are
// left open. Pieces are collected into "layers" (merged meshes) so a model
// costs a handful of draw calls, while things you can tap stay separate.
import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  Shape,
  TorusGeometry,
  Vector3,
  type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const BRICK = 1.2;
export const PLATE = 0.4;
const EDGE = 0.13; // outline shell thickness
const STUD_R = 0.3;
const STUD_H = 0.2;

export const OUTLINE = new MeshBasicMaterial({ color: 0x1b1d2a, side: BackSide });
export const SOLID = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, flatShading: true });
const STUD_GEO = new CylinderGeometry(STUD_R, STUD_R, STUD_H, 12);
STUD_GEO.translate(0, STUD_H / 2, 0);

// A fixed shade wobble per piece, so a wall reads as many bricks without noise.
let seed = 7;
export function reseed(n: number) {
  seed = n;
}
function wobble(): number {
  seed = (seed * 16807) % 2147483647;
  return ((seed % 1000) / 1000 - 0.5) * 0.07;
}

function paint(geo: BufferGeometry, colour: number, shade = true): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new Color(colour);
  if (shade) c.offsetHSL(0, 0, wobble());
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new Float32BufferAttribute(arr, 3));
  g.deleteAttribute("uv");
  return g;
}

function bare(geo: BufferGeometry): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  return g;
}

interface Layer {
  solid: BufferGeometry[];
  edge: BufferGeometry[];
  studs: { p: Vector3; c: number }[];
}

/** Builds one model or prop: call parts, then `finish()` for a Group. */
export class Kit {
  private layers = new Map<string, Layer>();
  private current = "base";
  readonly group = new Group();
  private extras: Object3D[] = [];

  layer(name: string) {
    this.current = name;
    return this;
  }

  private at(): Layer {
    let l = this.layers.get(this.current);
    if (!l) {
      l = { solid: [], edge: [], studs: [] };
      this.layers.set(this.current, l);
    }
    return l;
  }

  private add(solid: BufferGeometry, edge: BufferGeometry | null) {
    const l = this.at();
    l.solid.push(solid);
    if (edge) l.edge.push(bare(edge));
  }

  /** Studs on an open top: w x d studs, centred on whole units. */
  studsOn(x: number, y: number, z: number, w: number, d: number, colour: number) {
    const l = this.at();
    for (let i = 0; i < Math.floor(w); i++) for (let k = 0; k < Math.floor(d); k++) l.studs.push({ p: new Vector3(x + i + 0.5, y, z + k + 0.5), c: colour });
  }

  /** Studs on a round top. */
  studsDisc(cx: number, y: number, cz: number, r: number, colour: number) {
    const l = this.at();
    for (let i = -Math.floor(r); i < r; i++) for (let k = -Math.floor(r); k < r; k++) {
      const px = cx + i + 0.5;
      const pz = cz + k + 0.5;
      if (Math.hypot(px - cx, pz - cz) <= r - 0.45) l.studs.push({ p: new Vector3(px, y, pz), c: colour });
    }
  }

  /** A brick, plate or tile: (x, y, z) is the low corner. Tiles have no studs. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, colour: number, opts: { studs?: boolean; edge?: boolean } = {}) {
    const g = new BoxGeometry(w, h, d);
    g.translate(x + w / 2, y + h / 2, z + d / 2);
    const e = opts.edge === false ? null : new BoxGeometry(w + EDGE, h + EDGE, d + EDGE).translate(x + w / 2, y + h / 2, z + d / 2);
    this.add(paint(g, colour), e);
    if (opts.studs) this.studsOn(x, y + h, z, w, d, colour);
    return this;
  }

  brick(x: number, y: number, z: number, w: number, d: number, colour: number, rows = 1, studs = true) {
    return this.box(x, y, z, w, BRICK * rows, d, colour, { studs });
  }

  plate(x: number, y: number, z: number, w: number, d: number, colour: number, studs = true) {
    return this.box(x, y, z, w, PLATE, d, colour, { studs });
  }

  tile(x: number, y: number, z: number, w: number, d: number, colour: number) {
    return this.box(x, y, z, w, PLATE, d, colour, { studs: false });
  }

  /** A slope w wide (x) and d deep (z), rising to h at the back (or the front). */
  slope(x: number, y: number, z: number, w: number, h: number, d: number, colour: number, toward: "back" | "front" = "back") {
    // The profile is drawn with u = distance from the front and v = height,
    // extruded along x; a quarter turn puts u on -z.
    const s = new Shape();
    if (toward === "back") s.moveTo(0, 0).lineTo(d, 0).lineTo(d, h).lineTo(0, 0.25).lineTo(0, 0);
    else s.moveTo(0, 0).lineTo(d, 0).lineTo(d, 0.25).lineTo(0, h).lineTo(0, 0);
    const make = (grow: number) =>
      new ExtrudeGeometry(s, { depth: w + grow, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - grow / 2, y, z + d);
    const g = make(0);
    g.computeVertexNormals();
    this.add(paint(g, colour), make(EDGE));
    return this;
  }

  /** A round brick or cylinder standing on (cx, y, cz). */
  cyl(cx: number, y: number, cz: number, r: number, h: number, colour: number, opts: { studs?: boolean; seg?: number } = {}) {
    const seg = opts.seg ?? 16;
    const g = new CylinderGeometry(r, r, h, seg).translate(cx, y + h / 2, cz);
    const e = new CylinderGeometry(r + EDGE / 2, r + EDGE / 2, h + EDGE, seg).translate(cx, y + h / 2, cz);
    this.add(paint(g, colour), e);
    if (opts.studs) this.at().studs.push({ p: new Vector3(cx, y + h, cz), c: colour });
    return this;
  }

  /** A thin rod from a to b. */
  rod(a: [number, number, number], b: [number, number, number], r: number, colour: number, edge = true) {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const len = va.distanceTo(vb);
    const make = (rr: number, extra: number) => {
      const g = new CylinderGeometry(rr, rr, len + extra, 8);
      const m = new Matrix4().lookAt(va, vb, new Vector3(0, 1, 0));
      g.rotateX(Math.PI / 2);
      g.applyMatrix4(m);
      g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
      return g;
    };
    this.add(paint(make(r, 0), colour, false), edge ? make(r + EDGE / 2, EDGE / 2) : null);
    return this;
  }

  /** A thin wheel standing upright in the x-y plane: tyre, rim, hub and spokes. */
  wheel(cx: number, cy: number, cz: number, r: number, tyre: number, rim: number) {
    const t = new TorusGeometry(r, 0.32, 8, 28).translate(cx, cy, cz);
    const te = new TorusGeometry(r, 0.32 + EDGE / 2, 8, 28).translate(cx, cy, cz);
    this.add(paint(t, tyre, false), te);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const dx = Math.cos(a) * (r - 0.2);
      const dy = Math.sin(a) * (r - 0.2);
      this.rod([cx - dx, cy - dy, cz], [cx + dx, cy + dy, cz], 0.06, rim, false);
    }
    this.cyl(cx, cy - 0.001, cz - 0.25, 0.32, 0.5, rim, { seg: 10 });
    return this;
  }

  /** An arch: a w x h block with a round-topped opening, d deep. */
  arch(x: number, y: number, z: number, w: number, h: number, d: number, colour: number) {
    const s = new Shape();
    s.moveTo(0, 0).lineTo(w, 0).lineTo(w, h).lineTo(0, h).lineTo(0, 0);
    const r = w / 2 - 0.6;
    const hole = new Path();
    hole.moveTo(0.6, 0).lineTo(0.6, h - r - 0.6).absarc(w / 2, h - r - 0.6, r, Math.PI, 0, true).lineTo(w - 0.6, 0).lineTo(0.6, 0);
    s.holes.push(hole);
    const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(x, y, z);
    g.computeVertexNormals();
    this.add(paint(g, colour), null);
    this.studsOn(x, y + h, z, w, d, colour);
    return this;
  }

  /** A sloped awning of alternating stripes with a scalloped front edge. */
  awning(x: number, y: number, z: number, w: number, d: number, drop: number, a: number, b: number) {
    const stripes = Math.max(2, Math.round(w / 1.5));
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const c = i % 2 === 0 ? a : b;
      const g = new BoxGeometry(sw, 0.22, Math.hypot(d, drop));
      const tilt = Math.atan2(drop, d);
      g.rotateX(tilt);
      g.translate(x + sw * (i + 0.5), y - drop / 2, z + d / 2);
      const e = new BoxGeometry(sw + EDGE * 0.4, 0.22 + EDGE, Math.hypot(d, drop) + EDGE).rotateX(tilt).translate(x + sw * (i + 0.5), y - drop / 2, z + d / 2);
      this.add(paint(g, c, false), e);
      const sc = new CylinderGeometry(sw / 2, sw / 2, 0.22, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI);
      sc.translate(x + sw * (i + 0.5), y - drop - 0.02, z + d + 0.0);
      this.add(paint(sc, c, false), null);
    }
    return this;
  }

  /** A framed window on a wall facing +z; the glass is returned for lighting. */
  window(x: number, y: number, z: number, w: number, h: number, frame: number, glass: Material, bars = true): Mesh {
    this.box(x, y, z, w, 0.35, 0.5, frame, { studs: false });
    this.box(x, y + h - 0.35, z, w, 0.35, 0.5, frame, { studs: false });
    this.box(x, y, z, 0.35, h, 0.5, frame, { studs: false });
    this.box(x + w - 0.35, y, z, 0.35, h, 0.5, frame, { studs: false });
    if (bars) {
      this.box(x + w / 2 - 0.12, y, z + 0.05, 0.24, h, 0.35, frame, { studs: false, edge: false });
      this.box(x, y + h / 2 - 0.12, z + 0.05, w, 0.24, 0.35, frame, { studs: false, edge: false });
    }
    const pane = new Mesh(new BoxGeometry(w - 0.5, h - 0.5, 0.12).translate(x + w / 2, y + h / 2, z + 0.15), glass);
    this.extras.push(pane);
    return pane;
  }

  /** Put any finished object into the model (tappable things, glass, lights). */
  extra(o: Object3D) {
    this.extras.push(o);
    return o;
  }

  finish(studColour?: (c: number) => number): { group: Group; layers: Map<string, Group>; studCount: number } {
    const out = new Map<string, Group>();
    let studCount = 0;
    for (const [name, l] of this.layers) {
      const g = new Group();
      g.name = name;
      if (l.solid.length) {
        const m = new Mesh(mergeGeometries(l.solid), SOLID);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
      if (l.edge.length) g.add(new Mesh(mergeGeometries(l.edge), OUTLINE));
      if (l.studs.length) {
        const studs = new InstancedMesh(STUD_GEO, new MeshStandardMaterial({ roughness: 0.5, flatShading: true }), l.studs.length);
        const mat = new Matrix4();
        const col = new Color();
        l.studs.forEach((s, i) => {
          mat.makeTranslation(s.p.x, s.p.y, s.p.z);
          studs.setMatrixAt(i, mat);
          studs.setColorAt(i, col.set(studColour ? studColour(s.c) : s.c).offsetHSL(0, 0, 0.04));
        });
        studs.castShadow = true;
        studs.userData.studs = true; // slow machines hide these (engine.lighten)
        g.add(studs);
        studCount += l.studs.length;
      }
      out.set(name, g);
      this.group.add(g);
    }
    for (const e of this.extras) this.group.add(e);
    return { group: this.group, layers: out, studCount };
  }
}

/** A small kit for one separate, tappable piece (a door, a packet, a lamp). */
export function piece(build: (k: Kit) => void): Group {
  const k = new Kit();
  build(k);
  return k.finish().group;
}
