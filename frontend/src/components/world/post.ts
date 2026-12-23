// Phase 27: the last step on good machines. The scene is drawn as light, then:
// - shade where things meet (a short look around each pixel in the depth),
// - a gentle glow around lamps, windows and gold only (anything brighter than white),
// - the picture is turned into screen colours.
// Slower machines skip this file entirely: the materials draw straight to the
// screen with the same colours, and lamps keep their soft round glows.
import {
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Matrix4,
  Color,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { LIGHT, SCREEN_GLSL, SHARED_GLSL } from "./materials";
import { LUX, TECH } from "./lux";

const NONE = new Color(0, 0, 0);
const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/** Walks a few steps along each line of sight and asks the shadow picture which of them the sun reaches. */
const BEAMS = `precision highp sampler2DShadow; varying vec2 vUv; uniform sampler2D tDepth; uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform mat4 uBack; uniform vec3 uEye; uniform vec3 uSunDir; uniform sampler2D uNoise; uniform vec4 uMist;
void main(){ vec4 q = uBack * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).x * 2.0 - 1.0, 1.0); vec3 to = q.xyz / q.w - uEye; float far = min(length(to), 95.0); vec3 d = normalize(to);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float s = 0.0;
  for (int i = 0; i < 14; i++) { vec3 p = uEye + d * far * (float(i) + j) / 14.0; vec3 c = (uShadowM * vec4(p, 1.0)).xyz; float in_ = step(max(abs(c.x - 0.5), abs(c.y - 0.5)), 0.5); s += mix(0.55, texture(uShadow, c), in_) * exp(-max(p.y, 0.0) * 0.07); }
  float toSun = max(dot(d, uSunDir), 0.0); gl_FragColor = vec4(vec3(s / 14.0 * (1.0 - exp(-far * 0.02)) * (0.16 + 0.84 * pow(toSun, 3.0))), 1.0); }`;

export class Post {
  private main: WebGLRenderTarget;
  private ao: WebGLRenderTarget;
  private aoB: WebGLRenderTarget;
  private mips: WebGLRenderTarget[] = [];
  private quad: Mesh;
  private scene = new Scene();
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private aoMat: ShaderMaterial;
  private blurMat: ShaderMaterial;
  private brightMat: ShaderMaterial;
  private downMat: ShaderMaterial;
  private upMat: ShaderMaterial;
  private outMat: ShaderMaterial;
  private beamMat: ShaderMaterial | null = null;
  /** Phase 31: beams of a low sun, between things (0: none, and nothing is worked out). */
  readonly beam = new Color(0, 0, 0);

  /** Medium: smooth edges and true colours, without the shade and glow passes. */
  constructor(w: number, h: number, samples: number, private fx = true, private corners = true, private film = false) {
    this.main = new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, samples, minFilter: LinearFilter, magFilter: LinearFilter });
    this.main.depthTexture = new DepthTexture(w, h, UnsignedIntType);
    this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = NearestFilter;
    const half = { type: UnsignedByteType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
    this.ao = new WebGLRenderTarget(1, 1, half);
    this.aoB = new WebGLRenderTarget(1, 1, half);
    for (let i = 0; i < (film ? 4 : 5); i++) this.mips.push(new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }));
    const mat = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.aoMat = mat(
      `varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uTan; uniform vec2 uNF; uniform vec2 uPx; uniform vec2 uOff;
      float z(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
      vec3 at(vec2 uv){ float d = z(uv); return vec3(((uv * 2.0 - 1.0) * uTan + uOff) * d, -d); }
      float rnd(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        vec3 p = at(vUv); if (-p.z > 260.0) { gl_FragColor = vec4(1.0); return; }
        vec3 r = at(vUv + vec2(uPx.x, 0.0)); vec3 l = at(vUv - vec2(uPx.x, 0.0)); vec3 u = at(vUv + vec2(0.0, uPx.y)); vec3 b = at(vUv - vec2(0.0, uPx.y));
        vec3 dx = abs(r.z - p.z) < abs(l.z - p.z) ? r - p : p - l; vec3 dy = abs(u.z - p.z) < abs(b.z - p.z) ? u - p : p - b;
        vec3 n = normalize(cross(dx, dy));
        float R = 1.7 + -p.z * 0.006; float a = rnd(gl_FragCoord.xy) * 6.2832; float o = 0.0;
        for (int i = 0; i < 12; i++) {
          float f = (float(i) + 0.5) / 12.0; float an = a + float(i) * 2.39996;
          vec2 s = vec2(cos(an), sin(an)) * sqrt(f) * R / -p.z / uTan * 0.5;
          vec3 q = at(vUv + s) - p; float d = length(q);
          o += max(dot(q, n) / (d + 0.001) - 0.09, 0.0) * smoothstep(R * 1.5, R * 0.3, d);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - o / 12.0 * 1.9, 0.0, 1.0)), 1.0);
      }`,
      { tDepth: { value: this.main.depthTexture }, uTan: { value: new Vector2() }, uNF: { value: new Vector2() }, uPx: { value: new Vector2() }, uOff: { value: new Vector2() } }
    );
    this.blurMat = mat(
      `varying vec2 vUv; uniform sampler2D t; uniform sampler2D tDepth; uniform vec2 uDir; uniform vec2 uNF;
      float z(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
      void main(){ float c = z(vUv); float s = 0.0; float w = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 uv = vUv + uDir * float(i); float k = exp(-float(i * i) * 0.16) * smoothstep(c * 0.03 + 0.5, 0.0, abs(z(uv) - c)); s += texture2D(t, uv).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / max(w, 0.001)), 1.0); }`,
      { t: { value: null }, tDepth: { value: this.main.depthTexture }, uDir: { value: new Vector2() }, uNF: { value: new Vector2() } }
    );
    this.brightMat = mat(
      `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; void main(){ vec3 c = vec3(0.0); float w = 0.0;
        for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -0.5 : 0.5, i == 0 || i == 2 ? -0.5 : 0.5) * uPx * 2.0; vec3 s = min(texture2D(t, vUv + o).rgb, vec3(12.0)); float k = 1.0 / (1.0 + max(s.r, max(s.g, s.b))); ${this.film ? "s *= clamp(texture2D(t, vUv + o).a - 1.0, 0.0, 1.0);" : ""} c += s * k; w += k; }
        c /= w; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(${this.film ? "c" : "c * smoothstep(1.15, 2.1, m)"}, 1.0); }`,
      { t: { value: null }, uPx: { value: new Vector2() } }
    );
    const tap = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx;`;
    this.downMat = mat(`${tap} void main(){ gl_FragColor = vec4((texture2D(t, vUv).rgb * 4.0 + texture2D(t, vUv + uPx).rgb + texture2D(t, vUv - uPx).rgb + texture2D(t, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(t, vUv + vec2(-uPx.x, uPx.y)).rgb) / 8.0, 1.0); }`, { t: { value: null }, uPx: { value: new Vector2() } });
    this.upMat = mat(
      `${tap} uniform sampler2D tBase; void main(){ vec3 c = vec3(0.0); c += texture2D(t, vUv + uPx * vec2(-1, -1)).rgb + texture2D(t, vUv + uPx * vec2(1, -1)).rgb + texture2D(t, vUv + uPx * vec2(-1, 1)).rgb + texture2D(t, vUv + uPx * vec2(1, 1)).rgb; c += 2.0 * (texture2D(t, vUv + uPx * vec2(0, -1)).rgb + texture2D(t, vUv + uPx * vec2(0, 1)).rgb + texture2D(t, vUv + uPx * vec2(-1, 0)).rgb + texture2D(t, vUv + uPx * vec2(1, 0)).rgb); c += 4.0 * texture2D(t, vUv).rgb; gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / 16.0, 1.0); }`,
      { t: { value: null }, tBase: { value: null }, uPx: { value: new Vector2() } }
    );
    this.outMat = mat(
      `${SHARED_GLSL} varying vec2 vUv; uniform sampler2D t; uniform sampler2D tAo; uniform sampler2D tGlow; uniform float uGlow; uniform float uAo; uniform sampler2D tBeam; uniform vec3 uBeam;
      ${SCREEN_GLSL}
      void main(){ vec3 c = texture2D(t, vUv).rgb; float a = texture2D(tAo, vUv).r; float m = max(c.r, max(c.g, c.b));
        // The models carry their own baked shade: this only grounds what moves. Lights don't darken in corners.
        c *= mix(mix(1.0, max(a, 0.3), uAo), 1.0, smoothstep(0.9, 1.6, m));
        c += texture2D(tGlow, vUv).rgb * uGlow;
        if (uBeam.x + uBeam.y + uBeam.z > 0.0) c += texture2D(tBeam, vUv).r * uBeam;
        // (A trace of noise, finer than one step of colour, so no gradient shows bands.)
        gl_FragColor = vec4(${this.film && TECH.aces ? "screen(c * uExp)" : "toScreen(c)"} + (hash2(gl_FragCoord.xy) + hash2(gl_FragCoord.xy + 17.3) - 1.0) / 255.0, 1.0); }`,
      { ...LIGHT, t: { value: null }, tAo: { value: null }, tGlow: { value: null }, uGlow: { value: 0.16 }, uAo: { value: film ? 0.5 : 1 }, tBeam: { value: null }, uBeam: { value: new Color(0, 0, 0) } }
    );
    if (film && fx) this.beamMat = mat(BEAMS, { tDepth: { value: this.main.depthTexture }, uShadow: LUX.uShadow, uShadowM: LUX.uShadowM, uSunDir: LUX.uSunDir, uNoise: LUX.uNoise, uBack: { value: new Matrix4() }, uEye: { value: null }, uMist: LUX.uMist });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.aoMat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.outMat.uniforms.uAo.value = fx && corners ? 1 : 0;
    this.outMat.uniforms.uGlow.value = fx && (!film || TECH.bloom) ? (film ? 0.2 : 0.16) : 0;
    this.size(w, h);
  }

  size(w: number, h: number) {
    this.main.setSize(w, h);
    if (!this.fx) return;
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    this.ao.setSize(hw, hh);
    this.aoB.setSize(hw, hh);
    let mw = hw;
    let mh = hh;
    for (const m of this.mips) {
      mw = Math.max(2, Math.ceil(mw / 2));
      mh = Math.max(2, Math.ceil(mh / 2));
      m.setSize(mw, mh);
    }
  }

  /** What the world itself is drawn onto. */
  get target() {
    return this.main;
  }

  private pass(r: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.scene, this.cam);
  }

  render(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, off: { x: number; y: number }) {
    r.setRenderTarget(this.main);
    r.render(scene, camera);
    if (!this.fx) {
      this.outMat.uniforms.t.value = this.main.texture;
      this.outMat.uniforms.tAo.value = this.main.texture;
      this.outMat.uniforms.tGlow.value = this.main.texture;
      this.pass(r, this.outMat, null);
      return;
    }
    const w = this.main.width;
    const h = this.main.height;
    const a = this.aoMat.uniforms;
    const th = Math.tan((camera.fov * Math.PI) / 360);
    (a.uTan.value as Vector2).set(th * camera.aspect, th);
    (a.uOff.value as Vector2).set(off.x * th * camera.aspect, off.y * th);
    (a.uNF.value as Vector2).set(camera.near, camera.far);
    (a.uPx.value as Vector2).set(1 / w, 1 / h);
    if (this.corners) {
      this.pass(r, this.aoMat, this.ao);
      const b = this.blurMat.uniforms;
      (b.uNF.value as Vector2).set(camera.near, camera.far);
      b.t.value = this.ao.texture;
      (b.uDir.value as Vector2).set(2 / w, 0);
      this.pass(r, this.blurMat, this.aoB);
      b.t.value = this.aoB.texture;
      (b.uDir.value as Vector2).set(0, 2 / h);
      this.pass(r, this.blurMat, this.ao);
    }
    const beams = this.beamMat && TECH.beams && this.beam.r + this.beam.g + this.beam.b > 0.001 && LUX.uShadow.value;
    (this.outMat.uniforms.uBeam.value as Color).copy(beams ? this.beam : NONE);
    if (beams) {
      const u = this.beamMat!.uniforms;
      (u.uBack.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
      u.uEye.value = camera.position;
      if (!this.beamA) for (const k of ["beamA", "beamB"] as const) this[k] = new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
      for (const t of [this.beamA!, this.beamB!]) if (t.width !== Math.ceil(w / 4) || t.height !== Math.ceil(h / 4)) t.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      this.pass(r, this.beamMat!, this.beamA!);
      const b = this.blurMat.uniforms;
      (b.uNF.value as Vector2).set(camera.near, camera.far);
      b.t.value = this.beamA!.texture;
      (b.uDir.value as Vector2).set(4 / w, 0);
      this.pass(r, this.blurMat, this.beamB!);
      b.t.value = this.beamB!.texture;
      (b.uDir.value as Vector2).set(0, 4 / h);
      this.pass(r, this.blurMat, this.beamA!);
      this.outMat.uniforms.tBeam.value = this.beamA!.texture;
    }
    this.brightMat.uniforms.t.value = this.main.texture;
    (this.brightMat.uniforms.uPx.value as Vector2).set(1 / w, 1 / h);
    this.pass(r, this.brightMat, this.mips[0]);
    for (let i = 1; i < this.mips.length; i++) {
      const src = this.mips[i - 1];
      this.downMat.uniforms.t.value = src.texture;
      (this.downMat.uniforms.uPx.value as Vector2).set(1 / src.width, 1 / src.height);
      this.pass(r, this.downMat, this.mips[i]);
    }
    // Back up, adding each size of blur. The sum lands in turn on spare targets.
    let from = this.mips[this.mips.length - 1];
    for (let i = this.mips.length - 2; i >= 0; i--) {
      const u = this.upMat.uniforms;
      u.t.value = from.texture;
      (u.uPx.value as Vector2).set(1 / from.width, 1 / from.height);
      const spare = this.spare(i);
      u.tBase.value = this.mips[i].texture;
      this.pass(r, this.upMat, spare);
      from = spare;
    }
    const o = this.outMat.uniforms;
    o.t.value = this.main.texture;
    o.tAo.value = this.ao.texture;
    o.tGlow.value = from.texture;
    this.pass(r, this.outMat, null);
  }

  private beamA: WebGLRenderTarget | null = null;
  private beamB: WebGLRenderTarget | null = null;
  private spares: WebGLRenderTarget[] = [];
  private spare(i: number): WebGLRenderTarget {
    const m = this.mips[i];
    let s = this.spares[i];
    if (!s) {
      s = m.clone();
      this.spares[i] = s;
    }
    if (s.width !== m.width || s.height !== m.height) s.setSize(m.width, m.height);
    return s;
  }

  dispose() {
    this.main.depthTexture?.dispose();
    for (const t of [this.main, this.ao, this.aoB, ...this.mips, ...this.spares, this.beamA, this.beamB]) t?.dispose();
    for (const m of [this.aoMat, this.blurMat, this.brightMat, this.downMat, this.upMat, this.outMat, this.beamMat]) m?.dispose();
    this.quad.geometry.dispose();
  }
}
