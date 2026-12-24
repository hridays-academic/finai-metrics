// Phase 31: water you are close to. It mirrors the real scene (drawn a second
// time from below, at a reduced size, and only for one piece of water at a
// time), lets you see the bottom when you look down, and glints in the sun.
// The dancing lines of light on the bottom are lux.ts's (USE_CAUSTIC).
import { BufferGeometry, LinearFilter, Matrix4, Mesh, PerspectiveCamera, Plane, ShaderMaterial, HalfFloatType, Vector3, Vector4, WebGLRenderTarget, type IUniform, type Object3D, type Scene, type WebGLRenderer } from "three";
import { LUX } from "./lux";

const VERT = /* glsl */ `
varying vec3 vAt; varying vec4 vM; uniform mat4 uTexM;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; vM = uTexM * w; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vAt; varying vec4 vM; uniform sampler2D uMirror; uniform float uMirrorOn; uniform float uOpen; uniform float uIce; uniform sampler2D uNoise; uniform samplerCube uEnv; uniform float uTime; uniform float uCalm;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSkyK; uniform samplerCube uSky; uniform vec3 uHaze; uniform vec4 uHazeAt; uniform vec3 uBody; uniform vec4 uDrop; uniform float uLampOn; uniform vec4 uLampPos[6]; uniform vec3 uLampCol[6];
void main() {
  vec3 V = cameraPosition - vAt; float away = length(V); V /= away;
  // Two sheets of small waves drifting across each other.
  vec2 p = vAt.xz; vec2 a = texture2D(uNoise, p * 0.09 + vec2(uTime * 0.013, uTime * 0.009)).rg + texture2D(uNoise, p * 0.23 - vec2(uTime * 0.021, -uTime * 0.016)).gb - 1.0;
  // Rings from where a fountain falls.
  float d = length(p - uDrop.xy); vec2 ring = d < uDrop.w ? (p - uDrop.xy) / max(d, 0.01) * sin(d * 9.0 - uTime * 7.0) * uDrop.z * exp(-d * 0.55) : vec2(0.0);
  vec3 N = normalize(vec3(a.x * uCalm + ring.x, 1.0, a.y * uCalm + ring.y));
  float nv = clamp(dot(N, V), 0.02, 1.0); float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 sky = textureLod(uEnv, vec3(-R.x, R.yz), 0.6).rgb * uSkyK;
  // (Open sea shows the sky alone: the light from all round was gathered at your door, and your own building is in it.)
  if (uOpen > 0.5) sky = mix(uHaze, textureLod(uSky, vec3(0.0, 1.0, 0.0), 0.0).rgb * uSkyK, smoothstep(0.0, 0.7, R.y));
  vec2 uv = vM.xy / vM.w + N.xz * 0.16; vec3 back = mix(sky, texture2D(uMirror, uv).rgb, uMirrorOn);
  vec3 H = normalize(uSunDir + V); float g = pow(max(dot(N, H), 0.0), 900.0) * 34.0;
  vec3 light = textureLod(uSky, vec3(0.0, 1.0, 0.0), 0.0).rgb * uSkyK + uSunCol * max(uSunDir.y, 0.0) * 0.2;
  for (int i = 0; i < 6; i++) { vec3 to = uLampPos[i].xyz - vAt; float d2 = dot(to, to); float r = uLampPos[i].w; float f = clamp(1.0 - d2 / (r * r), 0.0, 1.0); g += uLampOn * f * pow(max(dot(N, normalize(normalize(to) + V)), 0.0), 500.0) * 5.0; }
  vec3 body = uBody * light; float alpha = mix(0.34, 1.0, clamp(F * 1.25, 0.0, 1.0));
  vec3 o = back * F * 1.25 + body * 0.34 * (1.0 - F) + uSunCol * g * F * 2.0;
  // Frozen: nothing to look down into; pale, with drifts of snow blown across it and the lines skates leave.
  if (uIce > 0.5) {
    float snow = smoothstep(0.5, 0.72, texture2D(uNoise, p * 0.035).r * 0.6 + texture2D(uNoise, p * vec2(0.09, 0.2)).g * 0.45);
    float cut = smoothstep(0.012, 0.0, abs(texture2D(uNoise, p * 0.021 + 0.3).b - 0.5)) + smoothstep(0.012, 0.0, abs(texture2D(uNoise, p.yx * 0.027).g - 0.5));
    vec3 c = mix(uBody * (0.92 + 0.16 * texture2D(uNoise, p * 0.13).b) + 0.1 * clamp(cut, 0.0, 1.0), vec3(0.8, 0.86, 0.94), snow) * light;
    o = mix(c, back, (0.12 + 0.7 * F) * (1.0 - 0.85 * snow)) + uSunCol * g * F * 1.2 * (1.0 - snow); alpha = 1.0;
  }
  o /= alpha; o = mix(o, uHaze, smoothstep(uHazeAt.x, uHazeAt.y, away) * uHazeAt.z);
  gl_FragColor = vec4(o, alpha);
}`;

export class Water {
  readonly mesh: Mesh;
  readonly uniforms: Record<string, IUniform>;
  private map: WebGLRenderTarget | null = null;
  private cam = new PerspectiveCamera();

  /** level: how high the surface lies. calm: how far the waves tilt it. */
  constructor(g: BufferGeometry, public level: number, body: [number, number, number] = [0.05, 0.3, 0.36], calm = 0.09) {
    this.uniforms = {
      ...LUX,
      uMirror: { value: null },
      uMirrorOn: { value: 0 },
      uTexM: { value: new Matrix4() },
      uBody: { value: new Vector3(...body) },
      uCalm: { value: calm },
      uOpen: { value: 0 },
      uIce: { value: 0 },
      uDrop: { value: new Vector4(0, 0, 0, 0) },
    };
    const m = new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
    this.mesh = new Mesh(g, m);
    this.mesh.renderOrder = 2;
  }

  /** Another town's river: the same water in a new bed, so nothing has to be made ready again. */
  show(g: BufferGeometry, level: number, body: [number, number, number], calm: number) {
    this.mesh.geometry = g;
    this.level = level;
    (this.uniforms.uBody.value as Vector3).set(...body);
    this.uniforms.uCalm.value = calm;
  }

  private box = new Vector4();
  /** The scene from below the surface, for this picture. `scale` of the full size; 0 turns it off. */
  reflect(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, w: number, h: number, scale: number, hide: Object3D[] = []) {
    const on = scale > 0 && camera.position.y > this.level;
    this.uniforms.uMirrorOn.value = on ? 1 : 0;
    if (!on) return;
    const pw = Math.max(16, Math.round(w * scale));
    const ph = Math.max(16, Math.round(h * scale));
    if (!this.map) {
      this.map = new WebGLRenderTarget(pw, ph, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter });
      this.uniforms.uMirror.value = this.map.texture;
    } else if (this.map.width !== pw || this.map.height !== ph) this.map.setSize(pw, ph);
    const c = this.cam;
    const eye = camera.position.clone();
    const to = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    eye.y = 2 * this.level - eye.y;
    to.y = -to.y;
    c.position.copy(eye);
    c.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    c.up.y = -c.up.y;
    c.lookAt(eye.clone().add(to));
    c.near = camera.near;
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // World to a place in the picture.
    (this.uniforms.uTexM.value as Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Nothing below the surface gets into it (Lengyel's slanted near plane).
    const pl = new Plane(new Vector3(0, 1, 0), -this.level).applyMatrix4(c.matrixWorldInverse);
    const k = new Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const e = c.projectionMatrix.elements;
    const q = this.box.set((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    k.multiplyScalar(2 / k.dot(q));
    e[2] = k.x;
    e[6] = k.y;
    e[10] = k.z + 1;
    e[14] = k.w;
    const was = hide.map((o) => o.visible);
    for (const o of hide) o.visible = false;
    this.mesh.visible = false;
    const t = r.getRenderTarget();
    r.setRenderTarget(this.map);
    r.clear();
    LUX.uPlain.value = 1;
    r.render(scene, c);
    LUX.uPlain.value = 0;
    r.setRenderTarget(t);
    this.mesh.visible = true;
    hide.forEach((o, i) => (o.visible = was[i]));
  }
  dispose() {
    this.map?.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}
