// Phase 43: what fills Home's sky. Six small islands, each a tiny piece of
// another place, hang far behind the block, and clouds drift by at three
// depths. The block turns like a toy on a stand, so all this keeps its place on
// the page, as the sun does, and never comes behind the words. The islands
// arrive a moment after the block (models/isles.py), floating in from below.
import { Group, Mesh, Vector3, Vector4, type Material, type Object3D, type PerspectiveCamera, type ShaderMaterial } from "three";
import { scrap } from "./kit";
import { LUX, type Lux } from "./lux";
import { LIGHT, type Materials } from "./materials";
import type { Place } from "./places/place";
import { loadModel } from "./real";
import type { Sky } from "./sky";

/** A spot in the picture: across and down the block's part of the page (0 to 1), and how many times as far away as the block. */
type Spot = [u: number, v: number, far: number];
export interface View {
  camera: PerspectiveCamera;
  /** The block's part of the page, and the page. */
  box: { left: number; top: number; width: number; height: number };
  w: number;
  h: number;
  /** How far off the block is. */
  dist: number;
  /** Where the camera stood when the sun was set. */
  az: number;
}

/** Which place each is a piece of (it stays away on that place's own day), where it hangs, and which way it is turned. */
export const ISLES: { name: string; of: string; wide: Spot; tall: Spot; turn: number; size: number }[] = [
  { name: "light", of: "harbour", wide: [0.17, 0.3, 1.55], tall: [0.13, 0.27, 1.75], turn: 0.35, size: 1 },
  { name: "fir", of: "snow", wide: [0.9, 0.27, 1.75], tall: [0.88, 0.24, 2], turn: -0.2, size: 1 },
  { name: "cherry", of: "blossom", wide: [0.93, 0.83, 1.6], tall: [0.87, 0.88, 2], turn: -0.35, size: 1 },
  { name: "dune", of: "canyon", wide: [0.13, 0.87, 1.7], tall: [0.13, 0.9, 2], turn: 0.3, size: 1 },
  { name: "moonrock", of: "moon", wide: [0.37, 0.13, 2.3], tall: [0.42, 0.1, 2.7], turn: 0.25, size: 1 },
  { name: "maple", of: "autumn", wide: [0.66, 0.1, 2.9], tall: [0.66, 0.05, 3.4], turn: 0, size: 1.05 },
];
/** The plane's way between them, there and back. */
export const LANES: { wide: Spot[]; tall: Spot[] } = {
  wide: [[1.02, 0.5, 1.3], [0.77, 0.27, 1.34], [0.46, 0.15, 1.3], [0.25, 0.24, 1.87], [-0.07, 0.57, 1.56]],
  tall: [[1.02, 0.5, 1.3], [0.67, 0.19, 1.52], [0.42, 0.21, 1.75], [0.14, 0.39, 1.57], [-0.04, 0.5, 1.5]],
};

const UP = new Vector3(0, 1, 0);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Where a spot is in the world, as the camera stands now. */
export function spotAt([u, v, far]: Spot, view: View, out: Vector3): Vector3 {
  const { camera, box, w, h, dist } = view;
  out.set(((box.left + u * box.width) / w) * 2 - 1, 1 - ((box.top + v * box.height) / h) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  const ahead = -(out.x * camera.matrixWorldInverse.elements[2] + out.y * camera.matrixWorldInverse.elements[6] + out.z * camera.matrixWorldInverse.elements[10]);
  return out.multiplyScalar((far * dist) / ahead).add(camera.position);
}

interface One {
  root: Group;
  spot: (typeof ISLES)[number];
  i: number;
  came: number;
  part: (name: string) => Object3D | undefined;
}
interface Puff {
  root: Group;
  u: number;
  v: number;
  far: number;
  speed: number;
}

export class Isles {
  readonly root = new Group();
  private ones: One[] = [];
  private puffs: Puff[] = [];
  private gone = 0;
  private white: ShaderMaterial | null = null;
  private at = new Vector3();
  /** Its own air: paler the further off, and none of the day's snow or sand on it. */
  private sun = new Vector3();
  private key = new Vector3();
  private air = { uSunDir: { value: this.sun }, uHaze: LUX.uHaze, uHazeAt: { value: new Vector4(80, 420, 0.62, 0) }, uTop: { value: new Vector4(0, 0, 0, 0) }, uFoot: { value: new Vector4(0, 0, 0, 0) } };

  /** The clouds are there at once. */
  constructor(sky: Sky, mats: Materials, place: Place | null) {
    if (place?.sky?.clouds === 0) return;
    const white = sky.cloudMaterial.clone();
    white.uniforms = { ...sky.cloudMaterial.uniforms, uKeyDir: { value: this.key } };
    white.userData = { ...sky.cloudMaterial.userData };
    mats.adopt(white);
    this.white = white;
    // Near ones low, below the block; then level with it; then small ones, high and far.
    for (const [i, [u, v, far, k]] of ([[0.05, 1.09, 1.5, 0.42], [0.72, 1.14, 1.4, 0.4], [-0.35, 0.62, 2.4, 0.5], [0.8, 0.55, 2.5, 0.5], [0.25, 0.2, 4.2, 0.62], [0.55, 0.32, 4.6, 0.6], [1.05, 0.1, 4.4, 0.6]] as const).entries()) {
      const root = new Group();
      sky.clouds[i].traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const m = o.clone(false) as Mesh; // (the town's own clouds, nearer)
        m.userData.sharedGeo = true;
        m.material = white;
        root.add(m);
      });
      root.scale.setScalar(k);
      this.root.add(root);
      this.puffs.push({ root, u, v, far, speed: 0.011 / Math.sqrt(far) });
    }
  }

  /** The islands follow. What is new to draw is returned, not yet in the picture. */
  async load(lux: Lux, place: Place | null): Promise<Group> {
    const model = await loadModel("/models/isles.glb", { material: (skin, baked, wear) => lux.inAir(lux.material(skin, baked, { ...wear, apart: true }), this.air) as Material });
    const all = new Group();
    const nodes = [...model.root.children];
    for (const [i, spot] of ISLES.entries()) {
      if (place?.id === spot.of) continue;
      const body = nodes.find((n) => n.name === `${spot.name}-body`);
      if (!body) continue;
      const x = Math.round(body.position.x / 60) * 60; // (they were made standing in a row)
      const own = nodes.filter((n) => n.name.startsWith(`${spot.name}-`));
      const root = new Group();
      for (const n of own) {
        n.position.x -= x;
        root.add(n);
      }
      root.traverse((o) => (o.castShadow = false));
      root.visible = false;
      all.add(root);
      this.ones.push({ root, spot, i, came: 0, part: (name) => own.find((n) => n.name === `${spot.name}-${name}`) });
    }
    return all;
  }

  /** The islands are ready to be seen. now: they are simply there (calm). */
  come(all: Group, now: boolean) {
    this.root.add(all);
    for (const [k, o] of this.ones.entries()) o.came = now ? 1 : -0.12 * k;
  }

  /** Play: all of it sinks away while the town comes. */
  leave(k: number) {
    this.gone = k;
  }

  tick(t: number, dt: number, view: View) {
    const tall = view.h > view.w;
    const { camera, dist } = view;
    this.air.uHazeAt.value.set(dist * 1.1, dist * 5, 0.62, 0);
    const yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]);
    // The light comes from the same side of the page all the way round, so there is always a bright side to see.
    this.sun.copy(LUX.uSunDir.value).applyAxisAngle(UP, yaw - view.az);
    this.key.copy(LIGHT.uKeyDir.value).applyAxisAngle(UP, yaw - view.az);
    for (const o of this.ones) {
      const { spot, root, i } = o;
      o.came = Math.min(1, o.came + dt / 2.6);
      const k = 1 - (1 - clamp01(o.came)) ** 3;
      spotAt(tall ? spot.tall : spot.wide, view, this.at);
      const far = (tall ? spot.tall : spot.wide)[2];
      root.visible = o.came > 0 && this.gone < 1;
      root.position.copy(this.at);
      root.position.y += Math.sin(t * 0.55 + i * 2.1) * 0.45 - (1 - k) * 26 * far - smooth(this.gone) * 30 * far;
      root.rotation.y = yaw + spot.turn + Math.sin(t * 0.13 + i * 1.7) * 0.16;
      root.scale.setScalar(spot.size * (0.6 + 0.4 * k) * Math.max(0.001, 1 - 0.7 * this.gone));
      // Small, slow life.
      const arm = o.part("arm");
      if (arm) arm.rotation.z = Math.sin(t * 3.1) * 0.24 * smooth(clamp01(Math.sin(t * 0.42) * 3 + 0.6));
      const line = o.part("line");
      if (line) line.rotation.set(Math.sin(t * 0.8) * 0.05, 0, Math.sin(t * 0.63 + 1) * 0.07);
      for (const [n, s] of [["legl", 0], ["legr", Math.PI * 0.8]] as const) {
        const leg = o.part(n);
        if (leg) leg.rotation.x = Math.sin(t * 1.7 + s) * 0.16;
      }
      const cat = o.part("cat");
      if (cat) cat.scale.set(1, 1 + Math.sin(t * 1.5) * 0.045, 1);
    }
    for (const p of this.puffs) {
      p.u += p.speed * dt * (tall ? 1.4 : 1);
      const span = tall ? 1.6 : 2.2; // (from beyond one side of the page to beyond the other)
      if (p.u > 1.35) p.u -= span + 0.5;
      spotAt([p.u, p.v, p.far], view, this.at);
      p.root.position.copy(this.at);
      p.root.position.y -= smooth(this.gone) * 20 * p.far;
      p.root.rotation.y = yaw;
      p.root.visible = this.gone < 1;
    }
  }

  /** The islands have arrived and there is a way between them. */
  get here() {
    return this.ones.length > 0 && this.ones[0].came >= 0;
  }

  dispose() {
    this.root.removeFromParent();
    scrap(this.root);
    this.white?.dispose();
  }
}
