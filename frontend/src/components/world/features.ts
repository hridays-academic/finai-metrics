// One upgrade for every question and every score (20 in all, phase 26), each in
// its own place around the building. They stay for the rest of the game, so the
// finished scene shows how every answer went. The 25s are very small on purpose.
//   Q1 front, Q2 left (deliveries), Q3 right (making), Q4 roof, Q5 grounds.
//   Tier 0 = 100, 1 = 85, 2 = 50, 3 = 25.
// Phase 31: they are models (models/upgrades.py). This file gives them the day's
// colours and goods, their people, and what moves. Until the file has arrived an
// upgrade is an empty place, and fills itself.
import { AdditiveBlending, ConeGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3, type Object3D } from "three";
import { dye, fillWater } from "./heroes";
import { Kit, piece } from "./kit";
import type { Lux } from "./lux";
import { Mesher } from "./mesher";
import { Puffs, packet, type Walker } from "./props";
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
}

/** Who comes with each one. */
const cheer: Walker[] = Array.from({ length: 12 }, (_, i) => {
  const z = 3.4 + (i >> 1) * 1.3;
  const right = i % 2 === 1; // (they open like a fan, so the front stays in view)
  return { at: [right ? 5.2 + z * 0.62 + (i % 3) * 0.7 : -3.7 - (i % 3) * 1.1, 0, z], face: right ? -1.9 : 1.4, cheer: 1, jump: 0.45 };
});
const PEOPLE: Record<string, Walker[]> = {
  f13: [{ at: [-2.4, 0, 2.6], face: 2.6 }],
  f12: [{ at: [-5.9, 0, 3.9], face: 1.2 }, { at: [-2.6, 0, 3.8], face: -1.6 }, { at: [1.0, 0, 4.4], face: 3.0 }],
  f11: Array.from({ length: 7 }, (_, i) => ({ at: [1.9 + (i % 2) * 0.25, 0, 2.2 + i * 1.35], face: Math.PI })),
  f10: cheer,
  f22: [{ at: [3.9, 0, 3.0], face: -1.9 }],
  f21: [{ at: [-1.6, 1.2, 0.6], face: 0 }, { at: [5.6, 1.2, 0.4], face: 0.5 }],
  f20: [{ at: [2.9, 0.98, -0.6], face: -1.57 }, { at: [2.8, 0.98, 6.2], face: -1.4 }, { at: [3.2, 0.98, 7.8], face: -1.9 }],
  f30: [{ at: [0.2, 0.46, 2.6], face: Math.PI }],
  f52: [{ at: [-3.3, 0.06, 1.4], face: 1.9 }],
  f51: [{ path: [[-0.2, 0.06, 5.4], [2.0, 0.06, 0.4], [0.6, 0.06, -4.4], [-0.6, 0.06, -4.2], [-2.0, 0.06, 0.6]], speed: 0.9 }],
  f50: [{ at: [-1.6, 0, 7.4], face: 3.0 }, { at: [1.4, 0, 7.8], face: 3.3 }],
};

type Moves = ((t: number) => void)[];

/** What moves in each, and what only the game can draw. */
const LIFE: Record<string, (g: Group, part: (n: string) => Object3D | undefined, moves: Moves, m: Model, movers: Object3D[]) => void> = {
  f20(_, part, moves, _m, movers) {
    const train = part("train")!;
    movers.push(train);
    const smoke = new Puffs(8, [[0, 5.0, -2.8]], 3.8, 0.7, 1.6, 0xf1f3f6, 0.35);
    train.add(smoke.mesh);
    moves.push((t) => {
      train.position.z = Math.sin(t * 0.22) * 7 - 5;
      smoke.tick(t);
    });
  },
  f32(g, _, moves) {
    const s = new Puffs(6, [[1.87, 8.8, -1.17]], 4, 0.7, 2);
    g.add(s.mesh);
    moves.push((t) => s.tick(t));
  },
  f31(g, _, moves) {
    const s = new Puffs(10, [[-2.6, 14.2, -2.4], [2.2, 14.2, -2.4]], 6, 0.95, 3);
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
  f43(_, part, moves, _m, movers) {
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
  constructor(private lux: Lux) {}

  /** All 20 come in one file. */
  load(): Promise<void> {
    return (this.asked ??= loadModel(`/models/upgrades${this.lean ? "-far" : ""}.glb`, this.lux).then((m) => {
      dye(m.root);
      m.root.traverse((o) => (o.userData.sharedGeo = true));
      this.model = m;
    }));
  }
  /** On Low, or back: the other file. */
  again(lean: boolean) {
    if (lean === this.lean) return;
    this.lean = lean;
    this.asked = this.model = null;
  }
  /** One of each, to be drawn once before it is needed. */
  samples(): Object3D | null {
    return this.model?.root ?? null;
  }

  make(q: number, tier: number, came: () => void): Feature | null {
    if (tier > 3) return null;
    const name = `f${q}${tier}`;
    const f: Feature = { group: new Group(), lamps: [], people: PEOPLE[name] };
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
    LIFE[name]?.(f.group, (n) => body.getObjectByName(`upgrades-${name}${n}`), moves, m, (f.movers = []));
    if (moves.length) f.tick = (t) => moves.forEach((go) => go(t));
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

