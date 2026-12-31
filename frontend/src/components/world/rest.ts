// Phase 35, High: while the camera rests, the city is not drawn again for every
// picture. Everything that stands still is drawn once at the page's own
// fineness and kept, with its depth; each picture after that is a copy of it,
// the shadows of what moves, and what moves. The last steps (post.ts) are the
// same ones the moving picture gets, so nothing changes but the sharpness.
//
// The kept picture is made a strip at a time beside the pictures you see, so
// none of them comes late: while the first one is made the moving pictures go
// on, then it takes their place little by little, then come a few more looks a
// part of a pixel aside, mixed in, until edges and thin lines are as smooth as
// a photograph's.
import { AlwaysDepth, NoBlending, DepthTexture, HalfFloatType, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, ZeroFactor, WebGLRenderTarget, Color, type Object3D, type PerspectiveCamera, type WebGLRenderer } from "three";
import { Watch } from "./keep";
import { LUX, type Lux } from "./lux";
import { LARGE, type Post } from "./post";

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const COPY = "varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, k); }";
const LAY = "varying vec2 vUv; uniform sampler2D t; uniform highp sampler2D tDepth; uniform sampler2D tMask; uniform float k; void main(){ vec4 c = texture2D(t, vUv); if (k > 0.5) c.rgb *= texture2D(tMask, vUv).rgb; gl_FragColor = c; gl_FragDepth = texture2D(tDepth, vUv).x; }";
/** How much of the light on a surface is left when the sun is taken away: the kept picture without its sun, over the kept picture. */
const PART = "varying vec2 vUv; uniform sampler2D tSun; uniform sampler2D tNone; void main(){ vec3 a = texture2D(tSun, vUv).rgb, b = texture2D(tNone, vUv).rgb; gl_FragColor = vec4(clamp(b / max(a, vec3(1e-4)), 0.0, 1.0), 1.0); }";
/** The shadows of what moves, laid on what stands still: where the sun reached before and doesn't now. The same looks as lux.ts takes. */
const SHADE = `precision highp sampler2DShadow; varying vec2 vUv; uniform highp sampler2D tDepth; uniform sampler2D tPart; uniform sampler2DShadow uShadow; uniform sampler2DShadow tBefore; uniform highp sampler2D uShadowD; uniform mat4 uShadowM; uniform vec4 uShadowAt; uniform mat4 uBack;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){ float z = texture2D(tDepth, vUv).x; gl_FragColor = vec4(1.0); if (z >= 1.0) return;
  vec4 w = uBack * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 q = (uShadowM * vec4(w.xyz / w.w, 1.0)).xyz; q.z -= 0.03 / uShadowAt.y;
  vec2 e = abs(q.xy - 0.5) * 2.0; float edge = 1.0 - smoothstep(0.86, 0.98, max(e.x, e.y)); if (edge <= 0.0 || q.z > 1.0) return;
  float px = 1.0 / uShadowAt.z; float perPx = uShadowAt.x * px; float sum = 0.0, k = 0.0;
  for (int i = 0; i < 6; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 6.0) * 0.34 / perPx; float d = texture2D(uShadowD, q.xy + vec2(cos(a), sin(a)) * r * px).x; if (d < q.z - 0.0007) { sum += q.z - d; k += 1.0; } }
  if (k < 0.5) return;
  float r = max(clamp(sum / k * uShadowAt.y * 0.045, 0.018, 0.42) / perPx, 1.5); float turn = 6.2832 * grain(gl_FragCoord.xy); float now = 0.0, was = 0.0;
  for (int i = 0; i < 10; i++) { float a = float(i) * 2.39996 + turn; vec3 p = vec3(q.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 10.0) * r * px, q.z); now += texture(uShadow, p); was += texture(tBefore, p); }
  if (was < 0.5) return; gl_FragColor = vec4(mix(vec3(1.0), texture2D(tPart, vUv).rgb, clamp(1.0 - now / was, 0.0, 1.0) * edge), 1.0); }`;

/** Parts of a pixel, one for each round after the first. */
const ASIDE = [[0, 0], [0.25, 0.35], [-0.35, 0.2], [-0.2, -0.35], [0.4, -0.15], [0.05, -0.45], [-0.45, -0.05], [-0.1, 0.45]];
const FADE = 8; // pictures from the stand-in to the full one
const PIECE = 700_000; // pixels in one strip, about
const LAYER = 9;

export class Rest {
  /** What is drawn for every picture. */
  private movers: Object3D[] = [];
  private watch = new Watch();
  private kept: WebGLRenderTarget | null = null; // what stands still, as shown
  private next: WebGLRenderTarget | null = null; // the same, being made
  private live: WebGLRenderTarget | null = null; // with what moves
  private strip: WebGLRenderTarget | null = null;
  private none: WebGLRenderTarget | null = null; // without the sun, half as fine
  private part: WebGLRenderTarget | null = null;
  private mask: WebGLRenderTarget | null = null;
  private cam = new Matrix4();
  /** The camera's lens, and where it looks from, for the last picture. */
  readonly lens = new Matrix4();
  readonly gaze = new Matrix4();
  still = 0; // pictures since the camera moved
  private has = false;
  private out: Object3D[] = []; // not in the kept picture
  private outNext: Object3D[] = [];
  private round = 0;
  private piece = 0;
  private fade = 0;
  private step: "make" | "sun" | "fade" | "more" | "done" = "make";
  private old = false; // something that stands still, or the light, has changed
  /** For the test scripts. */
  made = 0;

  private quad = new Mesh(new PlaneGeometry(2, 2));
  private desk = new Scene();
  private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private copyMat = this.mat(COPY, { t: { value: null }, k: { value: 1 } });
  private partMat = this.mat(PART, { tSun: { value: null }, tNone: { value: null } });
  private shadeMat = this.mat(SHADE, { ...LUX, tDepth: { value: null }, tPart: { value: null }, tBefore: { value: null }, uBack: { value: new Matrix4() } });
  private layMat = this.mat(LAY, { t: { value: null }, tDepth: { value: null }, tMask: { value: null }, k: { value: 1 } });

  constructor(private lux: Lux) {
    this.quad.frustumCulled = false;
    this.desk.add(this.quad);
    Object.assign(this.copyMat, { transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
    Object.assign(this.layMat, { depthTest: true, depthWrite: true, depthFunc: AlwaysDepth, blending: NoBlending });
  }
  private mat(fragmentShader: string, uniforms: ShaderMaterial["uniforms"]) {
    return new ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  }

  inks(): ShaderMaterial[] {
    return [this.copyMat, this.partMat, this.shadeMat, this.layMat];
  }
  /** The light or the scene changed. */
  spoil() {
    this.old = true;
  }
  /** Can the kept picture serve this moment? Asked for every picture, so it knows what has been moving. */
  ready(scene: Scene, camera: PerspectiveCamera, loose: Object3D[], calm: boolean): boolean {
    scene.updateMatrixWorld();
    const moved = !this.cam.equals(camera.matrixWorld) || !this.lens.equals(camera.projectionMatrix);
    this.cam.copy(camera.matrixWorld);
    this.lens.copy(camera.projectionMatrix);
    this.gaze.copy(camera.matrixWorldInverse);
    if (this.watch.sort(scene, this.movers, loose)) this.old = true;
    this.still = moved || !calm ? 0 : this.still + 1;
    if (this.still < 2) this.has = false;
    else if (this.still === 2) this.again();
    return this.has;
  }
  /** The kept picture is what you see. */
  get on() {
    return this.has;
  }
  /** Showing the full picture, with nothing left to make. */
  get settled() {
    return this.has && this.step === "done";
  }

  private paper(w: number, h: number, depth: boolean, bytes = false, samples = 0) {
    const t = new WebGLRenderTarget(w, h, { type: bytes ? UnsignedByteType : HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: depth, samples });
    if (depth) {
      t.depthTexture = new DepthTexture(w, h, UnsignedIntType);
      t.depthTexture.minFilter = t.depthTexture.magFilter = NearestFilter;
    }
    return t;
  }
  private sized(r: WebGLRenderer) {
    const { width: w, height: h } = r.domElement;
    if (this.kept?.width === w && this.kept.height === h) return;
    this.free();
    const big = w * h > LARGE;
    this.rows = Math.max(4, Math.min(8, Math.round((w * h) / PIECE)));
    this.kept = this.paper(w, h, true);
    this.next = this.paper(w, h, true);
    this.live = this.paper(w, h, true);
    this.strip = this.paper(w, Math.ceil(h / this.rows), true, false, 4);
    const hw = Math.ceil(w / (big ? 3 : 2));
    const hh = Math.ceil(h / (big ? 3 : 2));
    this.none = this.paper(hw, hh, true);
    this.part = this.paper(hw, hh, false, true);
    this.mask = this.paper(hw, hh, false, true);
    for (const t of [this.kept, this.next, this.live, this.strip, this.none]) r.initRenderTarget(t);
    this.has = false;
  }
  private rows = 6;

  private pass(r: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget | null) {
    const auto = r.autoClear;
    r.autoClear = false;
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.desk, this.eye);
    r.autoClear = auto;
  }
  private blit(r: WebGLRenderer, from: WebGLRenderTarget, to: WebGLRenderTarget, y: number, what: "both" | "depth") {
    const gl = r.getContext() as WebGL2RenderingContext;
    const fb = (t: WebGLRenderTarget) => (r.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from));
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(to));
    gl.disable(gl.SCISSOR_TEST);
    const whole = from === this.strip;
    const h = whole ? Math.min(from.height, to.height - y) : to.height;
    gl.blitFramebuffer(0, 0, from.width, whole ? h : from.height, 0, y, to.width, y + h, what === "both" ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    r.setRenderTarget(null);
  }

  private hidden<T>(list: Object3D[], f: () => T): T {
    for (const o of list) o.layers.disable(0);
    const v = f();
    for (const o of list) o.layers.enable(0);
    return v;
  }

  draw(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, off: { x: number; y: number }, post: Post) {
    const kept = this.kept!;
    const live = this.live!;
    if (this.old && (this.step === "done" || this.step === "more")) this.again();

    // The shadows of what moves, and the kept picture with them, its depth too.
    const dark = this.lux.shadowSize && this.lux.beforeMap;
    if (dark) {
      const u = this.shadeMat.uniforms;
      u.tDepth.value = kept.depthTexture;
      u.tPart.value = this.part!.texture;
      u.tBefore.value = this.lux.beforeMap;
      (u.uBack.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
      this.pass(r, this.shadeMat, this.mask);
    }
    const l = this.layMat.uniforms;
    l.t.value = kept.texture;
    l.tDepth.value = kept.depthTexture;
    l.tMask.value = this.mask!.texture;
    l.k.value = dark ? 1 : 0;
    this.pass(r, this.layMat, live);
    const now = new Set([...this.out, ...this.movers, ...(this.step === "fade" ? this.outNext : [])]);
    if (now.size) {
      const auto = r.autoClear;
      const mask = camera.layers.mask;
      r.autoClear = false;
      for (const o of now) o.layers.enable(LAYER);
      camera.layers.set(LAYER);
      r.setRenderTarget(live);
      // While one kept picture turns into the next, a thing that has just come to rest is in it and drawn over it as well:
      // a hair nearer, or the two fight and it is seen through for a moment.
      const e = camera.projectionMatrix.elements;
      const deep = e[10];
      if (this.step === "fade") e[10] += 1e-4;
      r.render(scene, camera);
      e[10] = deep;
      camera.layers.mask = mask;
      for (const o of now) o.layers.disable(LAYER);
      r.autoClear = auto;
    }
    post.finish(r, camera, off, { picture: live, still: kept.depthTexture! });
    // The first one takes the moving picture's place little by little.
    if (this.linger > 0) post.linger(r, --this.linger / FADE);
    this.work(r, scene, camera);
  }

  private linger = 0;
  private turn = false;
  /** The camera has just come to rest: the first kept picture is made while the moving ones go on. */
  prepare(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    if (this.still < 2) return;
    this.sized(r);
    if (!this.large || this.own) this.work(r, scene, camera);
  }
  /** On a very large page there isn't time for a moving picture and a strip at once: for a quarter of a second they take turns. */
  get own() {
    return this.large && this.still >= 2 && !this.has && this.still % 2 === 1;
  }
  private get large() {
    return !!this.kept && this.kept.width * this.kept.height > LARGE;
  }

  private again() {
    this.old = false;
    this.step = "make";
    this.round = this.piece = 0;
    this.outNext = [...this.movers];
  }

  private sun(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, lit: WebGLRenderTarget, out: Object3D[]) {
    const c = LUX.uSunCol.value as Color;
    const was = c.clone();
    c.setRGB(0, 0, 0);
    this.hidden(out, () => {
      r.setRenderTarget(this.none);
      r.render(scene, camera);
    });
    c.copy(was);
    this.partMat.uniforms.tSun.value = lit.texture;
    this.partMat.uniforms.tNone.value = this.none!.texture;
    this.pass(r, this.partMat, this.part);
  }

  /** One piece of the next kept picture. */
  private work(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    const { kept, next, strip } = this;
    if (!kept || !next || !strip || this.step === "done") return;
    if (this.step === "sun") {
      this.lux.before(true);
      this.sun(r, scene, camera, next, this.outNext);
      this.lux.before(false);
      this.fade = 0;
      if (this.has) this.step = "fade";
      else {
        [this.kept, this.next] = [next, kept];
        this.has = true;
        this.linger = FADE;
        this.shown();
      }
      return;
    }
    if (this.step === "fade") {
      this.copyMat.uniforms.t.value = next.texture;
      this.copyMat.uniforms.k.value = 1 / (FADE - this.fade);
      if (this.fade === 0) this.blit(r, next, kept, 0, "depth");
      if (++this.fade < FADE) this.pass(r, this.copyMat, kept);
      else {
        this.blit(r, next, kept, 0, "both");
        this.shown();
      }
      return;
    }
    if (this.old) return this.again();
    if (this.large && this.has && (this.turn = !this.turn)) return;
    // One strip of the page, drawn with smooth edges.
    const [ax, ay] = ASIDE[this.round];
    const W = kept.width;
    const H = kept.height;
    const sh = strip.height;
    const y = this.piece * sh; // from the bottom
    const e = camera.projectionMatrix;
    const was = e.clone();
    // The strip fills the picture: the page's clip space, stretched upwards.
    const k = H / sh;
    const mid = (2 * (y + sh / 2)) / H - 1;
    e.premultiply(M.set(1, 0, 0, (2 * ax) / W, 0, k, 0, -mid * k + (2 * ay * k) / H, 0, 0, 1, 0, 0, 0, 0, 1));
    camera.projectionMatrixInverse.copy(e).invert();
    this.lux.before(true);
    this.hidden(this.step === "make" ? this.outNext : this.out, () => {
      r.setRenderTarget(strip);
      r.render(scene, camera);
    });
    this.lux.before(false);
    e.copy(was);
    camera.projectionMatrixInverse.copy(e).invert();
    r.setRenderTarget(null); // (the smooth edges are worked out here)
    if (this.step === "make") this.blit(r, strip, next, y, "both");
    else {
      this.copyMat.uniforms.t.value = strip.texture;
      this.copyMat.uniforms.k.value = 1 / (this.round + 1);
      kept.viewport.set(0, y, W, sh);
      this.pass(r, this.copyMat, kept);
      kept.viewport.set(0, 0, W, H);
    }
    if (++this.piece < Math.ceil(H / sh)) return;
    this.piece = 0;
    if (this.step === "make") this.step = "sun";
    else if (++this.round >= ASIDE.length) this.step = "done";
  }

  private shown() {
    this.out = this.outNext;
    this.step = this.old ? "done" : "more";
    this.round = 1;
    this.piece = 0;
    this.made++;
  }

  stats() {
    return { still: this.still, has: this.has, step: this.step, round: this.round, made: this.made, movers: this.movers.length, out: this.out.length };
  }

  /** The papers go; they come back when they are needed. */
  free() {
    for (const t of [this.kept, this.next, this.live, this.strip, this.none, this.part, this.mask]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
    this.kept = this.next = this.live = this.strip = this.none = this.part = this.mask = null;
    this.has = false;
  }
  dispose() {
    this.free();
    for (const m of [this.copyMat, this.partMat, this.shadeMat, this.layMat]) m.dispose();
    this.quad.geometry.dispose();
  }
}
const M = new Matrix4();
