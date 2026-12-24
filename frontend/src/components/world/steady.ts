// Phase 35, High: while the camera moves. Each picture is drawn with fewer
// pixels than the page has, a part of a pixel aside from the last one, and laid
// on what the last pictures showed at the same places in the world. A few
// pictures together are as smooth and nearly as fine as one of the page's own
// size, for less than half the work.
import { LinearFilter, Matrix4, Mesh, NearestFilter, NormalBlending, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget, type Box3, type DepthTexture, type Object3D, type PerspectiveCamera, type Texture, type TextureDataType, type WebGLRenderer } from "three";

/** Three tens and a two: three.js has no number for it, and passes WebGL's own name on. */
const UnsignedInt2101010 = "UNSIGNED_INT_2_10_10_10_REV" as unknown as TextureDataType;
const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

const WAS = /* glsl */ `
// The last pictures, read between their pixels without a blur (Catmull-Rom, five looks).
vec3 was(vec2 uv) { vec2 p = uv * uPage; vec2 c = floor(p - 0.5) + 0.5; vec2 f = p - c; vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f); vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)); vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 wm = w1 + w2; vec2 m = (c + w2 / wm) / uPage; vec2 a = (c - 1.0) / uPage; vec2 b = (c + 2.0) / uPage; float k = wm.x * wm.y, e = wm.x * w0.y, g = w0.x * wm.y, h = w3.x * wm.y, i = wm.x * w3.y;
  return max((texture2D(tWas, m).rgb * k + texture2D(tWas, vec2(m.x, a.y)).rgb * e + texture2D(tWas, vec2(a.x, m.y)).rgb * g + texture2D(tWas, vec2(b.x, m.y)).rgb * h + texture2D(tWas, vec2(m.x, b.y)).rgb * i) / (k + e + g + h + i), 0.0); }`;

const LAY = /* glsl */ `
precision highp float; varying vec2 vUv;
uniform sampler2D tNow; uniform sampler2D tWas; uniform highp sampler2D tDepth; uniform vec2 uIn; uniform vec2 uPage; uniform vec2 uAside; uniform float uFresh;
uniform mat4 uThen; uniform mat4 uThenSky; uniform mat4 uBoxIn; uniform mat4 uBoxWas; uniform vec3 uBoxAt; uniform vec3 uBox;
vec3 ycc(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 rgb(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
${WAS}
const ivec2 BY[5] = ivec2[5](ivec2(0, 0), ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
void main() {
  vec2 q = vUv * uIn + uAside; ivec2 c = ivec2(floor(q)); ivec2 top = ivec2(uIn) - 1; float fine = uFresh > 0.5 ? 1.6 : 2.29 * (uPage.x / uIn.x) * (uPage.x / uIn.x);
  vec2 d = fract(q) - 0.5; vec2 near_ = exp(-d * d * fine), up = exp(-(1.0 - d) * (1.0 - d) * fine), down = exp(-(1.0 + d) * (1.0 + d) * fine);
  float w[5]; w[0] = near_.x * near_.y; w[1] = up.x * near_.y; w[2] = down.x * near_.y; w[3] = near_.x * up.y; w[4] = near_.x * down.y;
  vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0); float k = 0.0, z = 1.0, quick = 0.0;
  for (int i = 0; i < 5; i++) { ivec2 at = clamp(c + BY[i], ivec2(0), top); vec4 t = texelFetch(tNow, at, 0); vec3 s = ycc(t.rgb); quick = max(quick, 1.0 - t.a); sum += s * w[i]; k += w[i]; m1 += s; m2 += s * s; z = min(z, texelFetch(tDepth, at, 0).x); }
  sum /= k; vec4 at = vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); vec4 old = (z >= 1.0 ? uThenSky : uThen) * at;
  if (uBox.x > 0.0) { vec4 l = uBoxIn * at; l /= l.w; if (all(lessThan(abs(l.xyz - uBoxAt), uBox))) old = uBoxWas * l; }
  vec2 from = old.xy / old.w * 0.5 + 0.5;
  if (uFresh > 0.5 || old.w <= 0.0 || any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0)))) { gl_FragColor = vec4(rgb(sum), quick); return; }
  float speed = length((from - vUv) * uPage); m1 *= 0.2; vec3 dev = sqrt(max(m2 * 0.2 - m1 * m1, 0.0));
  // Whatever wasn't here a moment ago can't stay: the old picture is held to the colours found around this place now.
  // Coins on their way are somewhere else in every picture: there, and where they were in the last three, the new picture counts.
  float left = max(quick, texture2D(tWas, from).a - 0.34); float haste = smoothstep(0.1, 0.6, left);
  vec3 room = dev * mix(mix(2.4, 1.25, smoothstep(0.0, 1.5, speed)), 1.0, haste) + 0.004; vec3 h = clamp(ycc(speed < 0.02 ? texture2D(tWas, vUv).rgb : was(from)), m1 - room, m1 + room);
  float a = clamp(w[0] * mix(0.09, 0.16, smoothstep(1.0, 24.0, speed)), 0.012, 1.0);
  gl_FragColor = vec4(clamp(rgb(mix(h, sum, max(a, 0.55 * haste))), 0.0, 1.0), left);
}`;
// (Finer than one step of colour, so no gradient shows bands.)
const SHOW = `precision highp float; varying vec2 vUv; uniform sampler2D tWas; uniform vec2 uPage; uniform float uUp; uniform float k; ${WAS}
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() { gl_FragColor = vec4((uUp > 0.5 ? was(vUv) : texture2D(tWas, vUv).rgb) + (h2(gl_FragCoord.xy) - 0.5) / 255.0, k); }`;

const halton = (i: number, b: number) => {
  let f = 1;
  let r = 0;
  for (; i > 0; i = Math.floor(i / b)) r += (f /= b) * (i % b);
  return r;
};
const ASIDE = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

/** Something large that moves with the camera (the plane), and its size before it is turned or moved. */
export interface Rider {
  root: Object3D;
  box: Box3;
}

export class Steady {
  private a = this.paper();
  private b = this.paper();
  /** This moment's picture with its light finished, as it comes. */
  readonly now = new WebGLRenderTarget(1, 1, { type: UnsignedByteType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  private n = 0;
  private fresh = true;
  private was = new Matrix4();
  private wasSky = new Matrix4();
  private boxWas = new Matrix4();
  private hasBox = false;
  private plain = new Matrix4(); // the camera's lens as it really is
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private desk = new Scene();
  private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private u = {
    tNow: { value: null as Texture | null },
    tWas: { value: null as Texture | null },
    tDepth: { value: null as Texture | null },
    uIn: { value: new Vector2() },
    uPage: { value: new Vector2() },
    uAside: { value: new Vector2() },
    uFresh: { value: 1 },
    uThen: { value: new Matrix4() }, // a place on this picture to the same place on the last
    uThenSky: { value: new Matrix4() },
    uBoxIn: { value: new Matrix4() },
    uBoxWas: { value: new Matrix4() },
    uBoxAt: { value: new Vector3() },
    uBox: { value: new Vector3() },
  };
  private lay = new ShaderMaterial({ vertexShader: VS, fragmentShader: LAY, uniforms: this.u, depthTest: false, depthWrite: false });
  private show = new ShaderMaterial({ vertexShader: VS, fragmentShader: SHOW, uniforms: { tWas: { value: null }, uPage: this.u.uPage, uUp: { value: 0 }, k: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: NormalBlending });

  constructor() {
    this.quad.frustumCulled = false;
    this.desk.add(this.quad);
  }
  inks() {
    return [this.lay];
  }
  pageInks() {
    // (It is laid over a kept picture, or it is the page: two programs to the card.)
    const whole = this.show.clone();
    whole.transparent = false;
    return [this.show, whole];
  }
  private paper() {
    // (Ten bits a colour: in eight, small steps towards the right one would round to nothing.)
    const t = new WebGLRenderTarget(1, 1, { type: UnsignedInt2101010, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    t.texture.internalFormat = "RGB10_A2";
    return t;
  }

  /** w, h: the picture. W, H: the page. */
  size(w: number, h: number, W: number, H: number) {
    if (this.now.width !== w || this.now.height !== h) this.now.setSize(w, h);
    if (this.a.width === W && this.a.height === H) return;
    this.a.setSize(W, H);
    this.b.setSize(W, H);
    this.fresh = true;
  }
  /** What came before says nothing about the next picture. */
  forget() {
    this.fresh = true;
  }

  /** Before the world is drawn: the lens, a part of a pixel aside. */
  aim(camera: PerspectiveCamera, w: number, h: number): number {
    const [x, y] = ASIDE[this.n++ % ASIDE.length];
    this.plain.copy(camera.projectionMatrix);
    this.u.uAside.value.set(x, y);
    camera.projectionMatrix.premultiply(M.makeTranslation((2 * x) / w, (2 * y) / h, 0));
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return this.n % 64;
  }
  /** And after. */
  straight(camera: PerspectiveCamera) {
    camera.projectionMatrix.copy(this.plain);
    camera.projectionMatrixInverse.copy(this.plain).invert();
  }

  /** `now` is drawn: laid on what was, and onto the page. `rider`: the one large thing that moves along with the camera. */
  put(r: WebGLRenderer, camera: PerspectiveCamera, depth: DepthTexture, rider: Rider | null) {
    const u = this.u;
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    B.copy(M).invert();
    u.uThen.value.multiplyMatrices(this.was, B);
    N.copy(camera.matrixWorldInverse).setPosition(0, 0, 0).premultiply(camera.projectionMatrix);
    u.uThenSky.value.copy(N).invert().premultiply(this.wasSky);
    this.wasSky.copy(N);
    const on = !!rider?.root.visible;
    if (on && this.hasBox) {
      u.uBoxIn.value.copy(rider!.root.matrixWorld).invert().multiply(B);
      u.uBoxWas.value.copy(this.was).multiply(this.boxWas);
      rider!.box.getCenter(u.uBoxAt.value);
      rider!.box.getSize(u.uBox.value).multiplyScalar(0.5);
    } else u.uBox.value.setScalar(-1);
    if (on) this.boxWas.copy(rider!.root.matrixWorld);
    this.hasBox = on;
    this.was.copy(M);
    u.tNow.value = this.now.texture;
    u.tWas.value = this.a.texture;
    u.tDepth.value = depth;
    u.uIn.value.set(this.now.width, this.now.height);
    u.uPage.value.set(this.a.width, this.a.height);
    u.uFresh.value = this.fresh ? 1 : 0;
    this.fresh = false;
    this.pass(r, this.lay, this.b);
    [this.a, this.b] = [this.b, this.a];
    this.over(r, 1);
  }
  /** The last pictures laid over the page, this strongly. */
  over(r: WebGLRenderer, k: number) {
    this.show.uniforms.tWas.value = this.a.texture;
    this.u.uPage.value.set(this.a.width, this.a.height);
    this.show.uniforms.uUp.value = r.domElement.width > this.a.width + 1 ? 1 : 0;
    this.show.uniforms.k.value = k;
    this.show.transparent = k < 1;
    this.pass(r, this.show, null);
  }
  /** The next moving picture starts from this one (what the resting page showed). */
  begin(draw: (to: WebGLRenderTarget) => void, lens: Matrix4, view: Matrix4) {
    draw(this.a);
    this.was.multiplyMatrices(lens, view);
    this.wasSky.copy(view).setPosition(0, 0, 0).premultiply(lens);
    this.hasBox = false;
    this.fresh = false;
  }

  private pass(r: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget | null) {
    const auto = r.autoClear;
    r.autoClear = false;
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.desk, this.eye);
    r.autoClear = auto;
  }
  dispose() {
    for (const t of [this.a, this.b, this.now]) t.dispose();
    this.lay.dispose();
    this.show.dispose();
    this.quad.geometry.dispose();
  }
}
const M = new Matrix4();
const N = new Matrix4();
const B = new Matrix4();
