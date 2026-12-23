// Phase 30: how people move. A walk is worked out from the feet up: each foot
// is planted where it lands and stays there until it lifts, the knee bends as
// it must, the hips rise and sway, arms swing against the legs, the head stays
// level. Standing still they breathe, shift their weight, look about and blink.
import { Bone, BufferAttribute, Group, Mesh, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import { contactShade } from "./drive";
import type { Model } from "./real";

export interface PeopleInfo {
  looks: string[];
  bones: [string, [number, number, number]][];
}

const PARENT: Record<string, string> = { spine: "hips", chest: "spine", neck: "chest", head: "neck", eyes: "head", arm_l: "chest", arm_r: "chest", fore_l: "arm_l", fore_r: "arm_r", hand_l: "fore_l", hand_r: "fore_r", leg_l: "hips", leg_r: "hips", shin_l: "leg_l", shin_r: "leg_r", foot_l: "shin_l", foot_r: "shin_r" };
const THIGH = 0.63;
const SHIN = 0.65;
const HIP = 1.44;
const ANKLE = 0.14;
/** How far one whole cycle (two steps) carries them. */
export const STRIDE = 2.25;

const smooth = (t: number) => t * t * (3 - 2 * t);

export class Person {
  readonly root = new Group();
  private b = new Map<string, Bone>();
  private hips0: Vector3;
  private gait = 0; // 0 standing, 1 walking
  private seed: number;

  constructor(m: Model, info: PeopleInfo, seed = 1) {
    this.seed = seed;
    const bones = info.bones.map(([n, p]) => {
      const b = new Bone();
      b.name = n;
      b.userData.at = new Vector3(...p);
      this.b.set(n, b);
      return b;
    });
    for (const b of bones) {
      const up = this.b.get(PARENT[b.name] ?? "");
      b.position.copy(b.userData.at as Vector3);
      if (up) {
        b.position.sub(up.userData.at as Vector3);
        up.add(b);
      }
    }
    this.hips0 = this.b.get("hips")!.position.clone();
    this.root.add(this.b.get("hips")!);
    this.root.updateMatrixWorld(true);
    const sk = new Skeleton(bones);
    const list: Mesh[] = [];
    m.root.traverse((o) => o instanceof Mesh && list.push(o));
    for (const o of list) {
      const g = o.geometry as BufferGeometry;
      const src = g.getAttribute("_bone");
      const n = src.count;
      const idx = new Uint16Array(n * 4);
      const w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        idx[i * 4] = Math.floor(src.getX(i) * 32);
        idx[i * 4 + 1] = Math.floor(src.getY(i) * 32);
        w[i * 4 + 1] = src.getZ(i);
        w[i * 4] = 1 - src.getZ(i);
      }
      // Packed positions are unpacked here: the bones work in real sizes.
      const pos = new Float32Array(n * 3);
      const p = g.getAttribute("position");
      const v = new Vector3();
      o.updateWorldMatrix(true, false);
      for (let i = 0; i < n; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
      g.setAttribute("position", new BufferAttribute(pos, 3));
      g.setAttribute("skinIndex", new BufferAttribute(idx, 4));
      g.setAttribute("skinWeight", new BufferAttribute(w, 4));
      const s = new SkinnedMesh(g, o.material as MeshStandardMaterial);
      s.castShadow = s.receiveShadow = true;
      s.frustumCulled = false;
      this.root.add(s);
      s.bind(sk);
    }
    this.root.add(contactShade(0.5, 0.4, 0.5, 0.42, 0.2));
    this.move(0, 0, 0, 0);
  }

  /** Where they are in time (t), how far they have walked, and how fast. */
  move(t: number, gone: number, speed: number, dt: number) {
    this.gait += (Math.min(1, speed / 1.2) - this.gait) * (dt > 0 ? 1 - Math.exp(-dt * 6) : speed > 0 ? 1 : 0);
    const k = this.gait;
    const b = (n: string) => this.b.get(n)!;
    const cyc = gone / STRIDE + this.seed * 0.37;
    const s = this.seed * 5.3;
    const breathe = Math.sin(t * 1.7 + s);
    const shift = Math.sin(t * 0.42 + s) * (1 - k);
    const w = cyc * Math.PI * 2;
    // The body: up over each planted foot, swaying towards it, hips and chest turning against each other.
    const hips = b("hips");
    const bob = 0.036 * Math.cos(w * 2 - 0.55) * k - 0.028 * k;
    hips.position.set(this.hips0.x + (0.032 * Math.cos(w - 1.35) * k + shift * 0.035), this.hips0.y + bob + breathe * 0.004 - Math.abs(shift) * 0.008, this.hips0.z);
    const yaw = 0.11 * Math.sin(w + 0.3) * k;
    const roll = 0.045 * Math.cos(w - 1.2) * k + shift * 0.03;
    hips.rotation.set(0.02 * k, yaw, roll);
    b("spine").rotation.set(0.025 * k + breathe * 0.006, -yaw * 0.9, -roll * 0.8);
    b("chest").rotation.set(0.02 * k - breathe * 0.012, -yaw * 1.0, -roll * 0.5);
    const look = (Math.sin(t * 0.31 + s) + Math.sin(t * 0.53 + s * 2) * 0.6) * 0.24 * (1 - k * 0.7);
    b("neck").rotation.set(-0.02 * k, yaw * 0.5 + look * 0.4, roll * 0.3);
    b("head").rotation.set(-0.03 * k + Math.sin(t * 0.47 + s) * 0.03, yaw * 0.4 + look * 0.6, Math.sin(t * 0.37 + s) * 0.035 * (1 - k));
    const blink = (t + s) % 3.7;
    b("eyes").scale.y = blink < 0.13 ? Math.max(0.08, Math.abs(blink / 0.065 - 1)) : 1;
    // The legs: the foot's path is given, the knee follows from it.
    for (const [n, off, sd] of [["l", 0, 1], ["r", 0.5, -1]] as const) {
      const f = (((cyc + off) % 1) + 1) % 1;
      const stance = 0.6;
      const half = (STRIDE * stance) / 2;
      let z: number;
      let y: number;
      let toe: number; // the foot's own tilt: heel first, flat, then off the toe
      if (f < stance) {
        const u = f / stance;
        z = half * (1 - 2 * u);
        toe = u < 0.16 ? -0.32 * (1 - u / 0.16) : u > 0.62 ? 0.72 * smooth((u - 0.62) / 0.38) : 0;
        y = u > 0.62 ? 0.15 * smooth((u - 0.62) / 0.38) : u < 0.16 ? 0.024 * (1 - u / 0.16) : 0;
      } else {
        const u = (f - stance) / (1 - stance);
        z = half * (-1 + 2 * (u + 0.09 * Math.sin(u * Math.PI * 2) * -1));
        y = 0.15 * (1 - smooth(Math.min(1, u * 1.35))) + 0.15 * Math.sin(Math.PI * u) ** 1.4 + 0.024 * u;
        toe = 0.72 * (1 - smooth(Math.min(1, u * 1.7))) - 0.32 * smooth(Math.max(0, u * 1.8 - 0.8));
      }
      z = z * k + 0.02 * sd * (1 - k);
      y = y * k + ANKLE;
      toe *= k;
      const h = HIP + (hips.position.y - this.hips0.y) + sd * roll * -0.16 - y;
      const dz = z - 0.0;
      const far = Math.min(THIGH + SHIN - 0.004, Math.hypot(h, dz));
      const knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN))));
      const lead = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far))));
      const thigh = -(Math.atan2(dz, h) + lead);
      b(`leg_${n}`).rotation.set(thigh - hips.rotation.x, -yaw * 0.85, -roll - (hips.position.x - this.hips0.x) * 0.75);
      b(`shin_${n}`).rotation.set(knee, 0, 0);
      b(`foot_${n}`).rotation.set(-(thigh + knee) + toe, (0.09 * sd), 0);
      // The arm on this side swings with the other leg.
      const sw = Math.sin(w + (off ? Math.PI : 0) + 0.25);
      b(`arm_${n}`).rotation.set(sw * 0.42 * k + 0.03 + breathe * 0.008, 0, sd * (0.015 + 0.03 * (1 - k)) );
      b(`fore_${n}`).rotation.set(-(0.16 + (0.26 - 0.2 * sw) * k), 0, 0);
      b(`hand_${n}`).rotation.set(-0.06 - 0.08 * sw * k, sd * -0.15, 0);
    }
  }
}
