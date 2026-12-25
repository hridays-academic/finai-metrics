// Phase 30: the studio. The new models in their new light on one side, phase
// 28's on the other, turned and zoomed together. Previews only (#/studio).
import { BasicShadowMap, CircleGeometry, Color, Group, Mesh, NoToneMapping, PCFSoftShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D } from "three";
import { makeBuilding } from "./buildings";
import { FIT, PAT, loose } from "./mesher";
import { Car, Drive } from "./drive";
import { lightAt, type HourLight } from "./hours";
import { Kit, MATS, S, piece } from "./kit";
import { LIGHT, Materials } from "./materials";
import { Person, type PeopleInfo } from "./person";
import { Plane } from "./plane";
import { Post } from "./post";
import { People, car, tree } from "./props";
import { REAL, loadBaked, loadModel, loadSheet, type Baked, type Model } from "./real";
import { Folk, type FolkInfo, type Goer } from "./folk";
import { LUX, Lux, TECH } from "./lux";
import { Cones } from "./mist";
import { Water } from "./water";
import { Glows, Sky, farLand } from "./sky";

const DEG = Math.PI / 180;

export interface Eye {
  at: Vector3;
  az: number;
  el: number;
  dist: number;
}

export interface View {
  id: string;
  name: string;
  at: [number, number, number];
  az: number;
  el: number;
  dist: number;
  near: number;
}

/** Places to look from. Distances suit a square-ish picture. */
export const VIEWS: View[] = [
  { id: "all", name: "Everything", at: [2, 5.2, 1], az: 20, el: 9, dist: 52, near: 6 },
  { id: "store", name: "The store", at: [0, 8, 1.5], az: 24, el: 7, dist: 40, near: 3 },
  { id: "car", name: "The car", at: [2, 1.1, 10.2], az: 34, el: 13, dist: 12, near: 2.2 },
  { id: "plane", name: "The plane", at: [24.5, 1.7, -0.6], az: 34, el: 13, dist: 15, near: 2.4 },
  { id: "people", name: "People: old, turned down, new", at: [-17.6, 1.5, 4.9], az: 0, el: 6, dist: 14, near: 1.4 },
  { id: "crowd", name: "Everyone", at: [-2, 1.6, 5], az: 8, el: 9, dist: 21, near: 1.4 },
  { id: "water", name: "The fountain", at: [-27, 1.1, 2], az: 12, el: 12, dist: 13, near: 2 },
  { id: "trees", name: "Three trees", at: [15.4, 4, 1.4], az: 30, el: 6, dist: 21, near: 2.5 },
  { id: "pine", name: "The fir", at: [-15.6, 4.2, -2.6], az: -18, el: 6, dist: 15, near: 2.5 },
  { id: "lamp", name: "The lamp", at: [-12.4, 7.2, 5.9], az: 20, el: 2, dist: 5.5, near: 1.2 },
  { id: "ground", name: "The ground", at: [12.6, 0.2, 5.6], az: 26, el: 26, dist: 9, near: 2 },
];

export const PLACE = { car: new Vector3(2, -0.22, 10.2), plane: new Vector3(24.5, 0.03, -0.6), fountain: new Vector3(-27, 0, 2), people: [-21.8, -20.4, -18.3, -16.9, -14.8, -13.4].map((x) => new Vector3(x, 0, 4.9)) };

export abstract class Side {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.12, 2400);
  protected post: Post | null = null;
  protected sky!: Sky;
  protected mats!: Materials;
  protected glows = new Glows();
  protected film = false;
  w = 1;
  h = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    LIGHT.uPost.value = 1; // the picture is finished once, at the end
  }

  /** `fine` below 1 draws fewer pixels: only while things move, on a computer that needs it. */
  size(w: number, h: number, corners: boolean, fine = 1) {
    const px = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * fine);
    this.w = w;
    this.h = h;
    const pw = Math.max(2, Math.round(w * px));
    const ph = Math.max(2, Math.round(h * px));
    this.renderer.setSize(pw, ph, false);
    if (this.post) this.post.size(pw, ph);
    else this.post = new Post(pw, ph, 4, true, corners, this.film);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.glows.fit(ph, this.camera.fov, 0.3);
    this.sky.fit(this.camera.fov, px, h > w);
  }

  look(e: Eye) {
    const c = this.camera;
    const portrait = this.h > this.w ? Math.min(1.7, (this.h / this.w) * 0.85) : 1;
    const d = e.dist * portrait;
    c.position.set(e.at.x + Math.sin(e.az) * Math.cos(e.el) * d, Math.max(0.25, e.at.y + Math.sin(e.el) * d), e.at.z + Math.cos(e.az) * Math.cos(e.el) * d);
    c.near = Math.max(0.05, d * 0.02);
    c.updateProjectionMatrix();
    c.lookAt(e.at);
    c.updateMatrixWorld();
  }

  protected clouds(h: HourLight) {
    this.sky.set(h.daylight, this.mats, 24 * DEG, 24, 0.9, 60);
    for (const [o, d] of [[this.sky.sun, h.sun], [this.sky.moon, h.moon]] as const) {
      // Drawn behind the store, where the camera can see them; the light itself comes from the south.
      o.position.set(d.x, d.y * 0.55, -Math.abs(d.z)).normalize().multiplyScalar(880);
      o.visible = d.y > -0.12;
    }
    LIGHT.uSunDir.value.copy((h.daylight.p < 0.62 ? this.sky.sun : this.sky.moon).position).normalize();
  }

  protected exposure = 1;
  draw() {
    LIGHT.uExp.value = this.exposure;
    this.post!.render(this.renderer, this.scene, this.camera, { x: 0, y: 0 });
  }

  abstract hour(h: HourLight): void;
  abstract tick(t: number, dt: number): boolean;

  dispose() {
    this.post?.dispose();
    this.sky.dispose();
    this.mats.dispose();
    this.glows.dispose();
    this.scene.traverse((o) => o instanceof Mesh && o.geometry.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** Phase 28's models and light, as they were. */
export class OldSide extends Side {
  private people: People;
  private car!: Object3D;
  private lamps: Vector3[] = [];
  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.mats = new Materials("fine");
    MATS.current = this.mats;
    FIT.on = false;
    this.sky = new Sky(this.mats);
    const s = this.scene;
    s.add(this.sky.root, this.glows.points);
    const add = (o: Object3D) => s.add(o);
    const b = loose(() => makeBuilding(3));
    b.crooked = undefined;
    add(b.group);
    b.group.updateMatrixWorld(true);
    this.lamps = b.lamps.map((l) => l.clone().applyMatrix4(b.group.matrixWorld));
    add(
      loose(() =>
        piece((k) => {
          k.m.use({ c: 0xd9cdb9, r: 0.8, p: PAT.paving }).ground(-24, 1.2, 34, 7.7, 0);
          k.m.use({ c: 0xd9cdb9, r: 0.8, p: PAT.paving }).ground(-24, 16.1, 34, 22, 0);
          k.m.use({ c: 0x5a5f68, r: 0.9, p: PAT.asphalt }).ground(-24, 7.7, 34, 16.1, -0.18);
          k.m.use({ c: 0x7fb24a, r: 0.95, p: PAT.grass }).ground(-24, -14, 34, 1.2, 0);
          k.box(-24, -0.2, 7.5, 58, 0.22, 0.35, S.white, { bev: 0.03 });
          tree(k, 14.3, 5.5, 1, "round");
          tree(k, 16.6, -3.2, 1, "birch");
          tree(k, -15.6, -2.6, 1, "pine");
        })
      )
    );
    const c = (this.car = loose(() => car(0xd8362a)));
    c.position.copy(PLACE.car);
    c.rotation.y = 0;
    add(c);
    this.people = new People(8);
    this.people.set([
      { at: [-7.3, 0, 6.0], speed: 0 },
      { at: [-5.9, 0, 6.05], speed: 0 },
    ] as Parameters<People["set"]>[0]);
    add(this.people.mesh);
    add(this.people.shade);
    const g = new Group();
    const k = loose(() => new Kit(2));
    k.m.use({ c: 0x86a25e, r: 1, p: PAT.none }).ground(-600, -600, 600, 600, -0.3);
    g.add(k.finish({ town: true, shadow: false }).group);
    add(g);
    this.glows.set(this.lamps.map((p) => ({ p, size: 3.6 })));
  }

  hour(h: HourLight) {
    this.clouds(h);
    this.exposure = LIGHT.uExp.value;
    const key = this.sky.key;
    key.castShadow = true;
    if (key.shadow.mapSize.x !== 2048) key.shadow.mapSize.set(2048, 2048);
    const r = 17 * 1.55;
    const c = key.shadow.camera;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 1;
    c.far = r * 6;
    c.updateProjectionMatrix();
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = r * 0.0022;
    key.position.copy(this.sky.keyDir).multiplyScalar(r * 3);
    const on = Math.min(1, Math.max(0, (h.daylight.p - 0.12) / 0.3));
    this.lamps.slice(0, 6).forEach((p, i) => {
      LIGHT.uWarmPos.value[i].set(p.x, p.y, p.z + 0.6, 12);
      LIGHT.uWarmCol.value[i].set(0xffb45c).multiplyScalar(1.4 * on);
    });
    this.renderer.shadowMap.needsUpdate = true;
  }
  /** Phase 28's car goes where the new one goes, so they can be compared on the way. */
  match(n: NewSide) {
    const a = n.car?.root;
    if (!a) return;
    this.car.position.copy(a.position);
    this.car.rotation.y = a.rotation.y;
  }
  tick(t: number) {
    this.mats.tick(Math.floor(t * 12) / 12);
    this.people.tick(Math.floor(t * 12) / 12, true);
    return false;
  }
}

/** Something that can move by itself. */
export interface Mover {
  tick: (t: number, dt: number) => boolean; // true when its shadow moved
}

/** A few steps along the pavement, a pause, and back: the same for everyone, so they can be compared. */
function stroll(t: number, speed: number, len: number) {
  const go = len / speed;
  const T = go * 2 + 9;
  const u = t % T;
  const run = (a: number) => {
    const k = Math.min(1, Math.max(0, (u - a) / go));
    const e = 0.09; // gently away, gently to a stop
    return k < e ? (k * k) / (2 * e * (1 - e)) : k > 1 - e ? 1 - (1 - k) ** 2 / (2 * e * (1 - e)) : (k - e / 2) / (1 - e);
  };
  const out = run(3);
  const back = run(go + 7.5);
  const c = (a: number) => {
    const k = Math.min(1, Math.max(0, (u - a) / 0.9));
    return k * k * (3 - 2 * k);
  };
  const right = Math.PI / 2;
  // How far, how far in all (for the legs), how fast, and which way they face: 0 is towards us.
  return { d: (out - back) * len, gone: (out + back) * len, v: (u > 3.1 && u < 3 + go - 0.1) || (u > go + 7.6 && u < go * 2 + 7.4) ? speed : 0, face: right * (c(2.3) - c(3 + go)) - right * (c(go + 6.7) - c(go * 2 + 7.5)) };
}

export class NewSide extends Side {
  lux!: Lux;
  models = new Map<string, Model>();
  movers: Mover[] = [];
  private lampAt: Vector3[] = [];
  private stale = 3;
  private hourNow: HourLight | null = null;
  ready: Promise<void>;

  constructor(canvas: HTMLCanvasElement, base = "/models/") {
    super(canvas);
    this.renderer.shadowMap.type = BasicShadowMap; // (the reading of it is our own, lux.ts)
    this.mats = new Materials("fine");
    MATS.current = this.mats;
    this.sky = new Sky(this.mats);
    this.film = true;
    this.scene.add(this.sky.root, this.glows.points);
    this.lux = new Lux(this.renderer, this.sky.key, 3072);
    const k = loose(() => new Kit(2));
    farLand(k);
    this.scene.add(k.finish({ town: true, shadow: false }).group);
    this.ready = this.load(base);
  }

  private async load(base: string) {
    const [, info] = await Promise.all([loadSheet(`${base}sheet.png`), fetch(`${base}studio.json`).then((r) => r.json() as Promise<{ max: Record<string, number> }>)]);
    this.lux.detail();
    const bake = (n: string) => loadBaked(`${base}${n}`, info.max[n] ?? 1);
    const one = async (n: string, baked = false) => {
      const m = await loadModel(`${base}${n}.glb`, this.lux, baked ? await bake(n) : null);
      this.models.set(n, m);
      this.scene.add(m.root);
    };
    await Promise.all([one("store", true), one("ground", true), ...["lamp", "lamp2", "tree-round", "tree-birch", "tree-pine", "grass"].map((n) => one(n)), this.fountain(base)]);
    await this.traffic(base);
    const lamps: { at: Vector3; k: number }[] = [];
    for (const [n, m] of this.models) for (const [name, mark] of m.marks) if (/^(lamp|wall)/.test(name)) lamps.push({ at: mark.at, k: n.startsWith("lamp") ? 26 : name.startsWith("wall") ? 5 : 7 });
    this.lampAt = lamps.map((l) => l.at);
    lamps.sort((a, b) => b.k - a.k).slice(0, 6).forEach((l, i) => {
      REAL.uLampPos.value[i].set(l.at.x, l.at.y, l.at.z, l.k > 20 ? 17 : 8);
      REAL.uLampCol.value[i].set(0xffb062).multiplyScalar(l.k * 0.55);
    });
    this.cones = new Cones(lamps.filter((l) => l.k > 20).map((l) => l.at));
    this.scene.add(this.cones.mesh);
    this.glows.set(this.lampAt.map((p) => ({ p, size: 2.6 })));
    this.moving = [this.car?.root, this.plane?.root, ...this.rejected.map((p) => p.root), this.folk?.root, this.old?.mesh].filter((m) => !!m) as Object3D[];
    this.scene.traverse((o) => {
      let up: Object3D | null = o;
      while (up && !this.moving.includes(up)) up = up.parent;
      if (!up && o.castShadow && o !== this.lux.key) this.lux.casters.push(o);
    });
    this.lit = "";
    this.stale = 3;
    if (this.hourNow) this.hour(this.hourNow);
  }

  private water: Water | null = null;
  private cones: Cones | null = null;
  private async fountain(base: string) {
    const m = await loadModel(`${base}fountain.glb`, { material: (s, b) => this.lux.material(s, b, { pool: true }) });
    this.models.set("fountain", m);
    m.root.position.copy(PLACE.fountain);
    this.scene.add(m.root);
    const [w0] = [0, 1, 2].map((i) => m.marks.get(`water${i}`)!);
    const y = w0.at.y + PLACE.fountain.y;
    const r = Number(w0.extra.r);
    this.water = new Water(new CircleGeometry(r, 64).rotateX(-Math.PI / 2), y, { body: [0.1, 0.5, 0.55], calm: 0.09, deep: 0.8 });
    this.water.mesh.position.set(PLACE.fountain.x, y, PLACE.fountain.z);
    this.water.uniforms.uDrop.value.set(PLACE.fountain.x, PLACE.fountain.z, 0.02, r);
    LUX.uPool.value[0].set(PLACE.fountain.x, PLACE.fountain.z, r + 0.04, 0);
    LUX.uPoolY.value.x = y;
    this.scene.add(this.water.mesh);
  }

  car: Car | null = null;
  plane: Plane | null = null;
  /** How far the people being compared have walked from their places. */
  walked = 0;
  /** What the camera follows, and so where the shadows are drawn finely. */
  focus = 0;
  folk: Folk | null = null;
  private rejected: Person[] = [];
  private old: People | null = null;
  private async traffic(base: string) {
    const moves = { material: (s: "solid" | "coat" | "glass" | "leaf", b: null | Baked) => this.lux.material(s, b, { moves: true }) };
    const car = (this.car = new Car(await loadModel(`${base}car.glb`, moves)));
    const drive = new Drive(-90, 90, PLACE.car.x);
    this.scene.add(car.root);
    // (It starts parked at the door, which is where a still picture finds it.)
    let start = 0;
    while (drive.now(start).x < PLACE.car.x - 0.07) start += 0.05;
    this.movers.push({
      tick: (t, dt) => {
        const n = drive.now(start + 0.5 + t);
        car.root.position.set(n.x, PLACE.car.y, PLACE.car.z + n.z);
        car.root.rotation.y = n.heading;
        car.move(n.v, n.bend, dt);
        return dt > 0;
      },
    });
    // Three pairs, side by side: phase 28's, the ones that were turned down, and the new.
    const P = PLACE.people;
    const old = (this.old = new People(2));
    old.set([0, 1].map((i) => ({ at: [P[i].x, 0, P[i].z], speed: 0 })) as Parameters<People["set"]>[0]);
    this.scene.add(old.mesh, old.shade);
    const info = (await fetch(`${base}people.json`).then((r) => r.json())) as PeopleInfo;
    this.rejected = await Promise.all(["satchel", "plaid"].map(async (n, i) => new Person(await loadModel(`${base}person-${n}.glb`, moves), info, i + 1)));
    this.rejected.forEach((p) => this.scene.add(p.root));
    const who = (await fetch(`${base}folk.json`).then((r) => r.json())) as FolkInfo;
    const sizes = await Promise.all([0, 1, 2].map((q) => loadModel(`${base}folk${q}.glb`, moves)));
    const folk = (this.folk = new Folk(sizes, who, this.lux, 64));
    this.scene.add(folk.root);
    const loop = (x0: number, x1: number, z0: number, z1: number): [number, number, number][] => [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]];
    const n = who.looks.length;
    const crowd: Goer[] = Array.from({ length: 14 }, (_, i) => ({ path: i % 2 ? loop(-3.4, 31, 4.6 + (i % 3) * 0.35, 6.9 - (i % 4) * 0.2) : loop(-2.6, 30, 3.7 + (i % 3) * 0.3, 6.1).reverse(), start: ((i * 0.618) % 1), speed: 1.45 + 0.4 * ((i * 0.37) % 1), look: (i * 5 + 2) % n }));
    folk.set([
      { at: P[4].toArray(), look: 0 },
      { at: P[5].toArray(), look: 1 },
      ...crowd,
      { at: [-9.8, 0, 4.4], face: 0.5, look: 3, wave: true },
      { at: [-8.3, 0, 4.0], face: 0.1, look: 5, cheer: 1, jump: 1 },
      { at: [-6.9, 0, 4.5], face: -0.4, look: 13 },
      { at: [-11.2, 0, 4.0], face: 0.8, look: 9 },
    ]);
    this.movers.push({
      tick: (t, dt) => {
        const s = stroll(t, 1.62, 7.2);
        this.walked = s.d;
        for (const m of [old.mesh, old.shade]) m.position.x = s.d;
        old.tick(Math.floor(t * 12) / 12, true);
        this.rejected.forEach((p, i) => {
          p.root.position.set(P[2 + i].x + s.d, 0, P[2 + i].z);
          p.root.rotation.y = s.face;
          p.move(t, s.gone, s.v, dt);
        });
        for (const i of [0, 1]) folk.walk(i, P[4 + i].x + s.d, P[4 + i].z, s.face, s.gone, s.v);
        folk.tick(t, dt, this.camera, false, this.h / 0.536);
        return true;
      },
    });
    const plane = (this.plane = new Plane(await loadModel(`${base}plane.glb`, moves)));
    plane.root.position.copy(PLACE.plane);
    plane.root.rotation.y = -0.5;
    this.scene.add(plane.root);
    this.movers.push({
      tick: (t, dt) => {
        // It is started up now and then, so its propeller can be seen turning.
        plane.throttle = t % 16 > 3 && t % 16 < 9 ? 1 : 0;
        return plane.tick(t, dt) || dt > 0;
      },
    });
  }

  /** Where the names of the three pairs belong on the screen, 0 to 1. */
  names(): { x: number; y: number; on: boolean }[] {
    const P = PLACE.people;
    return [0, 2, 4].map((i) => {
      const v = new Vector3((P[i].x + P[i + 1].x) / 2 + this.walked, 3.35, P[i].z).project(this.camera);
      return { x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, on: v.z < 1 && Math.abs(v.x) < 1 };
    });
  }

  hour(h: HourLight) {
    this.hourNow = h;
    this.clouds(h);
    this.exposure = h.exposure;
    const key = this.sky.key;
    key.color.copy(h.colour);
    key.intensity = Math.PI; // (phase 28's people, standing here to be compared, read three's own numbers)
    LUX.uSunCol.value.copy(h.colour);
    // (The patch of fine shadows follows in steps, so what stands still is not drawn again each time.)
    this.lux.aim(h.key, new Vector3(4 + Math.round(this.focus / 9) * 9, 5, 2), 27, 16);
    const now = `${h.key.toArray().map((v) => v.toFixed(5))} ${h.lamps} ${Math.round(this.focus / 9)}`;
    LUX.uSkyK.value = h.sky;
    REAL.uLampOn.value = h.lamps;
    LIGHT.uAmb.value *= 1 - 0.25 * h.daylight.p;
    REAL.uHaze.value.copy(LIGHT.uHor.value).lerp(LIGHT.uMid.value, 0.12);
    LUX.uHazeSun.value.copy(REAL.uHaze.value).lerp(h.colour, 0.22);
    LUX.uHazeAt.value.set(70, 460, 0.92 - 0.4 * h.daylight.p, h.mist);
    LUX.uRim.value.copy(LIGHT.uMid.value).lerp(new Color(1, 1, 1), 0.25).multiplyScalar(0.42 - 0.2 * h.daylight.p);
    REAL.uShadeTint.value.setRGB(1.14, 1.0, 0.86).lerp(new Color(1, 1, 1), h.daylight.p);
    REAL.uBounce.value.copy(h.bounce);
    this.post?.beam.copy(h.colour).multiplyScalar(h.beams);
    this.cones?.set(h.lamps * (0.35 + 0.65 * h.beamsLamp));
    if (now !== this.lit) {
      this.lit = now;
      this.lux.stillOld = true;
      if (!this.stale) this.stale = 1;
    }
  }

  tick(t: number, dt: number) {
    this.mats.tick(t);
    LUX.uTime.value = t;
    LUX.uMist.value.x = t * 0.004;
    let moved = false;
    for (const m of this.movers) moved = m.tick(t, dt) || moved;
    this.moved ||= moved;
    return moved;
  }
  private moved = false;
  private lit = "";
  /** How large the mirrored picture is, beside the real one. */
  mirror = 0.5;

  draw() {
    this.lux.shadows(this.scene, this.moving, this.moved);
    this.moved = false;
    LIGHT.uExp.value = this.exposure;
    if (this.stale > 0) {
      // Reflections see the scene; each pass adds one more bounce of it.
      this.stale--;
      this.lux.reflect(this.scene, new Vector3(1, 2.2, 8.5), [this.glows.points, ...(this.cones ? [this.cones.mesh] : [])]);
    }
    const w = this.water;
    if (w) {
      const c = this.camera.position;
      const close = Math.hypot(c.x - PLACE.fountain.x, c.z - PLACE.fountain.z) < 40;
      w.mesh.visible = true;
      LIGHT.uPost.value = 1;
      w.reflect(this.renderer, this.scene, this.camera, this.canvas.width, this.canvas.height, close && TECH.mirror ? this.mirror : 0, [this.glows.points]);
    }
    super.draw();
  }
  private moving: Object3D[] = [];

  dispose() {
    this.lux.dispose();
    this.water?.dispose();
    this.folk?.dispose();
    this.cones?.dispose();
    super.dispose();
  }
}

export { TECH, lightAt };
