// Phase 31, Low only: while the camera rests, almost everything in the picture
// is the same as a moment ago. So it is drawn once, with smooth edges, and
// kept; each picture after that starts from a copy and adds only what moves.
// While the camera moves everything is drawn, with fewer pixels.
import { InstancedMesh, LinearFilter, Matrix4, Mesh as Sheet, NearestFilter, OrthographicCamera, PlaneGeometry, ShaderMaterial, Scene as Desk, SRGBColorSpace, UnsignedIntType, DepthTexture, WebGLRenderTarget, type BufferAttribute, type BufferGeometry, type Camera, type Material, type Mesh, type Object3D, type Scene, type WebGLRenderer } from "three";

interface Seen {
  m: Matrix4;
  sum: number;
  still: number; // pictures since it last changed
  shown: boolean;
}

const REST = 20; // pictures without a change before something counts as standing still
const ASIDE = [[0, 0], [0.5, 0.5], [0.5, 0], [0, 0.5]];
const CALM = 8; // and this many without news before the kept picture is drawn again

/** Tells what moves from what stands still, by looking at everything each picture (rest.ts uses it too). */
export class Watch {
  private seen = new WeakMap<Object3D, Seen>();
  private sum(o: Mesh): number {
    let s = (o.material as Material).version ?? 0;
    const g = o.geometry as BufferGeometry;
    for (const k in g.attributes) s += (g.attributes[k] as BufferAttribute).version ?? 0;
    s += g.drawRange.count === Infinity ? 0 : g.drawRange.count;
    const i = o as unknown as InstancedMesh;
    if (i.isInstancedMesh) s += i.count * 7 + i.instanceMatrix.version + (i.instanceColor?.version ?? 0);
    return s;
  }

  /** Sorts everything drawn into what moves and what doesn't. True: something that stood still has changed. */
  sort(scene: Scene, movers: Object3D[], loose: Object3D[]): boolean {
    let broken = false;
    const always = new Set<Object3D>();
    for (const m of loose) m.traverse((o) => always.add(o));
    movers.length = 0;
    const walk = (o: Object3D, shown: boolean) => {
      const on = shown && o.visible;
      const m = o as Mesh;
      // (The sky is behind everything and goes along with the camera: left out, black would show at every edge against it.)
      if (m.geometry && o.layers.mask & 1 && !o.userData.behind) {
        let s = this.seen.get(o);
        if (!s) this.seen.set(o, (s = { m: new Matrix4(), sum: -1, still: REST, shown: false }));
        if (on || s.shown) {
          const sum = on ? this.sum(m) : s.sum;
          const same = s.shown === on && s.sum === sum && (always.has(o) || s.m.equals(o.matrixWorld));
          if (!same) {
            if (s.still >= REST) broken = true;
            s.still = 0;
            s.sum = sum;
            s.shown = on;
            s.m.copy(o.matrixWorld);
          } else if (s.still < REST && ++s.still === REST) broken = true;
          if (always.has(o)) s.still = 0;
          if (on && s.still < REST) movers.push(o);
        }
      }
      for (const c of o.children) walk(c, on);
    };
    walk(scene, true);
    return broken;
  }
}

export class Keep {
  private watch = new Watch();
  private kept: WebGLRenderTarget | null = null;
  private live: WebGLRenderTarget | null = null;
  private more: WebGLRenderTarget | null = null;
  private looks = 0; // how many pictures the kept one is made of
  private cam = new Matrix4();
  private lens = new Matrix4();
  private rest = 0; // pictures since the camera moved
  private calm = 0; // pictures since anything that stood still changed
  private good = false; // the kept picture is right
  private round = 0;
  /** How much of the picture's fineness is left while everything moves. */
  k = 0.6;

  /** The camera moved in the last few pictures. */
  get moving() {
    return this.rest < 3;
  }

  /** The light or the scene changed. */
  spoil() {
    this.good = false;
    this.calm = 0;
  }

  private paper(w: number, h: number) {
    const t = new WebGLRenderTarget(w, h, { minFilter: NearestFilter, magFilter: LinearFilter });
    t.depthTexture = new DepthTexture(w, h, UnsignedIntType);
    // The colours come out exactly as they would on the page itself.
    t.texture.colorSpace = SRGBColorSpace;
    t.texture.internalFormat = "RGBA8";
    (t as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    return t;
  }
  private sized(r: WebGLRenderer) {
    const { width: w, height: h } = r.domElement;
    if (this.live?.width === w && this.live.height === h) return;
    this.free();
    this.kept = this.paper(w, h);
    this.more = this.paper(w, h);
    this.live = this.paper(w, h);
    r.initRenderTarget(this.kept);
    r.initRenderTarget(this.live);
    r.initRenderTarget(this.more);
    this.good = false;
  }

  private movers: Object3D[] = [];

  draw(r: WebGLRenderer, scene: Scene, camera: Camera, loose: Object3D[]) {
    this.sized(r);
    scene.updateMatrixWorld();
    const moved = !this.cam.equals(camera.matrixWorld) || !this.lens.equals(camera.projectionMatrix);
    this.cam.copy(camera.matrixWorld);
    this.lens.copy(camera.projectionMatrix);
    const broken = this.watch.sort(scene, this.movers, loose);
    if (broken) this.spoil();
    this.calm++;
    this.rest = moved ? 0 : this.rest + 1;
    const live = this.live!;
    if (this.rest < 3 || (!this.good && this.calm < CALM)) {
      // On the move, or still settling: everything, onto a smaller corner of the paper.
      this.good = false;
      const w = Math.round(live.width * this.k);
      const h = Math.round(live.height * this.k);
      live.viewport.set(0, 0, w, h);
      live.scissor.set(0, 0, w, h);
      live.scissorTest = this.k < 1;
      r.setRenderTarget(live);
      r.render(scene, camera);
      this.copy(r, live, null, w, h, false);
      r.setRenderTarget(null);
      return;
    }
    live.viewport.set(0, 0, live.width, live.height);
    live.scissorTest = false;
    const kept = this.kept!;
    // Drawn once, then three times more, each a part of a pixel aside, and mixed: smooth edges, a little at a time.
    if (!this.good || this.looks < ASIDE.length) {
      if (!this.good) this.looks = 0;
      const [x, y] = ASIDE[this.looks++];
      for (const o of this.movers) o.layers.disable(0);
      const e = camera.projectionMatrix.elements;
      const was = [e[8], e[9]];
      e[8] += (2 * x) / live.width;
      e[9] += (2 * y) / live.height;
      r.setRenderTarget(this.looks === 1 ? kept : this.more);
      r.render(scene, camera);
      [e[8], e[9]] = was;
      for (const o of this.movers) o.layers.enable(0);
      if (this.looks > 1) this.mix(r, 1 / this.looks);
      this.good = true;
      this.round++;
    }
    this.copy(r, kept, live, kept.width, kept.height, true);
    if (this.movers.length) {
      // Only what moves: everything else is left out by its layer.
      const auto = r.autoClear;
      r.autoClear = false;
      const mask = camera.layers.mask;
      for (const o of this.movers) o.layers.enable(9);
      camera.layers.set(9);
      r.setRenderTarget(live);
      r.render(scene, camera);
      camera.layers.mask = mask;
      for (const o of this.movers) o.layers.disable(9);
      r.autoClear = auto;
    }
    this.copy(r, live, null, live.width, live.height, false);
    r.setRenderTarget(null);
  }

  private desk: { scene: Desk; cam: OrthographicCamera; mat: ShaderMaterial; geo: PlaneGeometry } | null = null;
  private mix(r: WebGLRenderer, k: number) {
    if (!this.desk) {
      const mat = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: 0 } }, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, k); }" });
      const geo = new PlaneGeometry(2, 2);
      const scene = new Desk();
      const m = new Sheet(geo, mat);
      m.frustumCulled = false;
      scene.add(m);
      this.desk = { scene, cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1), mat, geo };
    }
    const { scene, cam, mat } = this.desk;
    mat.uniforms.t.value = this.more!.texture;
    mat.uniforms.k.value = k;
    const auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.kept);
    r.render(scene, cam);
    r.autoClear = auto;
  }

  /** Draws one thing for the first time, out of sight (the engine's warm-up): the next picture starts afresh over it. */
  warm(r: WebGLRenderer, scene: Scene, camera: Camera) {
    this.sized(r);
    r.setRenderTarget(this.live);
    r.render(scene, camera);
    r.setRenderTarget(null);
  }

  private copy(r: WebGLRenderer, from: WebGLRenderTarget, to: WebGLRenderTarget | null, w: number, h: number, depth: boolean) {
    const gl = r.getContext() as WebGL2RenderingContext;
    const fb = (t: WebGLRenderTarget) => (r.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    const W = to ? to.width : r.domElement.width;
    const H = to ? to.height : r.domElement.height;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from));
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to ? fb(to) : null);
    gl.disable(gl.SCISSOR_TEST);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, w === W && h === H ? gl.NEAREST : gl.LINEAR);
    if (depth) gl.blitFramebuffer(0, 0, w, h, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }

  stats() {
    return { kept: this.good, rounds: this.round, movers: this.movers.length };
  }

  private free() {
    for (const t of [this.kept, this.live, this.more]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
    this.kept = this.live = this.more = null;
  }
  dispose() {
    this.desk?.mat.dispose();
    this.desk?.geo.dispose();
    this.free();
  }
}
