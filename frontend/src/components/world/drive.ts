// Phase 30: how a car moves. It speeds up and slows down gently, its wheels
// turn exactly as fast as the road goes by, the front ones steer into bends,
// and the body leans out of a bend and dips when braking, on springs.
import { Group, Mesh, PlaneGeometry, ShaderMaterial, type Object3D, CustomBlending, Vector3, ZeroFactor, SrcColorFactor } from "three";
import type { Model } from "./real";
import { REAL } from "./real";

/** The soft dark patch where something stands: a box or oval that hides part of the sky from the ground. */
export function contactShade(w: number, d: number, k = 0.62, spread = 0.9, round = 0.3): Mesh {
  const m = new Mesh(
    new PlaneGeometry(w + spread * 2, d + spread * 2).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { uHalf: { value: [w / 2, d / 2] }, uK: { value: k }, uS: { value: spread }, uR: { value: round }, uSheet: REAL.uSheet },
      vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vP; uniform vec2 uHalf; uniform float uK; uniform float uS; uniform float uR;
        void main(){ vec2 q = abs(vP) - uHalf + uR + uS * 0.5; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR;
          float a = 1.0 - smoothstep(-uS * 0.7, uS * 1.4, d); gl_FragColor = vec4(vec3(1.0 - uK * a * a), 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: ZeroFactor,
      blendDst: SrcColorFactor,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  m.renderOrder = 1;
  return m;
}

const R = 0.64; // wheel radius
const BASE = 3.9; // between the axles

export class Car {
  readonly root = new Group();
  private body = new Group();
  private wheels: { o: Object3D; front: boolean }[] = [];
  private steer?: Object3D;
  private spin = 0;
  private lean = { x: 0, v: 0 };
  private dip = { x: 0, v: 0 };
  private was = { v: 0, a: 0 };

  constructor(m: Model) {
    for (const c of [...m.root.children]) {
      const w = /wheel_(\w)(\w)/.exec(c.name);
      if (w) {
        // Turned in two steps: the steering outside, the rolling inside.
        const g = new Group();
        g.position.copy(c.position);
        c.position.set(0, 0, 0);
        g.add(c);
        this.root.add(g);
        this.wheels.push({ o: g, front: w[1] === "f" });
      } else {
        if (c.name.includes("steer")) this.steer = c;
        this.body.add(c);
      }
    }
    this.root.add(this.body, contactShade(5.9, 2.5, 0.72, 0.8));
  }

  /** One moment: how fast (units a second), how sharply it bends (1 / radius), and how much time has passed. */
  move(v: number, bend: number, dt: number) {
    if (dt > 0) {
      this.spin -= (v * dt) / R;
      const a = (v - this.was.v) / dt;
      this.was = { v, a: this.was.a + (a - this.was.a) * Math.min(1, dt * 10) };
      const spring = (s: { x: number; v: number }, to: number) => {
        for (let i = 0; i < 3; i++) {
          s.v += ((to - s.x) * 90 - s.v * 9) * (dt / 3);
          s.x += s.v * (dt / 3);
        }
      };
      spring(this.lean, Math.max(-0.075, Math.min(0.075, v * v * bend * 0.006)));
      spring(this.dip, Math.max(-0.045, Math.min(0.045, this.was.a * 0.006)));
    }
    const turn = Math.atan(BASE * bend);
    for (const { o, front } of this.wheels) {
      if (front) o.rotation.y = turn;
      o.children[0].rotation.z = this.spin;
    }
    if (this.steer) this.steer.rotation.set(0, 0, 0);
    this.steer?.rotateOnAxis(AXIS, turn * -2.6);
    this.body.rotation.set(this.lean.x, 0, this.dip.x);
    this.body.position.y = Math.abs(this.dip.x) * -0.4;
  }
}
/** The steering column leans back towards the driver. */
const AXIS = new Vector3(-Math.cos(0.42), Math.sin(0.42), 0).normalize();

/**
 * Past the store and back again: along the road, a change of lane, a stop at
 * the door, away. Worked out once as a table of distance against time.
 */
export class Drive {
  private at: number[] = [];
  private v: number[] = [];
  private readonly step = 0.02;
  readonly length: number;
  constructor(readonly from = -90, readonly to = 90, readonly stop = 2, readonly speed = 9.5, readonly wait = 4) {
    let x = from;
    let v = speed;
    let held = 0;
    while (x < to) {
      this.at.push(x);
      this.v.push(v);
      let want = speed;
      if (held < wait) {
        // Ease onto the brakes in time to stop just there.
        const left = stop - x;
        want = left > 0 ? Math.min(speed, Math.sqrt(2 * 3.2 * Math.max(left - 0.02, 0))) : 0;
        if (left < 0.06) {
          want = 0;
          v = 0;
          held += this.step;
        }
      }
      const a = Math.max(-5, Math.min(3, (want - v) * 4));
      v = Math.max(0, v + a * this.step);
      if (held < wait && v < 0.12 && stop - x > 0.06) v = 0.12;
      x += v * this.step;
    }
    this.length = this.at.length * this.step;
  }
  private side(x: number) {
    const s = (a: number, b: number) => {
      const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return k * k * k * (k * (k * 6 - 15) + 10);
    };
    return 3.7 * (s(16, 34) - s(52, 70)) + 3.7 * (s(-62, -44) - s(-32, -14));
  }
  /** Where it is after t seconds (it comes round again). */
  now(t: number) {
    const f = (((t % this.length) + this.length) % this.length) / this.step;
    const i = Math.min(this.at.length - 2, Math.floor(f));
    const k = f - i;
    const x = this.at[i] + (this.at[i + 1] - this.at[i]) * k;
    const v = this.v[i] + (this.v[i + 1] - this.v[i]) * k;
    const e = 0.05;
    const z = this.side(x);
    const d = (this.side(x + e) - this.side(x - e)) / (2 * e);
    const dd = (this.side(x + e) + this.side(x - e) - 2 * z) / (e * e);
    return { x, z, v, heading: Math.atan(-d), bend: -dd / (1 + d * d) ** 1.5 };
  }
}
