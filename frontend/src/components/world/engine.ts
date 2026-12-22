// Skyline's one 3D world (phase 25, Parts A, C and E). The garden and the
// building share one grid, one camera and one light. Loaded only with the
// game (a dynamic import).
//
// - The canvas covers the page behind the panels; the camera frames the
//   building inside the game's stage box (a view offset), so the building
//   scrolls with the page while sky and ground stay one picture.
// - Pixel look: drawn at about one pixel per 2.5 CSS pixels and scaled up
//   with hard edges.
// - Idle: clouds drift at about 15 frames a second; full speed only while
//   something moves. Paused when the tab is hidden. Slow frames drop detail
//   (bigger pixels, no shadows, no near studs) before the frame rate drops.
// - Everything you can tap reacts with one small, physical animation. These
//   are decoration only: no points, counts or prizes, and taps never take
//   the keyboard focus (pointerdown is cancelled outside the panels).
// - Reduced motion: no drift, no effects; taps only highlight.
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Box3,
  DoubleSide,
  Raycaster,
  RepeatWrapping,
  BackSide,
  PointLight,
  SpotLight,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { bodies, dusk, getDaylight, onDaylight, type Daylight } from "../../lib/daylight";
import { OUTLINE, SOLID, piece } from "./kit";
import { Garden } from "./garden";
import { COINS_FOR_TIER, CoinPile } from "./coins";
import { shop, stall, type Built, type StallVersion } from "./models";
import { BUILDING_LOW, buildingFor, figure, makeBuilding } from "./buildings";
import { makeFeature, type Feature } from "./features";

const SKY_DAY = [0x3d8de0, 0x78b8ef, 0xbde3f8];
const SKY_NIGHT = [0x0b1534, 0x18245e, 0x333a7d];
// Phase 26: the sunset in deep orange and purple, the sunrise in pink and pale gold.
const SKY_DUSK = [0x3b2f86, 0xc4508a, 0xff8a3c];
const SKY_DAWN = [0x6f7cc4, 0xf2a6c2, 0xffe0a6];
const HILITE = new MeshBasicMaterial({ color: 0xfff3c0, side: OUTLINE.side });

const ease = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
function studsOff(root: Object3D) {
  root.traverse((o) => {
    if (o.userData.studs) o.visible = false;
  });
}

/** A fixed number from 0 to 1 for each index (the order the windows light in). */
const hash01 = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
};
const bounce = (t: number) => Math.sin(Math.PI * clamp01(t)) * (1 - clamp01(t)) * 2.2;

export interface WorldOptions {
  reduced: boolean;
  onSlow?: () => void;
  /** The game's stage box: the building is framed inside it. */
  frame: () => DOMRect | null;
  version?: StallVersion;
}

interface Anim {
  until: number;
  step: (now: number) => boolean | void; // return true when done early
  end: () => void;
  done: () => void;
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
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

function burstTexture(): CanvasTexture {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  for (const [r, a] of [[1, 0.18], [0.7, 0.3], [0.42, 0.55], [0.2, 0.9]] as [number, number][]) {
    g.fillStyle = `rgba(255,226,140,${a})`;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (Math.hypot(x + 0.5 - s / 2, y + 0.5 - s / 2) <= r * (s / 2)) g.fillRect(x, y, 1, 1);
  }
  const t = new CanvasTexture(c);
  t.magFilter = t.minFilter = NearestFilter;
  return t;
}

export class WorldEngine {
  canvas: HTMLCanvasElement;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(36, 1, 0.5, 2000);
  private garden: Garden;
  private stage = new Group(); // the building, on the lawn at the origin
  private built: Built | null = null;
  private stageN = 0;
  private version: StallVersion;
  private key: DirectionalLight;
  private hemi: HemisphereLight;
  private rim: DirectionalLight;
  // Night light for the building only (phase 26): its own body and outline
  // materials, a soft front fill and two warm lights from its lamps.
  private body = SOLID.clone();
  private edge = new MeshBasicMaterial({ color: 0x1b1d2a, side: BackSide });
  private studMats: MeshStandardMaterial[] = [];
  private fill = new SpotLight(0xc6d4ff, 0, 0, 0.55, 0.7, 0);
  private warm = [new PointLight(0xffb45c, 0, 16, 1.2), new PointLight(0xffc070, 0, 12, 1.2)];
  private burst: Sprite;
  private wave: Mesh;
  private shutter: Mesh;
  private ball: Mesh;
  private ballV = new Vector2();
  private dust: Sprite[] = [];
  private anims: Anim[] = [];
  private raf = 0;
  private lastDraw = 0;
  private lastTick = 0;
  private yaw = 0;
  private tilt = new Vector2(); // mouse parallax
  private dist = 60;
  private push = 1; // the camera's push-in for the best result
  private timeScale = 1;
  private px = 2.5;
  private reduced: boolean;
  private opts: WorldOptions;
  private light = false;
  private frames: number[] = [];
  private slowSteps = 0;
  private lampOn = new Map<Object3D, boolean>();
  private windowsOn = new Map<Object3D, boolean>();
  private night = 0;
  private hovered: Object3D | null = null;
  private ray = new Raycaster();
  private drag: { x: number; y: number; yaw: number; moved: boolean } | null = null;
  private offDay: () => void;
  private disposed = false;
  private closed = false; // the shutter is down (a turn scored 0)
  // Phase 26: the sign wears a cloth during play; the name comes only with the finish.
  private cloth: Group | null = null;
  private plate: Mesh | null = null;
  private revealed: string | null = null;
  // Phase 26: the coin pile, cracks that stay, gold stars for each 100, and a camera shake.
  private coins!: CoinPile;
  private stars = 0;
  private starRow = new Group();
  private cracks = 0;
  private shake = 0;
  private tappedCoin = -1;
  // Phase 26: the building follows a hidden level (0 to 20); each question
  // adds its own upgrade in its own place; a crowd grows with the building.
  private levelMode = false;
  private level = 0;
  private features: (number | null)[] = [null, null, null, null, null];
  private featureRoot = new Group();
  private featureTicks: ((t: number) => void)[] = [];
  private featureLamps: Mesh[] = [];
  private crowdRoot = new Group();
  private crowdTick: ((t: number) => void) | null = null;
  private still = false;
  private pan = 0;
  private reach = 0; // how far the upgrades on the lawn stand from the middle // the ending's camera glide along the street
  private focus = new Vector3(); // the reveal leans towards the sign
  private focusK = 0;
  private pull = 1;
  private streetRoot = new Group();
  private bandsHigh = 10;

  constructor(host: HTMLElement, opts: WorldOptions) {
    this.opts = opts;
    this.reduced = opts.reduced;
    this.version = opts.version ?? 1;
    const phone = Math.min(window.innerWidth, window.innerHeight) < 600;
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = "world-canvas";
    host.appendChild(this.canvas);
    this.light = softwareGl(this.renderer.getContext());
    if (this.light) this.lighten();

    this.scene.fog = new Fog(0xbde3f8, 140, 520);
    this.garden = new Garden({ phone });
    this.coins = new CoinPile(this.light);
    this.scene.add(this.garden.root, this.stage, this.coins.root, this.starRow, this.featureRoot, this.crowdRoot, this.streetRoot);

    this.hemi = new HemisphereLight(0xcfe6ff, 0x5a8a4a, 1.1);
    this.key = new DirectionalLight(0xfff1d6, 2.2);
    this.key.castShadow = !this.light;
    this.key.shadow.mapSize.set(1024, 1024);
    const sc = this.key.shadow.camera;
    sc.left = -26;
    sc.right = 26;
    sc.top = 26;
    sc.bottom = -26;
    sc.near = 1;
    sc.far = 200;
    this.key.shadow.bias = -0.0008;
    this.rim = new DirectionalLight(0xbfd8ff, 0.6);
    this.scene.add(this.hemi, this.key, this.key.target, this.rim, this.fill, this.fill.target, ...this.warm);

    const bt = burstTexture();
    this.burst = new Sprite(new SpriteMaterial({ map: bt, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.burst.visible = false;
    this.wave = new Mesh(new RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    this.wave.position.y = 0.3;
    this.wave.visible = false;
    this.shutter = new Mesh(new BoxGeometry(1, 1, 0.3), new MeshStandardMaterial({ map: shutterSlats(), flatShading: true }));
    this.shutter.visible = false;
    this.ball = new Mesh(new SphereGeometry(0.9, 14, 10), new MeshStandardMaterial({ color: 0xe9504a, flatShading: true, roughness: 0.5 }));
    this.ball.position.set(9, 0.9, 10);
    this.ball.castShadow = true;
    this.scene.add(this.burst, this.wave, this.shutter, this.ball);
    const dustTex = burstTexture();
    for (let i = 0; i < 6; i++) {
      const d = new Sprite(new SpriteMaterial({ map: dustTex, color: 0xb8ad98, transparent: true, depthWrite: false, opacity: 0 }));
      d.visible = false;
      this.dust.push(d);
      this.scene.add(d);
    }

    this.offDay = onDaylight((d) => this.applyDaylight(d));
    this.applyDaylight(getDaylight());
    this.resize();
    window.addEventListener("resize", this.onResize);
    window.addEventListener("scroll", this.onScroll, { capture: true, passive: true });
    document.addEventListener("pointerdown", this.onDown, { capture: true });
    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("pointerup", this.onUp);
    document.addEventListener("visibilitychange", this.onVisible);
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------- Size and framing ----------

  private onResize = () => this.resize();
  private onScroll = () => this.kick();

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const portrait = h > w;
    const want = Math.min(w, h) < 600 ? 2.5 : 2.5;
    this.px = Math.max(this.px, want);
    this.renderer.setSize(Math.ceil(w / this.px), Math.ceil(h / this.px), false);
    this.camera.fov = portrait ? 48 : 36;
    this.camera.aspect = w / h;
    this.placeCamera();
    this.applyDaylight(getDaylight());
  }

  private framing() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const r = this.opts.frame();
    const box = r && r.width > 40 && r.height > 40 ? r : new DOMRect(0, h * 0.15, w, h * 0.5);
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height * 0.64;
    // The model's radius spans a little under half the box's smaller side.
    // The upgrades on the lawn (the grounds, the deliveries) are kept in view too.
    const radius = Math.max((this.built?.radius ?? 12) + (this.built ? this.coins.size * 0.55 : 0), this.reach * 0.9);
    const px = Math.max(60, 0.46 * Math.min(box.width, box.height));
    const vf = (this.camera.fov * Math.PI) / 180;
    this.dist = (radius * h) / (2 * px * Math.tan(vf / 2));
    return { cx, cy, w, h };
  }

  private placeCamera() {
    const { cx, cy, w, h } = this.framing();
    const portrait = h > w;
    const beta = ((portrait ? 8 : 9) * Math.PI) / 180 + this.tilt.y;
    const az = this.baseAz() + this.yaw + this.tilt.x;
    const d = this.dist * this.push * this.pull;
    const ty0 = Math.max(this.built?.height ?? 10, this.coins.height * 0.8) * 0.42;
    const tx0 = (this.built ? this.coins.root.position.x * (0.18 + 0.05 * this.coins.size) : 0) + this.pan;
    const tx = tx0 + (this.focus.x - tx0) * this.focusK;
    const tyf = ty0 + (this.focus.y - ty0) * this.focusK;
    const tz = this.focus.z * this.focusK;
    this.camera.position.set(tx + Math.sin(az) * Math.cos(beta) * d, tyf + Math.sin(beta) * d, tz + Math.cos(az) * Math.cos(beta) * d);
    if (this.shake > 0) {
      const now = performance.now();
      this.camera.position.x += Math.sin(now * 0.09) * this.shake * 0.7;
      this.camera.position.y += Math.sin(now * 0.131) * this.shake * 0.5;
    }
    this.camera.lookAt(tx, tyf, tz);
    this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    this.camera.updateProjectionMatrix();
    // How many degrees of sky sit between the horizon and the top of the free sky.
    const horizon = new Vector3(Math.sin(az) * -1000, this.camera.position.y, Math.cos(az) * -1000).project(this.camera);
    const hy = ((1 - horizon.y) / 2) * h;
    const topSafe = h * (portrait ? 0.24 : 0.27);
    this.bandsHigh = Math.max(3, ((hy - topSafe) / h) * this.camera.fov);
  }

  private baseAz() {
    return ((window.innerHeight > window.innerWidth ? 20 : 26) * Math.PI) / 180;
  }

  /** Where the building's top centre is on screen (for points flying out of it). */
  screenPoint(): { x: number; y: number } {
    const v = new Vector3(0, (this.built?.height ?? 10) * 0.7, 0).project(this.camera);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  }

  // ---------- Daylight ----------

  private applyDaylight(d: Daylight) {
    const p = d.p;
    this.night = p;
    const du = dusk(p);
    const dawn = d.path === "toDay";
    const glow = dawn ? SKY_DAWN : SKY_DUSK;
    // The sunrise's pink and gold show earlier and stronger than the sunset's colours.
    const w = dawn ? Math.min(1, Math.sqrt(du) * 1.25) : du;
    const mix = (i: number) => new Color(SKY_DAY[i]).lerp(new Color(SKY_NIGHT[i]), p).lerp(new Color(glow[i]), w * (0.45 + 0.3 * i));
    const sky = { top: mix(0), mid: mix(1), hor: mix(2) };
    this.garden.setDaylight(p, du, sky);
    const fog = this.scene.fog as Fog;
    fog.color.copy(sky.hor);
    // Low mist at sunrise: the far hills fade into the pale gold.
    fog.near = 140 - (dawn ? 105 : 30) * du;
    fog.far = 520 - (dawn ? 250 : 60) * du;
    // Sun and moon on their arcs: across the view, up to just under the top bar.
    const b = bodies(d);
    const hf = 2 * Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    const place = (spr: Sprite, glow: Sprite, at: [number, number], extra?: Sprite) => {
      // Across the view: screen right is a smaller angle from the camera's side.
      const az = this.baseAz() - (at[0] - 0.5) * hf * 0.9;
      const el = (((1 - at[1]) / 0.84) * this.bandsHigh * Math.PI) / 180;
      const v = new Vector3(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(700);
      spr.position.copy(v);
      glow.position.copy(v);
      if (extra) extra.position.copy(v);
      const show = at[1] < 1.3;
      spr.visible = glow.visible = show;
      if (extra) extra.visible = show;
      return v;
    };
    const sunV = place(this.garden.sun, this.garden.sunGlow, b.sun, this.garden.sunRays);
    const moonV = place(this.garden.moon, this.garden.moonGlow, b.moon);
    // One key light: the sun by day, the moon by night; long shadows at dusk.
    const fromSun = p < 0.5;
    const src = (fromSun ? sunV : moonV).clone().normalize();
    src.y = Math.max(0.28, src.y + (fromSun ? 0.45 : 0.55) - du * 0.3);
    src.normalize();
    this.key.position.copy(src.multiplyScalar(80));
    this.key.color.set(fromSun ? 0xfff1d6 : 0xc8d6ff).lerp(new Color(dawn ? 0xffd2a8 : 0xff7f3a), du * 0.75);
    this.key.intensity = (fromSun ? 2.3 : 1.15) * (1 - du * 0.35);
    this.hemi.color.set(0xcfe6ff).lerp(new Color(0x6f80c8), p);
    this.hemi.groundColor.set(0x5a8a4a).lerp(new Color(0x1d3442), p);
    this.hemi.intensity = 1.15 - p * 0.35;
    this.rim.color.set(0xbfd8ff).lerp(new Color(0x8fb0ff), p);
    this.rim.intensity = 0.5 + p * 0.5;
    this.rim.position.set(-30, 25, -40);
    this.lightModel();
    this.paintGlass();
    this.nightOnly();
    this.kick();
  }

  /** Searchlights and the like show only from dusk, fading in with the evening. */
  private nightOnly(only?: Object3D) {
    const k = clamp01((this.night - 0.25) / 0.35);
    for (const root of only ? [only] : [this.built?.group, this.featureRoot]) {
      root?.traverse((o) => {
        const m = (o as Mesh).material as Material | undefined;
        if (m && !Array.isArray(m) && typeof m.userData.nightOnly === "number") {
          m.opacity = m.userData.nightOnly * k;
          o.visible = k > 0.01;
        }
      });
    }
  }

  private paintGlass() {
    if (!this.built) return;
    // Windows light one by one through the sunset (each at its own moment), lamps first.
    const lit = clamp01((this.night - 0.3) / 0.12);
    this.built.glass.forEach((g, i) => {
      const at = 0.28 + 0.55 * hash01(i);
      const own = clamp01((this.night - at) / 0.04);
      const on = this.windowsOn.get(g) ?? false;
      const v = this.closed ? 0 : Math.max(own, on ? 1 : 0);
      const m = g.material as MeshStandardMaterial;
      m.emissive.setRGB(0.95 * v, 0.72 * v, 0.32 * v);
      m.color.set(v > 0.1 ? 0xffe2a0 : 0x9cc4dd);
    });
    for (const g of this.built.lamps) {
      const on = this.lampOn.get(g);
      const v = this.closed ? 0 : on === undefined ? lit : on ? 1 : 0;
      (g.material as MeshStandardMaterial).emissive.setRGB(1.0 * v, 0.8 * v, 0.42 * v);
    }
  }

  // ---------- The building ----------

  private make(stageN: number): Built {
    const b = this.levelMode ? this.byLevel(this.level) : stageN === 0 ? stall(this.version) : shop();
    this.cover(b);
    this.dress(b);
    return b;
  }

  /**
   * The building for a level. Within one type, more levels show more: a gold
   * band along the top, then a row of roof lights (better materials).
   */
  private byLevel(level: number): Built {
    const type = buildingFor(level);
    const b = makeBuilding(type, this.version);
    const sub = level - BUILDING_LOW[type];
    if (sub > 0 && type < 8) {
      const box = new Box3().setFromObject(b.group);
      const w = box.max.x - box.min.x;
      const d = box.max.z - box.min.z;
      const extra = piece((k) => {
        const y = Math.min(b.height - 0.6, box.max.y - 0.6);
        k.box(-w * 0.42, y, box.max.z - 1.2, w * 0.84, 0.35, 0.4, 0xe0b23a, { studs: false, edge: false });
        if (sub > 1) for (let x = -w * 0.38; x < w * 0.38; x += 2.2) k.box(x, y + 0.35, box.max.z - 1.1, 0.5, 0.5, 0.5, 0xfff1c4, { studs: false, edge: false });
        void d;
      });
      b.group.add(extra);
    }
    return b;
  }

  /** Where each question's upgrade goes, beside the current building. */
  private placeFeatures() {
    const b = this.built;
    if (!b) return;
    const box = new Box3().setFromObject(b.group);
    const door = b.door;
    const at = [
      new Vector3(door.x, 0, door.z + 0.3),
      new Vector3(box.min.x - 5.5, 0, (box.min.z + Math.min(box.max.z, 4)) / 2),
      new Vector3(box.max.x + 6, 0, Math.min(box.min.z + 3, -3)),
      new Vector3(0, b.roof ?? b.height, Math.min(0, door.z - 3)),
      new Vector3(Math.min(box.min.x, -6) - 2, 0, door.z + 9),
    ];
    this.featureRoot.children.forEach((g) => {
      const q = g.userData.q as number;
      g.position.copy(at[q - 1]);
    });
    // The shed's crooked sign is straightened by any answer on the first question.
    if (b.crooked && this.features[0] !== null) b.crooked.rotation.z = 0;
    this.reach = 0;
    this.featureRoot.children.forEach((g) => {
      if ((g.userData.q as number) === 4) return; // the roof is above the building
      this.reach = Math.max(this.reach, Math.hypot(g.position.x, g.position.z) + 5);
    });
  }

  private addFeature(q: number, tier: number): Group | null {
    const f: Feature | null = makeFeature(q, tier);
    if (!f) return null;
    f.group.userData.q = q;
    this.featureRoot.add(f.group);
    if (f.tick) this.featureTicks.push(f.tick);
    if (f.lamps) {
      this.featureLamps.push(...f.lamps);
      for (const l of f.lamps) (l.material as MeshStandardMaterial).emissive.setRGB(1, 0.8, 0.42);
    }
    this.dressGroup(f.group);
    return f.group;
  }

  private dressGroup(g: Object3D) {
    if (this.light) studsOff(g);
    this.nightOnly(g);
    g.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      if (m.material === SOLID) m.material = this.body;
      else if (m.material === OUTLINE) m.material = this.edge;
    });
  }

  /** The crowd grows with the building: scarcely anyone at first, busy streets at the top. */
  private placeCrowd() {
    const want = [0, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20][Math.max(0, Math.min(20, this.level))];
    const have = this.crowdRoot.children.length;
    for (let i = have; i < want; i++) {
      const f = figure(40 + i * 5);
      f.userData.i = i;
      this.dressGroup(f);
      this.crowdRoot.add(f);
    }
    const b = this.built;
    const z0 = (b?.door.z ?? 3) + 4;
    const span = Math.max(10, (b?.radius ?? 10) * 1.1);
    this.crowdTick = (t) => {
      this.crowdRoot.children.forEach((f) => {
        const i = f.userData.i as number;
        const dir = i % 2 ? 1 : -1;
        const k = ((t * 0.05 * (0.7 + (i % 3) * 0.2) + i * 0.137) % 1) * 2 - 1;
        f.position.set(k * span * dir, Math.abs(Math.sin(t * 6 + i)) * 0.12, z0 + (i % 4) * 1.6);
        f.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      });
    };
  }

  /** Straight to a scene (a refresh, the test tools, or the end): level, upgrades and coins. */
  world(state: { level: number; features: (number | null)[]; tiers: number[] }) {
    this.levelMode = true;
    this.level = Math.max(0, Math.min(20, state.level));
    this.featureRoot.clear();
    this.featureTicks = [];
    this.featureLamps = [];
    this.features = [null, null, null, null, null];
    this.reach = 0;
    state.features.forEach((tier, i) => {
      if (tier === null || tier > 3) return;
      this.features[i] = tier;
      this.addFeature(i + 1, tier);
    });
    this.stage.clear();
    this.built = this.make(0);
    this.stage.add(this.built.group);
    this.placePile();
    this.placeFeatures();
    this.placeCrowd();
    this.coins.set(0);
    this.setCoins(state.tiers);
    this.stars = 0;
    this.starRow.clear();
    for (const t of state.tiers) if (t === 0) this.addStar();
    this.closed = false;
    this.shutter.visible = false;
    this.paintGlass();
    this.kick();
  }

  /**
   * A question's own upgrade arrives in its place (after the coins). The
   * 25 is small and gentle; a 0 brings nothing at all (see nothing()).
   */
  feature(q: number, tier: number): Promise<void> {
    this.levelMode = true;
    if (tier > 3) return this.nothing();
    if (q < 1 || q > 5 || this.features[q - 1] !== null) return Promise.resolve();
    this.features[q - 1] = tier;
    const g = this.addFeature(q, tier);
    this.placeFeatures();
    if (!g) return Promise.resolve();
    if (this.reduced) {
      this.kick();
      return Promise.resolve();
    }
    const ms = [1200, 1000, 800, 600][tier];
    const parts = g.children;
    return this.run(ms, (t) => {
      parts.forEach((c, i) => {
        const k = clamp01(t * 1.4 - (i / Math.max(1, parts.length)) * 0.4);
        c.visible = k > 0;
        c.scale.setScalar(Math.max(0.001, k < 1 ? ease(k) * (1 + 0.15 * Math.sin(k * Math.PI)) : 1));
      });
    }).then(() => parts.forEach((c) => (c.visible = true, c.scale.setScalar(1))));
  }

  /**
   * A 0 changes nothing, and that is the joke (about 1.5 seconds): the world
   * goes still, a fly lands on the sign, rubs its legs and leaves, and a leaf
   * rolls past. No coins, nothing built, nothing taken away.
   */
  nothing(): Promise<void> {
    const b = this.built;
    if (!b || this.reduced) return Promise.resolve();
    const s = b.sign ?? { x: 0, y: b.height * 0.6, z: b.door.z, w: 4, h: 1.5 };
    const fly = new Group();
    const body = new Mesh(new SphereGeometry(0.32, 8, 6), new MeshStandardMaterial({ color: 0x15161c, flatShading: true }));
    body.scale.set(1.5, 1, 1);
    const wingMat = new MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.7, side: DoubleSide });
    const wings = [-1, 1].map((side) => {
      const w = new Mesh(new PlaneGeometry(0.7, 0.35), wingMat);
      w.position.set(-0.1, 0.25, side * 0.25);
      w.rotation.x = Math.PI / 2;
      fly.add(w);
      return w;
    });
    fly.add(body);
    const leaf = piece((k) => k.box(-0.5, 0, -0.35, 1.0, 0.12, 0.7, 0x7aa83a, { studs: false }));
    this.dressGroup(leaf);
    this.scene.add(fly, leaf);
    const land = new Vector3(s.x + s.w * 0.25, s.y + s.h + 0.35, s.z + 0.2);
    const from = new Vector3(land.x - 26, land.y + 6, land.z + 10);
    const to = new Vector3(land.x + 24, land.y + 10, land.z + 4);
    const lz = b.door.z + 5;
    this.still = true;
    this.timeScale = 0;
    return this.run(1500, (t) => {
      const flap = Math.sin(t * 160) * 0.6;
      if (t < 0.4) {
        const k = t / 0.4;
        fly.position.lerpVectors(from, land, 1 - (1 - k) ** 2);
        fly.position.y += Math.sin(k * 9) * 0.6 * (1 - k);
        wings.forEach((w, i) => (w.rotation.y = (i ? 1 : -1) * flap));
      } else if (t < 0.72) {
        // It rubs its legs: a tiny shuffle, wings still.
        fly.position.copy(land);
        fly.rotation.y = Math.sin(t * 60) * 0.12;
        body.position.y = Math.abs(Math.sin(t * 70)) * 0.05;
        wings.forEach((w) => (w.rotation.y = 0));
      } else {
        const k = (t - 0.72) / 0.28;
        fly.position.lerpVectors(land, to, k * k);
        wings.forEach((w, i) => (w.rotation.y = (i ? 1 : -1) * flap));
      }
      leaf.position.set(-18 + t * 34, 0.2 + Math.abs(Math.sin(t * 14)) * 0.3, lz);
      leaf.rotation.z = -t * 14;
    }).then(() => {
      this.scene.remove(fly, leaf);
      this.still = false;
      this.timeScale = 1;
      this.kick();
    });
  }

  /**
   * The building grows (about 2.5 seconds, a tap skips it): the old one
   * bursts into blocks, scaffolding snaps up, floors stack one by one,
   * windows light upwards and the roof lands with a thud. A bigger jump
   * is a bigger show. Nothing is taken away: upgrades, coins and stars stay.
   */
  async grow(level: number): Promise<void> {
    this.levelMode = true;
    const to = Math.max(this.level, Math.min(20, level));
    if (to === this.level && this.built) return;
    const jump = buildingFor(to) - buildingFor(this.level);
    this.level = to;
    const old = this.built;
    if (this.reduced || !old) {
      this.show(0);
      this.placeFeatures();
      this.placeCrowd();
      return;
    }
    const ms = 1700 + Math.min(3, Math.max(0, jump)) * 280;
    // 1. The old building bursts into blocks.
    const parts0 = old.group.children.slice();
    const dirs = parts0.map((_, i) => new Vector3(Math.sin(i * 2.4) * 6, 4 + (i % 3) * 2, Math.cos(i * 2.4) * 6));
    await this.run(ms * 0.22, (t) => {
      parts0.forEach((c, i) => {
        c.position.set(dirs[i].x * t, dirs[i].y * t - 20 * t * t, dirs[i].z * t);
        c.rotation.x = t * (i % 2 ? 2 : -2);
        c.scale.setScalar(Math.max(0.01, 1 - t * 0.9));
      });
    });
    this.stage.clear();
    this.built = this.make(0);
    const b = this.built;
    this.placePile();
    this.placeFeatures();
    this.placeCrowd();
    this.closed = false;
    this.shutter.visible = false;
    // 2. Scaffolding snaps up around the new building.
    const box = new Box3().setFromObject(b.group);
    const scaffold = piece((k) => {
      const h = Math.min(box.max.y, b.height + 1);
      for (const x of [box.min.x - 0.8, box.max.x + 0.4]) for (const z of [box.min.z - 0.8, box.max.z + 0.4]) k.box(x, 0, z, 0.35, h, 0.35, 0xc9a24a, { studs: false });
      for (let y = 3; y < h; y += 3) {
        k.box(box.min.x - 0.8, y, box.max.z + 0.4, box.max.x - box.min.x + 1.6, 0.25, 0.6, 0xa97f3a, { studs: false, edge: false });
        k.box(box.max.x + 0.4, y, box.min.z - 0.8, 0.6, 0.25, box.max.z - box.min.z + 1.6, 0xa97f3a, { studs: false, edge: false });
      }
    });
    this.stage.add(scaffold, b.group);
    const layers = b.layers.length ? b.layers : [b.group];
    const others = b.group.children.filter((c) => !layers.includes(c as Group));
    const glass = [...b.glass].sort((a, c) => a.position.y - c.position.y);
    layers.forEach((l) => (l.visible = false));
    others.forEach((o) => (o.visible = false));
    let thud = false;
    await this.run(ms * 0.78, (t) => {
      scaffold.scale.y = Math.max(0.01, ease(clamp01(t / 0.15)));
      scaffold.visible = t < 0.92;
      // 3. Floors stack one by one; the last (the roof) lands with a thud.
      layers.forEach((l, i) => {
        const at = 0.1 + (i / layers.length) * 0.6;
        const k = clamp01((t - at) / 0.14);
        l.visible = k > 0;
        l.position.y = (1 - ease(k)) * (i === layers.length - 1 ? 14 : 6);
        if (i === layers.length - 1 && k >= 1 && !thud) {
          thud = true;
          this.puff(new Vector3(0, 0, b.door.z), 0);
        }
      });
      if (thud) this.shake = Math.max(0, 0.6 - (t - 0.72) * 4);
      // 4. Windows light upwards.
      const lit = clamp01((t - 0.55) / 0.35);
      glass.forEach((g, i) => {
        const v = i / Math.max(1, glass.length) < lit ? 1 : 0;
        (g.material as MeshStandardMaterial).emissive.setRGB(0.95 * v, 0.72 * v, 0.32 * v);
      });
      others.forEach((o) => (o.visible = t > 0.8));
      if (thud) this.puff(new Vector3(0, 0, b.door.z), (t - 0.72) * 3);
    });
    this.stage.remove(scaffold);
    layers.forEach((l) => {
      l.visible = true;
      l.position.y = 0;
    });
    others.forEach((o) => (o.visible = true));
    this.shake = 0;
    this.dust.forEach((d) => (d.visible = false));
    this.paintGlass();
    b.person && (b.person.visible = false);
    this.spawnWave(30 + jump * 12, 0xfff1c0, 900);
  }

  /** The level shown now (for the page's label). */
  get levelNow() {
    return this.level;
  }

  /**
   * The ending: the camera pulls back to a street with the building after
   * each turn, glides from the first to your finished one, which lights up
   * with everything you earned. Then the reveal.
   */
  async ending(levels: number[]): Promise<void> {
    if (!this.built || !levels.length) return;
    // The last turn's growth comes here (the turns before it grew on "next").
    const last = levels[levels.length - 1];
    if (last > this.level) await this.grow(last);
    if (levels.length < 2) return;
    this.streetRoot.clear();
    const earlier = levels.slice(0, -1);
    let x = -(this.built.radius + 4);
    for (let i = earlier.length - 1; i >= 0; i--) {
      const lv = earlier[i];
      const b = makeBuilding(buildingFor(lv), this.version);
      this.dress(b);
      const s = 0.55;
      x -= b.radius * s;
      b.group.scale.setScalar(s);
      b.group.position.set(x, 0, -4);
      x -= b.radius * s + 3;
      this.streetRoot.add(b.group);
    }
    // dress() above was for the street's copies; the night light follows the final building again.
    this.dress(this.built);
    const far = x;
    if (this.reduced) {
      this.pan = 0;
      this.pull = 1;
      this.lightAll();
      return;
    }
    await this.run(4200, (t) => {
      // Pull back and start at the shed, then glide along to the finished building.
      const k = ease(clamp01(t / 0.85));
      this.pull = 1 + 0.9 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5) * (1 - clamp01((t - 0.7) / 0.3));
      this.pan = far * 0.85 * (1 - k);
      if (t > 0.85) this.lightAll(clamp01((t - 0.85) / 0.15));
    });
    this.pan = 0;
    this.pull = 1;
    this.lightAll();
  }

  private lightAll(v = 1) {
    for (const g of this.built?.glass ?? []) (g.material as MeshStandardMaterial).emissive.setRGB(0.95 * v, 0.72 * v, 0.32 * v);
    for (const l of [...(this.built?.lamps ?? []), ...this.featureLamps]) (l.material as MeshStandardMaterial).emissive.setRGB(1 * v, 0.8 * v, 0.42 * v);
    this.kick();
  }

  /** The pile stands front right of the building, clear of its door and path. */
  private placePile() {
    const r = this.built?.radius ?? 11;
    this.coins.root.position.set(r * 0.55 + 5.5, 0, 6);
    this.starRow.position.set(0, (this.built?.roof ?? this.built?.height ?? 10) + 1.2, 1.5);
  }

  /** Straight to the pile for these results (a refresh or the test tools). */
  setCoins(tiers: number[]) {
    this.coins.set(tiers.reduce((a, t) => a + (COINS_FOR_TIER[t] ?? 0), 0));
    this.kick();
  }

  /** A canvas cloth tied over the sign, or the name once it is revealed. */
  private cover(b: Built) {
    this.cloth = null;
    this.plate = null;
    const s = b.sign;
    if (!s) return;
    if (this.revealed) {
      this.plate = namePlate(this.revealed, s);
      (this.plate.material as MeshBasicMaterial).opacity = 1;
      b.group.add(this.plate);
      return;
    }
    const x0 = s.x - s.w / 2 - 0.35;
    const w = s.w + 0.7;
    this.cloth = piece((k) => {
      k.box(x0, s.y - 0.7, s.z + 0.05, w, s.h + 1.0, 0.2, CLOTH, { studs: false });
      const folds = Math.max(3, Math.round(w / 1.6));
      for (let i = 1; i < folds; i++) k.box(x0 + (i * w) / folds - 0.12, s.y - 0.7, s.z + 0.25, 0.24, s.h + 1.0, 0.12, CLOTH_FOLD, { studs: false, edge: false });
      k.box(x0 - 0.1, s.y + s.h + 0.1, s.z, w + 0.2, 0.3, 0.5, ROPE, { studs: false });
    });
    b.group.add(this.cloth);
  }

  /**
   * The reveal (phase 26): the lights go down, the cloth drops, and the real
   * name lights up on the sign. About two seconds; a tap skips to the end.
   */
  async reveal(name: string): Promise<void> {
    if (this.revealed === name) return;
    this.revealed = name;
    const s = this.built?.sign;
    if (!this.built || !s) return;
    await document.fonts?.load('800 40px "Baloo 2"').catch(() => undefined);
    if (this.disposed || !this.built) return;
    const cloth = this.cloth;
    this.plate = namePlate(name, s);
    this.built.group.add(this.plate);
    const mat = this.plate.material as MeshBasicMaterial;
    if (this.reduced) {
      if (cloth) cloth.visible = false;
      mat.opacity = 1;
      this.kick();
      return;
    }
    const lights = [this.hemi, this.key, this.rim];
    const base = lights.map((l) => l.intensity);
    const dim = (k: number) => lights.forEach((l, i) => (l.intensity = base[i] * (1 - 0.55 * k)));
    // The camera leans in towards the sign while the name lights up, then settles back.
    this.focus.set(s.x, s.y + s.h / 2, s.z);
    await this.run(3000, (t) => {
      const lean = t < 0.2 ? ease(t / 0.2) : t < 0.8 ? 1 : 1 - ease((t - 0.8) / 0.2);
      this.focusK = lean;
      this.push = 1 - 0.45 * lean;
      dim(t < 0.18 ? ease(t / 0.18) : t < 0.75 ? 1 : 1 - ease((t - 0.75) / 0.25));
      const drop = clamp01((t - 0.2) / 0.22);
      if (cloth) {
        cloth.position.y = -easeIn(drop) * (s.y + 0.5);
        cloth.position.z = drop * 1.2;
        cloth.visible = drop < 1;
      }
      mat.opacity = ease(clamp01((t - 0.38) / 0.18));
      this.plate?.scale.setScalar(0.92 + 0.08 * ease(clamp01((t - 0.38) / 0.25)));
    });
    dim(0);
    this.push = 1;
    this.focusK = 0;
  }

  /** The building wears its own materials, so night light reaches it and not the garden. */
  private dress(b: Built) {
    this.studMats = [];
    if (this.light) studsOff(b.group);
    this.nightOnly(b.group);
    b.group.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      if (m.material === SOLID) m.material = this.body;
      else if (m.material === OUTLINE) m.material = this.edge;
      else if ((m as InstancedMesh).isInstancedMesh && m.material instanceof MeshStandardMaterial) this.studMats.push(m.material);
    });
    this.lightModel();
  }

  /**
   * Night (and dawn and dusk): lift the building's darkest colours, give it a
   * cool bright edge, light its front softly and let its lamps warm the walls
   * and grass near them. The sky, garden and moon keep their mood.
   */
  private lightModel() {
    const p = this.night;
    const du = dusk(p);
    const n = clamp01(Math.max((p - 0.25) / 0.75, du * 0.8));
    const lift = new Color(0x56658f).multiplyScalar(0.15 * n);
    this.body.emissive.copy(lift);
    for (const m of this.studMats) m.emissive.copy(lift);
    // 0x8fa8ec at 85%: about 3.7:1 against the night lawn (measured 40,61,79).
    this.edge.color.set(0x1b1d2a).lerp(new Color(0x8fa8ec), 0.85 * n);
    const h = this.built?.height ?? 10;
    const az = this.baseAz();
    this.fill.position.set(Math.sin(az) * 40, h * 1.1 + 10, Math.cos(az) * 40);
    this.fill.target.position.set(0, h * 0.4, 0);
    this.fill.intensity = 0.75 * n;
    const lit = this.closed ? 0 : clamp01((p - 0.45) / 0.4);
    const front = this.built?.door ?? new Vector3(0, 0, 3);
    this.warm[0].position.set(front.x, 3, front.z + 2.5);
    this.warm[0].intensity = 3.2 * lit;
    const lamp = this.built?.lamps[0];
    if (lamp) {
      lamp.updateWorldMatrix(true, false);
      lamp.getWorldPosition(this.warm[1].position);
      this.warm[1].position.z += 1;
      this.warm[1].intensity = 2.6 * lit;
    } else this.warm[1].intensity = 0;
  }

  show(stageN: number) {
    this.stageN = stageN;
    this.stage.clear();
    if (stageN < 0) {
      // The garden alone (for the stills behind other pages).
      this.built = null;
      this.kick();
      return;
    }
    this.built = this.make(Math.min(1, stageN));
    this.stage.add(this.built.group);
    this.placePile();
    this.closed = false;
    this.shutter.visible = false;
    this.paintGlass();
    this.kick();
  }

  setVersion(v: StallVersion) {
    this.version = v;
    this.show(this.stageN);
  }

  /** The stall packs away and the shop is built up, layer by layer. The camera keeps the building in view. */
  async upgrade(stageN: number): Promise<void> {
    if (this.reduced || !this.built) {
      this.show(stageN);
      return;
    }
    const old = this.built;
    await this.run(650, (t) => {
      old.group.children.forEach((c, i) => {
        const k = clamp01(t * 1.6 - i * 0.04);
        c.position.y = -easeIn(k) * 14;
        c.scale.setScalar(Math.max(0.01, 1 - k * 0.6));
      });
    });
    this.stageN = stageN;
    this.stage.clear();
    this.built = this.make(Math.min(1, stageN));
    this.placePile();
    this.closed = false;
    this.shutter.visible = false;
    this.paintGlass();
    const parts = this.built.group.children;
    parts.forEach((c) => (c.visible = false));
    this.stage.add(this.built.group);
    await this.run(1300, (t) => {
      parts.forEach((c, i) => {
        const at = (i / parts.length) * 0.7;
        const k = clamp01((t - at) / 0.3);
        c.visible = k > 0;
        c.position.y = (1 - ease(k)) * 9;
        c.scale.setScalar(0.6 + 0.4 * ease(k));
      });
    });
    parts.forEach((c) => {
      c.visible = true;
      c.position.y = 0;
      c.scale.setScalar(1);
    });
    this.built.person && (this.built.person.visible = false);
    this.spawnWave(30, 0xfff1c0, 900);
  }

  setBall(colour: string) {
    (this.ball.material as MeshStandardMaterial).color.set(colour);
    this.kick();
  }

  /** The lamp dims as the clock runs down: no longer the only clock (the number is). */
  setLamp(level: number, warn: boolean) {
    if (!this.built) return;
    for (const g of this.built.lamps) {
      const v = clamp01(level) * (warn ? 0.7 : 1);
      (g.material as MeshStandardMaterial).emissive.setRGB(1.0 * v, (warn ? 0.45 : 0.8) * v, 0.42 * v);
    }
    this.kick();
  }

  // ---------- Results (Part E) ----------

  /**
   * The reaction matches the tier (phase 26): coins pour onto the pile, a
   * few for 25 up to a landslide for 100; 85 cracks the lawn a little, 100
   * gets its own moment. Nothing is random and nothing is taken away.
   */
  radiance(tier: number): Promise<void> {
    if (!this.built) return Promise.resolve();
    const add = COINS_FOR_TIER[tier] ?? 0;
    if (this.reduced) {
      if (tier === 4 && !this.levelMode) this.closeUp();
      this.coins.set(this.coins.count + add);
      if (tier <= 1) this.crackNow(tier === 0, 1);
      if (tier === 0) this.addStar();
      this.kick();
      return Promise.resolve();
    }
    const b = this.built;
    const h = b.height;
    if (tier === 0) return this.hundred(b, add);
    if (tier === 1) {
      const pour = this.coins.pour(add, false);
      const c = this.coins.crack(false, this.cracks++);
      const m = c.mesh.material as MeshBasicMaterial;
      this.spawnBurst(h * 0.5, 22, 900);
      return this.run(1500, (t) => {
        pour(t);
        m.opacity = clamp01((t - 0.55) / 0.15);
        this.shake = t > 0.55 && t < 0.75 ? 0.25 * (1 - (t - 0.55) / 0.2) : 0;
        b.layers.forEach((l, i) => (l.position.y = bounce(t * 1.8 - i * 0.12) * 0.7));
      }).then(() => {
        this.shake = 0;
        m.opacity = 1;
      });
    }
    if (tier === 2) {
      const pour = this.coins.pour(add, false);
      this.spawnBurst(h * 0.5, 12, 500);
      return this.run(1000, (t) => {
        pour(t);
        b.group.position.y = bounce(t) * 0.4;
      });
    }
    if (tier === 3) {
      // Gentle, not a joke: a few coins clink down and the lamps come on.
      const pour = this.coins.pour(add, false);
      return this.run(800, (t) => {
        pour(t);
        const v = 0.4 + 0.6 * clamp01((t - 0.2) / 0.3) * (t < 0.35 ? (Math.sin(t * 90) > 0 ? 1 : 0.3) : 1);
        for (const g of b.lamps) (g.material as MeshStandardMaterial).emissive.setRGB(1.0 * v, 0.8 * v, 0.42 * v);
      }).then(() => this.paintGlass());
    }
    // 0 points: on typed days, nothing at all (feature() plays the fly); older days keep the shutter.
    if (this.levelMode) return Promise.resolve();
    return this.closeUp(true);
  }

  /**
   * The 100 (about 3 seconds; a tap skips it): everything freezes and the
   * sky dims, one giant coin slams into the pile, the lawn splits with gold
   * light and a ring rolls out bending the trees, then the landslide.
   */
  private hundred(b: Built, add: number): Promise<void> {
    const pile = this.coins.root.position;
    const top = this.coins.height + 1.2;
    const giant = new Mesh(new CylinderGeometry(2.6, 2.6, 0.7, 20), this.coins.material);
    giant.rotation.x = Math.PI / 2 - 0.35;
    giant.position.set(pile.x, top + 40, pile.z);
    this.scene.add(giant);
    const lights = [this.hemi, this.key, this.rim];
    const base = lights.map((l) => l.intensity);
    const dim = (k: number) => lights.forEach((l, i) => (l.intensity = base[i] * (1 - 0.5 * k)));
    const crack = this.coins.crack(true, this.cracks++);
    const cm = crack.mesh.material as MeshBasicMaterial;
    const gm = crack.glow?.material as MeshBasicMaterial | undefined;
    const pour = this.coins.pour(add, true);
    const trees = this.garden.trees.map((tr) => ({ tr, d: tr.position.distanceTo(pile), z0: tr.rotation.z }));
    let slammed = false;
    this.timeScale = 0;
    return this.run(3000, (t) => {
      // 1. Freeze and dim (0 to 0.15).
      dim(t < 0.15 ? ease(t / 0.15) : t < 0.32 ? 1 : 1 - ease(clamp01((t - 0.32) / 0.2)));
      // 2. The giant coin falls (0.12 to 0.3) and slams.
      const f = clamp01((t - 0.12) / 0.18);
      giant.position.y = top + 40 * (1 - f * f);
      giant.rotation.z = f * 2.4;
      if (f >= 1 && !slammed) {
        slammed = true;
        this.timeScale = 1;
        this.spawnWave(70, 0xffc83d, 1600);
        this.puff(new Vector3(pile.x, 0, pile.z), 0);
      }
      const after = clamp01((t - 0.3) / 0.7);
      if (slammed) {
        giant.scale.set(1 + 0.25 * Math.sin(Math.min(1, after * 6) * Math.PI), 1 - 0.3 * Math.sin(Math.min(1, after * 6) * Math.PI), 1);
        giant.position.y = top - after * 3;
        giant.visible = after < 0.35;
        this.shake = after < 0.25 ? 0.9 * (1 - after / 0.25) : 0;
        cm.opacity = clamp01(after * 8);
        if (gm) gm.opacity = after < 0.15 ? after / 0.15 : 1 - 0.6 * clamp01((after - 0.15) / 0.6);
        this.puff(new Vector3(pile.x, 0, pile.z), after * 2.2);
        // The ring reaches each tree in turn and bends it away.
        for (const x of trees) {
          const at = clamp01((after * 70 - x.d + 3) / 14);
          x.tr.rotation.z = x.z0 + Math.sin(at * Math.PI) * 0.16 * (1 - at * 0.5);
        }
      }
      this.push = t < 0.3 ? 1 - 0.08 * ease(t / 0.3) : 1 - 0.08 * (1 - ease(after));
      // 3. The landslide (after the tier name lands, from 0.45).
      pour(clamp01((t - 0.45) / 0.5));
      b.layers.forEach((l, i) => (l.position.y = bounce(after * 1.6 - i * 0.12) * 1.2));
    }).then(() => {
      this.scene.remove(giant);
      giant.geometry.dispose();
      dim(0);
      this.timeScale = 1;
      this.shake = 0;
      this.push = 1;
      cm.opacity = 1;
      if (gm) gm.opacity = 0.4;
      trees.forEach((x) => (x.tr.rotation.z = x.z0));
      this.dust.forEach((d) => (d.visible = false));
      this.addStar();
    });
  }

  private crackNow(big: boolean, glow: number) {
    const c = this.coins.crack(big, this.cracks++);
    (c.mesh.material as MeshBasicMaterial).opacity = 1;
    if (c.glow) (c.glow.material as MeshBasicMaterial).opacity = 0.4 * glow;
  }

  /** A small gold star stays on the building for each 100. */
  private addStar() {
    this.stars++;
    this.starRow.clear();
    for (let i = 0; i < this.stars; i++) this.starRow.add(starSprite(i, this.stars));
    this.kick();
  }

  private closeUp(animate = false): Promise<void> {
    if (!this.built) return Promise.resolve();
    // The stall's shutter hangs in front of the whole awning (it reaches z 3.2).
    const w = this.built === null ? 10 : this.stageN === 0 ? 13.4 : 14.6;
    const top = this.stageN === 0 ? 3.6 + 6.5 : 7.4;
    const z = this.stageN === 0 ? 3.6 : 2.25;
    this.shutter.scale.set(w, 1, 1);
    this.shutter.position.set(0, top, z);
    this.shutter.visible = true;
    this.closed = true;
    this.paintGlass();
    if (!animate) {
      this.shutter.scale.y = top;
      this.shutter.position.y = top / 2;
      this.kick();
      return Promise.resolve();
    }
    return this.run(900, (t) => {
      const k = ease(t);
      this.shutter.scale.y = Math.max(0.01, top * k);
      this.shutter.position.y = top - (top * k) / 2;
    });
  }

  private spawnBurst(y: number, size: number, ms: number) {
    this.burst.position.set(0, y, 2);
    this.burst.visible = true;
    const m = this.burst.material as SpriteMaterial;
    void this.run(ms, (t) => {
      this.burst.scale.setScalar(size * (0.3 + 0.7 * ease(t)));
      m.opacity = (1 - t) * 0.9;
    }).then(() => (this.burst.visible = false));
  }

  private spawnWave(radius: number, colour: number, ms: number) {
    this.wave.visible = true;
    const m = this.wave.material as MeshBasicMaterial;
    m.color.set(colour);
    void this.run(ms, (t) => {
      const r = 3 + radius * ease(t);
      this.wave.scale.set(r, 1, r);
      m.opacity = 0.75 * (1 - t);
    }).then(() => (this.wave.visible = false));
  }

  private puff(at: Vector3, t: number) {
    this.dust.forEach((d, i) => {
      const a = (i / this.dust.length) * Math.PI * 2;
      const k = clamp01(t);
      d.visible = k < 1;
      d.position.set(at.x + Math.cos(a) * 2.2 * k, 0.6 + k * 0.8, at.z + Math.sin(a) * 1.2 * k);
      d.scale.setScalar(1 + 2.4 * k);
      (d.material as SpriteMaterial).opacity = 0.7 * (1 - k);
    });
  }

  // ---------- Taps (Part C) ----------

  private worldTarget(e: PointerEvent): boolean {
    const el = e.target as Element | null;
    if (!el || !(el instanceof Element)) return false;
    if (el.closest("button, a, input, textarea, select, label, [role=dialog], .g-panel, .app-header, .sky-hud, .tab-bar, .site-footer, .sky-clock, .sky-points, .toast-stack")) return false;
    return true;
  }

  private pick(x: number, y: number): { obj: Object3D; kind: string; point: Vector3 } | null {
    const v = new Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const targets: { obj: Object3D; kind: string }[] = [
      ...(this.built?.taps ?? []),
      { obj: this.coins.mesh, kind: "coin" },
      ...this.garden.taps,
      { obj: this.ball, kind: "ball" },
    ];
    let best: { obj: Object3D; kind: string; point: Vector3; d: number } | null = null;
    for (const t of targets) {
      if (!t.obj.visible) continue;
      const hit = this.ray.intersectObject(t.obj, true)[0];
      // The lawn is the floor: anything standing on it wins.
      const d = hit ? hit.distance + (t.kind === "grass" ? 1e4 : 0) : Infinity;
      if (hit && (!best || d < best.d)) {
        best = { obj: t.obj, kind: t.kind, point: hit.point, d };
        if (t.kind === "coin") this.tappedCoin = hit.instanceId ?? -1;
      }
    }
    if (!best) {
      // Stars and the sun are far: compare directions instead.
      const dir = this.ray.ray.direction;
      for (const s of [this.garden.sun, this.garden.moon]) {
        if (s.visible && dir.angleTo(s.position.clone().sub(this.camera.position).normalize()) < 0.05) return { obj: s, kind: s === this.garden.sun ? "sun" : "moon", point: s.position.clone() };
      }
      if (this.night > 0.6 && this.garden.starDir.some((sd) => dir.angleTo(sd) < 0.04)) return { obj: this.garden.root, kind: "star", point: dir.clone().multiplyScalar(800) };
    }
    return best;
  }

  private onDown = (e: PointerEvent) => {
    if (!this.worldTarget(e)) return;
    // Taps on the world never move the keyboard focus away from the answer box.
    e.preventDefault();
    this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, moved: false };
  };

  private onMove = (e: PointerEvent) => {
    if (this.drag) {
      const dx = e.clientX - this.drag.x;
      if (Math.abs(dx) > 6) this.drag.moved = true;
      if (this.drag.moved && !this.reduced) {
        const max = (20 * Math.PI) / 180;
        this.yaw = Math.max(-max, Math.min(max, this.drag.yaw - dx * 0.004));
        this.kick();
      }
      return;
    }
    if (e.pointerType === "mouse") {
      if (!this.reduced) {
        this.tilt.set(((e.clientX / window.innerWidth) - 0.5) * 0.03, ((e.clientY / window.innerHeight) - 0.5) * -0.015);
      }
      const over = this.worldTarget(e) ? this.pick(e.clientX, e.clientY) : null;
      this.hover(over && over.kind !== "grass" ? over.obj : null);
      this.kick();
    }
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.moved) {
      // Settle back.
      const from = this.yaw;
      void this.run(700, (t) => (this.yaw = from * (1 - ease(t))));
      return;
    }
    const hit = this.pick(e.clientX, e.clientY);
    if (hit) this.react(hit.obj, hit.kind, hit.point);
  };

  private hover(obj: Object3D | null) {
    if (obj === this.hovered) return;
    const set = (o: Object3D | null, on: boolean) => {
      o?.traverse((m) => {
        if (!(m instanceof Mesh)) return;
        if (on && (m.material === OUTLINE || m.material === this.edge)) {
          m.userData.edgeMat = m.material;
          m.material = HILITE;
        } else if (!on && m.material === HILITE) m.material = m.userData.edgeMat ?? OUTLINE;
      });
      if (o instanceof Sprite) o.scale.multiplyScalar(on ? 1.08 : 1 / 1.08);
    };
    set(this.hovered, false);
    set(obj, true);
    this.hovered = obj;
    this.canvas.style.cursor = obj ? "pointer" : "";
    document.documentElement.style.cursor = obj ? "pointer" : "";
  }

  private react(obj: Object3D, kind: string, point: Vector3) {
    if (this.reduced) {
      this.hover(obj);
      window.setTimeout(() => this.hover(null), 400);
      if (kind === "lamp" || kind === "window") this.toggleLight(obj, kind);
      return;
    }
    const o = obj;
    const y0 = o.position.y;
    switch (kind) {
      case "coin": {
        if (this.tappedCoin >= 0) void this.run(650, this.coins.spin(this.tappedCoin));
        break;
      }
      case "tree": {
        void this.run(900, (t) => (o.rotation.z = Math.sin(t * 22) * 0.06 * (1 - t)));
        this.leaves(o.position, o.scale.x);
        break;
      }
      case "bush":
        {
          const s0 = o.userData.s0 ?? (o.userData.s0 = o.scale.x);
          void this.run(600, (t) => o.scale.set(s0 * (1 + Math.sin(t * 30) * 0.05 * (1 - t)), s0, s0 * (1 + Math.cos(t * 30) * 0.05 * (1 - t))));
        }
        break;
      case "flowers":
      case "packets":
      case "plant":
      case "crate":
        void this.run(560, (t) => (o.position.y = y0 + bounce(t) * (kind === "flowers" ? 0.6 : 1.0))).then(() => (o.position.y = y0));
        break;
      case "cloud":
        void this.run(800, (t) => o.scale.setScalar(1 + bounce(t) * 0.12));
        o.userData.speed *= 1.6;
        window.setTimeout(() => (o.userData.speed /= 1.6), 2500);
        break;
      case "sun": {
        const m = this.garden.sunRays.material as SpriteMaterial;
        void this.run(900, (t) => (m.rotation = ease(t) * Math.PI));
        break;
      }
      case "moon":
        void this.run(500, (t) => (this.garden.moon.scale.y = 50 * (1 - 0.85 * Math.sin(Math.PI * t))));
        break;
      case "star":
        this.shootingStar(point);
        break;
      case "lamp":
      case "window":
        this.toggleLight(o, kind);
        break;
      case "door":
        this.openDoor();
        break;
      case "awning":
        void this.run(700, (t) => (o.scale.y = 1 + Math.sin(t * 26) * 0.08 * (1 - t)));
        break;
      case "bell": {
        void this.run(600, (t) => (o.rotation.z = Math.sin(t * 40) * 0.02 * (1 - t)));
        this.ringLines(point);
        break;
      }
      case "ball": {
        const away = new Vector2(this.ball.position.x - this.camera.position.x, this.ball.position.z - this.camera.position.z).normalize();
        this.ballV.set(away.x * 16 + (Math.random() - 0.5) * 2, away.y * 16);
        break;
      }
      case "grass":
        this.press(point);
        break;
    }
    this.kick();
  }

  private toggleLight(obj: Object3D, kind: string) {
    if (!this.built && kind !== "lamp") return;
    if (kind === "lamp") {
      const glasses: Mesh[] = [];
      obj.traverse((m) => m instanceof Mesh && (this.built?.lamps.includes(m) || this.garden.lampGlass.includes(m)) && glasses.push(m));
      for (const g of glasses) {
        const now = this.lampOn.get(g) ?? this.night > 0.35;
        this.lampOn.set(g, !now);
        const v = !now ? 1 : 0;
        (g.material as MeshStandardMaterial).emissive.setRGB(1.0 * v, 0.8 * v, 0.42 * v);
      }
    } else {
      this.windowsOn.set(obj, !(this.windowsOn.get(obj) ?? false));
    }
    this.paintGlass();
  }

  private openDoor() {
    const b = this.built;
    if (!b?.doorPivot) return;
    const pivot = b.doorPivot;
    const person = b.person;
    if (person) person.visible = true;
    const z0 = person?.position.z ?? 0;
    void this.run(2200, (t) => {
      const open = t < 0.25 ? ease(t / 0.25) : t > 0.75 ? 1 - ease((t - 0.75) / 0.25) : 1;
      pivot.rotation.y = -1.6 * open;
      if (person) {
        const out = t < 0.3 ? 0 : t < 0.5 ? ease((t - 0.3) / 0.2) : t < 0.65 ? 1 : 1 - ease((t - 0.65) / 0.12);
        person.position.z = z0 + out * 1.1;
        person.rotation.y = Math.sin(t * 14) * 0.25 * out;
      }
    }).then(() => {
      pivot.rotation.y = 0;
      if (person) {
        person.visible = false;
        person.position.z = z0;
      }
    });
  }

  private leaves(at: Vector3, s: number) {
    const bits: Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const m = new Mesh(new BoxGeometry(0.6, 0.15, 0.4), new MeshStandardMaterial({ color: i % 2 ? 0x5cb058 : 0x3f9046, flatShading: true }));
      m.position.set(at.x + (i - 1.5) * 1.4 * s, 7 * s, at.z + 2.5 * s);
      bits.push(m);
      this.scene.add(m);
    }
    void this.run(1400, (t) => bits.forEach((m, i) => {
      m.position.y = (7 - t * 7) * s + 0.1;
      m.position.x += Math.sin(t * 9 + i) * 0.03;
      m.rotation.z = t * 6 + i;
    })).then(() => bits.forEach((m) => this.scene.remove(m)));
  }

  private shootingStar(at: Vector3) {
    const s = new Sprite(new SpriteMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    s.scale.set(14, 2, 1);
    s.position.copy(at);
    this.scene.add(s);
    const from = at.clone();
    void this.run(900, (t) => {
      s.position.set(from.x + t * 160, from.y - t * 70, from.z);
      (s.material as SpriteMaterial).opacity = 1 - t;
    }).then(() => this.scene.remove(s));
  }

  private ringLines(at: Vector3) {
    const r = new Mesh(new RingGeometry(0.6, 0.75, 20), new MeshBasicMaterial({ color: 0xfff1c0, transparent: true, depthWrite: false }));
    r.position.copy(at);
    r.lookAt(this.camera.position);
    this.scene.add(r);
    void this.run(600, (t) => {
      r.scale.setScalar(1 + t * 2.5);
      (r.material as MeshBasicMaterial).opacity = 1 - t;
    }).then(() => this.scene.remove(r));
  }

  private press(at: Vector3) {
    const tx = Math.floor(at.x / 4) * 4;
    const tz = Math.floor(at.z / 4) * 4;
    const tile = new Mesh(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x103018, transparent: true, opacity: 0.25, depthWrite: false }));
    tile.position.set(tx + 2, 0.06, tz + 2);
    const ring = new Mesh(new RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xe9ffd8, transparent: true, depthWrite: false }));
    ring.position.set(tx + 2, 0.1, tz + 2);
    this.scene.add(tile, ring);
    void this.run(800, (t) => {
      (tile.material as MeshBasicMaterial).opacity = 0.25 * (1 - t);
      ring.scale.setScalar(2 + t * 9);
      (ring.material as MeshBasicMaterial).opacity = 0.6 * (1 - t);
    }).then(() => this.scene.remove(tile, ring));
  }

  // ---------- The loop ----------

  private run(ms: number, step: (t: number) => void): Promise<void> {
    if (this.reduced) {
      step(1);
      this.kick();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      this.anims.push({
        until: start + ms,
        step: (now) => step(clamp01((now - start) / ms)),
        end: () => step(1),
        done: resolve,
      });
      this.kick();
    });
  }

  /** Jump every running effect to its end. */
  skip() {
    const all = this.anims;
    this.anims = [];
    for (const a of all) {
      a.end();
      a.done();
    }
    this.push = 1;
    this.timeScale = 1;
    this.kick();
  }

  private kick() {
    this.lastDraw = 0;
  }

  private onVisible = () => {
    if (document.hidden) cancelAnimationFrame(this.raf);
    else {
      this.lastTick = 0;
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private frame = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.lastTick ? Math.min(0.1, (now - this.lastTick) / 1000) : 0;
    const busy = this.anims.length > 0 || !!this.drag || this.ballV.lengthSq() > 0.01 || getDaylight().moving;
    const idleGap = 1000 / 15;
    if (!busy && this.lastDraw && now - this.lastDraw < idleGap) return;
    this.lastTick = now;
    for (const a of [...this.anims]) {
      a.step(now);
      if (now >= a.until) {
        a.end();
        this.anims.splice(this.anims.indexOf(a), 1);
        a.done();
      }
    }
    this.garden.tick(now / 1000, dt * this.timeScale, this.reduced);
    if (!this.reduced && !this.still) {
      const ts = now / 1000;
      this.built?.tick?.(ts);
      for (const f of this.featureTicks) f(ts);
      this.crowdTick?.(ts);
    }
    this.moveBall(dt);
    this.placeCamera();
    const t0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    if (busy) this.watch(performance.now() - t0 + (this.lastDraw ? 0 : 0), now);
    this.lastDraw = now;
  };

  private watch(_ms: number, now: number) {
    this.frames.push(now);
    if (this.frames.length < 20) return;
    const gaps = this.frames.slice(1).map((t, i) => t - this.frames[i]).sort((a, b) => a - b);
    this.frames = [];
    const median = gaps[Math.floor(gaps.length / 2)];
    // Below about 33 fps drop detail; only a really slow machine (under 20) gets the still.
    if (median > (this.slowSteps >= 2 ? 50 : 30)) this.slower();
  }

  /** Lower the detail before the frame rate drops: no shadows, bigger pixels, no near studs, then the still. */
  private slower() {
    this.slowSteps++;
    if (this.slowSteps === 1) {
      this.lighten();
      this.px = 3;
      this.resize();
    } else if (this.slowSteps === 2) {
      this.px = 4;
      this.resize();
    } else if (this.slowSteps >= 3) this.opts.onSlow?.();
  }

  private lighten() {
    this.light = true;
    if (this.coins) {
      this.coins.thin = true;
      this.coins.mesh.castShadow = false;
    }
    this.renderer.shadowMap.enabled = false;
    if (this.key) this.key.castShadow = false;
    if (this.garden) this.garden.studs.visible = false;
    // The models' own studs go too (the big buildings carry thousands).
    if (this.scene) studsOff(this.scene);
  }

  private moveBall(dt: number) {
    if (this.ballV.lengthSq() < 0.01) {
      this.ballV.set(0, 0);
      return;
    }
    const p = this.ball.position;
    p.x += this.ballV.x * dt;
    p.z += this.ballV.y * dt;
    // Bounce off the building's footprint, the trees and the edges of the lawn near you.
    const box = this.stageN === 0 ? { x: 7, z0: -2, z1: 3.5 } : { x: 7.5, z0: -6.5, z1: 2.5 };
    if (Math.abs(p.x) < box.x + 0.9 && p.z > box.z0 - 0.9 && p.z < box.z1 + 0.9) {
      if (Math.abs(p.x) > box.x - 0.5) this.ballV.x *= -0.8;
      else this.ballV.y *= -0.8;
      p.x += this.ballV.x * dt * 2;
      p.z += this.ballV.y * dt * 2;
    }
    for (const t of this.garden.trees) {
      const d = new Vector2(p.x - t.position.x, p.z - t.position.z);
      if (d.length() < 1.8 * t.scale.x) {
        d.normalize();
        const dot = this.ballV.dot(d);
        if (dot < 0) this.ballV.sub(d.multiplyScalar(2 * dot)).multiplyScalar(0.8);
      }
    }
    if (Math.abs(p.x) > 30) this.ballV.x = -Math.abs(this.ballV.x) * Math.sign(p.x);
    if (p.z > 34 || p.z < -14) this.ballV.y = -Math.abs(this.ballV.y) * Math.sign(p.z - 10);
    this.ballV.multiplyScalar(Math.pow(0.35, dt));
    this.ball.rotation.x += (this.ballV.y * dt) / 0.9;
    this.ball.rotation.z -= (this.ballV.x * dt) / 0.9;
    p.y = 0.9 + Math.abs(Math.sin(p.x * 0.6 + p.z * 0.6)) * Math.min(1, this.ballV.length() / 10) * 0.6;
  }

  /** The share picture never shows the name: the cloth goes back on for the photo. */
  snapshot(): string {
    const plate = this.plate?.visible;
    const cloth = this.cloth?.visible;
    if (this.plate) this.plate.visible = false;
    if (this.cloth) {
      this.cloth.visible = true;
      this.cloth.position.set(0, 0, 0);
    }
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL("image/png");
    if (this.plate) this.plate.visible = plate ?? true;
    if (this.cloth) this.cloth.visible = cloth ?? false;
    this.renderer.render(this.scene, this.camera);
    return url;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.offDay();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("scroll", this.onScroll, { capture: true });
    document.removeEventListener("pointerdown", this.onDown, { capture: true });
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    document.removeEventListener("visibilitychange", this.onVisible);
    document.documentElement.style.cursor = "";
    this.renderer.dispose();
    this.canvas.remove();
  }
}

const easeIn = (t: number) => t * t;

/** A roller shutter's slats: pale grey bands with dark seams, sharp at any size. */
function shutterSlats() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 16;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#a4aab8";
    g.fillRect(0, 0, 4, 16);
    g.fillStyle = "#5d6373";
    g.fillRect(0, 0, 4, 2);
    g.fillRect(0, 8, 4, 2);
  }
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.wrapT = RepeatWrapping;
  t.repeat.set(1, 6);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const CLOTH = 0xe8dcc2;
const CLOTH_FOLD = 0xcdbf9f;
const ROPE = 0x8a6a3e;

/** The company's name on the sign, drawn once the day is finished (Baloo 2, unlit so it glows at night). */
function namePlate(name: string, s: { x: number; y: number; z: number; w: number; h: number }): Mesh {
  const W = 1024;
  const H = Math.round((W * s.h) / s.w);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#2f6fd6";
    g.fillRect(0, 0, W, H * 0.2);
    let size = H * 0.62;
    g.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
    while (g.measureText(name).width > W * 0.86 && size > 20) {
      size -= 4;
      g.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255, 198, 41, 0.9)";
    g.shadowBlur = size * 0.25;
    g.fillStyle = "#10204a";
    g.fillText(name, W / 2, H * 0.6);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  const m = new Mesh(new PlaneGeometry(s.w, s.h), new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(s.x, s.y + s.h / 2, s.z + 0.1);
  m.renderOrder = 2;
  return m;
}

let starTex: CanvasTexture | null = null;
/** A small gold star above the building, one for each 100. */
function starSprite(i: number, n: number): Sprite {
  if (!starTex) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 30 : 13;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        g.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = "#ffc629";
      g.strokeStyle = "#8a5a00";
      g.lineWidth = 3;
      g.fill();
      g.stroke();
    }
    starTex = new CanvasTexture(c);
    starTex.colorSpace = SRGBColorSpace;
  }
  const s = new Sprite(new SpriteMaterial({ map: starTex, transparent: true, depthWrite: false }));
  s.scale.setScalar(1.6);
  s.position.set((i - (n - 1) / 2) * 1.8, 0, 0);
  return s;
}
