// Phase 31: your nine buildings as real models (models/heroes.py). The model
// brings its walls, its rooms and two pictures of its light; this file gives
// it the day's colours and goods, and says what moves, what opens and what
// can be tapped. Until a model has arrived, buildings.ts stands in for it.
import { fetchAhead } from "./unpack";
import { Box3, CircleGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry, Vector3, Color, type Object3D } from "three";
import type { Built } from "./buildings";
import { Kit, S, type Tap } from "./kit";
import type { Lux } from "./lux";
import { Puffs, Spurts, emblem, packet, spray, type Arc, type P3 } from "./props";
import { loadBaked, loadModel, type Model } from "./real";
import { Water } from "./water";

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
  ajar?: number; // how far the door already stands open
  still?: boolean; // no studs, no emblem
  cars?: boolean; // the four supercars stand on its drive
  wet?: boolean; // there is water in its grounds
  deck?: boolean; // its roof has boards for whatever stands there
  airless?: boolean; // the moon: dust from a vent falls straight back
}

const HEROES: Facts[] = [
  { name: "shed", door: [0, 0, 2.2], foot: [-6.5, -5.5, 7.1, 2.2], height: 7.8, radius: 11, pitch: 8, roof: [1.6, 5.9, -1.6], ajar: -0.22, still: true, taps: [["door", [-1.2, 0.5, 1.3, 1.1, 4.1, 2.2]], ["crate", [5, 0, -0.2, 6.7, 1.3, 1.3]]] },
  { name: "stall", door: [0, 0, 2.8], foot: [-12.4, -2.6, 8.2, 4], height: 11.6, radius: 12.6, pitch: 7.5, roof: [0, 11, -1.1], taps: [["bell", [-13.2, 0, 1, -5.6, 5, 2.4], "bell"], ["awning", [-5.7, 6.6, 0, 5.7, 8.9, 3.6]], ["packets", [-4.6, 3.36, -0.6, -0.8, 7.4, 1.7]], ["crate", [-0.6, 3.36, 0.4, 3.6, 4.6, 2.3]], ["plant", [5.9, 0, 2.2, 7.9, 3.4, 4.2]], ["crate", [5.7, 0, -1.6, 7.9, 2.2, 1.9]]] },
  { name: "shop", door: [0, 0, 3.8], foot: [-10, -6.9, 12.6, 5], height: 15.4, radius: 14, pitch: 7.5, roof: [0, 11.4, -1.5], taps: [["door", [-1.4, 0, 1.2, 1.4, 5, 2.2]], ["crate", [2.6, 0, 3.3, 6.4, 1.8, 4.9]], ["plant", [-3.3, 0, 2.6, -1.7, 3.4, 4.2]], ["car", [8.7, 0, -5, 12.1, 4.4, 2.2], "van"]] },
  { name: "store", door: [0, 0, 4.8], foot: [-13.5, -10.5, 13.5, 6], height: 21.1, radius: 17, pitch: 7, roof: [2.7, 15, -2.9], taps: [["door", [-1.8, 0.4, 1, 1.8, 4.3, 2.2]], ["plant", [-4.9, 0, 3.4, -3.1, 3.7, 5.2]], ["plant", [3.1, 0, 3.4, 4.9, 3.7, 5.2]]] },
  { name: "factory", door: [8.4, 0, 6.4], foot: [-19.5, -14, 14.9, 6.6], height: 22.6, radius: 21, pitch: 9, roof: [-6, 12, -8.5], smoke: [[8.3, 21.6, -10.45], [3.9, 21.6, -10.45]], taps: [["door", [7.5, 0, 5.2, 9.3, 3.9, 6]], ["crate", [-13.2, 0.9, 1.2, -6.7, 3.4, 3]]] },
  { name: "tower", door: [0, 0, 6.4], foot: [-13.9, -13, 14.5, 7.6], height: 53, radius: 22, pitch: 5.5, roof: [-1.2, 50, -3], taps: [["door", [-1.9, 0.4, 2.4, 1.9, 4.4, 3.4]], ["car", [-14.4, 0, -3, -11.2, 2.8, 4], "car"], ["car", [11.5, 0, -3.4, 14.7, 2.8, 4.4], "car2"]] },
  { name: "mansion", door: [0, 0, 12.4], foot: [-36, -16, 36, 47], height: 32, radius: 38, pitch: 12, roof: [-9.6, 15.2, -4], cars: true, wet: true, taps: [["door", [-1.8, 1.6, 0, 1.8, 6, 1.4]], ["water", [-4, 0, 23, 4, 8, 31]], ["water", [18.8, 0, 17.5, 29.4, 0.8, 25.1]]] },
  { name: "spire", door: [0, 0, 18.1], foot: [-17.4, -15.4, 17.4, 19.4], height: 97, radius: 36, pitch: 5, roof: [0, 89.3, 0], wet: true, taps: [["door", [-1.7, 0.45, 7.4, 1.7, 5, 11]]] },
];

/**
 * Places whose own builders put your buildings up (phase 44: models/heroes_blossom.py, public/models/blossom/). Same plan, doors, signs and
 * sizes; only what differs is here. No other place fetches them, and this one doesn't fetch the usual ones.
 */
const LOCAL: Record<string, Partial<Facts>[]> = {
  blossom: [
    { roof: [1.6, 6.9, -1.6] },
    { roof: [0, 11.2, -1.2] },
    { roof: [0, 14.5, -1.65] },
    { roof: [2.1, 19.35, -3.2] },
    { roof: [-6, 11.5, -1.05] },
    { roof: [0, 50.5, -3.45] },
    { roof: [-7.6, 17.6, -2.55] },
    { roof: [0, 88.85, 0] },
  ].map((f) => ({ ...f, still: true, deck: true }) as Partial<Facts>),
  // Phase 48: models/heroes_moon.py.
  moon: [
    { roof: [1.9, 5.9, -1.6] },
    { roof: [0, 11.2, -1.2] },
    { roof: [0, 14.5, -1.65] },
    { roof: [2.1, 19.35, -3.2] },
    { roof: [-6, 12.7, -7.6] },
    { roof: [0, 50.5, -3.45] },
    { roof: [-15.9, 9.9, -6.1] },
    { roof: [0, 89.28, 0] },
  ].map((f) => ({ ...f, still: true, deck: true, airless: true }) as Partial<Facts>),
};

/** Places with their own upgrades and cars as well: where the files are. */
const KITTED = new Set(["moon"]);
export const ownKit = (place?: string) => (place && KITTED.has(place) ? `${place}/` : "");

/** The two blues of models/parts.py, which become the day's company's colours. */
const DYES: [number, () => number][] = [[0x2f7fe6, () => S.blue.c as number], [0x2358b8, () => S.blueDark.c as number]];
const FACTORY = 0x2468e0;

export function dye(root: Object3D) {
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

/** The water a model marks a place for: still pools, a fountain's basins, and what flies between them. */
export function fillWater(all: Model["marks"], group: Group, pools: NonNullable<Built["pools"]>, moves: ((t: number) => void)[], name = "", from = new Vector3()) {
  const marks: Model["marks"] = new Map([...all].filter(([n]) => n.startsWith(name)).map(([n, p]) => [n.slice(name.length), { ...p, at: p.at.clone().sub(from) }]));
  const wet: Object3D[] = [];
  const arcs: Arc[] = [];
  const lay = (w: Water, at: Vector3) => {
    w.mesh.position.copy(at);
    wet.push(w.mesh);
    return w;
  };
  const p = marks.get("pool");
  if (p) {
    const [w, d] = [Number(p.extra.w), Number(p.extra.d)];
    lay(new Water(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), p.at.y, { body: [0.07, 0.46, 0.54], shore: [0.16, 0.66, 0.68], calm: 0.05, murk: 0.95, deep: 1.2 }), p.at);
    pools.push({ x: p.at.x, z: p.at.z, w: w / 2, d: d / 2, y: p.at.y });
  }
  const basins = [0, 1, 2].map((i) => marks.get(`water${i}`));
  basins.forEach((b, i) => {
    if (!b) return;
    const r = Number(b.extra.r);
    const w = lay(new Water(new CircleGeometry(r, 48).rotateX(-Math.PI / 2), b.at.y, { body: [0.1, 0.5, 0.55], shore: [0.2, 0.68, 0.68], calm: 0.08, murk: 1.1, deep: 0.8 }), b.at);
    w.uniforms.uDrop.value.set(b.at.x, b.at.z, 0.025, r);
    if (i === 0) pools.push({ x: b.at.x, z: b.at.z, w: r + 0.04, d: 0, y: b.at.y });
    // Each basin spills into the one below; the top one throws a plume.
    const under = basins[i - 1];
    if (!under) return;
    const fall = b.at.y - under.at.y;
    const n = i === 2 ? 8 : 16;
    for (let q = 0; q < n; q++) {
      const way = (q / n) * Math.PI * 2 + i * 0.3;
      arcs.push({ at: [b.at.x + Math.cos(way) * r, b.at.y + 0.02, b.at.z + Math.sin(way) * r], way, reach: 0.34 + fall * 0.2, rise: 0.08, drop: fall });
    }
    if (i === 2) {
      for (let q = 0; q < 6; q++) arcs.push({ at: [b.at.x, b.at.y, b.at.z], way: (q / 6) * Math.PI * 2, reach: 0.5, rise: 1.5, drop: 0, big: 1.1 });
      for (let q = 0; q < 12; q++) arcs.push({ at: [b.at.x, b.at.y, b.at.z], way: (q / 12) * Math.PI * 2 + 0.2, reach: Number(basins[0]!.extra.r) * 0.78, rise: 0.9, drop: b.at.y - basins[0]!.at.y, big: 1.2 });
    }
  });
  for (const [n, j] of marks) if (/^jet/.test(n)) for (const way of [0.4, 2.5, 4.6]) arcs.push({ at: [j.at.x, j.at.y - 0.4, j.at.z], way, reach: 0.22, rise: 1.9, drop: 0, big: 1.3 });
  if (arcs.length) {
    const s = spray(arcs, 7);
    wet.push(s.mesh);
    moves.push((t) => s.tick(t));
  }
  group.add(...wet);
  group.userData.wet = wet;
}

/** How tall each building is, before it is loaded. */
export const heightOf = (type: number) => (HEROES[type] ?? HEROES[HEROES.length - 1]).height;

/** Middle, width, height, turn and lean of each window (models/windows.py). */
type Pane = [number, number, number, number, number, number, number, number?];
const PANE = new PlaneGeometry(1, 1);
const LIT = new MeshBasicMaterial({ color: new Color(1.5, 0.92, 0.4), transparent: true, opacity: 0.72, depthWrite: false });
const OUT = new MeshBasicMaterial({ color: new Color(0.012, 0.02, 0.045), transparent: true, opacity: 0.86, depthWrite: false });

/** A pane with round corners, in the same unit square. */
const ROUND = new Map<string, ShapeGeometry>();
function round(w: number, h: number, r: number): ShapeGeometry {
  const key = [w, h, r].map((v) => v.toFixed(1)).join();
  let g = ROUND.get(key);
  if (!g) {
    const [a, b] = [Math.min(0.5, r / w), Math.min(0.5, r / h)];
    const s = new Shape();
    for (const [cx, cy, from] of [[0.5 - a, 0.5 - b, 0], [a - 0.5, 0.5 - b, 1], [a - 0.5, b - 0.5, 2], [0.5 - a, b - 0.5, 3]])
      for (let i = 0; i <= 5; i++) {
        const q = (from + i / 5) * (Math.PI / 2);
        const [x, y] = [cx + Math.cos(q) * a, cy + Math.sin(q) * b];
        if (from + i) s.lineTo(x, y);
        else s.moveTo(x, y);
      }
    ROUND.set(key, (g = new ShapeGeometry(s)));
  }
  return g;
}

/** A tap on a window: a light comes on in the room; by night the next tap puts it out. */
function windowTaps(list: Pane[], group: Group): Tap[] {
  return list.map(([x, y, z, w, h, ry, rx, r]) => {
    const at = new Mesh(r ? round(w, h, r) : PANE, LIT);
    at.position.set(x, y, z);
    at.rotation.set(rx, ry, 0, "YXZ");
    at.scale.set(w, h, 1);
    at.updateMatrix();
    at.userData.sharedGeo = true;
    let state = 0;
    return {
      kind: "window",
      box: new Box3(new Vector3(-0.5, -0.5, -0.15), new Vector3(0.5, 0.5, 0.15)).applyMatrix4(at.matrix),
      flip: (night) => {
        state = (state + 1) % (night ? 3 : 2);
        at.material = state === 2 ? OUT : LIT;
        if (state) group.add(at);
        else at.removeFromParent();
      },
    };
  });
}

export class Heroes {
  private windows: Record<string, Pane[]> = {};
  private fineCars = false;
  private kept = new Map<string, Model>();
  private asked = new Map<string, Promise<boolean>>();
  /** Slow machines: the plain versions. */
  lean = false;
  private facts = HEROES;
  private kit = "";
  constructor(private lux: Lux, private base = "/models/") {}
  /** The day's place, before anything is fetched: some have buildings of their own. */
  dress(place?: string) {
    const own = place ? LOCAL[place] : undefined;
    this.facts = own ? HEROES.map((f, i) => ({ ...f, ...own[i] })) : HEROES;
    this.base = own ? `/models/${place}/` : "/models/";
    this.kit = ownKit(place);
  }

  /** Phones: the plain version of a building comes first, the finer one quietly after it (`finer`), its light picture half as wide. */
  early = false;

  private key(type: number, lean = this.lean || this.early) {
    const f = this.facts[type];
    return f ? f.name + (lean ? "-lean" : "") : "";
  }
  /** The best version that is here. */
  private best(type: number) {
    return (!this.lean && this.kept.get(this.key(type, false))) || this.kept.get(this.key(type));
  }
  private light = new Map<string, number>();
  /** How many pixels wide the baked light of this building is (0: worked out as it is drawn). */
  lightSize(type: number): number {
    return this.light.get((HEROES[type] ?? HEROES[7])?.name ?? "") ?? 0;
  }
  has(type: number): boolean {
    if (type === 8) return this.has(6) && this.has(7);
    return !!this.best(type);
  }

  /** Fetches one, if there is one. Says whether it can be used. */
  load(type: number): Promise<boolean> {
    if (type === 8) return Promise.all([this.load(6), this.load(7)]).then(([a, b]) => a && b);
    const key = this.key(type);
    if (!key) return Promise.resolve(false);
    let p = this.asked.get(key);
    if (!p) this.asked.set(key, (p = this.bring(key, HEROES[type].name, this.lean || this.early).catch(() => false)));
    return p;
  }
  /** The full version is here. */
  isFine(type: number): boolean {
    if (type === 8) return this.isFine(6) && this.isFine(7);
    return this.kept.has(this.key(type, false));
  }
  /** Fetches the full version of one that stands plainly so far. */
  async finer(type: number, calm: () => Promise<boolean>): Promise<boolean> {
    if (type === 8) return (await this.finer(6, calm)) && this.finer(7, calm);
    const key = this.key(type, false);
    if (!key || this.lean) return false;
    if (this.kept.has(key)) return true;
    const file = this.base + key;
    await fetchAhead(`${file}.glb`, `${file}-day.webp`, `${file}-night.webp`);
    if (!(await calm())) return false;
    return this.bring(key, HEROES[type].name, false).catch(() => false);
  }
  /** Phones: buildings that won't be seen again give their memory back. */
  forget(wanted: Set<number>) {
    if (wanted.has(8)) wanted = new Set([...wanted, 6, 7]);
    HEROES.forEach((_, type) => {
      if (wanted.has(type)) return;
      for (const lean of [true, false]) this.drop(this.key(type, lean));
    });
  }
  private drop(key: string) {
    const m = this.kept.get(key);
    if (!m) return;
    this.kept.delete(key);
    this.asked.delete(key);
    m.root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
    });
    m.baked?.day.dispose();
    m.baked?.dark.dispose();
  }

  private async bring(key: string, name: string, lean: boolean) {
    const b = this.base;
    const panes =
      this.windows.shed ??
      fetch(`${b}windows.json`)
        .then((r) => r.json())
        .then((w: Record<string, Pane[]>) => Object.assign(this.windows, w))
        .catch(() => undefined);
    const baked = lean ? null : await fetch(`${b}${name}.json`).then((r) => r.json() as Promise<{ max: number }>).then((i) => loadBaked(`${b}${name}`, i.max, this.lux.renderer, this.kept.size ? 20 : 0, this.early));
    if (HEROES.find((f) => f?.name === name)?.cars && !(this.kept.has("supercars") && (lean || this.fineCars))) {
      const c = await loadModel(`/models/${this.kit}supercars${lean ? "-lean" : ""}.glb`, this.lux);
      c.root.traverse((o) => (o.userData.sharedGeo = true));
      this.kept.set("supercars", c);
      this.fineCars = !lean;
    }
    const m = await loadModel(`${b}${key}.glb`, this.lux, baked, !!HEROES.find((f) => f?.name === name)?.wet);
    if (baked) this.light.set(name, (baked.day.image as ImageBitmap | undefined)?.width || (baked.day.userData.wide as number) || 0);
    dye(m.root);
    m.root.traverse((o) => (o.userData.sharedGeo = true));
    await panes;
    if (baked) m.baked = baked;
    this.kept.set(key, m);
    return true;
  }

  /** The skyline: the estate in front, the skyscraper behind it. */
  private skyline(): Built | null {
    const m = this.make(6);
    const t = m && this.make(7);
    if (!t) return null;
    const back = new Vector3(0, 0, -46);
    t.group.position.copy(back);
    const launch = t.group.getObjectByName("spire-launch");
    if (launch) launch.visible = true;
    m.group.add(t.group);
    m.group.userData.wet = [...((m.group.userData.wet as Object3D[]) ?? []), ...((t.group.userData.wet as Object3D[]) ?? [])];
    return {
      ...m,
      lamps: [...m.lamps, ...t.lamps.map((l) => l.clone().add(back))],
      foot: [m.foot[0], -64, m.foot[2], m.foot[3]],
      radius: 44,
      pitch: 8,
      height: t.height,
      roof: t.roof.clone().add(back),
      tick: (s) => {
        m.tick?.(s);
        t.tick?.(s);
      },
    };
  }

  make(type: number): Built | null {
    if (type === 8) return this.skyline();
    const f = this.facts[type];
    const m = this.best(type);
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
      const n = /-(sway|spin|flag|rise|blink)([xyz]?)/.exec(o.name);
      if (!n || o.name.endsWith("mesh")) return;
      const seed = o.position.x * 1.7 + o.position.y;
      if (n[1] === "sway") moves.push((t) => (o.rotation.z = Math.sin(t * 1.3 + seed) * 0.05 + Math.sin(t * 2.1 + seed) * 0.02));
      else if (n[1] === "flag") moves.push((t) => o.rotation.set(0, Math.sin(t * 1.1 + seed) * 0.22 + 0.1, Math.sin(t * 2.3 + seed) * 0.04));
      else if (n[1] === "blink") moves.push((t) => (o.visible = t % 2.6 < 1.9)); // (slow: far below anything that flashes)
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
      const s = f.airless ? new Spurts(f.smoke) : new Puffs(8 * f.smoke.length, f.smoke, 8, 1.35, 5);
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
    const box = (b: Box) => new Box3(new Vector3(b[0], b[1], b[2]), new Vector3(b[3], b[4], b[5]));
    const taps: Tap[] = (f.taps ?? []).map(([kind, b, obj]) => ({ kind, box: box(b), obj: obj ? part(obj) : undefined }));
    taps.push(...windowTaps(this.windows[f.name] ?? [], group));
    const pools: NonNullable<Built["pools"]> = [];
    if (f.wet) fillWater(m.marks, group, pools, moves);
    if (f.cars) taps.push(...this.park(group));
    const launch = part("launch"); // the moon's great ship: only the skyline has it
    if (launch) launch.visible = false;
    const crooked = part("crooked");
    if (crooked) crooked.rotation.z = -0.12;
    const repairs = [0, 1, 2, 3, 4].map((i) => ({ good: part(`good${i}`), bad: part(`bad${i}`) }));
    return {
      group,
      sections: [],
      taps,
      pools,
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
      doorPivot: door,
      deck: f.deck,
    };
  }

  /** Four cars in a line, noses out, turned a little towards you. Tap one: lamps flash, the engine shakes it, the doors go up. */
  private park(group: Group): Tap[] {
    const m = this.kept.get("supercars");
    if (!m) return [];
    const ease = (t: number) => {
      const k = Math.min(1, Math.max(0, t));
      return k * k * (3 - 2 * k);
    };
    // How far each one's doors go up, and how far they lean out.
    const swings: [number, number][] = [[1.0, 0.62], [1.28, 0.06], [0.62, 0.5], [0.85, 0.55]];
    return swings.map(([up, out], i) => {
      const car = new Group();
      const body = m.root.getObjectByName(`supercars-car${i}`)!.clone(true);
      car.add(body);
      car.position.set(-31.2 + i * 4.95, 0.07, 18.2);
      car.rotation.order = "YXZ";
      car.rotation.y = -Math.PI / 2 + 0.3;
      car.updateMatrixWorld(true);
      group.add(car);
      const doors = (["l", "r"] as const).map((s) => ({ o: body.getObjectByName(`supercars-car${i}door${s}`), side: s === "l" ? 1 : -1 }));
      const flash = body.getObjectByName(`supercars-car${i}flash`);
      if (flash) flash.visible = false;
      const act = (t: number) => {
        const open = ease((t - 0.14) / 0.24) * (1 - ease((t - 0.78) / 0.2));
        for (const d of doors) d.o?.rotation.set(d.side * out * open, 0, -up * open);
        if (flash) flash.visible = (t > 0.02 && t < 0.09) || (t > 0.14 && t < 0.2) || (t > 0.42 && t < 0.72);
        const rev = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 0.42) / 0.3)) * Math.PI));
        body.position.y = Math.sin(t * 420) * 0.016 * rev;
        body.rotation.x = Math.sin(t * 300) * 0.004 * rev;
      };
      return { kind: "car", box: new Box3(new Vector3(-4, 0, -1.9), new Vector3(4, 2.4, 1.9)).applyMatrix4(car.matrixWorld), obj: car, act, actMs: 3600 };
    });
  }

  dispose() {
    for (const m of this.kept.values())
      m.root.traverse((o) => {
        if (o instanceof Mesh && !(o instanceof InstancedMesh)) o.geometry.dispose();
      });
    this.kept.clear();
  }
}
