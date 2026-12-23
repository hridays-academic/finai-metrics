// Phase 31: lamplight hanging in the air, a soft cone under each street lamp.
// (The beams of a low sun are post.ts's; the mist itself is lux.ts's.)
import { AdditiveBlending, ConeGeometry, DoubleSide, InstancedMesh, Matrix4, ShaderMaterial, type Vector3 } from "three";

export class Cones {
  readonly mesh: InstancedMesh;
  private k = { value: 0 };
  constructor(at: Vector3[], max = at.length) {
    const H = 6.6;
    const g = new ConeGeometry(3.3, H, 28, 1, true).translate(0, -H / 2, 0);
    const m = new ShaderMaterial({
      uniforms: { uK: this.k },
      vertexShader: "varying float vD; varying vec3 vN; varying vec3 vV; void main(){ vD = -position.y / 6.6; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      // Thick through the middle, nothing at its edges, so no cone is ever seen.
      fragmentShader: "varying float vD; varying vec3 vN; varying vec3 vV; uniform float uK; void main(){ vec3 v = normalize(vV); float e = abs(dot(normalize(vN.xz), normalize(v.xz))) * length(v.xz); float a = pow(clamp(e, 0.0, 1.0), 2.6) * pow(clamp(1.0 - vD, 0.0, 1.0), 1.7) * smoothstep(0.0, 0.05, vD) * smoothstep(1.0, 4.0, length(vV)); gl_FragColor = vec4(vec3(1.0, 0.66, 0.34) * a * uK * 0.2, 0.0); }",
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
    });
    this.mesh = new InstancedMesh(g, m, Math.max(1, max));
    this.put(at);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  put(at: Vector3[]) {
    const n = (this.mesh.count = Math.min(at.length, this.mesh.instanceMatrix.count));
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, new Matrix4().makeTranslation(at[i].x, at[i].y + 0.1, at[i].z));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  set(k: number) {
    this.k.value = k;
    this.mesh.visible = k > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    this.mesh.dispose();
  }
}
