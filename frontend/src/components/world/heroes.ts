// Phase 31: your nine buildings as real models (models/heroes.py). The model
// brings its walls, its rooms and two pictures of its light; this file gives
// it the day's colours and goods, and says what moves, what opens and what
// can be tapped. Until a model has arrived, buildings.ts stands in for it.
import { Box3, Group, InstancedMesh, Mesh, Vector3, Color, type Object3D } from "three";
import type { Built } from "./buildings";
import { Kit, S, type Tap } from "./kit";
import type { Lux } from "./lux";
import { Puffs, emblem, packet, type P3 } from "./props";
import { loadBaked, loadModel, type Model } from "./real";

type Box = [number, number, number, number, number, number];
interface Facts {
  name: string;
  door: P3;
  foot: Built["foot"];
  height: number;
  radius: number;
  pitch: number;
  roof: P3;
  taps?: [Tap["kind"], Box, string?][];
  smoke?: P3[];
  strolls?: P3[][];
  ajar?: number; // how far the door already stands open
  still?: boolean; // no studs, no emblem
}

const HEROES: (Facts | null)[] = [
  { name: "shed", door: [0, 0, 2.2], foot: [-6.5, -5.5, 7.1, 2.2], height: 7.8, radius: 11, pitch: 8, roof: [1.6, 5.9, -1.6], ajar: -0.22, still: true, taps: [["door", [-1.2, 0.5, 1.3, 1.1, 4.1, 2.2]], ["crate", [5, 0, -0.2, 6.7, 1.3, 1.3]]] },
  { name: "stall", door: [0, 0, 2.8], foot: [-12.4, -2.6, 8.2, 4], height: 11.6, radius: 12.6, pitch: 7.5, roof: [0, 11, -1.1], taps: [["bell", [-13.2, 0, 1, -5.6, 5, 2.4], "bell"], ["awning", [-5.7, 6.6, 0, 5.7, 8.9, 3.6]], ["packets", [-4.6, 3.36, -0.6, -0.8, 7.4, 1.7]], ["crate", [-0.6, 3.36, 0.4, 3.6, 4.6, 2.3]], ["plant", [5.9, 0, 2.2, 7.9, 3.4, 4.2]], ["crate", [5.7, 0, -1.6, 7.9, 2.2, 1.9]]] },
  { name: "shop", door: [0, 0, 3.8], foot: [-10, -6.9, 12.6, 5], height: 15.4, radius: 14, pitch: 7.5, roof: [-1.5, 11.4, -3.4], taps: [["door", [-1.4, 0, 1.2, 1.4, 5, 2.2]], ["crate", [2.6, 0, 3.3, 6.4, 1.8, 4.9]], ["plant", [-3.3, 0, 2.6, -1.7, 3.4, 4.2]], ["car", [8.7, 0, -5, 12.1, 4.4, 2.2], "van"]] },
  { name: "store", door: [0, 0, 4.8], foot: [-13.5, -10.5, 13.5, 6], height: 21.1, radius: 17, pitch: 7, roof: [3.4, 15, -5.5], taps: [["door", [-1.8, 0.4, 1, 1.8, 4.3, 2.2]], ["plant", [-4.9, 0, 3.4, -3.1, 3.7, 5.2]], ["plant", [3.1, 0, 3.4, 4.9, 3.7, 5.2]]] },
  { name: "factory", door: [8.4, 0, 6.4], foot: [-19.5, -14, 14.9, 6.6], height: 22.6, radius: 21, pitch: 9, roof: [-6, 12, -8.5], smoke: [[8.3, 21.6, -10.45], [3.9, 21.6, -10.45]], taps: [["door", [7.5, 0, 5.2, 9.3, 3.9, 6]], ["crate", [-13.2, 0.9, 1.2, -6.7, 3.4, 3]]] },
  { name: "tower", door: [0, 0, 6.4], foot: [-13.9, -13, 14.5, 7.6], height: 53, radius: 22, pitch: 5.5, roof: [-1.2, 50, -3], taps: [["door", [-1.9, 0.4, 2.4, 1.9, 4.4, 3.4]], ["car", [-14.4, 0, -3, -11.2, 2.8, 4], "car"], ["car", [11.5, 0, -3.4, 14.7, 2.8, 4.4], "car2"]] },
  null,
  { name: "spire", door: [0, 0, 18.1], foot: [-17.4, -15.4, 17.4, 19.4], height: 97, radius: 36, pitch: 5, roof: [0, 89.3, 0], taps: [["door", [-1.7, 0.45, 7.4, 1.7, 5, 11]]] },
  null,
];

/** The two blues of models/parts.py, which become the day's company's colours. */
const DYES: [number, () => number][] = [[0x2f7fe6, () => S.blue.c as number], [0x2358b8, () => S.blueDark.c as number]];
const FACTORY = 0x2468e0;

function dye(root: Object3D) {
  if (S.blue.c === FACTORY) return;
  const from = DYES.map(([c]) => new Color(c));
  const to = DYES.map(([, c]) => new Color(c()));
  const done = new Set<unknown>();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const a = o.geometry.getAttribute("color");
    if (!a || done.has(a)) return;
    done.add(a);
    for (let i = 0; i < a.count; i++) {
      const [r, g, b] = [a.getX(i), a.getY(i), a.getZ(i)];
      from.forEach((f, k) => {
        if (Math.abs(r - f.r) + Math.abs(g - f.g) + Math.abs(b - f.b) < 0.012) a.setXYZ(i, to[k].r, to[k].g, to[k].b);
      });
    }
    a.needsUpdate = true;
  });
}

export class Heroes {
  private kept = new Map<string, Model>();
  private asked = new Map<string, Promise<boolean>>();
  /** Slow machines: the plain versions. */
  lean = false;
  constructor(private lux: Lux, private base = "/models/") {}

  private key(type: number) {
    const f = HEROES[type];
    return f ? f.name + (this.lean ? "-lean" : "") : "";
  }
  exists(type: number) {
    return !!HEROES[type];
  }
  has(type: number) {
    return this.kept.has(this.key(type));
  }

  /** Fetches one, if there is one. Says whether it can be used. */
  load(type: number): Promise<boolean> {
    const key = this.key(type);
    if (!key) return Promise.resolve(false);
    let p = this.asked.get(key);
    if (!p) this.asked.set(key, (p = this.bring(key, HEROES[type]!.name, this.lean).catch(() => false)));
    return p;
  }
  private async bring(key: string, name: string, lean: boolean) {
    const b = this.base;
    const baked = lean ? null : await fetch(`${b}${name}.json`).then((r) => r.json() as Promise<{ max: number }>).then((i) => loadBaked(`${b}${name}`, i.max, this.lux.renderer, this.kept.size ? 20 : 0));
    const m = await loadModel(`${b}${key}.glb`, this.lux, baked);
    dye(m.root);
    m.root.traverse((o) => (o.userData.sharedGeo = true));
    this.kept.set(key, m);
    return true;
  }

  make(type: number): Built | null {
    const f = HEROES[type];
    const m = this.kept.get(this.key(type));
    if (!f || !m) return null;
    const group = new Group();
    group.userData.real = true;
    const model = m.root.clone(true);
    group.add(model);
    const part = (n: string) => model.getObjectByName(`${f.name}-${n}`);
    const mark = m.marks.get("sign")!;
    const sign = { x: mark.at.x, y: mark.at.y, z: mark.at.z, w: Number(mark.extra.w), h: Number(mark.extra.h) };
    const lamps: Vector3[] = [];
    const moves: ((t: number) => void)[] = [];
    // The day's goods are drawn here, for their colours and shapes are the company's.
    const k = new Kit(9);
    let goods = false;
    for (const [n, p] of m.marks) {
      if (/^(lamp|wall)/.test(n)) lamps.push(p.at.clone());
      if (/^goods/.test(n)) {
        goods = true;
        packet(k, p.at.x, p.at.y, p.at.z, Number(p.extra.w), Number(p.extra.h), Number(p.extra.d));
      }
    }
    // (Only a few lamps are live at once: the ones that light the sign come first.)
    const middle = new Vector3(sign.x, sign.y + sign.h, sign.z);
    lamps.sort((a, b) => a.distanceTo(middle) - b.distanceTo(middle));
    if (!f.still) {
      const e = Math.min(1.1, sign.h * 0.62);
      emblem(k, sign.x - sign.w / 2 + e * 0.35, sign.y + sign.h + 0.16, sign.z - 0.2, e);
      goods = true;
    }
    if (goods) group.add(k.finish({ shadow: true }).group);
    model.traverse((o) => {
      const n = /-(sway|spin|flag|rise)([xyz]?)/.exec(o.name);
      if (!n || o.name.endsWith("mesh")) return;
      const seed = o.position.x * 1.7 + o.position.y;
      if (n[1] === "sway") moves.push((t) => (o.rotation.z = Math.sin(t * 1.3 + seed) * 0.05 + Math.sin(t * 2.1 + seed) * 0.02));
      else if (n[1] === "flag") moves.push((t) => o.rotation.set(0, Math.sin(t * 1.1 + seed) * 0.22 + 0.1, Math.sin(t * 2.3 + seed) * 0.04));
      else if (n[1] === "rise") {
        const y = o.position.y;
        moves.push((t) => (o.position.y = y + 13 - 13 * Math.cos(t * 0.05 + 2)));
      } else {
        const slow = o.name.includes("door") ? 0.45 : 1.6;
        const axis = (n[2] || "y") as "x" | "y" | "z";
        moves.push((t) => (o.rotation[axis] = t * slow + Math.sin(t * 0.4 + seed) * 1.5));
      }
    });
    if (f.smoke) {
      const s = new Puffs(8 * f.smoke.length, f.smoke, 8, 1.35, 5);
      group.add(s.mesh);
      moves.push((t) => s.tick(t));
    }
    const door = (part("door") ?? part("door_l")) as Group | undefined;
    const other = part("door_r");
    if (other && door) moves.push(() => (other.rotation.y = -door.rotation.y));
    if (door && f.ajar) door.rotation.y = f.ajar;
    // The helicopter rests, lifts off and circles once (a 22 second loop).
    const heli = part("heli");
    if (heli) {
      const at = heli.position.clone();
      const rotor = part("rotor")!;
      const tail = part("tailrotor")!;
      moves.push((t) => {
        const q = (t % 22) / 22;
        const lift = q < 0.34 ? 0 : q < 0.46 ? (q - 0.34) / 0.12 : q < 0.88 ? 1 : 1 - (q - 0.88) / 0.12;
        const s = lift * lift * (3 - 2 * lift);
        const a = q < 0.4 ? 0 : q > 0.94 ? Math.PI * 2 : ((q - 0.4) / 0.54) * Math.PI * 2;
        heli.position.set(at.x + Math.sin(a) * 17 * s, at.y + s * 5 + Math.sin(t * 1.7) * 0.2 * s, at.z + (Math.cos(a) - 1) * -12 * s);
        heli.rotation.set(0, -a + 0.5, -0.12 * s);
        rotor.rotation.y = (s > 0.01 ? t : t * 0.25) * 21;
        tail.rotation.z = (s > 0.01 ? t : t * 0.25) * 26;
      });
    }
    const crooked = part("crooked");
    if (crooked) crooked.rotation.z = -0.12;
    const repairs = [0, 1, 2, 3, 4].map((i) => ({ good: part(`good${i}`), bad: part(`bad${i}`) }));
    const box = (b: Box) => new Box3(new Vector3(b[0], b[1], b[2]), new Vector3(b[3], b[4], b[5]));
    return {
      group,
      sections: [],
      taps: (f.taps ?? []).map(([kind, b, obj]) => ({ kind, box: box(b), obj: obj ? part(obj) : undefined })),
      lamps,
      door: new Vector3(...f.door),
      foot: f.foot,
      height: f.height,
      radius: f.radius,
      pitch: f.pitch,
      sign,
      roof: new Vector3(...f.roof),
      tick: moves.length ? (t) => moves.forEach((go) => go(t)) : undefined,
      crooked,
      repairs: repairs[0].good ? repairs.map((r) => ({ good: r.good!, bad: r.bad })) : undefined,
      strolls: f.strolls,
      doorPivot: door,
    };
  }

  dispose() {
    for (const m of this.kept.values())
      m.root.traverse((o) => {
        if (o instanceof Mesh && !(o instanceof InstancedMesh)) o.geometry.dispose();
      });
    this.kept.clear();
  }
}
