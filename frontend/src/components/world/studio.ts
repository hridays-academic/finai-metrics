// Phase 30: the studio. The new models in their new light on one side, phase
// 28's on the other, turned and zoomed together. Previews only (#/studio).
import { ACESFilmicToneMapping, BasicShadowMap, Color, Group, Mesh, NoToneMapping, PCFSoftShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D } from "three";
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
import { REAL, RealLight, loadBaked, loadModel, loadSheet, type Model } from "./real";
import { Glows, Sky, farLand } from "./sky";

void ACESFilmicToneMapping;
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
  { id: "people", name: "Two people", at: [-6.6, 1.55, 6.0], az: 14, el: 6, dist: 7, near: 1.4 },
  { id: "trees", name: "Three trees", at: [15.4, 4, 1.4], az: 30, el: 6, dist: 21, near: 2.5 },
  { id: "pine", name: "The fir", at: [-15.6, 4.2, -2.6], az: -18, el: 6, dist: 15, near: 2.5 },
  { id: "lamp", name: "The lamp", at: [-12.4, 7.2, 5.9], az: 20, el: 2, dist: 5.5, near: 1.2 },
  { id: "ground", name: "The ground", at: [12.6, 0.2, 5.6], az: 26, el: 26, dist: 9, near: 2 },
];

export const PLACE = { car: new Vector3(2, -0.22, 10.2), plane: new Vector3(24.5, 0.03, -0.6), people: [new Vector3(-7.3, 0, 6.0), new Vector3(-5.9, 0, 6.05)] };

abstract class Side {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.12, 2400);
  protected post: Post | null = null;
  protected sky!: Sky;
  protected mats!: Materials;
  protected glows = new Glows();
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
    else this.post = new Post(pw, ph, 4, true, corners);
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
      { at: [PLACE.people[0].x, 0, PLACE.people[0].z], speed: 0 },
      { at: [PLACE.people[1].x, 0, PLACE.people[1].z], speed: 0 },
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
  /** Phase 28's car and people go where the new ones go, so they can be compared on the way. */
  match(n: NewSide) {
    const a = n.car?.root;
    if (a) {
      this.car.position.copy(a.position);
      this.car.rotation.y = a.rotation.y;
    }
    this.people.mesh.position.x = this.people.shade.position.x = n.walked;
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

export class NewSide extends Side {
  light!: RealLight;
  models = new Map<string, Model>();
  movers: Mover[] = [];
  private lampAt: Vector3[] = [];
  private stale = 3;
  private hourNow: HourLight | null = null;
  ready: Promise<void>;

  constructor(canvas: HTMLCanvasElement, base = "/models/") {
    super(canvas);
    this.renderer.shadowMap.type = BasicShadowMap; // (the reading of it is our own, real.ts)
    this.mats = new Materials("fine");
    MATS.current = this.mats;
    this.sky = new Sky(this.mats);
    this.scene.add(this.sky.root, this.glows.points);
    this.light = new RealLight(this.renderer, this.sky.key, 4096);
    const k = loose(() => new Kit(2));
    farLand(k);
    this.scene.add(k.finish({ town: true, shadow: false }).group);
    this.ready = this.load(base);
  }

  private async load(base: string) {
    const [, info] = await Promise.all([loadSheet(`${base}sheet.png`), fetch(`${base}studio.json`).then((r) => r.json() as Promise<{ max: Record<string, number> }>)]);
    const bake = (n: string) => loadBaked(`${base}${n}`, info.max[n] ?? 1);
    const one = async (n: string, baked = false) => {
      const m = await loadModel(`${base}${n}.glb`, this.light, baked ? await bake(n) : null);
      this.models.set(n, m);
      this.scene.add(m.root);
    };
    await Promise.all([one("store", true), one("ground", true), ...["lamp", "lamp2", "tree-round", "tree-birch", "tree-pine", "grass"].map((n) => one(n))]);
    await this.traffic(base);
    const lamps: { at: Vector3; k: number }[] = [];
    for (const [n, m] of this.models) for (const [name, mark] of m.marks) if (/^(lamp|wall)/.test(name)) lamps.push({ at: mark.at, k: n.startsWith("lamp") ? 26 : name.startsWith("wall") ? 5 : 7 });
    this.lampAt = lamps.map((l) => l.at);
    lamps.sort((a, b) => b.k - a.k).slice(0, 6).forEach((l, i) => {
      REAL.uLampPos.value[i].set(l.at.x, l.at.y, l.at.z, l.k > 20 ? 17 : 8);
      REAL.uLampCol.value[i].set(0xffb062).multiplyScalar(l.k * 0.55);
    });
    this.glows.set(this.lampAt.map((p) => ({ p, size: 2.6 })));
    this.moving = [this.car, this.plane, ...this.people].filter((m) => !!m).map((m) => m!.root);
    this.scene.traverse((o) => {
      let up: Object3D | null = o;
      while (up && !this.moving.includes(up)) up = up.parent;
      if (!up && o.castShadow && o !== this.light.key) this.light.casters.push(o);
    });
    this.lit = "";
    this.stale = 3;
    if (this.hourNow) this.hour(this.hourNow);
  }

  car: Car | null = null;
  plane: Plane | null = null;
  /** How far the first person has walked from their place. */
  walked = 0;
  /** What the camera follows, and so where the shadows are drawn finely. */
  focus = 0;
  people: Person[] = [];
  private async traffic(base: string) {
    const car = (this.car = new Car(await loadModel(`${base}car.glb`, this.light)));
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
    const info = (await fetch(`${base}people.json`).then((r) => r.json())) as PeopleInfo;
    await Promise.all(
      PLACE.people.map(async (at, i) => {
        const p = new Person(await loadModel(`${base}person-${["satchel", "plaid"][i]}.glb`, this.light), info, i + 1);
        p.root.position.copy(at);
        p.root.rotation.y = i ? -0.35 : 0.3;
        this.scene.add(p.root);
        this.people.push(p);
        const speed = [1.72, 1.6][i];
        this.movers.push({
          tick: (t, dt) => {
            // A few steps on the spot's own stretch of pavement, a pause, and back.
            const T = 26;
            const u = (t + i * 0.8) % T;
            const go = (a: number, b: number) => {
              const k = Math.min(1, Math.max(0, (u - a) / (b - a)));
              const e = 0.09; // gently away, gently to a stop
              return k < e ? (k * k) / (2 * e * (1 - e)) : k > 1 - e ? 1 - (1 - k) ** 2 / (2 * e * (1 - e)) : (k - e / 2) / (1 - e);
            };
            const len = 7 * speed;
            const out = go(4, 11.7);
            const back = go(16, 23.7);
            const d = (out - back) * len;
            const v = (u > 4.3 && u < 11.4) || (u > 16.3 && u < 23.4) ? speed : 0;
            const face = (a: number, b: number, k: number) => a + (b - a) * (k * k * (3 - 2 * k));
            const c = (a: number, b: number) => Math.min(1, Math.max(0, (u - a) / (b - a)));
            const rest = i ? -0.35 : 0.3;
            const right = Math.PI / 2;
            let r = rest;
            if (u > 3.4) r = face(rest, right, c(3.4, 4.3));
            if (u > 11.7) r = face(right, rest + 0.2, c(11.7, 12.8));
            if (u > 15.2) r = face(rest + 0.2, -right, c(15.2, 16.2));
            if (u > 23.7) r = face(-right, rest, c(23.7, 24.8));
            if (!i) this.walked = d;
            p.root.position.set(at.x + d, at.y, at.z + (i ? 0.15 : 0));
            p.root.rotation.y = r;
            p.move(t, (out + back) * len, v, dt);
            return true;
          },
        });
      })
    );
    const plane = (this.plane = new Plane(await loadModel(`${base}plane.glb`, this.light)));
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

  hour(h: HourLight) {
    this.hourNow = h;
    this.clouds(h);
    this.exposure = h.exposure;
    const key = this.sky.key;
    key.color.copy(h.colour);
    key.intensity = 1;
    // (The patch of fine shadows follows in steps, so what stands still is not drawn again each time.)
    this.light.aim(h.key, new Vector3(4 + Math.round(this.focus / 9) * 9, 5, 2), 27, 16);
    const now = `${h.key.toArray().map((v) => v.toFixed(5))} ${h.lamps} ${Math.round(this.focus / 9)}`;
    this.scene.environmentIntensity = h.sky;
    REAL.uLampOn.value = h.lamps;
    LIGHT.uAmb.value *= 1 - 0.25 * h.daylight.p;
    REAL.uHaze.value.copy(LIGHT.uHor.value).lerp(LIGHT.uMid.value, 0.12);
    REAL.uHazeAt.value.set(70, 460, 0.92 - 0.4 * h.daylight.p);
    REAL.uShadeTint.value.setRGB(1.06, 1.0, 0.93).lerp(new Color(1, 1, 1), h.daylight.p);
    REAL.uBounce.value.copy(h.bounce);
    if (now !== this.lit) {
      this.lit = now;
      this.light.stillOld = true;
      if (!this.stale) this.stale = 1;
    }
  }

  tick(t: number, dt: number) {
    this.mats.tick(t);
    let moved = false;
    for (const m of this.movers) moved = m.tick(t, dt) || moved;
    this.moved ||= moved;
    return moved;
  }
  private moved = false;
  private lit = "";

  draw() {
    if (this.stale > 0) {
      // Reflections see the scene; each pass adds one more bounce of it.
      this.stale--;
      this.renderer.shadowMap.needsUpdate = true;
      this.light.reflect(this.scene, new Vector3(1, 2.2, 8.5), [this.glows.points]);
    }
    this.light.key.color.copy(this.hourNow?.colour ?? new Color(1, 1, 1));
    this.light.render(this.moving, this.moved, () => super.draw());
    this.moved = false;
  }
  private moving: Object3D[] = [];

  dispose() {
    this.light.dispose();
    super.dispose();
  }
}

export { lightAt };
