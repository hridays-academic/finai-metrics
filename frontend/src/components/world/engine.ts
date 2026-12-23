// Skyline's one 3D world (phase 25; rebuilt in phase 27). Loaded only with
// the game and Home's scene (a dynamic import).
//
// - The canvas covers the page behind the panels; the camera frames the
//   building inside the page's stage box (a view offset), so the building
//   moves with the page while sky and ground stay one picture.
// - Drawn at the screen's own sharpness (up to 2x) with smooth edges. Three
//   qualities (lib/graphics.ts): High, Medium (1x, simpler shadows) and Low
//   (fewer pixels, no shadows). Auto starts from what the machine is and
//   follows its measured speed; it never changes during an effect.
// - Everything you can tap reacts with one small, physical animation. These
//   are decoration only: no points, counts or prizes, and taps never take
//   the keyboard focus (pointerdown is cancelled outside the panels).
// - Reduced motion: no drift, no effects; a result shows its end at once.
import { AdditiveBlending, BasicShadowMap, Box3, CanvasTexture, Group, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Raycaster, RingGeometry, Scene, SRGBColorSpace, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer, type InstancedMesh, type Material, type Object3D } from "three";
import { getDaylight, onDaylight, type Daylight } from "../../lib/daylight";
import { getGraphics, onGraphics, tellQuality, type Quality } from "../../lib/graphics";
import { SKY_SOUND } from "../../lib/skySound";
import { LEVEL_MAX, LEVEL_MOVE } from "../../lib/skyline";
import { MATS, S, piece, scrap, type Tap } from "./kit";
import { LIGHT, Materials, WARM_LIGHTS } from "./materials";
import { FIT, Mesher, loose } from "./mesher";
import { Post } from "./post";
import { Glows, Sky } from "./sky";
import { COINS_FOR_TIER, CoinPile } from "./coins";
import { BUILDING_LOW, buildingFor, makeBuilding, type Built } from "./buildings";
import { makeFeature, type Feature } from "./features";
import { People, type P3, type Walker } from "./props";
import { Show } from "./show";
import { Town } from "./town";

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => 1 - (1 - clamp01(t)) ** 3;
const smooth = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const bounce = (t: number) => Math.sin(Math.PI * clamp01(t)) * (1 - clamp01(t)) * 2.2;
const DEG = Math.PI / 180;

export interface WorldOptions {
  reduced: boolean;
  onSlow?: () => void;
  /** The page's stage box: the building is framed inside it. */
  frame: () => DOMRect | null;
  /** Home: just the world, nothing to tap. */
  quiet?: boolean;
}

export interface WorldState {
  level: number;
  features: (number | null)[];
  tiers: number[];
}

interface Anim {
  start: number;
  ms: number;
  step: (t: number) => void;
  done: () => void;
}

export function webglAvailable(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

function softwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

/** A first guess, before anything is measured. */
function guess(gl: WebGLRenderingContext | WebGL2RenderingContext): Quality {
  if (softwareGl(gl)) return "low";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  if ((nav.deviceMemory ?? 8) <= 4 || (nav.hardwareConcurrency ?? 8) <= 4) return "medium";
  return small && (nav.hardwareConcurrency ?? 8) < 6 ? "medium" : "high";
}

/** Each building's radius, height and the camera's angle (degrees), so Low knows its distance before building. */
const SIZES: readonly (readonly [number, number, number])[] = [[11, 7.8, 8], [12, 11, 8], [14, 15.4, 7.5], [17, 21.1, 7], [21, 22.6, 9], [22, 54.4, 5.5], [38, 32, 12], [36, 97, 5], [44, 97, 8]];

/** How many poses a second everything that moves by itself takes. At rest, that is also how often the world is drawn. */
const POSES = 12;

export class WorldEngine {
  canvas: HTMLCanvasElement;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(34, 1, 1.5, 2400);
  private mats: Materials;
  private sky: Sky;
  private glows = new Glows();
  private post: Post | null = null;
  private quality: Quality = "high";
  private auto = true;
  private density = 1; // canvas pixels per CSS pixel
  private cut = 1; // how much of the density is left after slow frames

  private town: Town | null = null;
  private townType = -1;
  private stage = new Group();
  private built: Built | null = null;
  private trim: Group | null = null;
  private featureRoot = new Group();
  private made: { q: number; f: Feature; tier: number; dist: number }[] = [];
  private people: People;
  private coins: CoinPile;
  private show_: Show;
  private streetRoot = new Group();
  private starRow = new Group();
  private stars = 0;
  private cracks = 0;
  private wave: Mesh;
  private ball: Mesh;
  private ballV = new Vector2();

  private level = 0;
  private features: (number | null)[] = [null, null, null, null, null];
  private cloth: Group | null = null;
  private plate: Mesh | null = null;
  private revealed: string | null = null;

  private anims: Anim[] = [];
  private hurry = false; // a tap skipped the rest of this result
  private raf = 0;
  private lastDraw = 0;
  private lastTick = 0;
  private pose = -1;
  private clock = 0; // the world's own time: it can stop
  private timeScale = 1;
  private shadowDirty = true;
  private reduced: boolean;
  private opts: WorldOptions;
  private night = 0;
  private disposed = false;
  private offs: (() => void)[] = [];

  // The camera.
  private yaw = 0;
  private tilt = new Vector2();
  private dist = 60;
  private view = { pull: 1, rise: 0, turn: 0, pan: 0, lift: 0 };
  private focus = new Vector3();
  private focusK = 0;
  private shake = 0;
  private skyUp = 14;
  private hf = 1;

  private ray = new Raycaster();
  private drag: { x: number; y: number; yaw: number; moved: boolean } | null = null;
  private frames: number[] = [];
  private slowRuns = 0;
  private wantLower = false;
  private wantHigher = false;
  private good = 0;
  private inEffect = 0;
  private builtAt = 0;

  constructor(host: HTMLElement, opts: WorldOptions) {
    this.opts = opts;
    this.reduced = opts.reduced;
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;
    this.canvas = this.renderer.domElement;
    this.canvas.className = "world-canvas";
    host.appendChild(this.canvas);
    const gl = this.renderer.getContext();
    const pref = getGraphics();
    this.auto = pref === "auto";
    this.quality = pref === "auto" ? guess(gl) : pref;
    const low = this.quality === "low";
    this.lowMade = low;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.shadowMap.type = this.quality === "high" ? PCFSoftShadowMap : BasicShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    this.mats = new Materials(this.detail());
    MATS.current = this.mats;
    FIT.on = false; // clouds are few and their round edges are what makes them clouds
    this.sky = new Sky(this.mats);
    this.aimLow(0);
    this.people = new People(low ? 90 : 190);
    this.coins = new CoinPile(low);
    this.show_ = new Show(low);
    this.scene.add(this.sky.root, this.stage, this.coins.root, this.starRow, this.featureRoot, this.streetRoot, this.people.mesh, this.people.shade, this.show_.root, this.glows.points);

    this.wave = new Mesh(new RingGeometry(0.9, 1, 72).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    this.wave.position.y = 0.35;
    this.wave.visible = false;
    this.ball = new Mesh(new Mesher().use({ c: 0xe9504a, r: 0.35 }).ball(0, 0, 0, 0.62, 0.62, 0.62, 22, 14).build(), this.mats.hero);
    this.ball.visible = !opts.quiet;
    this.ball.castShadow = true;
    this.scene.add(this.wave, this.ball);

    this.applyQuality();
    this.offs.push(onDaylight((d) => this.applyDaylight(d)));
    this.offs.push(
      onGraphics((v) => {
        this.auto = v === "auto";
        this.cut = 1;
        this.slowRuns = 0;
        this.setQuality(v === "auto" ? guess(this.renderer.getContext()) : v);
      })
    );
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      window.addEventListener(k, f, o);
      this.offs.push(() => window.removeEventListener(k, f, o));
    };
    on("resize", () => this.resize());
    on("scroll", () => this.kick(), { capture: true, passive: true });
    if (!opts.quiet) {
      on("pointerdown", this.onDown, { capture: true });
      on("pointermove", this.onMove, { passive: true });
      on("pointerup", this.onUp);
    }
    document.addEventListener("visibilitychange", this.onVisible);
    this.offs.push(() => document.removeEventListener("visibilitychange", this.onVisible));
    this.world({ level: 0, features: [], tiers: [] });
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------- Quality ----------

  private detail() {
    return this.quality === "high" ? "fine" : this.quality === "medium" ? "plain" : "low";
  }

  get qualityNow(): Quality {
    return this.quality;
  }

  setQuality(q: Quality) {
    if (q === this.quality && this.post) return;
    this.quality = q;
    this.applyQuality();
  }

  /** Low's models are simpler: crossing into or out of Low builds everything again, once nothing is playing. */
  private lowMade = false;
  private remake() {
    this.lowMade = this.quality === "low";
    this.aimLow(this.builtType);
    this.scene.remove(this.people.mesh, this.people.shade);
    this.people.dispose();
    this.people = new People(this.lowMade ? 90 : 190);
    this.scene.add(this.people.mesh, this.people.shade);
    this.coins.reshape(this.lowMade);
    this.townType = -1;
    this.fresh = true;
    this.job = null;
    for (const [type, s] of this.stock) this.unstock(type, s);
    for (const m of this.made) m.dist = 0;
    this.place(this.level);
  }

  /** Tells the shape builder how big things will be on screen beside a building of this type. */
  private aimLow(type: number) {
    FIT.on = true;
    FIT.coarse = this.quality === "low";
    FIT.eye = null;
    const [radius, high, pitch] = SIZES[type];
    const h = this.vh;
    const portrait = h > this.vw;
    const tan = Math.tan(((portrait ? 40 : 32) * DEG) / 2);
    const r = this.opts.frame();
    const box = r && r.width > 40 && r.height > 40 ? r : { width: this.vw, height: h * 0.62 };
    FIT.far = this.fit(radius, high, box, tan, h);
    // (On good machines, with something in hand for when the camera comes closer.)
    const density = FIT.coarse ? (this.vw < 700 ? 0.8 : 0.5) : 2;
    FIT.k = (h * density) / 2 / tan;
    const az = (portrait ? 24 : 28) * DEG * (radius > 30 ? 0.62 : 1);
    const beta = (pitch + (portrait ? 1.5 : 0)) * DEG;
    FIT.eye = new Vector3(Math.sin(az) * Math.cos(beta) * FIT.far, high * 0.46 + Math.sin(beta) * FIT.far, Math.cos(az) * Math.cos(beta) * FIT.far);
  }

  private applyQuality() {
    const q = this.quality;
    this.mats.setDetail(this.detail());
    this.renderer.shadowMap.enabled = q !== "low";
    this.renderer.shadowMap.type = q === "high" ? PCFSoftShadowMap : BasicShadowMap;
    const k = this.sky.key;
    k.castShadow = q !== "low";
    const size = q === "high" ? 2048 : 1024;
    if (k.shadow.mapSize.x !== size) {
      k.shadow.map?.dispose();
      k.shadow.map = null;
      k.shadow.mapSize.set(size, size);
    }
    k.shadow.radius = q === "high" ? 2.2 : 1;
    this.scene.traverse((o) => {
      if (o.userData.studs) o.visible = q !== "low";
    });
    this.coins.thin = q === "low";
    this.post?.dispose();
    this.post = null;
    LIGHT.uPost.value = q === "low" ? 0 : 1;
    tellQuality(q);
    this.resize();
    if (this.built) this.lights();
  }

  /** A little slower than it should be: fewer pixels first, then a simpler picture. Never during an effect. */
  private lower() {
    this.wantLower = false;
    if (!this.auto) return;
    if (this.quality === "high") {
      // From 1.5 pixels to 1 in five small steps nobody sees. Shade, glow and patterns stay.
      if (this.cut > 0.67) this.cut = Math.max(0.667, this.cut - 0.07);
      else if (++this.slowRuns > 5) {
        this.cut = 1;
        this.slowRuns = 0;
        this.setQuality("medium");
        return;
      } else return;
    } else if (this.quality === "medium") {
      if (this.cut > 0.8) this.cut = 0.8;
      else {
        this.cut = 1;
        this.setQuality("low");
        return;
      }
    } else if (this.cut > 0.6) this.cut *= 0.85;
    else {
      this.slowRuns++;
      if (this.slowRuns > 6) this.opts.onSlow?.();
      return;
    }
    this.resize();
  }

  private watch(now: number) {
    this.frames.push(now);
    if (this.frames.length < 40) return;
    const gaps = this.frames.slice(1).map((t, i) => t - this.frames[i]).sort((a, b) => a - b);
    this.frames = [];
    // The first seconds include loading; judge after that.
    if (now - this.builtAt < 2500) return;
    const slow = gaps[Math.floor(gaps.length * 0.6)];
    if (slow > (this.quality === "low" ? 42 : 20)) {
      this.wantLower = true;
      this.good = 0;
    } else if (slow < 17.5 && this.cut < 1 && this.quality === "high" && ++this.good >= 12) {
      // Quick again for a good while: one step sharper.
      this.good = 0;
      this.wantHigher = true;
    }
  }

  // ---------- Size and framing ----------

  /** While the share picture is taken, the world is drawn for its size instead of the window's. */
  private photo: { w: number; h: number; density: number; box: DOMRect } | null = null;
  private get vw() {
    return this.photo?.w ?? window.innerWidth;
  }
  private get vh() {
    return this.photo?.h ?? window.innerHeight;
  }

  resize() {
    const w = this.vw;
    const h = this.vh;
    const dpr = window.devicePixelRatio || 1;
    const full = this.quality === "high" ? Math.min(dpr, 1.5) : this.quality === "medium" ? 1 : w < 700 ? 0.8 : 0.5;
    this.density = this.photo?.density ?? full * this.cut;
    const pw = Math.ceil(w * this.density);
    const ph = Math.ceil(h * this.density);
    this.renderer.setSize(pw, ph, false);
    if (this.quality !== "low") {
      if (this.post) this.post.size(pw, ph);
      else this.post = new Post(pw, ph, 4, this.quality === "high");
    }
    this.camera.fov = h > w ? 40 : 32;
    this.camera.aspect = w / h;
    this.placeCamera();
    this.applyDaylight(getDaylight());
    this.glows.fit(ph, this.camera.fov, this.quality === "high" ? 0.32 : 0.7);
  }

  private framing() {
    const w = this.vw;
    const h = this.vh;
    const r = this.photo?.box ?? this.opts.frame();
    const want = r && r.width > 40 && r.height > 40 ? r : new DOMRect(0, h * 0.12, w, h * 0.62);
    // When the box moves (a panel steps aside, the keyboard opens), the view follows smoothly.
    const box = this.eased(want);
    const b = this.built;
    const tan = Math.tan((this.camera.fov * DEG) / 2);
    const radius = b?.radius ?? 12;
    const high = b?.height ?? 10;
    this.dist = this.fit(radius, high, box, tan, h);
    return { cx: box.left + box.width / 2, cy: box.top + box.height / 2, w, h };
  }

  /** Fit the width and the height, whichever needs more room. */
  private fit(radius: number, high: number, box: { width: number; height: number }, tan: number, h: number) {
    const dW = (radius * 2 * h) / (2 * tan * box.width * 0.9);
    const dH = ((high * 1.06 + radius * 0.22) * h) / (2 * tan * box.height * 0.94);
    return Math.max(dW, dH, 22);
  }

  private boxAt: { left: number; top: number; width: number; height: number } | null = null;
  private boxSize = "";
  private boxDt = 0;
  private boxMoving = false;
  private eased(want: DOMRect) {
    const size = `${this.vw}x${this.vh}`;
    const k = this.boxAt && size === this.boxSize && !this.reduced ? 1 - Math.exp(-this.boxDt * 5) : 1;
    const at = this.boxAt ?? { left: want.left, top: want.top, width: want.width, height: want.height };
    let far = 0;
    for (const key of ["left", "top", "width", "height"] as const) {
      const d = want[key] - at[key];
      // Scrolling moves the building with the page, at once.
      at[key] += (key === "top" && Math.abs(d) < 3) || Math.abs(d) < 0.5 ? d : d * k;
      far = Math.max(far, Math.abs(want[key] - at[key]));
    }
    this.boxAt = at;
    this.boxSize = size;
    this.boxDt = 0;
    this.boxMoving = far > 0.5;
    return at;
  }

  /** Out of view: nothing is drawn. */
  sleep(on: boolean) {
    this.asleep = on;
    cancelAnimationFrame(this.raf);
    if (!on && !document.hidden && !this.disposed) {
      this.lastTick = 0;
      this.frames = [];
      this.raf = requestAnimationFrame(this.frame);
    }
  }
  private asleep = false;

  private baseAz() {
    return ((this.vh > this.vw ? 24 : 28) * DEG) * (this.built && this.built.radius > 30 ? 0.62 : 1);
  }

  private placeCamera() {
    const { cx, cy, w, h } = this.framing();
    const portrait = h > w;
    const b = this.built;
    const v = this.view;
    const beta = ((b?.pitch ?? 8) + (portrait ? 1.5 : 0)) * DEG + this.tilt.y + v.rise;
    const az = this.baseAz() + this.yaw + this.tilt.x + v.turn;
    const d = this.dist * v.pull;
    const high = b?.height ?? 10;
    const tx0 = v.pan;
    const ty0 = high * 0.46 - (b?.radius ?? 10) * 0.05 + v.lift;
    const tx = tx0 + (this.focus.x - tx0) * this.focusK;
    const ty = ty0 + (this.focus.y - ty0) * this.focusK;
    const tz = this.focus.z * this.focusK;
    this.camera.position.set(tx + Math.sin(az) * Math.cos(beta) * d, Math.max(1.5, ty + Math.sin(beta) * d), tz + Math.cos(az) * Math.cos(beta) * d);
    this.camera.lookAt(tx, ty, tz);
    if (this.shake > 0) {
      const now = performance.now();
      const s = this.shake * this.dist * 0.012;
      this.camera.position.x += Math.sin(now * 0.09) * s;
      this.camera.position.y += Math.sin(now * 0.131) * s * 0.8;
    }
    this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
    // How many degrees of open sky sit above the horizon.
    const horizon = new Vector3(Math.sin(az) * -1500, this.camera.position.y, Math.cos(az) * -1500).project(this.camera);
    const hy = ((1 - horizon.y) / 2) * h;
    this.skyUp = Math.max(4, ((hy - h * (portrait ? 0.13 : 0.12)) / h) * this.camera.fov);
    this.hf = 2 * Math.atan(Math.tan((this.camera.fov * DEG) / 2) * this.camera.aspect);
    this.offset = { x: (cx / w) * -2 + 1, y: (cy / h) * 2 - 1 };
  }
  private offset = { x: 0, y: 0 };

  /** Where the building's top centre is on screen. */
  screenPoint(): { x: number; y: number } {
    const v = new Vector3(0, (this.built?.height ?? 10) * 0.7, 0).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.vw, y: ((1 - v.y) / 2) * this.vh };
  }

  // ---------- Daylight ----------

  private applyDaylight(d: Daylight) {
    this.sky.set(d, this.mats, this.baseAz(), this.skyUp, this.hf, this.dist);
    this.sky.fit(this.camera.fov, this.density, this.vh > this.vw);
    this.night = LIGHT.uNight.value;
    this.aimShadow();
    this.nightOnly();
    this.kick();
  }

  private aimShadow() {
    const key = this.sky.key;
    const r = Math.max(20, (this.built?.radius ?? 12) * 1.55);
    const c = key.shadow.camera;
    if (c.right !== r) {
      c.left = -r;
      c.right = r;
      c.top = r;
      c.bottom = -r;
      c.near = 1;
      c.far = r * 6;
      c.updateProjectionMatrix();
    }
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = r * 0.0022;
    const at = new Vector3(0, 0, (this.built ? (this.built.foot[1] + this.built.foot[3]) / 2 : 0) * 0.5);
    key.target.position.copy(at);
    key.position.copy(this.sky.keyDir).multiplyScalar(r * 3).add(at);
    this.shadowDirty = true;
  }

  /** Searchlights show only from dusk, fading in with the evening. */
  private nightOnly() {
    const k = clamp01((this.night - 0.25) / 0.35);
    this.featureRoot.traverse((o) => {
      const m = (o as Mesh).material as Material | undefined;
      if (m && !Array.isArray(m) && typeof m.userData.nightOnly === "number") {
        m.opacity = m.userData.nightOnly * k;
        o.visible = k > 0.01;
      }
    });
  }

  /** Lamps: soft glows on all of them, and real light from the few nearest the door. */
  private lights() {
    const b = this.built;
    if (!b) return;
    const own = b.lamps.map((l) => l.clone().applyMatrix4(b.group.matrixWorld));
    for (const { f } of this.made) for (const l of f.lamps ?? []) own.push(l.clone().applyMatrix4(f.group.matrixWorld));
    const all = [...own, ...(this.town?.lamps ?? [])];
    const size = b.radius > 24 ? 4.6 : 3.6;
    this.glows.set(all.map((p) => ({ p, size })));
    const near = own.slice().sort((p, q) => p.distanceTo(b.door) - q.distanceTo(b.door));
    this.warmFull = [];
    const put = (i: number, p: Vector3, reach: number, power: number, c = 0xffb45c) => {
      LIGHT.uWarmPos.value[i].set(p.x, p.y, p.z, reach);
      this.warmFull[i] = { c, power };
    };
    const s = Math.max(1, b.radius / 14);
    put(0, new Vector3(b.door.x, 3.4 * s, b.door.z + 2.4 * s), 14 * s, 0.75);
    for (let i = 1; i < WARM_LIGHTS - 1; i++) {
      const p = near[i - 1];
      if (p) put(i, p.clone().add(new Vector3(0, 0, 0.6)), 11 * Math.sqrt(s), 0.95);
      else put(i, new Vector3(0, -100, 0), 1, 0);
    }
    const pile = this.coins.root.position;
    put(WARM_LIGHTS - 1, new Vector3(pile.x, this.coins.height + 2.5, pile.z + 3), 9 + this.coins.size, this.coins.count ? 0.4 : 0, 0xffc860);
    this.warmNow();
  }
  private warmFull: { c: number; power: number }[] = [];
  private warmNow(k = 1) {
    const on = clamp01((this.night - 0.12) / 0.3) * k;
    this.warmFull.forEach((w, i) => LIGHT.uWarmCol.value[i].set(w.c).multiplyScalar(w.power * on * 1.5));
  }

  // ---------- Building the scene ----------

  /** The building for a level, with its cloth or name, and small extras for each level within a type. */
  private place(level: number) {
    const type = buildingFor(level);
    const old = this.built;
    this.aimLow(type);
    // The same building again only needs its trimmings; a new one was usually made ready beforehand.
    if (!old || type !== this.builtType || this.fresh) {
      if (old) {
        this.stage.remove(old.group);
        scrap(old.group);
      }
      const b = this.stock.get(type)?.b ?? makeBuilding(type);
      b.group.removeFromParent();
      b.group.visible = true;
      this.built = b;
      this.builtType = type;
      this.stage.add(b.group);
      this.cover(b);
      this.quieten(b.group);
    }
    this.fresh = false;
    this.addTrim(level - BUILDING_LOW[type]);
    this.setTown(type);
    this.stock.delete(type);
    this.placePile();
    this.refit();
    this.placeFeatures();
    this.mend();
    this.gather();
    this.placeCamera();
    this.applyDaylight(getDaylight());
    this.lights();
    this.builtAt = performance.now();
    this.foresee(level);
  }
  private builtType = 0;
  private fresh = false;

  // ---------- The next building, ahead of time ----------

  /** Buildings the next answer could lead to, made in small slices while nothing moves. */
  private stock = new Map<number, { b: Built; town?: Town }>();
  private job: Generator<void, void> | null = null;
  private foresee(level: number) {
    if (this.opts.quiet || this.reduced) return;
    const want = new Set(LEVEL_MOVE.filter((m) => m > 0).map((m) => buildingFor(Math.min(LEVEL_MAX, level + m))));
    want.delete(this.builtType);
    for (const [type, s] of this.stock) if (!want.has(type)) this.unstock(type, s);
    this.job = this.ahead([...want]);
  }
  private unstock(type: number, s: { b: Built; town?: Town }) {
    for (const g of [s.b.group, s.town?.root]) {
      g?.removeFromParent();
      if (g) scrap(g);
    }
    this.stock.delete(type);
  }
  private *ahead(types: number[]): Generator<void, void> {
    for (const type of types) {
      if (this.stock.get(type)?.town) continue;
      this.aimLow(type);
      const s: { b: Built; town?: Town } = this.stock.get(type) ?? { b: makeBuilding(type) };
      this.stock.set(type, s);
      yield;
      const g = Town.plan(this.townSize(type, s.b));
      for (;;) {
        this.aimLow(type);
        const r = g.next();
        if (r.done) {
          s.town = r.value;
          break;
        }
        yield;
      }
      this.quieten(s.town.root);
      // To the graphics card as well, one at a time.
      for (const o of [s.b.group, s.town.root]) {
        o.visible = false;
        this.scene.add(o);
        yield;
        this.cold = [...(this.cold ?? this.effects()), o];
      }
      yield;
    }
  }
  /** A few milliseconds of that, between two pictures. */
  private work() {
    const until = performance.now() + 4;
    do {
      const type = this.builtType;
      if (this.job?.next().done) this.job = null;
      this.aimLow(type);
    } while (this.job && performance.now() < until);
  }

  private townSize(type: number, b: Built) {
    const { foot, door, radius, height } = b;
    return { type, foot, door, radius, height, dist: Math.max(radius * 3.1, height * 2.5), lean: this.quality === "low" };
  }

  private quieten(g: Object3D) {
    if (this.quality !== "low") return;
    g.traverse((o) => {
      if (o.userData.studs) o.visible = false;
    });
  }

  private setTown(type: number) {
    if (this.townType === type || !this.built) return;
    this.townType = type;
    if (this.town) {
      this.scene.remove(this.town.root);
      scrap(this.town.root);
      this.town = null;
    }
    this.town = this.stock.get(type)?.town ?? Town.build(this.townSize(type, this.built));
    this.town.root.visible = true;
    this.quieten(this.town.root);
    this.scene.add(this.town.root);
    const f = this.built.foot;
    this.ball.position.set(Math.max(f[0], -20) + 1.5, 0.62, f[3] + 1.6);
    this.ballV.set(0, 0);
  }

  /** Within one type, more levels show more: flags, then bunting, then flower tubs by the door. */
  private addTrim(sub: number) {
    if (this.trim) {
      this.stage.remove(this.trim);
      scrap(this.trim);
      this.trim = null;
    }
    const b = this.built;
    if (!b || sub <= 0) return;
    const w = Math.min(9, Math.max(4.2, b.radius * 0.36));
    const z = b.door.z + 1.6;
    const h = Math.min(9, 5 + b.radius * 0.1);
    this.trim = piece((k) => {
      for (const s of [-1, 1]) {
        k.pole(b.door.x + s * w, 0, z, h, 0.09);
        for (let i = 0; i < 3; i++) k.m.use(i % 2 ? S.white : S.blue).push(b.door.x + s * w, h - 0.5 - i * 0.55, z, s > 0 ? Math.PI : 0).prism([[0.08, -0.5], [1.5 - i * 0.1, -0.25], [0.08, 0]], -0.03, 0.06).pop();
      }
      // Down both sides of the path, never across the front: the sign stays clear.
      if (sub > 1) {
        const n = 10;
        const run = Math.min(9, 5 + b.radius * 0.12);
        const low = h * 0.62;
        for (const s of [-1, 1]) {
          const p = (i: number): P3 => {
            const t = i / n;
            return [b.door.x + s * (w + t * 1.2), h - 0.3 + (low - h) * t - Math.sin(t * Math.PI) * 0.7, z + run * t];
          };
          k.pole(b.door.x + s * (w + 1.2), 0, z + run, low, 0.08);
          for (let i = 0; i < n; i++) {
            k.rod(p(i), p(i + 1), 0.03, S.dark, 4);
            const q = p(i);
            if (i) k.m.use({ c: [0xffc93c, 0x2468e0, 0xe8432e, 0xffffff][i % 4], r: 0.6 }).push(q[0], q[1], q[2], s * 0.9).prism([[-0.3, 0], [0.3, 0], [0, -0.7]], -0.02, 0.04).pop();
          }
        }
      }
      if (sub > 2) for (const s of [-1, 1]) k.planter(b.door.x + s * w - (s > 0 ? -0.6 : 2.6), z - 0.5, 2.0, 1.0, S.blueDark);
    });
    this.stage.add(this.trim);
  }

  /** The pile stands front right of the building, clear of its door and its front. */
  private placePile() {
    const b = this.built;
    if (!b) return;
    const f = b.foot;
    // (The estate's cars are on its left, so its pile stays right.)
    const x = this.builtType === 7 ? f[2] + 4 : b.radius > 30 ? Math.min(f[2], 24) - 6 : Math.min(f[2] + 4.6, b.radius * 0.8 + 2);
    const z = b.radius > 30 ? f[3] + 6.5 : f[3] + 3.6;
    this.coins.root.position.set(x, 0, z);
    this.starRow.position.set(x, this.coins.height + 2.4, z);
  }

  private placeFeatures() {
    const b = this.built;
    if (!b) return;
    if (this.town?.spare) this.town.spare.visible = this.features[2] == null;
    const f = b.foot;
    const at = [
      new Vector3(b.door.x, 0, b.door.z + 0.4),
      new Vector3(f[0] - 5.5, 0, Math.min((f[1] + f[3]) / 2, 0)),
      new Vector3(f[2] + 7.5, 0, Math.min(f[1] + 6, -2)),
      b.roof.clone(),
      this.builtType === 6 || this.builtType === 8 ? new Vector3(f[2] + 7, 0, f[3] - 0.6) : new Vector3(Math.max(f[0], -26) - 4, 0, f[3] + 4.6),
    ];
    for (const { q, f: x } of this.made) {
      x.group.position.copy(at[q - 1]);
      // On the shed a 25 is the repair itself, nothing more.
      if (this.builtType === 0 && this.features[q - 1] === 3) x.group.visible = false;
      if (q === 4 && b.radius > 30) x.group.scale.setScalar(1.5);
      else x.group.scale.setScalar(1);
      x.group.updateMatrixWorld(true);
    }
    // Any answer on the first question straightens the shed's crooked sign.
    if (b.crooked && this.features[0] != null) b.crooked.rotation.z = 0;
  }

  /** The shed: each small repair stays (a 25 mends one thing). */
  private mend() {
    this.built?.repairs?.forEach((r, i) => {
      const done = this.features[i] != null;
      r.good.visible = done;
      if (r.bad) r.bad.visible = !done;
    });
  }

  private addFeature(q: number, tier: number): Feature | null {
    const f = loose(() => makeFeature(q, tier));
    if (!f) return null;
    this.made.push({ q, f, tier, dist: FIT.far });
    this.featureRoot.add(f.group);
    this.quieten(f.group);
    return f;
  }

  /** On Low, upgrades made for a closer camera are made again for this one. */
  private refit() {
    for (const m of this.made) {
      if (m.dist > FIT.far * 0.75 && m.dist < FIT.far * 1.33) continue;
      this.featureRoot.remove(m.f.group);
      scrap(m.f.group);
      m.f = loose(() => makeFeature(m.q, m.tier))!;
      m.dist = FIT.far;
      this.featureRoot.add(m.f.group);
      this.quieten(m.f.group);
    }
  }

  /** Everyone: the crowd (it grows with the building), the upgrades' own people and the town's. */
  private gather() {
    const b = this.built;
    if (!b) return;
    const list: Walker[] = [];
    const n = Math.min(26, 1 + this.level);
    // They keep to the pavement, far enough forward that nobody hides the front.
    const z = Math.max(b.door.z, b.foot[3]) + 3.6;
    const w = Math.max(9, Math.min(26, b.radius * 0.95));
    const loops: P3[][] = b.strolls ?? [
      [[-w, 0, z], [w, 0, z + 0.4], [w, 0, z + 2.0], [-w, 0, z + 1.6]],
      [[-w * 0.8, 0, z + 3.2], [w * 0.9, 0, z + 3.4], [w * 0.7, 0, z + 4.6], [-w, 0, z + 4.4]],
    ];
    for (let i = 0; i < n; i++) {
      const loop = loops[i % loops.length];
      list.push({ path: i % 2 ? loop : loop.slice().reverse(), speed: 1.5 + (i % 4) * 0.22, start: (i * 0.381) % 1 });
    }
    const v = new Vector3();
    for (const { f } of this.made) {
      const m = f.group.matrix.compose(f.group.position, f.group.quaternion, new Vector3(1, 1, 1));
      const move = (p: P3): P3 => {
        v.set(...p).applyMatrix4(m as Matrix4);
        return [v.x, v.y, v.z];
      };
      for (const p of f.people ?? []) list.push({ ...p, at: p.at && move(p.at), path: p.path?.map(move) });
    }
    list.push(...(this.town?.walkers ?? []));
    this.people.set(list);
  }

  /** Straight to a scene (a refresh, the test tools, Home, or the end). */
  world(state: WorldState) {
    this.stop();
    this.level = Math.max(0, Math.min(LEVEL_MAX, state.level));
    this.fresh = true; // repairs, cloth and sign start again
    for (const { f } of this.made) scrap(f.group);
    this.featureRoot.clear();
    this.made = [];
    this.aimLow(buildingFor(this.level));
    this.features = [null, null, null, null, null];
    state.features.forEach((tier, i) => {
      if (tier === null || tier === undefined || tier > 3) return;
      this.features[i] = tier;
      this.addFeature(i + 1, tier);
    });
    this.setCoins(state.tiers);
    this.place(this.level);
    this.stars = 0;
    for (const t of state.tiers) if (t === 0) this.stars++;
    this.drawStars();
    this.kick();
  }

  show(level: number) {
    this.world({ level, features: this.features, tiers: [] });
  }

  setCoins(tiers: number[]) {
    this.coins.set(tiers.reduce((a, t) => a + (COINS_FOR_TIER[t] ?? 0), 0));
    this.placePile();
    this.kick();
  }

  setBall(_colour: string) {}

  /** The lamps dim a little as the clock runs down (the number is the clock; this is only mood). */
  setLamp(level: number, _warn: boolean) {
    this.warmNow(0.55 + 0.45 * clamp01(level));
    this.kick();
  }

  get levelNow() {
    return this.level;
  }

  // ---------- The five results (Part F) ----------

  /**
   * What an answer earned, straight after it: the building grows here, not
   * on Next. 100 about 6 seconds, 85 2.5, 50 1.2, 25 0.8, 0 1.5; a tap skips.
   */
  async result(q: number, tier: number, level?: number): Promise<void> {
    if (!this.built) return;
    const to = Math.max(this.level, Math.min(LEVEL_MAX, level ?? this.level + (LEVEL_MOVE[tier] ?? 0)));
    this.inEffect++;
    try {
      if (tier >= 4) return await this.nothing();
      if (this.reduced) {
        this.features[q - 1] ??= tier;
        this.addFeature(q, tier);
        this.level = to;
        this.coins.set(this.coins.count + COINS_FOR_TIER[tier]);
        if (tier === 0) this.stars++;
        this.place(to);
        this.drawStars();
        if (tier === 0) await this.stillCity();
        return;
      }
      if (tier === 0) await this.hundred(q, to);
      else if (tier === 1) await this.eightyFive(q, to);
      else if (tier === 2) await this.fifty(q, to);
      else await this.twentyFive(q, to);
    } finally {
      this.settle();
      this.inEffect--;
    }
  }

  private settle() {
    this.hurry = false;
    this.view = { pull: 1, rise: 0, turn: 0, pan: 0, lift: 0 };
    this.shake = 0;
    this.timeScale = 1;
    this.people.joy = 0;
    LIGHT.uDim.value = 1;
    LIGHT.uRing.value.set(0, 0, 0, 0);
    if (this.sky.deepen) {
      this.sky.deepen = 0;
      this.applyDaylight(getDaylight());
    }
    this.show_.hide();
    this.wave.visible = false;
    this.stage.scale.set(1, 1, 1);
    this.built?.sections.forEach((s) => {
      s.visible = true;
      s.position.y = 0;
      s.scale.set(1, 1, 1);
    });
    for (const c of this.loose) c.visible = true;
    this.loose = [];
    if (this.trim) this.trim.visible = true;
    this.shadowDirty = true;
    this.placePile();
    this.drawStars();
    this.lights();
    this.kick();
  }

  /** Swap in the new building with everything hidden, ready to arrive piece by piece. */
  private ready(q: number, tier: number, to: number): Feature | null {
    this.features[q - 1] ??= tier;
    this.aimLow(buildingFor(to));
    const f = this.made.some((m) => m.q === q) ? null : this.addFeature(q, tier);
    if (f) f.group.visible = false;
    this.level = to;
    this.place(to);
    const b = this.built!;
    b.sections.forEach((s) => (s.visible = false));
    this.loose = b.group.children.filter((c) => c.visible && !b.sections.includes(c as Group));
    for (const c of this.loose) c.visible = false;
    if (this.trim) this.trim.visible = false;
    return f;
  }
  private loose: Object3D[] = [];

  /** Hide the old one in its own dust: a quick squash into the ground. */
  private crush(t: number) {
    const k = clamp01(t);
    this.stage.scale.set(1 + 0.1 * k, Math.max(0.01, 1 - k * k), 1 + 0.1 * k);
  }

  /**
   * Heavy pieces, one after another. Each speeds up as it falls, squashes
   * the pile as it lands, and throws dust; `land` runs on the frame it hits.
   */
  private drops(starts: number[], fall: number, high: number, land: (i: number, last: boolean) => void) {
    const b = this.built!;
    const hit = b.sections.map(() => false);
    let lastHit = -9;
    let hard = 0;
    return (s: number) => {
      b.sections.forEach((g, i) => {
        const k = (s - starts[i]) / fall;
        g.visible = k > 0;
        g.position.y = k >= 1 ? 0 : high * (1 - k * k);
        if (k >= 1 && !hit[i]) {
          hit[i] = true;
          lastHit = s;
          const last = i === b.sections.length - 1;
          hard = last ? 1 : 0.5;
          land(i, last);
        }
      });
      const a = s - lastHit;
      const sq = a >= 0 && a < 0.6 ? Math.exp(-a * 9) * Math.cos(a * 24) * 0.075 * (0.5 + hard) : 0;
      this.stage.scale.set(1 + sq * 0.45, 1 - sq, 1 + sq * 0.45);
      this.shadowDirty = true;
    };
  }

  /** A sound that plays once, on its frame, and never when the result was skipped. */
  private once<A extends unknown[]>(f: (...a: A) => void) {
    let done = false;
    return (...a: A) => {
      if (done) return;
      done = true;
      if (!this.hurry) f(...a);
    };
  }

  private popIn(g: Object3D | null | undefined, k: number) {
    if (!g) return;
    g.visible = k > 0;
    const s = k >= 1 ? 1 : ease(k) * (1 + 0.16 * Math.sin(k * Math.PI));
    g.scale.setScalar(Math.max(0.001, s) * (g.userData.full ?? 1));
  }

  private async hundred(q: number, to: number) {
    const now = () => this.clockReal;
    // The breath: everything stops and dims.
    this.timeScale = 0;
    await this.run(300, (t) => (LIGHT.uDim.value = 1 - 0.62 * smooth(t)));
    await this.run(300, () => undefined);
    // The old building goes down in its own dust.
    const o = this.built!;
    this.show_.kick(new Vector3(0, 0, (o.foot[1] + o.foot[3]) / 2), (o.foot[2] - o.foot[0]) * 0.45, (o.foot[3] - o.foot[1]) * 0.45, now(), 0.8);
    await this.run(140, (t) => this.crush(t));
    const f = this.ready(q, 0, to);
    if (f) f.group.userData.full = f.group.scale.x;
    this.stage.scale.set(1, 1, 1);
    const b = this.built!;
    const n = b.sections.length;
    // The pieces come faster and faster, then a short hold before the biggest.
    const starts = b.sections.map((_, i) => (i === n - 1 ? 1.12 : 0.02 + 0.78 * (i / Math.max(1, n - 1)) ** 0.8));
    const mid = new Vector3(0, 0, (b.foot[1] + Math.min(b.foot[3], 8)) / 2);
    const rx = (Math.min(b.foot[2], 30) - Math.max(b.foot[0], -30)) * 0.46;
    const rz = (Math.min(b.foot[3], 10) - b.foot[1]) * 0.46;
    const crack = this.coins.crack(true, this.cracks++);
    crack.mesh.position.set(b.door.x - this.coins.root.position.x, 0.08, b.foot[3] + 3 - this.coins.root.position.z);
    crack.glow?.position.copy(crack.mesh.position).setY(0.1);
    const s0 = Math.min(3.2, Math.max(1, b.radius / 11));
    for (const m of [crack.mesh, crack.glow]) m?.scale.setScalar(s0);
    const cm = crack.mesh.material as MeshBasicMaterial;
    const gm = crack.glow?.material as MeshBasicMaterial | undefined;
    let slam = -1;
    const drop = this.drops(starts, 0.3, b.height * 0.7 + 16, (i, last) => {
      this.show_.kick(mid, rx, rz, now(), last ? 1.6 : 0.6);
      this.shake = Math.max(this.shake, last ? 1 : 0.32);
      if (!this.hurry) SKY_SOUND.thud(last ? 1 : 0.35 + 0.05 * i);
      if (last) slam = 0;
    });
    const D = 5.2; // seconds from here to the end (0.75 are already gone)
    const day = getDaylight().p < 0.5;
    const pour = this.coins.pour(COINS_FOR_TIER[0], true);
    const jingle = this.once((n: number, ms: number) => SKY_SOUND.coins(n, ms));
    let prev = 0;
    let boomed = 0;
    let cheered = false;
    await this.run(D * 1000, (t) => {
      const s = t * D;
      const dt = Math.max(0, s - prev);
      prev = s;
      if (s < 1.8) drop(s);
      else this.stage.scale.set(1, 1, 1);
      this.shake = Math.max(0, this.shake - dt * 2.2);
      LIGHT.uDim.value = 0.38 + 0.62 * smooth(span(s, 1.35, 1.7));
      if (slam >= 0) {
        slam += dt;
        this.timeScale = 1;
        cm.opacity = clamp01(slam * 12);
        if (gm) gm.opacity = slam < 0.12 ? slam / 0.12 : 1 - 0.6 * span(slam, 0.2, 2.4);
        LIGHT.uRing.value.set(0, b.foot[3], slam * 46, 1.4 * (1 - span(slam, 0.2, 1.8)));
        this.wave.visible = slam < 1.1;
        this.wave.position.set(0, 0.35, mid.z);
        this.wave.scale.setScalar(3 + ease(slam / 1.1) * b.radius * 3.2);
        (this.wave.material as MeshBasicMaterial).opacity = 0.42 * (1 - span(slam, 0, 1.1));
      }
      // Up and out until the whole place shows, then back.
      const out = smooth(span(s, 1.55, 3.0)) * (1 - smooth(span(s, 4.2, 5.15)));
      const wide = b.radius > 30 ? 1.55 : 2.1;
      this.view.pull = 1 + (wide - 1) * out;
      // Low and wide: the city stands against the open sky, where the word is.
      const tall = this.vh > this.vw;
      this.view.rise = ((tall ? 5 : 5.5) - (b.pitch + (tall ? 1.5 : 0))) * DEG * out;
      this.view.turn = -0.34 * out;
      this.view.lift = Math.tan((this.camera.fov * DEG) / 2) * this.dist * wide * (tall ? 0.18 : 0.32) * out;
      const deep = day ? smooth(span(s, 1.3, 2.0)) * (1 - smooth(span(s, 4.35, 5.15))) : 0;
      if (deep !== this.sky.deepen) {
        this.sky.deepen = deep;
        this.applyDaylight(getDaylight());
      }
      this.people.joy = smooth(span(s, 1.45, 1.7)) * (1 - smooth(span(s, 4.7, 5.2)));
      if (s > 1.5 && !cheered) {
        cheered = true;
        if (!this.hurry) SKY_SOUND.cheer();
      }
      for (const c of this.loose) this.popIn(c, span(s, 1.5, 1.8));
      if (this.trim) this.popIn(this.trim, span(s, 1.6, 1.9));
      this.popIn(f?.group, span(s, 1.6, 2.0));
      // Balloons, fireworks (one burst every 0.45 s), coins and the word.
      const B = b.radius;
      this.show_.balloons.forEach((g, i) => {
        const u = span(s, 1.6 + i * 0.13, 5.0);
        g.visible = u > 0 && u < 1;
        const side = i % 2 ? 1 : -1;
        const z = 0.8 + B / 26;
        g.scale.setScalar(z);
        // They keep to the sides and under the word.
        g.position.set(side * (B * 1.25 + (i >> 1) * B * 0.7 + 3) + Math.sin(s + i) * 0.6, -14 * z + (17 + B * 0.55 + ((i * 7) % 5) * B * 0.12) * ease(u * 1.15), -B * 0.5 - i * 4);
        g.rotation.y = i + s * 0.12;
      });
      this.show_.sparks.mesh.visible = s > 1.9 && s < 4.9;
      if (this.show_.sparks.mesh.visible) {
        for (let j = 0; j < 5; j++) {
          const u = (s - 1.95 - j * 0.45) / 1.35;
          const seat = ((j * 2 + 1) % 5) - 2;
          this.show_.sparks.burst(j, new Vector3(seat * B * 0.8, B * 1.0 + b.height * 0.5 + (j % 2) * B * 0.4, -B * 1.1), u, B * 0.8, [0xffd35a, 0xff6a5a, 0x6ac8ff, 0xd08aff, 0x8af0a0][j]);
          if (u > 0 && j >= boomed) {
            boomed = j + 1;
            if (!this.hurry) SKY_SOUND.firework(j);
          }
        }
        this.show_.sparks.flush();
      }
      this.show_.coins(span(s, 1.7, 4.4), new Vector3(0, 0, b.foot[3] * 0.4), B * 1.5, B * 1.6 + b.height * 0.5);
      pour(span(s, 1.75, 3.6));
      if (s > 1.75) jingle(34, 1800);
      this.placeCamera();
      const word = smooth(span(s, 2.0, 2.5)) * (1 - smooth(span(s, 4.15, 4.6)));
      this.show_.sky(this.camera, word, this.vh > this.vw ? 0.96 : 0.78, this.vh > this.vw ? 0.56 : 0.7);
    });
    cm.opacity = 1;
    if (gm) gm.opacity = 0.35;
    this.stars++;
  }

  /** Reduced motion: one still picture of the whole place in the evening, with the word. A tap ends it. */
  private stillCity(): Promise<void> {
    const b = this.built!;
    const tall = this.vh > this.vw;
    const wide = b.radius > 30 ? 1.55 : 2.1;
    this.view.pull = wide;
    this.view.rise = ((tall ? 5 : 5.5) - (b.pitch + (tall ? 1.5 : 0))) * DEG;
    this.view.lift = Math.tan((this.camera.fov * DEG) / 2) * this.dist * wide * (tall ? 0.18 : 0.32);
    this.sky.deepen = getDaylight().p < 0.5 ? 1 : 0;
    this.people.joy = 1;
    this.people.tick(0.2);
    this.placeCamera();
    this.applyDaylight(getDaylight());
    this.show_.sky(this.camera, 1, tall ? 0.96 : 0.78, tall ? 0.56 : 0.7);
    this.kick();
    return new Promise((resolve) => {
      const end = () => {
        window.clearTimeout(id);
        this.endStill = null;
        resolve();
      };
      const id = window.setTimeout(end, 3000);
      this.endStill = end;
    });
  }
  private endStill: (() => void) | null = null;

  private async eightyFive(q: number, to: number) {
    const o = this.built!;
    this.show_.kick(new Vector3(0, 0, 0), (o.foot[2] - o.foot[0]) * 0.4, 5, this.clockReal, 0.6);
    await this.run(160, (t) => this.crush(t));
    const f = this.ready(q, 1, to);
    this.stage.scale.set(1, 1, 1);
    const b = this.built!;
    const n = b.sections.length;
    const starts = b.sections.map((_, i) => 0.05 + (i / Math.max(1, n)) * 1.0);
    const rx = (Math.min(b.foot[2], 26) - Math.max(b.foot[0], -26)) * 0.46;
    const drop = this.drops(starts, 0.24, 7 + b.height * 0.12, (i, last) => {
      this.show_.kick(new Vector3(0, 0, 0), rx, 5, this.clockReal, last ? 0.9 : 0.35);
      this.shake = Math.max(this.shake, last ? 0.4 : 0.12);
      if (!this.hurry) SKY_SOUND.thud(last ? 0.6 : 0.22 + i * 0.03);
    });
    const crack = this.coins.crack(false, this.cracks++);
    const m = crack.mesh.material as MeshBasicMaterial;
    const pour = this.coins.pour(COINS_FOR_TIER[1], false);
    const jingle = this.once((n: number, ms: number) => SKY_SOUND.coins(n, ms));
    let prev = 0;
    let rang = false;
    const D = 2.34;
    await this.run(D * 1000, (t) => {
      const s = t * D;
      this.shake = Math.max(0, this.shake - (s - prev) * 1.8);
      prev = s;
      drop(s);
      const out = smooth(span(s, 0, 0.7)) * (1 - smooth(span(s, 1.75, 2.3)));
      this.view.pull = 1 + 0.24 * out;
      this.view.rise = 2 * DEG * out;
      this.people.joy = 0.85 * smooth(span(s, 1.2, 1.4)) * (1 - smooth(span(s, 2.0, 2.3)));
      for (const c of this.loose) this.popIn(c, span(s, 1.1, 1.4));
      if (this.trim) this.popIn(this.trim, span(s, 1.2, 1.5));
      this.popIn(f?.group, span(s, 1.2, 1.6));
      if (s > 1.2 && !rang) {
        rang = true;
        if (!this.hurry) SKY_SOUND.chord();
      }
      for (let i = 0; i < 2; i++) {
        const g = this.show_.balloons[i];
        const u = span(s, 0.35 + i * 0.25, D);
        g.visible = u > 0 && u < 1;
        const z = 0.7 + b.radius / 40;
        g.scale.setScalar(z);
        g.position.set((i ? 1 : -1) * b.radius * 0.72, -12 * z + (22 + b.radius * 0.9 + b.height * 0.3) * u, -b.radius * 0.7 - 6);
      }
      pour(span(s, 0.7, 2.2));
      if (s > 0.7) jingle(18, 1500);
      m.opacity = clamp01((s - 1.2) / 0.15);
    });
    m.opacity = 1;
  }

  private async fifty(q: number, to: number) {
    const same = buildingFor(to) === this.builtType;
    const D = 1.2;
    let f: Feature | null = null;
    let drop: ((s: number) => void) | null = null;
    if (same) {
      this.features[q - 1] ??= 2;
      f = this.made.some((m) => m.q === q) ? null : this.addFeature(q, 2);
      this.level = to;
      this.addTrim(to - BUILDING_LOW[this.builtType]);
      if (this.trim) this.trim.visible = false;
      this.placeFeatures();
      this.mend();
      this.gather();
      this.lights();
    } else {
      await this.run(110, (t) => this.crush(t));
      f = this.ready(q, 2, to);
      this.stage.scale.set(1, 1, 1);
      const n = this.built!.sections.length;
      drop = this.drops(this.built!.sections.map((_, i) => (i / n) * 0.5), 0.2, 4, () => undefined);
    }
    if (!this.hurry) SKY_SOUND.pop();
    const pour = this.coins.pour(COINS_FOR_TIER[2], false);
    const jingle = this.once((n: number, ms: number) => SKY_SOUND.coins(n, ms));
    await this.run((D - (same ? 0 : 0.11)) * 1000, (t) => {
      const s = t * D;
      drop?.(s);
      for (const c of this.loose) this.popIn(c, span(s, 0.6, 0.85));
      if (this.trim) this.popIn(this.trim, span(s, 0.6, 0.9));
      this.popIn(f?.group, span(s, same ? 0.1 : 0.55, same ? 0.6 : 0.95));
      pour(span(s, 0.35, 1.15));
      if (s > 0.35) jingle(5, 700);
      this.shadowDirty = true;
    });
  }

  private async twentyFive(q: number, to: number) {
    this.features[q - 1] ??= 3;
    this.level = to;
    const f = this.made.some((m) => m.q === q) ? null : this.addFeature(q, 3);
    this.placeFeatures();
    this.mend();
    this.gather();
    this.lights();
    if (!this.hurry) SKY_SOUND.small();
    const pour = this.coins.pour(COINS_FOR_TIER[3], false);
    const jingle = this.once((n: number, ms: number) => SKY_SOUND.coins(n, ms));
    const fix = this.built?.repairs?.[q - 1]?.good;
    await this.run(800, (t) => {
      if (this.builtType) this.popIn(f?.group, span(t, 0.05, 0.6));
      if (fix) this.popIn(fix, span(t, 0.05, 0.6));
      pour(span(t, 0.2, 0.9));
      if (t > 0.7) jingle(1, 200);
      this.shadowDirty = true;
    });
  }

  /**
   * A 0 changes nothing, and that is the joke (about 1.5 seconds): the world
   * goes still, a fly lands on the sign, rubs its legs and leaves, and a leaf
   * rolls past. No coins, nothing built, nothing taken away.
   */
  private async nothing(): Promise<void> {
    const b = this.built;
    if (!b || this.reduced) return;
    const s = b.sign;
    const z = Math.max(1, b.radius / 13);
    if (!this.hurry) SKY_SOUND.fly();
    const fly = piece((k) => {
      k.m.use({ c: 0x16171d, r: 0.3 }).ball(0, 0, 0, 0.42, 0.26, 0.26, 12, 8).ball(0.42, 0.04, 0, 0.18, 0.18, 0.2, 10, 7);
      k.m.use({ c: 0xb3202a, r: 0.2 }).ball(0.52, 0.1, 0.13, 0.09, 0.11, 0.09, 8, 6).ball(0.52, 0.1, -0.13, 0.09, 0.11, 0.09, 8, 6);
      for (const d of [-0.2, 0.05, 0.28]) for (const q of [-1, 1]) k.rod([d, -0.1, q * 0.15], [d + 0.05, -0.38, q * 0.34], 0.022, S.black, 4);
    });
    const wings = [-1, 1].map((q) => {
      const w = piece((k) => k.g.use({ c: 0xe8f2fa, r: 0.1 }).quad([-0.65, 0, q * 0.1], [0.05, 0, q * 0.1], [0.0, 0, q * 0.62], [-0.55, 0, q * 0.5]));
      w.position.y = 0.2;
      fly.add(w);
      return w;
    });
    fly.scale.setScalar(z * 1.15);
    const leaf = piece((k) => k.m.use(S.leafLime).ball(0, 0, 0, 0.55, 0.05, 0.3, 10, 5));
    leaf.scale.setScalar(z);
    this.scene.add(fly, leaf);
    const land = new Vector3(s.x + s.w * 0.22, s.y + s.h + 0.42 * z, s.z - 0.1);
    const from = new Vector3(land.x - 24 * z, land.y + 6 * z, land.z + 10 * z);
    const to = new Vector3(land.x + 24 * z, land.y + 9 * z, land.z + 4 * z);
    this.timeScale = 0;
    await this.run(1500, (t) => {
      const flap = Math.sin(t * 260) * 0.8;
      if (t < 0.4) {
        const k = t / 0.4;
        fly.position.lerpVectors(from, land, 1 - (1 - k) ** 2);
        fly.position.y += Math.sin(k * 9) * 0.6 * (1 - k) * z;
      } else if (t < 0.72) {
        fly.position.copy(land);
        fly.rotation.y = Math.sin(t * 60) * 0.12;
      } else fly.position.lerpVectors(land, to, ((t - 0.72) / 0.28) ** 2);
      wings.forEach((w, i) => (w.rotation.x = t < 0.4 || t > 0.72 ? (i ? -1 : 1) * flap : 0.1));
      leaf.position.set((-18 + t * 34) * z, (0.25 + Math.abs(Math.sin(t * 14)) * 0.35) * z, b.door.z + 4 * z);
      leaf.rotation.set(t * 4, 0, -t * 14);
    });
    this.scene.remove(fly, leaf);
    scrap(fly);
    scrap(leaf);
  }

  // ---------- The ending ----------

  /**
   * The camera glides along a street of the earlier buildings and stops on
   * the finished one, with every window lit.
   */
  async ending(levels: number[]): Promise<void> {
    if (!this.built || !levels.length) return;
    const last = levels[levels.length - 1];
    if (last > this.level) {
      this.level = last;
      this.place(last);
    }
    const types = [...new Set([0, ...levels.map((l) => buildingFor(l))])].filter((t) => t < this.builtType);
    if (this.reduced || !types.length) {
      await this.lightUp(this.reduced ? 0 : 700);
      return;
    }
    this.inEffect++;
    const b = this.built;
    const s0 = Math.max(1, b.radius / 26);
    let x = b.foot[0] - 7 * s0;
    this.town?.side(false);
    const left = this.made.find((m) => m.q === 2)?.f.group;
    if (left) left.visible = false;
    for (const t of types.slice().reverse()) {
      const c = loose(() => makeBuilding(t));
      const s = s0 * (0.8 + 0.08 * (8 - t) * 0.4);
      const w = (c.foot[2] - c.foot[0]) * s;
      c.group.scale.setScalar(s);
      // Their fronts line up along the road.
      c.group.position.set(x - w / 2 - ((c.foot[0] + c.foot[2]) / 2) * s, 0, b.foot[3] - c.foot[3] * s);
      this.cloak(c);
      this.quieten(c.group);
      x -= w + 6 * s0;
      this.streetRoot.add(c.group);
    }
    this.aimShadow();
    const far = x + 8 * s0;
    await this.run(4200, (t) => {
      const k = smooth(t / 0.9);
      this.view.pan = far * (1 - k);
      const back = smooth(span(t, 0.3, 0.95));
      this.view.pull = 0.5 + 0.5 * back + 0.08 * Math.sin(t * Math.PI);
      // The first buildings are small: look down at them, then up at yours.
      this.view.lift = -b.height * 0.3 * (1 - back);
      LIGHT.uLitAll.value = span(t, 0.82, 1) * this.litMost();
    });
    this.view.pan = 0;
    this.view.pull = 1;
    this.view.lift = 0;
    for (const c of this.streetRoot.children) scrap(c);
    this.streetRoot.clear();
    this.town?.side(true);
    if (left) left.visible = true;
    this.shadowDirty = true;
    await this.lightUp(0);
    this.hurry = false;
    this.inEffect--;
  }

  /** Every window lights at the end; by day only a little, or the glass turns white. */
  private litMost() {
    return this.night > 0.3 ? 1 : 0.18;
  }

  private lightUp(ms: number): Promise<void> {
    return this.run(ms, (t) => (LIGHT.uLitAll.value = Math.max(LIGHT.uLitAll.value, t * this.litMost())));
  }

  /** A canvas cloth tied over the sign, or the name once it is revealed. */
  private cover(b: Built) {
    this.cloth = null;
    this.plate = null;
    if (this.revealed) {
      this.plate = namePlate(this.revealed, b.sign);
      (this.plate.material as MeshBasicMaterial).opacity = 1;
      b.group.add(this.plate);
      return;
    }
    this.cloth = this.cloak(b);
  }

  private cloak(b: Built): Group {
    const s = b.sign;
    const g = piece((k) => {
      const w = s.w + 0.9;
      const over = Math.min(0.55, s.h * 0.3);
      const h = s.h + over + 0.3;
      const nx = Math.max(12, Math.round(w * 5));
      const ny = 7;
      const m = k.m;
      m.use({ c: 0xf0e6d2, r: 0.92 });
      const pt = (i: number, j: number): P3 => {
        const u = i / nx;
        const v = j / ny;
        // Folds that deepen towards the bottom, and a hem that dips between ties.
        const fold = Math.sin(u * w * 3.1) * 0.5 + Math.sin(u * w * 1.7 + 1) * 0.5;
        const hem = v * v * (0.12 * Math.sin(u * w * 3.1 + 0.6) + 0.1);
        return [-w / 2 + u * w + Math.sin(v * 3 + u * 9) * 0.02, -v * h - hem, 0.16 + fold * 0.13 * (0.25 + v) + Math.sin(v * Math.PI) * 0.06];
      };
      const id: number[][] = [];
      for (let i = 0; i <= nx; i++) {
        id.push([]);
        for (let j = 0; j <= ny; j++) {
          const p = pt(i, j);
          const a = new Vector3(...pt(Math.min(nx, i + 1), j)).sub(new Vector3(...pt(Math.max(0, i - 1), j)));
          const c = new Vector3(...pt(i, Math.min(ny, j + 1))).sub(new Vector3(...pt(i, Math.max(0, j - 1))));
          const n = c.cross(a).normalize();
          id[i].push(m.vert(...p, n.x, n.y, n.z, 0.86 + 0.14 * (n.x * 0.5 + 0.5)));
        }
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        m.tri(id[i][j], id[i][j + 1], id[i + 1][j + 1]);
        m.tri(id[i][j], id[i + 1][j + 1], id[i + 1][j]);
      }
      k.rod([-w / 2 - 0.1, 0.02, 0.1], [w / 2 + 0.1, 0.02, 0.1], 0.09, { c: 0xb08a54, r: 0.9 }, 8);
      for (const q of [-1, 0, 1]) k.ball(q * w * 0.46, -0.02, 0.2, 0.15, { c: 0x9a7544, r: 0.9 });
    });
    g.position.set(s.x, s.y + s.h + 0.22, s.z + 0.08);
    b.group.add(g);
    return g;
  }

  /** The name is about to come out: the lights dip and the camera leans in to the covered sign. */
  async approach(ms: number): Promise<void> {
    const b = this.built;
    if (!b || this.revealed || this.near || this.reduced) return;
    const s = b.sign;
    this.near = true;
    this.hurry = false;
    this.inEffect++;
    this.focus.set(s.x, s.y + s.h / 2, s.z);
    // Close enough that the sign fills a good part of the building's space.
    const box = this.boxAt ?? { width: this.vw };
    const near = (s.w / 0.62 / (box.width / this.vh)) / (2 * Math.tan((this.camera.fov * DEG) / 2));
    this.lean = Math.max(0, Math.min(0.9, 1 - near / this.dist));
    await this.run(ms, (t) => {
      const k = smooth(t);
      this.focusK = k;
      this.view.pull = 1 - this.lean * k;
      LIGHT.uDim.value = 1 - 0.45 * k;
    });
  }
  private near = false;
  private lean = 0;

  /** The cloth drops and the real name lights up on the sign, and a burst of light rolls across the city. */
  async reveal(name: string): Promise<void> {
    if (this.revealed === name) return;
    if (!this.near) await this.approach(600);
    this.revealed = name;
    this.hurry = false;
    const b = this.built;
    if (!b) return;
    const s = b.sign;
    const cloth = this.cloth;
    this.plate = namePlate(name, s);
    b.group.add(this.plate);
    const mat = this.plate.material as MeshBasicMaterial;
    if (this.reduced) {
      if (cloth) cloth.visible = false;
      mat.opacity = 1;
      this.kick();
      return;
    }
    const y0 = cloth?.position.y ?? 0;
    const z0 = cloth?.position.z ?? 0;
    const far = Math.max(b.radius * 4, 150);
    SKY_SOUND.unveil();
    await this.run(3000, (t) => {
      const k = 1 - smooth(span(t, 0.42, 1));
      this.focusK = k;
      this.view.pull = 1 - this.lean * k;
      LIGHT.uDim.value = 0.55 + 0.45 * smooth(span(t, 0.12, 0.26));
      const drop = span(t, 0, 0.17);
      if (cloth) {
        cloth.position.y = y0 - drop * drop * (s.y + 0.6);
        cloth.position.z = z0 + drop * 1.6;
        cloth.scale.y = 1 - 0.6 * drop * drop;
        cloth.rotation.x = drop * 0.5;
        cloth.visible = drop < 1;
      }
      mat.opacity = ease(span(t, 0.12, 0.28));
      const roll = span(t, 0.2, 0.92);
      this.wave.visible = roll > 0 && roll < 1;
      this.wave.position.set(0, 0.4, s.z);
      this.wave.scale.setScalar(2 + ease(roll) * far);
      (this.wave.material as MeshBasicMaterial).opacity = 0.8 * (1 - roll);
      LIGHT.uRing.value.set(0, s.z, ease(roll) * far, 0.9 * (1 - roll));
    });
    this.wave.visible = false;
    this.focusK = 0;
    this.near = false;
    this.hurry = false;
    this.inEffect--;
    this.settle();
  }

  /** Small gold stars over the pile, one for each 100. */
  private drawStars() {
    this.starRow.clear();
    for (let i = 0; i < this.stars; i++) {
      const g = piece((k) => {
        const pts: [number, number][] = [];
        for (let j = 0; j < 10; j++) {
          const r = j % 2 ? 0.26 : 0.62;
          const a = Math.PI / 2 + (j / 10) * Math.PI * 2;
          pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        k.m.use({ ...S.gold, g: 0x4a3000, at: 0 }).prism(pts, -0.12, 0.24);
      });
      g.position.set((i - (this.stars - 1) / 2) * 1.5, 0, 0);
      this.starRow.add(g);
    }
    this.starRow.position.y = this.coins.height + 1.6;
    this.kick();
  }

  // ---------- Taps ----------

  private worldTarget(e: PointerEvent): boolean {
    const el = e.target as Element | null;
    if (!el || !(el instanceof Element)) return false;
    return !el.closest("button, a, input, textarea, select, label, summary, [role=dialog], .g-panel, .app-header, .sky-hud, .tab-bar, .site-footer, .sky-clock, .toast-stack, .sg-panel");
  }

  private aim(x: number, y: number) {
    this.ray.setFromCamera(new Vector2((x / this.vw) * 2 - 1, -(y / this.vh) * 2 + 1), this.camera);
    return this.ray.ray;
  }

  private pick(x: number, y: number): { kind: string; point: Vector3; tap?: Tap; coin?: number; i?: number } | null {
    const ray = this.aim(x, y);
    const hit = new Vector3();
    let best: { kind: string; point: Vector3; tap?: Tap; coin?: number; i?: number; d: number } | null = null;
    const take = (kind: string, p: Vector3 | null, more: { tap?: Tap; coin?: number; i?: number } = {}) => {
      if (!p) return;
      const d = p.distanceTo(ray.origin);
      if (!best || d < best.d) best = { kind, point: p.clone(), d, ...more };
    };
    const box = new Box3();
    const tapsOf = (list: Tap[], m: Matrix4) => {
      for (const t of list) take(t.kind, ray.intersectBox(box.copy(t.box).applyMatrix4(m), hit), { tap: t });
    };
    if (this.built) tapsOf(this.built.taps, this.built.group.matrixWorld);
    if (this.town) {
      tapsOf(this.town.taps, this.town.root.matrixWorld);
      this.town.trees.forEach((t, i) => take("tree", ray.intersectBox(box.set(new Vector3(t.x - 2.2 * t.s, 1.5 * t.s, t.z - 2.2 * t.s), new Vector3(t.x + 2.2 * t.s, 8 * t.s, t.z + 2.2 * t.s)), hit), { i }));
    }
    if (this.ball.visible) take("ball", ray.intersectBox(box.setFromCenterAndSize(this.ball.position, new Vector3(1.8, 1.8, 1.8)), hit));
    if (this.coins.count) {
      const c = this.ray.intersectObject(this.coins.mesh as InstancedMesh, false)[0];
      if (c) take("coin", c.point, { coin: c.instanceId });
    }
    if (best) return best;
    for (const [i, c] of this.sky.clouds.entries()) {
      box.setFromCenterAndSize(c.position, new Vector3(46, 22, 14).multiplyScalar(c.scale.x));
      if (ray.intersectBox(box, hit)) return { kind: "cloud", point: hit.clone(), i };
    }
    const towards = (o: Object3D) => ray.direction.angleTo(o.position.clone().normalize());
    if (this.sky.sun.visible && towards(this.sky.sun) < 0.06) return { kind: "sun", point: this.sky.sun.position.clone() };
    if (this.sky.moon.visible && towards(this.sky.moon) < 0.05) return { kind: "moon", point: this.sky.moon.position.clone() };
    if (this.night > 0.6 && this.sky.starDir.some((s) => ray.direction.angleTo(s) < 0.03)) return { kind: "star", point: ray.origin.clone().addScaledVector(ray.direction, 700) };
    if (ray.direction.y < -0.02) {
      const d = -ray.origin.y / ray.direction.y;
      if (d < 220) return { kind: "grass", point: ray.origin.clone().addScaledVector(ray.direction, d) };
    }
    return null;
  }

  private onDown = (e: PointerEvent) => {
    if (!this.worldTarget(e)) return;
    // Taps on the world never move the keyboard focus away from the answer box.
    e.preventDefault();
    this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, moved: false };
  };

  private lastHover = 0;
  private onMove = (e: PointerEvent) => {
    if (this.drag) {
      const dx = e.clientX - this.drag.x;
      if (Math.abs(dx) > 6) this.drag.moved = true;
      if (this.drag.moved && !this.reduced) {
        this.yaw = Math.max(-24 * DEG, Math.min(24 * DEG, this.drag.yaw - dx * 0.004));
        this.kick();
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    if (!this.reduced) this.tiltTo.set((e.clientX / this.vw - 0.5) * 0.03, (e.clientY / this.vh - 0.5) * -0.012);
    const now = performance.now();
    if (now - this.lastHover < 60) return;
    this.lastHover = now;
    const over = this.worldTarget(e) ? this.pick(e.clientX, e.clientY) : null;
    document.documentElement.style.cursor = over && over.kind !== "grass" ? "pointer" : "";
  };
  private tiltTo = new Vector2();

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.moved) {
      const from = this.yaw;
      void this.run(700, (t) => (this.yaw = from * (1 - ease(t))));
      return;
    }
    const hit = this.pick(e.clientX, e.clientY);
    if (hit) this.react(hit);
  };

  private react(hit: { kind: string; point: Vector3; tap?: Tap; coin?: number; i?: number }) {
    const { kind, tap, point } = hit;
    if ((kind === "window" || kind === "lamp") && tap?.pane?.geo) {
      const p = tap.pane;
      const now = p.on || (p.at < 0.98 && this.night > p.at && !p.off);
      p.on = !now;
      p.off = now;
      Mesher.glowRange(p.geo!, p.from, p.to, now ? 1 : 0);
      this.kick();
      return;
    }
    if (this.reduced) return;
    const hop = (o: Object3D | undefined, k = 0.7) => {
      if (!o) return;
      const y0 = o.userData.y0 ?? (o.userData.y0 = o.position.y);
      void this.run(560, (t) => {
        o.position.y = y0 + bounce(t) * k;
        this.shadowDirty = true;
      });
    };
    switch (kind) {
      case "coin":
        if (hit.coin !== undefined) void this.run(650, this.coins.spin(hit.coin));
        SKY_SOUND.clink();
        break;
      case "tree": {
        const t = this.town!.trees[hit.i!];
        void this.run(900, (k) => LIGHT.uRing.value.set(t.x, t.z, 0, Math.sin(k * 26) * 0.9 * (1 - k)));
        this.leaves(t.x, t.z, t.s);
        break;
      }
      case "plant":
        void this.run(700, (k) => LIGHT.uRing.value.set(point.x, point.z, 0, Math.sin(k * 26) * 0.8 * (1 - k)));
        break;
      case "cloud": {
        const c = this.sky.clouds[hit.i!];
        const s0 = c.userData.s0 ?? (c.userData.s0 = c.scale.x);
        void this.run(800, (t) => c.scale.setScalar(s0 * (1 + bounce(t) * 0.12)));
        break;
      }
      case "sun": {
        const s0 = this.sky.sunGlow.scale.x;
        void this.run(900, (t) => this.sky.sunGlow.scale.setScalar(s0 * (1 + Math.sin(t * Math.PI) * 0.35)));
        break;
      }
      case "moon": {
        const s0 = this.sky.moon.scale.x;
        void this.run(500, (t) => (this.sky.moon.scale.y = s0 * (1 - 0.85 * Math.sin(Math.PI * t))));
        break;
      }
      case "star":
        this.shootingStar(point);
        break;
      case "door":
        this.openDoor();
        break;
      case "car":
        if (tap?.act) {
          const act = tap.act;
          void this.run(tap.actMs ?? 1600, (t) => {
            act(t);
            this.shadowDirty = true;
          });
          SKY_SOUND.rev();
        }
        else hop(tap?.obj, 0.4);
        break;
      case "bell":
        void this.run(600, (t) => tap?.obj && (tap.obj.rotation.z = Math.sin(t * 60) * 0.04 * (1 - t)));
        SKY_SOUND.bell();
        this.ringAt(point);
        break;
      case "ball": {
        const away = new Vector2(this.ball.position.x - this.camera.position.x, this.ball.position.z - this.camera.position.z).normalize();
        this.ballV.set(away.x * 16 + away.y * 3, away.y * 16);
        break;
      }
      case "water":
        for (let i = 0; i < 3; i++) window.setTimeout(() => this.ringAt(point, true), i * 160);
        break;
      case "grass":
        this.ringAt(point.setY(0.08), true);
        break;
      default:
        if (tap?.obj) hop(tap.obj);
        else this.ringAt(point);
    }
    this.kick();
  }

  private openDoor() {
    const pivot = this.built?.doorPivot;
    if (!pivot) return;
    const r0 = pivot.userData.r0 ?? (pivot.userData.r0 = pivot.rotation.y);
    void this.run(1800, (t) => {
      const open = smooth(span(t, 0, 0.25)) * (1 - smooth(span(t, 0.7, 1)));
      pivot.rotation.y = r0 + (-1.5 - r0) * open;
      this.shadowDirty = true;
    });
  }

  private leaves(x: number, z: number, s: number) {
    const bits = [0, 1, 2, 3, 4].map((i) => {
      const m = piece((k) => k.m.use(i % 2 ? S.leaf : S.leafHi).ball(0, 0, 0, 0.32, 0.04, 0.2, 8, 4));
      this.scene.add(m);
      return m;
    });
    void this.run(1500, (t) =>
      bits.forEach((m, i) => {
        m.position.set(x + (i - 2) * 1.1 * s + Math.sin(t * 7 + i) * 0.7, (5.4 - t * 5.4) * s + 0.1, z + (2 + (i % 2)) * s);
        m.rotation.set(t * 5 + i, i, t * 6);
      })
    ).then(() =>
      bits.forEach((m) => {
        this.scene.remove(m);
        scrap(m);
      })
    );
  }

  private shootingStar(at: Vector3) {
    const s = new Sprite(new SpriteMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, rotation: -0.42 }));
    s.scale.set(26, 0.7, 1);
    this.scene.add(s);
    const right = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    void this.run(800, (t) => {
      s.position.copy(at).addScaledVector(right, t * 150).add(new Vector3(0, -t * 68, 0));
      (s.material as SpriteMaterial).opacity = Math.sin(t * Math.PI);
    }).then(() => {
      this.scene.remove(s);
      s.material.dispose();
    });
  }

  /** A thin ring: flat on the ground or water, or facing you. */
  private ringAt(at: Vector3, flat = false) {
    const m = new MeshBasicMaterial({ color: 0xfff6dc, transparent: true, depthWrite: false, opacity: 0 });
    const r = new Mesh(new RingGeometry(0.92, 1, 40), m);
    r.position.copy(at);
    if (flat) r.rotation.x = -Math.PI / 2;
    else r.lookAt(this.camera.position);
    this.scene.add(r);
    void this.run(700, (t) => {
      r.scale.setScalar(0.4 + ease(t) * (flat ? 3 : 1.6));
      m.opacity = 0.7 * (1 - t);
    }).then(() => {
      this.scene.remove(r);
      r.geometry.dispose();
      m.dispose();
    });
  }

  // ---------- The loop ----------

  private run(ms: number, step: (t: number) => void): Promise<void> {
    if (this.reduced || ms <= 0 || this.hurry) {
      step(1);
      this.kick();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.anims.push({ start: -1, ms, step, done: resolve });
      this.kick();
    });
  }

  /** Jump to the end of whatever is playing. */
  skip() {
    if (this.inEffect) this.hurry = true;
    this.endStill?.();
    this.stop();
  }

  private stop() {
    const all = this.anims;
    this.anims = [];
    for (const a of all) {
      a.step(1);
      a.done();
    }
    this.kick();
  }

  private kick() {
    this.lastDraw = 0;
  }

  private onVisible = () => {
    cancelAnimationFrame(this.raf);
    if (!document.hidden && !this.asleep) {
      this.lastTick = 0;
      this.frames = [];
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private clockReal = 0;
  private shadowTick = 0;

  private frame = (now: number) => {
    if (this.disposed || this.asleep) return;
    this.raf = requestAnimationFrame(this.frame);
    const busy = this.anims.length > 0 || !!this.drag || this.ballV.lengthSq() > 0.01 || getDaylight().moving || this.boxMoving || (!this.reduced && this.tilt.distanceToSquared(this.tiltTo) > 1e-7);
    // At rest the world still moves, at a gentler rate.
    const gap = this.reduced ? 250 : 1000 / POSES - 5;
    if (!busy && this.lastDraw && now - this.lastDraw < gap) {
      this.frames = [];
      if (this.job && !this.inEffect && now - this.builtAt > 900) this.work();
      return;
    }
    const dt = this.lastTick ? Math.min(0.1, (now - this.lastTick) / 1000) : 0;
    this.lastTick = now;
    this.clockReal += dt;
    this.boxDt = dt;
    for (const a of [...this.anims]) {
      if (a.start < 0) a.start = now;
      const t = clamp01((now - a.start) / a.ms);
      a.step(t);
      if (t >= 1) {
        const i = this.anims.indexOf(a);
        if (i >= 0) {
          this.anims.splice(i, 1);
          a.done();
        }
      }
    }
    if (!this.reduced) {
      this.clock += dt * this.timeScale;
      // The world moves in poses, like a hand-made film; the camera moves every picture.
      const pose = Math.floor(this.clock * POSES);
      const t = pose / POSES;
      const next = pose !== this.pose;
      const step = next ? (pose - this.pose) / POSES : 0;
      this.pose = pose;
      if (next) this.mats.tick(t);
      if (next) {
        this.built?.tick?.(t);
        for (const { f } of this.made) f.tick?.(t);
        this.town?.tick(t);
        this.people.tick(t);
      }
      this.tilt.lerp(this.tiltTo, 1 - Math.exp(-dt * 5));
      this.sky.tick(this.camera, step, false);
    } else this.sky.tick(this.camera, 0, true);
    this.show_.tick(this.clockReal);
    this.moveBall(dt);
    this.placeCamera();
    if (this.cold?.length !== 0 && !this.reduced && !this.opts.quiet && !busy && !this.inEffect && !(this.shadowDirty && this.renderer.shadowMap.enabled) && now - this.builtAt > 1200) this.warm();
    this.draw();
    if (busy) this.watch(now);
    this.lastDraw = now;
    // Sharpness changes only while the camera rests, never inside an effect.
    if (!busy && !this.inEffect) {
      if (this.wantLower) this.lower();
      else if (this.wantHigher) {
        this.wantHigher = false;
        this.cut = Math.min(1, this.cut + 0.07);
        this.resize();
      }
    }
    if (this.lowMade !== (this.quality === "low") && !this.inEffect && !this.anims.length) this.remake();
  };

  private draw() {
    if (this.renderer.shadowMap.enabled) {
      // The sun's shadows are redrawn only when something with a shadow moved.
      const every = this.quality === "high" ? 1 : 2;
      if (this.shadowDirty && ++this.shadowTick >= every) {
        this.renderer.shadowMap.needsUpdate = true;
        this.shadowDirty = false;
        this.shadowTick = 0;
      }
    }
    if (this.post) this.post.render(this.renderer, this.scene, this.camera, this.offset);
    else this.renderer.render(this.scene, this.camera);
  }

  /**
   * The pieces only a 100 or an 85 needs are drawn once, out of sight, while
   * nothing is happening: a slow machine would otherwise stop for a moment
   * the first time each one appears. One piece a picture.
   */
  private cold: Object3D[] | null = null;
  private effects() {
    return [...this.show_.root.children, this.wave, ...this.coins.warmers];
  }
  private warm() {
    this.cold ??= this.effects();
    const o = this.cold.pop();
    if (!o?.parent) return;
    const layer = 5;
    const was = o.visible;
    const culled: Object3D[] = [];
    o.visible = true;
    o.traverse((c) => {
      c.layers.enable(layer);
      if (c.frustumCulled) culled.push(c);
      c.frustumCulled = false;
    });
    this.sky.key.layers.enable(layer);
    this.camera.layers.set(layer);
    const count = (o as InstancedMesh).isInstancedMesh ? (o as InstancedMesh).count : -1;
    if (count === 0) (o as InstancedMesh).count = 1;
    this.draw(); // drawn over by the real picture straight after
    if (count === 0) (o as InstancedMesh).count = 0;
    this.camera.layers.set(0);
    for (const c of culled) c.frustumCulled = true;
    o.visible = was;
  }

  private moveBall(dt: number) {
    if (this.ballV.lengthSq() < 0.01) {
      this.ballV.set(0, 0);
      return;
    }
    const p = this.ball.position;
    const f = this.built?.foot ?? [-6, -6, 6, 3];
    p.x += this.ballV.x * dt;
    p.z += this.ballV.y * dt;
    // It bounces off the building's plot and stays near you.
    if (p.x > f[0] - 0.8 && p.x < f[2] + 0.8 && p.z > f[1] - 0.8 && p.z < f[3] + 0.8) {
      const dx = Math.min(p.x - f[0] + 0.8, f[2] + 0.8 - p.x);
      const dz = Math.min(p.z - f[1] + 0.8, f[3] + 0.8 - p.z);
      if (dx < dz) this.ballV.x *= -0.8;
      else this.ballV.y *= -0.8;
      p.x += this.ballV.x * dt * 2;
      p.z += this.ballV.y * dt * 2;
    }
    const lim = f[2] + 20;
    if (Math.abs(p.x) > lim) this.ballV.x = -Math.abs(this.ballV.x) * Math.sign(p.x);
    if (p.z > f[3] + 22 || p.z < f[1] - 14) this.ballV.y = -Math.abs(this.ballV.y) * Math.sign(p.z - f[3]);
    this.ballV.multiplyScalar(Math.pow(0.35, dt));
    this.ball.rotation.x += (this.ballV.y * dt) / 0.62;
    this.ball.rotation.z -= (this.ballV.x * dt) / 0.62;
    p.y = 0.62 + Math.abs(Math.sin(p.x * 0.6 + p.z * 0.6)) * Math.min(1, this.ballV.length() / 10) * 0.6;
    this.shadowDirty = true;
  }

  /** The share picture never shows the name: the cloth goes back on for the photo. */
  snapshot(): string {
    const b = this.built;
    const plate = this.plate;
    let extra: Group | null = null;
    if (plate) plate.visible = false;
    if (b && (!this.cloth || !this.cloth.visible)) extra = this.cloak(b);
    // A tall picture with the building in its middle, whatever shape the window is.
    this.photo = { w: 540, h: 960, density: 2, box: new DOMRect(0, 150, 540, 480) };
    this.boxAt = null;
    this.resize();
    this.draw();
    const url = this.canvas.toDataURL("image/jpeg", 0.93);
    this.photo = null;
    this.boxAt = null;
    if (extra && b) {
      b.group.remove(extra);
      scrap(extra);
    }
    if (plate) plate.visible = true;
    this.resize();
    this.draw();
    return url;
  }

  /** For the test scripts: what is being drawn. */
  stats() {
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this.shadowDirty = true;
    this.draw();
    const { calls, triangles } = this.renderer.info.render;
    this.renderer.info.autoReset = true;
    return { calls, triangles, quality: this.quality, density: this.density };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const f of this.offs) f();
    document.documentElement.style.cursor = "";
    tellQuality(null);
    this.post?.dispose();
    this.sky.dispose();
    this.glows.dispose();
    scrap(this.scene);
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

/** The company's name on the sign, drawn once the day is finished; it glows at night. */
function namePlate(name: string, s: Built["sign"]): Mesh {
  const W = 2048;
  const H = Math.round((W * s.h) / s.w);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    let size = H * 0.66;
    const font = () => (g.font = `700 ${size}px -apple-system, "SF Pro Display", Inter, system-ui, sans-serif`);
    font();
    while (g.measureText(name).width > W * 0.88 && size > 24) {
      size -= 6;
      font();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255, 190, 60, 0.75)";
    g.shadowBlur = size * 0.2;
    g.fillStyle = "#123a8c";
    g.fillText(name, W / 2, H * 0.53);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  const m = new Mesh(new PlaneGeometry(s.w, s.h), new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  m.position.set(s.x, s.y + s.h / 2, s.z + 0.03);
  m.renderOrder = 2;
  return m;
}
