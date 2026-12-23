// Phase 30: the little plane. Its propeller spins up and winds down like a
// real one, its tail and wing flaps answer the way it turns, and the wheels
// give a little on their springs.
import { Color, DoubleSide, Group, Mesh, RingGeometry, ShaderMaterial, type Object3D } from "three";
import { contactShade } from "./drive";
import type { Model } from "./real";

export class Plane {
  readonly root = new Group();
  readonly body = new Group();
  readonly pad: Mesh;
  private parts = new Map<string, Object3D>();
  private blur: Mesh<RingGeometry, ShaderMaterial>;
  private turn = 0;
  private speed = 0;
  /** How fast the propeller should be going: 0 still, 1 full. */
  throttle = 0;

  constructor(m: Model) {
    for (const c of [...m.root.children]) this.body.add(c);
    this.body.traverse((o) => {
      const n = /^plane-(\w+)$/.exec(o.name);
      if (n) this.parts.set(n[1], o);
    });
    this.pad = contactShade(3.4, 1.7, 0.42, 1.5, 0.8);
    this.root.add(this.body, this.pad);
    // At speed the blades melt into a faint disc, as the eye sees them.
    this.blur = new Mesh(
      new RingGeometry(0.16, 1.04, 48, 1).rotateY(Math.PI / 2),
      new ShaderMaterial({
        uniforms: { uK: { value: 0 }, uC: { value: new Color(0.42, 0.27, 0.15) } },
        vertexShader: "varying vec2 vP; void main(){ vP = position.zy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "varying vec2 vP; uniform float uK; uniform vec3 uC; void main(){ float r = length(vP); vec3 c = mix(uC, vec3(0.9, 0.62, 0.24), smoothstep(0.86, 0.9, r)); float a = smoothstep(1.04, 0.98, r) * smoothstep(0.14, 0.3, r) * (0.2 + 0.1 * sin(atan(vP.y, vP.x) * 3.0)); gl_FragColor = vec4(c, a * uK); }",
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      })
    );
    const p = this.parts.get("prop");
    if (p) {
      this.blur.position.copy(p.position);
      p.parent!.add(this.blur);
    }
    this.blur.visible = false;
  }

  part(n: string) {
    return this.parts.get(n);
  }

  /** bank and climb: how it is turning now (-1 to 1); they only move the flaps. */
  tick(t: number, dt: number, bank = 0, climb = 0, roll = 0) {
    const want = this.throttle * 46;
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * (want > this.speed ? 2.6 : 0.9)));
    if (want === 0 && this.speed < 0.25) this.speed = 0;
    this.turn += this.speed * dt;
    const prop = this.parts.get("prop");
    const fast = Math.min(1, Math.max(0, (this.speed - 14) / 16));
    if (prop) {
      prop.rotation.x = this.turn;
      this.blur.rotation.x = this.turn * 0.13;
      this.blur.visible = fast > 0.01;
      this.blur.material.uniforms.uK.value = fast;
    }
    const air = this.speed / 46;
    const idle = Math.sin(t * 0.7) * 0.06 * (1 - air);
    this.parts.get("elevator")?.rotation.set(0, 0, climb * 0.35 + idle);
    this.parts.get("rudder")?.rotation.set(0, bank * -0.4 + idle * 0.7, 0);
    this.parts.get("ail_l")?.rotation.set(0, 0, bank * 0.35);
    this.parts.get("ail_r")?.rotation.set(0, 0, bank * -0.35);
    const scarf = this.parts.get("scarf");
    if (scarf) scarf.rotation.set(Math.sin(t * (2 + air * 14)) * (0.1 + air * 0.12), Math.sin(t * (1.6 + air * 11) + 1) * (0.12 + air * 0.1), -0.95 * (1 - air) + Math.sin(t * 9) * 0.06 * air);
    for (const n of ["wheel_l", "wheel_r"]) {
      const w = this.parts.get(n);
      if (w) w.rotation.z = -roll / 0.36;
    }
    // The engine is felt a little.
    this.body.position.y = air * 0.006 * Math.sin(t * 61);
    return this.speed > 0.01;
  }
}
