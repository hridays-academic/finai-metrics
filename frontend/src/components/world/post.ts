// Phase 27: the last step on good machines. The scene is drawn as light, then:
// - shade where things meet (a short look around each pixel in the depth),
// - a gentle glow around lamps, windows and gold only (anything brighter than white),
// - the picture is turned into screen colours.
// Slower machines skip this file entirely: the materials draw straight to the
// screen with the same colours, and lamps keep their soft round glows.
import {
  DepthTexture,
  FloatType,
  HalfFloatType,
  RGFormat,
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
  type Texture,
  Color,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { LIGHT, SCREEN_GLSL, SHARED_GLSL } from "./materials";
import { LUX, TECH } from "./lux";
import { Steady, type Rider } from "./steady";

const NONE = new Color(0, 0, 0);
const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/** Walks a few steps along each line of sight and asks the shadow picture which of them the sun reaches. */
const BEAMS = `precision highp sampler2DShadow; varying vec2 vUv; uniform sampler2D tDepth; uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform mat4 uBack; uniform vec3 uEye; uniform vec3 uSunDir; uniform sampler2D uNoise; uniform vec4 uMist;
void main(){ vec4 q = uBack * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).x * 2.0 - 1.0, 1.0); vec3 to = q.xyz / q.w - uEye; float far = min(length(to), 95.0); vec3 d = normalize(to);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float s = 0.0;
  for (int i = 0; i < 14; i++) { vec3 p = uEye + d * far * (float(i) + j) / 14.0; vec3 c = (uShadowM * vec4(p, 1.0)).xyz; float in_ = step(max(abs(c.x - 0.5), abs(c.y - 0.5)), 0.5); s += mix(0.55, texture(uShadow, c), in_) * exp(-max(p.y, 0.0) * 0.07); }
  float toSun = max(dot(d, uSunDir), 0.0); gl_FragColor = vec4(vec3(s / 14.0 * (1.0 - exp(-far * 0.02)) * (0.16 + 0.84 * pow(toSun, 3.0))), 1.0); }`;

/** A page this large (a 4K screen, full) gets the lighter way of a few things. */
export const LARGE = 4_500_000;

export class Post {
  private main: WebGLRenderTarget;
  private ao: WebGLRenderTarget;
  private aoB: WebGLRenderTarget;
  private mips: WebGLRenderTarget[] = [];
  private quad: Mesh;
  private scene = new Scene();
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** How far everything is, in a small picture, and beside it: does something that moves lie here (rest.ts)? */
  private far: WebGLRenderTarget;
  private farMat: ShaderMaterial;
  private aoMat: ShaderMaterial;
  private blurMat: ShaderMaterial;
  private brightMat: ShaderMaterial;
  private downMat: ShaderMaterial;
  private upMat: ShaderMaterial;
  private outMat: ShaderMaterial;
  private outs: Record<"" | "LIVE", ShaderMaterial>;
  /** Phase 35, High: moving pictures build on the last ones (steady.ts) instead of being smoothed one by one. */
  private steady: Steady | null = null;
  private beamMat: ShaderMaterial | null = null;
  /** Phase 31: beams of a low sun, between things (0: none, and nothing is worked out). */
  readonly beam = new Color(0, 0, 0);

  /** Medium: smooth edges and true colours, without the shade and glow passes. */
  constructor(w: number, h: number, private samples: number, private fx = true, private corners = true, private film = false) {
    this.main = new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, samples, minFilter: LinearFilter, magFilter: LinearFilter });
    this.main.depthTexture = new DepthTexture(w, h, UnsignedIntType);
    this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = NearestFilter;
    const half = { type: UnsignedByteType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
    this.ao = new WebGLRenderTarget(1, 1, half);
    this.aoB = new WebGLRenderTarget(1, 1, half);
    this.far = new WebGLRenderTarget(1, 1, { type: FloatType, format: RGFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    for (let i = 0; i < (film ? 4 : 5); i++) this.mips.push(new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }));
    const mat = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.farMat = mat(
      `varying vec2 vUv; uniform highp sampler2D tDepth; uniform highp sampler2D tStill; uniform vec2 uNF; uniform vec2 uPx; uniform float uLive;
      float moved(vec2 uv){ return abs(texture2D(tDepth, uv).x - texture2D(tStill, uv).x); }
      void main(){ float d = texture2D(tDepth, vUv).x; float m = 0.0;
        if (uLive > 0.5) m = moved(vUv) + moved(vUv + uPx * 0.5) + moved(vUv - uPx * 0.5) + moved(vUv + vec2(uPx.x, -uPx.y) * 0.5) + moved(vUv + vec2(-uPx.x, uPx.y) * 0.5);
        gl_FragColor = vec4(uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)), m > 1e-7 ? 1.0 : 0.0, 0.0, 1.0); }`,
      { tDepth: { value: null }, tStill: { value: null }, uNF: { value: new Vector2() }, uPx: { value: new Vector2() }, uLive: { value: 0 } }
    );
    this.aoMat = mat(
      `varying vec2 vUv; uniform highp sampler2D tDepth; uniform highp sampler2D tFar; uniform vec2 uTan; uniform vec2 uNF; uniform vec2 uPx; uniform vec2 uOff;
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
          vec2 uv = vUv + s; float zq = texture2D(tFar, uv).r; vec3 q = vec3(((uv * 2.0 - 1.0) * uTan + uOff) * zq, -zq) - p; float d = length(q);
          o += max(dot(q, n) / (d + 0.001) - 0.09, 0.0) * smoothstep(R * 1.5, R * 0.3, d);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - o / 12.0 * 1.9, 0.0, 1.0)), 1.0);
      }`,
      { tDepth: { value: this.main.depthTexture }, tFar: { value: this.far.texture }, uTan: { value: new Vector2() }, uNF: { value: new Vector2() }, uPx: { value: new Vector2() }, uOff: { value: new Vector2() } }
    );
    this.blurMat = mat(
      `varying vec2 vUv; uniform sampler2D t; uniform highp sampler2D tFar; uniform vec2 uDir;
      float z(vec2 uv){ return texture2D(tFar, uv).r; }
      void main(){ float c = z(vUv); float s = 0.0; float w = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 uv = vUv + uDir * float(i); float k = exp(-float(i * i) * 0.16) * smoothstep(c * 0.03 + 0.5, 0.0, abs(z(uv) - c)); s += texture2D(t, uv).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / max(w, 0.001)), 1.0); }`,
      { t: { value: null }, tFar: { value: this.far.texture }, uDir: { value: new Vector2() } }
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
    const last = (how: string) =>
      mat(
        `${how ? `#define ${how}` : ""}
        ${SHARED_GLSL} varying vec2 vUv; uniform sampler2D t; uniform sampler2D tAo; uniform sampler2D tGlow; uniform float uGlow; uniform float uAo; uniform sampler2D tBeam; uniform vec3 uBeam; uniform vec2 uPx;
        ${SCREEN_GLSL}
        #ifdef LIVE
        uniform highp sampler2D tFar;
        #endif
        float ao_; vec3 glow_;
        vec3 seen(vec3 c) { float m = max(c.r, max(c.g, c.b));
          // The models carry their own baked shade: this only grounds what moves. Lights don't darken in corners.
          c *= mix(mix(1.0, max(ao_, 0.3), uAo), 1.0, smoothstep(0.9, 1.6, m)); c += glow_; return ${this.film && TECH.aces ? "screen(c * uExp)" : "toScreen(c)"}; }
        void main(){ ao_ = texture2D(tAo, vUv).r; glow_ = texture2D(tGlow, vUv).rgb * uGlow; if (uBeam.x + uBeam.y + uBeam.z > 0.0) glow_ += texture2D(tBeam, vUv).r * uBeam;
          vec3 o = seen(texture2D(t, vUv).rgb);
          #ifdef LIVE
          // Something that moves is here or right beside: its edge is smoothed (the rest already is, better than this could).
          if (texture2D(tFar, vUv).g > 0.5) {
            const vec3 K = vec3(0.299, 0.587, 0.114); vec3 a = seen(texture2D(t, vUv + uPx * vec2(-1.0, -1.0)).rgb), b = seen(texture2D(t, vUv + uPx * vec2(1.0, -1.0)).rgb), c = seen(texture2D(t, vUv + uPx * vec2(-1.0, 1.0)).rgb), d = seen(texture2D(t, vUv + uPx).rgb);
            float la = dot(a, K), lb = dot(b, K), lc = dot(c, K), ld = dot(d, K), lm = dot(o, K); float lo = min(lm, min(min(la, lb), min(lc, ld))), hi = max(lm, max(max(la, lb), max(lc, ld)));
            if (hi - lo > 0.05) { vec2 dir = vec2(-((la + lb) - (lc + ld)), (la + lc) - (lb + ld)); float k = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((la + lb + lc + ld) * 0.03125, 0.0078)); dir = clamp(dir * k, vec2(-6.0), vec2(6.0)) * uPx;
              vec3 near_ = 0.5 * (seen(texture2D(t, vUv - dir / 6.0).rgb) + seen(texture2D(t, vUv + dir / 6.0).rgb)); vec3 far_ = near_ * 0.5 + 0.25 * (seen(texture2D(t, vUv - dir * 0.5).rgb) + seen(texture2D(t, vUv + dir * 0.5).rgb)); float lf = dot(far_, K); o = lf < lo || lf > hi ? near_ : far_; }
          }
          #endif
          // (A trace of noise, finer than one step of colour, so no gradient shows bands.)
          gl_FragColor = vec4(o + (hash2(gl_FragCoord.xy) + hash2(gl_FragCoord.xy + 17.3) - 1.0) / 255.0, texture2D(t, vUv).a < -0.5 ? 0.0 : 1.0); } // (0: something quick, see steady.ts)`,
        { ...LIGHT, t: { value: null }, tAo: { value: null }, tGlow: { value: null }, uGlow: { value: fx && (!film || TECH.bloom) ? (film ? 0.2 : 0.16) : 0 }, uAo: { value: fx && corners ? 1 : 0 }, tBeam: { value: null }, uBeam: { value: new Color(0, 0, 0) }, uPx: { value: new Vector2() }, tFar: { value: this.far.texture } }
      );
    this.outs = { "": last(""), LIVE: last("LIVE") };
    this.outMat = this.outs[""];
    if (film && fx) this.beamMat = mat(BEAMS, { tDepth: { value: this.main.depthTexture }, uShadow: LUX.uShadow, uShadowM: LUX.uShadowM, uSunDir: LUX.uSunDir, uNoise: LUX.uNoise, uBack: { value: new Matrix4() }, uEye: { value: null }, uMist: LUX.uMist });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.aoMat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.size(w, h);
  }

  /** Moving pictures build on the last ones now (High). */
  get gathers() {
    return !!this.steady;
  }

  /** w, h: the picture. page: its size on the page, when moving pictures build on each other. k: how fine it is (pixels for each one of the page's): shade and glow always spread as they do at 1.5. */
  size(w: number, h: number, k = 1.5, page: { w: number; h: number } | null = null) {
    const n = page ? 0 : this.samples;
    if (this.main.samples !== n) {
      this.main.samples = n;
      this.main.dispose();
    }
    // (On a very large page the pictures gather at one and a half times its size and are read finely at the end: there isn't time for more.)
    const large = !!page && page.w * page.h > LARGE;
    if (page) (this.steady ??= new Steady()).size(w, h, large ? Math.ceil((w / k) * 1.5) : page.w, large ? Math.ceil((h / k) * 1.5) : page.h);
    else {
      this.steady?.dispose();
      this.steady = null;
    }
    this.main.setSize(w, h);
    if (!this.fx) return;
    k = Math.min(1, 1.5 / k) * (large ? 0.75 : 1);
    w *= k;
    h *= k;
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    this.far.setSize(hw, hh);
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

  /** Everything that is drawn onto paper on the way to the page, and what is drawn on the page itself (engine.ts, prime). */
  inks(): ShaderMaterial[] {
    return [this.farMat, this.aoMat, this.blurMat, this.brightMat, this.downMat, this.upMat, ...(this.beamMat ? [this.beamMat] : []), ...(this.steady ? [this.outs[""], this.outs.LIVE, ...this.steady.inks()] : [])]; // (LIVE: a flight goes on from a kept picture, see carryOn)
  }
  pageInks(): ShaderMaterial[] {
    return [this.outs.LIVE, ...(this.steady ? this.steady.pageInks() : [this.outs[""]])];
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

  render(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, off: { x: number; y: number }, rider: Rider | null = null) {
    const s = this.steady;
    if (s) LUX.uStir.value.set(s.aim(camera, this.main.width, this.main.height) * 5.588238, 5);
    r.setRenderTarget(this.main);
    r.render(scene, camera);
    s?.straight(camera);
    LUX.uStir.value.set(0, 99);
    this.finish(r, camera, off, undefined, s?.now);
    s?.put(r, camera, this.main.depthTexture!, rider);
  }
  /** The page showed a kept picture until now: moving pictures go on from there. */
  carryOn(r: WebGLRenderer, lens: Matrix4, view: Matrix4) {
    this.steady?.begin((to) => this.pass(r, this.outMat, to), lens, view);
  }
  /** The last moving picture, laid over a resting one while that takes its place. */
  linger(r: WebGLRenderer, k: number) {
    this.steady?.over(r, k);
  }
  /** Where the next picture has nothing to do with the last. */
  cut() {
    this.steady?.forget();
  }

  /**
   * The light picture is ready: shade, glow and beams, and onto the page, which may be finer than the picture.
   * `live`: the kept picture with what moves drawn over it (rest.ts), in place of this one's own.
   */
  finish(r: WebGLRenderer, camera: PerspectiveCamera, off: { x: number; y: number }, live?: { picture: WebGLRenderTarget; still: Texture }, to: WebGLRenderTarget | null = null) {
    const main = live?.picture ?? this.main;
    const depth = main.depthTexture;
    for (const m of [this.farMat, this.aoMat, this.farMat, this.beamMat]) if (m) m.uniforms.tDepth.value = depth;
    // On the kept picture only the edges of what moves need smoothing.
    this.outMat = this.outs[live ? "LIVE" : ""];
    const u = this.outMat.uniforms;
    (u.uPx.value as Vector2).set(1 / main.width, 1 / main.height);
    if (!this.fx) {
      u.t.value = u.tAo.value = u.tGlow.value = main.texture;
      this.pass(r, this.outMat, to);
      return;
    }
    const w = main.width;
    const h = main.height;
    const f = this.farMat.uniforms;
    f.tStill.value = live?.still ?? null;
    f.uLive.value = live ? 1 : 0;
    (f.uNF.value as Vector2).set(camera.near, camera.far);
    (f.uPx.value as Vector2).set(1 / this.far.width, 1 / this.far.height);
    this.pass(r, this.farMat, this.far);
    const a = this.aoMat.uniforms;
    const th = Math.tan((camera.fov * Math.PI) / 360);
    (a.uTan.value as Vector2).set(th * camera.aspect, th);
    (a.uOff.value as Vector2).set(off.x * th * camera.aspect, off.y * th);
    (a.uNF.value as Vector2).set(camera.near, camera.far);
    (a.uPx.value as Vector2).set(1 / w, 1 / h);
    if (this.corners) {
      this.pass(r, this.aoMat, this.ao);
      const b = this.blurMat.uniforms;
      b.t.value = this.ao.texture;
      (b.uDir.value as Vector2).set(1 / this.ao.width, 0);
      this.pass(r, this.blurMat, this.aoB);
      b.t.value = this.aoB.texture;
      (b.uDir.value as Vector2).set(0, 1 / this.ao.height);
      this.pass(r, this.blurMat, this.ao);
    }
    const beams = this.beamMat && TECH.beams && this.beam.r + this.beam.g + this.beam.b > 0.001 && LUX.uShadow.value;
    (u.uBeam.value as Color).copy(beams ? this.beam : NONE);
    if (beams) {
      const q = this.beamMat!.uniforms;
      (q.uBack.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
      q.uEye.value = camera.position;
      if (!this.beamA) for (const k of ["beamA", "beamB"] as const) this[k] = new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
      const bw = Math.ceil(this.ao.width / 2);
      const bh = Math.ceil(this.ao.height / 2);
      for (const t of [this.beamA!, this.beamB!]) if (t.width !== bw || t.height !== bh) t.setSize(bw, bh);
      this.pass(r, this.beamMat!, this.beamA!);
      const b = this.blurMat.uniforms;
      b.t.value = this.beamA!.texture;
      (b.uDir.value as Vector2).set(1 / bw, 0);
      this.pass(r, this.blurMat, this.beamB!);
      b.t.value = this.beamB!.texture;
      (b.uDir.value as Vector2).set(0, 1 / bh);
      this.pass(r, this.blurMat, this.beamA!);
      u.tBeam.value = this.beamA!.texture;
    }
    this.brightMat.uniforms.t.value = main.texture;
    (this.brightMat.uniforms.uPx.value as Vector2).set(0.5 / this.ao.width, 0.5 / this.ao.height);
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
      const q = this.upMat.uniforms;
      q.t.value = from.texture;
      (q.uPx.value as Vector2).set(1 / from.width, 1 / from.height);
      const spare = this.spare(i);
      q.tBase.value = this.mips[i].texture;
      this.pass(r, this.upMat, spare);
      from = spare;
    }
    u.t.value = main.texture;
    u.tAo.value = this.ao.texture;
    u.tGlow.value = from.texture;
    this.pass(r, this.outMat, to);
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
    for (const t of [this.main, this.far, this.ao, this.aoB, ...this.mips, ...this.spares, this.beamA, this.beamB]) t?.dispose();
    for (const m of [this.aoMat, this.blurMat, this.brightMat, this.downMat, this.upMat, ...Object.values(this.outs), this.beamMat]) m?.dispose();
    this.steady?.dispose();
    this.quad.geometry.dispose();
  }
}
