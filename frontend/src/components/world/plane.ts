// Phase 30: the little plane. Its propeller spins up and winds down like a
// real one, its tail and wing flaps answer the way it turns, and the wheels
// give a little on their springs.
import { Box3, BufferAttribute, Color, DoubleSide, Group, Matrix4, Mesh, RingGeometry, ShaderMaterial, Vector3, type BufferGeometry, type Object3D } from "three";
import { contactShade } from "./drive";
import type { Model } from "./real";

function into(g: BufferGeometry, m: Matrix4): BufferGeometry {
  const out = g.clone();
  const v = new Vector3();
  for (const k of ["position", "normal"] as const) {
    const a = g.getAttribute(k);
    const to = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      if (k === "position") v.applyMatrix4(m);
      else v.transformDirection(m);
      v.toArray(to, i * 3);
    }
    out.setAttribute(k, new BufferAttribute(to, 3));
  }
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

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

  private swap: { mesh: Mesh; near: BufferGeometry; far: BufferGeometry }[] = [];
  private isFar = false;

  /** The plainer plane (models/far.mjs), for when it stands small beside the building. */
  plainer(m: Model) {
    const list = (o: Object3D) => {
      const out: Mesh[] = [];
      o.updateMatrixWorld(true);
      o.traverse((c) => c instanceof Mesh && c !== this.blur && out.push(c));
      return out;
    };
    const near = list(this.body);
    const far = list(m.root);
    if (near.length !== far.length) return;
    const back = this.body.matrixWorld.clone().invert();
    near.forEach((mesh, i) => {
      // Each file keeps its numbers in its own units: the far shape is put into the near one's.
      const to = back.clone().multiply(mesh.matrixWorld).invert().multiply(far[i].matrixWorld);
      this.swap.push({ mesh, near: mesh.geometry as BufferGeometry, far: into(far[i].geometry as BufferGeometry, to) });
    });
  }

  /** near: the full model. Otherwise the plainer one. */
  look(near: boolean) {
    if (near !== this.isFar) return;
    this.isFar = !near;
    for (const s of this.swap) s.mesh.geometry = near ? s.near : s.far;
  }

  /** Its size, before it is placed or turned. */
  bounds(): Box3 {
    this.root.updateMatrixWorld(true);
    const back = this.root.matrixWorld.clone().invert();
    const box = new Box3();
    this.body.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const g = o.geometry as BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(g.boundingBox!.clone().applyMatrix4(back.clone().multiply(o.matrixWorld)));
    });
    return box.expandByScalar(0.1);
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
