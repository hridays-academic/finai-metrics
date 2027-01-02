// One upgrade for every question and every score (20 in all, phase 26), each in
// its own place around the building. They stay for the rest of the game, so the
// finished scene shows how every answer went. The 25s are very small on purpose.
//   Q1 front, Q2 left (deliveries), Q3 right (making), Q4 roof, Q5 grounds.
//   Tier 0 = 100, 1 = 85, 2 = 50, 3 = 25.
// Phase 31: they are models (models/upgrades.py). This file gives them the day's
// colours and goods, their people, and what moves. Until the file has arrived an
// upgrade is an empty place, and fills itself.
import { AdditiveBlending, Box3, ConeGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3, type Object3D } from "three";
import { dye, fillWater } from "./heroes";
import { Kit, piece } from "./kit";
import type { Lux } from "./lux";
import { Mesher } from "./mesher";
import { Puffs, packet, Spurts, type Walker } from "./props";
import { loadModel, type Model } from "./real";

export interface Feature {
  group: Group;
  tick?: (t: number) => void;
  /** Lamp positions, in the group's own space. */
  lamps?: Vector3[];
  /** Who comes with it, in the group's own space. */
  people?: Walker[];
  /** What never stands still, so its shadow is drawn anew in every picture. */
  movers?: Object3D[];
  /** The ground it covers (x0, z0, x1, z1), piece by piece and altogether, people included. */
  ground?: number[][];
  size?: number[];
  /** Told how deep the plot is, it takes no more than that. */
  fit?: (depth: number) => void;
}

/** Who comes with each one. */
const cheer: Walker[] = Array.from({ length: 12 }, (_, i) => {
  const right = i % 2 === 1; // (they open like a fan, so the front stays in view)
  const row = (i >> 1) % 3; // two deep on each side of the ropes
  return { at: [(right ? 1 : -1) * (3.3 + (i > 5 ? 1.15 : 0)), 0, 3.4 + row * 2 + (i > 5 ? 0.9 : 0)], face: right ? -1.9 : 1.9, cheer: 1, jump: 0.45 };
});
const PEOPLE: Record<string, Walker[]> = {
  f13: [{ at: [-2.4, 0, 2.6], face: 2.6 }],
  f12: [{ at: [-6.4, 0, 4.9], face: 2.6 }, { at: [-2.5, 0, 4.7], face: -2.5 }, { at: [1.0, 0, 4.4], face: 3.0 }],
  f11: Array.from({ length: 6 }, (_, i) => ({ at: [1.8 + (i % 2) * 0.2, 0, 2.2 + i], face: Math.PI })),
  f10: cheer,
  f22: [{ at: [3.9, 0, 3.0], face: -1.9 }],
  f21: [{ at: [-0.6, 1.2, 0.8], face: 0 }, { at: [0.9, 1.2, 1.7], face: 0.5 }],
  f20: [{ at: [2.9, 0.98, -0.6], face: -1.57 }, { at: [2.8, 0.98, 6.2], face: -1.4 }, { at: [3.2, 0.98, 7.8], face: -1.9 }],
  f30: [{ at: [0.2, 0.46, 2.6], face: Math.PI }],
  f52: [{ at: [-3.3, 0.06, 1.4], face: 1.9 }],
  f51: [{ path: [[-0.35, 0.06, 4.9], [0.35, 0.06, 4.9], [0.35, 0.06, 2.1], [-0.35, 0.06, 2.1]], speed: 0.9 }],
  f50: [{ at: [-1.2, 0.06, -2.6], face: 0.5 }, { at: [1.3, 0.06, 0.6], face: -0.3 }],
};

/** On the moon the walker stays inside the glass garden, and the visitor outside the fountain's dome. */
const OWN_PEOPLE: Record<string, Walker[]> = {
  f52: [{ at: [-4.15, 0.06, 0], face: 1.57 }],
  f51: [{ path: [[-0.3, 0.06, 3.7], [0.3, 0.06, 3.7], [0.3, 0.06, 1.7], [-0.3, 0.06, 1.7]], speed: 0.7 }],
};

type Moves = ((t: number) => void)[];

const box = new Box3();
const one = new Box3();
const back = new Matrix4();
/** The ground a feature covers, from its meshes (what hangs in the air doesn't count) and its people. */
function measure(f: Feature, name: string) {
  if (name[1] === "4") return;
  f.group.updateMatrixWorld(true);
  back.copy(f.group.matrixWorld).invert();
  f.ground = [];
  f.group.traverseVisible((o) => {
    if (!(o instanceof Mesh) || o instanceof InstancedMesh || o.material.transparent) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    one.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).applyMatrix4(back);
    if (one.min.y < 1.2 && !one.isEmpty()) f.ground!.push([one.min.x, one.min.z, one.max.x, one.max.z]);
  });
  for (const p of f.people ?? []) for (const [x, , z] of p.path ?? [p.at!]) f.ground.push([x - 0.5, z - 0.5, x + 0.5, z + 0.5]);
  box.makeEmpty();
  for (const g of f.ground) box.expandByPoint(new Vector3(g[0], 0, g[1])).expandByPoint(new Vector3(g[2], 0, g[3]));
  f.size = [box.min.x, box.min.z, box.max.x, box.max.z];
}

/** What moves in each, and what only the game can draw. */
const LIFE: Record<string, (g: Group, part: (n: string) => Object3D | undefined, moves: Moves, m: Model, movers: Object3D[], f: Feature, airless: boolean) => void> = {
  f20(_, part, moves, _m, movers, f, airless) {
    const train = part("train")!;
    movers.push(train);
    const [r1, r2, w1, w2] = ["r1", "r2", "w1", "w2"].map((n) => part(n)!);
    let [mid, far] = [-1.5, 3.3];
    f.fit = (depth) => {
      r1.visible = w1.visible = depth > 28.5;
      r2.visible = w2.visible = depth > 41;
      // (From the buffers at one end of the line to the last wagon at the other.)
      const [z0, tail] = r2.visible ? [-31, 16.9] : r1.visible ? [-19, 12] : [-9, 7.2];
      const [a, b] = [z0 + 4.4, 8.8 - tail];
      [mid, far] = [(a + b) / 2, (b - a) / 2];
      measure(f, "f20");
    };
    const smoke = airless ? null : new Puffs(8, [[0, 5.0, -2.8]], 3.8, 0.7, 1.6, 0xf1f3f6, 0.35);
    if (smoke) train.add(smoke.mesh);
    moves.push((t) => {
      train.position.z = mid + Math.sin(t * 0.22) * far;
      smoke?.tick(t);
    });
  },
  f32(g, _, moves, _m, _w, _f, airless) {
    const s = airless ? new Spurts([[1.87, 6.3, -1.17]]) : new Puffs(6, [[1.87, 8.8, -1.17]], 4, 0.7, 2);
    g.add(s.mesh);
    moves.push((t) => s.tick(t));
  },
  f31(g, _, moves, _m, _w, _f, airless) {
    const at: [number, number, number][] = [[-2.6, 14.2, -2.4], [2.2, 14.2, -2.4]];
    const s = airless ? new Spurts(at) : new Puffs(10, at, 6, 0.95, 3);
    g.add(s.mesh);
    moves.push((t) => s.tick(t));
  },
  f30(g, part, moves, _m, movers) {
    const boxes = Array.from({ length: 6 }, () => piece((q) => packet(q, -0.45, 0, -0.35, 0.9, 1.05, 0.7)));
    g.add(...boxes);
    movers.push(...boxes);
    // The glass goes over everything, drawn last.
    const k = new Kit(330);
    k.g.use({ c: 0xc8e6f4, r: 0.04, g: 0xffd090, at: 0.16 });
    for (const s of [1, -1]) k.g.quad([-6.1 * s, 0.5, 4.1 * s], [6.1 * s, 0.5, 4.1 * s], [6.1 * s, 5.6, 4.1 * s], [-6.1 * s, 5.6, 4.1 * s]);
    const at = (i: number): [number, number] => [5.6 + Math.sin((i / 14) * Math.PI) * 2.54, Math.cos((i / 14) * Math.PI) * 4.1];
    for (let i = 0; i < 14; i++) {
      const [y0, z0] = at(i);
      const [y1, z1] = at(i + 1);
      k.g.quad([-6.1, y0, z0], [6.1, y0, z0], [6.1, y1, z1], [-6.1, y1, z1]);
    }
    g.add(k.finish({ shadow: false }).group);
    const arms = [0, 1].map((i) => part(`arm${i}`)!);
    movers.push(...arms);
    moves.push((t) => {
      boxes.forEach((b, i) => b.position.set(-5.0 + ((t * 1.1 + i * 1.7) % 10.2), 1.62, 0));
      arms.forEach((a, i) => (a.rotation.y = Math.sin(t * 1.3 + i * 1.6) * 0.7));
    });
  },
  f43(_, part, moves, _m, movers, _f, airless) {
    if (airless) return; // (no wind: a wire holds it out)
    const f = part("flag")!;
    movers.push(f);
    moves.push((t) => f.rotation.set(0, Math.sin(t * 1.1) * 0.22 + 0.1, Math.sin(t * 2.3) * 0.04));
  },
  // The airship circles, with searchlights from dusk.
  f40(_, part, moves, _m, movers) {
    const ship = part("ship")!;
    movers.push(ship);
    const props = [0, 1].map((i) => part(`prop${i}`)!);
    const b = beams([[1.2, -3.6, 0], [-1.2, -3.6, 0]], 17, 2.6, true);
    ship.add(...b.meshes);
    moves.push((t) => {
      const a = t * 0.16;
      ship.position.set(Math.cos(a) * 15, 9.5 + Math.sin(t * 0.7) * 0.5, Math.sin(a) * 9 - 3);
      ship.rotation.y = -a - Math.PI / 2;
      props.forEach((p) => (p.rotation.x = t * 17));
      b.meshes.forEach((m, i) => (m.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.32));
    });
  },
  f52(g, _, moves, m) {
    fillWater(m.marks, g, [], moves, "f52", m.node("upgrades-f52")!.position);
  },
  // Fireworks over it all: one burst at a time, a little under one a second.
  f50(g, _, moves) {
    const show = new Sparks(3, 34, 0.42);
    g.add(show.mesh);
    moves.push((t) => {
      for (let j = 0; j < 3; j++) {
        const q = t / 1.3 + j / 3;
        const n = Math.floor(q) * 3 + j;
        show.burst(j, new Vector3(((n * 37) % 7) * 6 - 14, 30 + ((n * 13) % 5) * 3, -30), (q % 1) * 1.05, 8, [0xffd35a, 0xff6a8a, 0x8ad4ff, 0xc79bff][n % 4]);
      }
      show.flush();
    });
  },
};

export class Upgrades {
  private model: Model | null = null;
  private asked: Promise<void> | null = null;
  /** Slow machines: the plain versions. */
  lean = false;
  /** `own`: a place whose upgrades are its own (models/upgrades_moon.py). */
  constructor(private lux: Lux, private own = "") {}

  /** All 20 come in one file. */
  load(): Promise<void> {
    return (this.asked ??= loadModel(`/models/${this.own}upgrades${this.lean ? "-far" : ""}.glb`, this.lux).then((m) => {
      dye(m.root);
      m.root.traverse((o) => (o.userData.sharedGeo = true));
      this.model = m;
    }));
  }
  /** One of each, to be drawn once before it is needed. */
  samples(): Object3D | null {
    return this.model?.root ?? null;
  }

  make(q: number, tier: number, came: () => void): Feature | null {
    if (tier > 3) return null;
    const name = `f${q}${tier}`;
    const f: Feature = { group: new Group(), lamps: [], people: (this.own && OWN_PEOPLE[name]) || PEOPLE[name] };
    if (this.model) this.fill(f, name);
    else
      void this.load().then(
        () => {
          this.fill(f, name);
          came();
        },
        () => undefined
      );
    return f;
  }

  private fill(f: Feature, name: string) {
    const m = this.model;
    if (!m) return;
    const from = m.node(`upgrades-${name}`)!;
    const body = from.clone(true);
    body.position.set(0, 0, 0);
    f.group.add(body);
    const moves: Moves = [];
    const k = new Kit(9);
    let goods = false;
    for (const [n, p] of m.marks) {
      if (!n.startsWith(name)) continue;
      const at = p.at.clone().sub(from.position);
      if (n.startsWith(`${name}lamp`)) f.lamps!.push(at);
      else if (n.startsWith(`${name}goods`)) {
        goods = true;
        // (The loading bay's goods face the yard.)
        packet(k, at.x, at.y, at.z, Number(p.extra.w), Number(p.extra.h), Number(p.extra.d));
      }
    }
    if (goods) f.group.add(k.finish({ shadow: true }).group);
    LIFE[name]?.(f.group, (n) => body.getObjectByName(`upgrades-${name}${n}`), moves, m, (f.movers = []), f, this.own === "moon/");
    if (moves.length) f.tick = (t) => moves.forEach((go) => go(t));
    measure(f, name);
  }

  dispose() {
    this.model?.root.traverse((o) => o instanceof Mesh && !(o instanceof InstancedMesh) && o.geometry.dispose());
    this.model = null;
  }
}

function beams(at: [number, number, number][], len: number, r: number, down: boolean): { meshes: Mesh[]; mat: MeshBasicMaterial } {
  const mat = new MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  mat.userData.nightOnly = 0.12; // searchlights show from dusk
  return {
    mat,
    meshes: at.map((p) => {
      const m = new Mesh(new ConeGeometry(r, len, 18, 1, true), mat);
      m.geometry.translate(0, -len / 2, 0);
      if (!down) m.geometry.rotateX(Math.PI);
      m.position.set(...p);
      m.renderOrder = 6;
      return m;
    }),
  };
}

export class Sparks {
  readonly mesh: InstancedMesh;
  private m = new Matrix4();
  constructor(readonly bursts: number, readonly each: number, private size: number) {
    // White-hot beads: their own glow, coloured by the burst (instance colour tints the solid; the glow stays warm).
    const geo = new Mesher().use({ c: 0xffffff, r: 0.4, g: 0x50504a, at: 0 }).ball(0, 0, 0, 1, 1, 1, 6, 4).build();
    this.mesh = new InstancedMesh(geo, sparkMat(), bursts * each);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    for (let i = 0; i < bursts * each; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }
  burst(j: number, at: Vector3, k: number, r: number, colour: number) {
    const golden = 2.39996;
    for (let i = 0; i < this.each; i++) {
      const id = j * this.each + i;
      if (k <= 0 || k >= 1) {
        this.mesh.setMatrixAt(id, this.m.makeScale(0, 0, 0));
        continue;
      }
      const y = 1 - (2 * (i + 0.5)) / this.each;
      const q = Math.sqrt(1 - y * y);
      const e = 1 - (1 - k) ** 3;
      const s = this.size * Math.max(1, r / 15) * (k < 0.1 ? k / 0.1 : 1 - ((k - 0.1) / 0.9) ** 2);
      this.m.makeScale(s, s, s);
      this.m.setPosition(at.x + Math.cos(i * golden) * q * r * e, at.y + y * r * e - k * k * r * 0.5, at.z + Math.sin(i * golden) * q * r * e);
      this.mesh.setMatrixAt(id, this.m);
      this.mesh.setColorAt(id, C.set(colour).multiplyScalar(k < 0.12 ? 1.5 : 1.15));
    }
  }
  flush() {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
import { Color } from "three";
const C = new Color();
let spark: MeshBasicMaterial | null = null;
function sparkMat() {
  spark ??= new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  return spark;
}

