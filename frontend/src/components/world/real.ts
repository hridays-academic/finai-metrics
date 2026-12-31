// Phase 30: real light for models made in Blender (frontend/models/).
//
// Why phase 28's light looked choppy, and what replaces it:
// - its shadow edges were one map pixel wide, so they showed as steps. Here
//   every shadow is read 32 times through the graphics card's own smooth
//   comparison, wider the further it falls from what casts it;
// - its corner shade was a noisy guess made from the picture, which changed as
//   the camera moved. Here it is baked into the models by a ray tracer, with
//   the colour that bounces between surfaces, and never moves;
// - its reflections were a formula. Here they are the scene itself.
//
// One material draws everything solid: each corner says which pixel picture it
// wears, how rough and how metallic it is, and how much it glows at night.
import {
  BufferGeometry,
  Color,
  CubeCamera,
  DataArrayTexture,
  DepthTexture,
  DoubleSide,
  FrontSide,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NearestFilter,
  NoColorSpace,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderChunk,
  Texture,
  UnsignedIntType,
  Vector3,
  Vector4,
  WebGLCubeRenderTarget,
  WebGLRenderTarget,
  type DirectionalLight,
  type IUniform,
  type Material,
  type Object3D,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { LIGHT } from "./materials";
import { Unpacker } from "./unpack";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

export const LAMPS = 6;

/** Shared by every real material: change a value and everything follows. */
export const REAL = {
  uSheet: { value: null as DataArrayTexture | null },
  uShadow: { value: null as Texture | null },
  uShadowWorld: { value: 40 }, // how wide the shadow picture is in the world
  uLampOn: { value: 0 }, // 0 by day, 1 once the lamps are lit
  uBounce: { value: new Color(0, 0, 0) }, // sunlight thrown back up by the ground
  uLampPos: { value: Array.from({ length: LAMPS }, () => new Vector4(0, -99, 0, 1)) },
  uLampCol: { value: Array.from({ length: LAMPS }, () => new Color(0, 0, 0)) },
  uWet: { value: 0 },
  uHaze: { value: new Color(0.8, 0.9, 1) },
  uHazeAt: { value: new Vector3(110, 760, 0.86) }, // from, to, most
  uShadeTint: { value: new Color(1, 1, 1) },
} satisfies Record<string, IUniform>;

const PARS = /* glsl */ `
precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2DArray uSheet; uniform sampler2DShadow uShadow; uniform float uShadowWorld; uniform float uLampOn; uniform vec3 uBounce; uniform float uWet; uniform vec3 uHaze; uniform vec3 uHazeAt; uniform vec3 uShadeTint;
uniform vec4 uLampPos[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}];
#ifdef BAKED
uniform sampler2D uDay; uniform sampler2D uDark; uniform float uDarkMax; varying vec2 vLight;
#endif
varying vec4 vSkin; varying vec2 vTile; varying vec3 vAt;
// One pixel picture. Each pixel keeps a hard edge exactly one screen pixel soft: nothing swims, nothing blurs.
vec4 pixelAt(vec2 at, float layer, vec2 dx, vec2 dy) {
  vec2 w = max(abs(dx) + abs(dy), 1e-4);
  vec2 p = at - 0.5; vec2 i = floor(p); vec2 f = p - i;
  vec2 g = clamp((f - 0.5) / w + 0.5, 0.0, 1.0);
  return textureGrad(uSheet, vec3((i + g + 0.5) / 64.0, layer), dx / 64.0, dy / 64.0);
}
`;

const SKIN = /* glsl */ `
float layer = floor(vSkin.x * 64.0);
vec2 tx = vTile * 64.0; vec2 tdx = dFdx(tx); vec2 tdy = dFdy(tx);
vec4 pic = pixelAt(tx, layer, tdx, tdy);
diffuseColor.rgb *= pic.rgb * 2.0;
`;

// The picture's height tilts the light at each pixel's edge.
const RELIEF = /* glsl */ `
{
  float close = 1.0 - smoothstep(0.25, 0.9, max(length(tdx), length(tdy)));
  if (close > 0.0) {
    // Each pixel's edge is a small slope of its own width, so close up it stays soft.
    float wide = max(1.0, 0.36 / max(max(length(tdx), length(tdy)), 1e-4)); vec2 bx = tdx * wide; vec2 by = tdy * wide;
    float h0 = pixelAt(tx, layer, bx, by).a; float hx = pixelAt(tx + tdx, layer, bx, by).a - h0; float hy = pixelAt(tx + tdy, layer, bx, by).a - h0;
    vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx); float det = dot(sx, r1);
    vec3 grad = sign(det) * (hx * r1 + hy * r2) * 0.05 * close;
    if (abs(det) > 1e-14) normal = normalize(abs(det) * normal - grad);
  }
}
`;

const SHADOW = /* glsl */ `
float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  vec3 q = shadowCoord.xyz / shadowCoord.w; q.z += shadowBias;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  vec2 px = 1.0 / shadowMapSize; float perPx = uShadowWorld / shadowMapSize.x;
  // How far above is what casts this shadow? Near: a crisp edge. Far: a wide one.
  float sum = 0.0; float n = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 12.0) * 0.34 / perPx;
    float d = unpackRGBAToDepth(texture2D(shadowMap, q.xy + vec2(cos(a), sin(a)) * r * px));
    if (d < q.z - 0.0004) { sum += q.z - d; n += 1.0; }
  }
  // Wholly lit or wholly in shade: most of the picture, and there is no edge to soften.
  if (n < 0.5) return 1.0;
  if (n > 11.5) return 1.0 - shadowIntensity * (1.0 - smoothstep(0.9, 1.0, max(abs(q.x - 0.5), abs(q.y - 0.5)) * 2.0));
  float gap = sum / n * DEEP;
  float r = clamp(gap * 0.045, 0.018, 0.42) / perPx; r = max(r, 1.6);
  // Each pixel turns the pattern a little, so a wide edge fades without steps.
  float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float s = 0.0;
  for (int i = 0; i < 32; i++) {
    float a = float(i) * 2.39996 + turn; float k = sqrt((float(i) + 0.5) / 32.0);
    s += texture(uShadow, vec3(q.xy + vec2(cos(a), sin(a)) * k * r * px, q.z));
  }
  s /= 32.0;
  vec2 e = abs(q.xy - 0.5) * 2.0;
  return mix(1.0, mix(s, 1.0, smoothstep(0.9, 1.0, max(e.x, e.y))), shadowIntensity);
}
`;

const ROOM = /* glsl */ `
{
  #ifdef BAKED
  vec3 open = texture2D(uDay, vLight).rgb; open *= open;
  vec3 dark = texture2D(uDark, vLight).rgb; dark = dark * dark * uDarkMax;
  #else
  vec3 open = vec3(vColor.a); vec3 dark = vec3(0.0);
  #endif
  float openY = clamp(dot(open, vec3(0.333)), 0.0, 1.0);
  reflectedLight.indirectDiffuse *= open * uShadeTint;
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uBounce * (0.6 - 0.4 * wn.y) * open * exp(-max(vAt.y, 0.0) * 0.1);
  float nv = saturate(dot(normal, normalize(vViewPosition)));
  float so = saturate(pow(nv + openY, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + openY);
  reflectedLight.indirectSpecular *= mix(so, 1.0, 0.15);
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= mix(0.35, 1.0, openY);
  #endif
  reflectedLight.indirectDiffuse += diffuseColor.rgb * dark * uLampOn;
  #if ${LAMPS} > 0
  if (uLampOn > 0.001) for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLampPos[i].xyz - vAt; float d2 = dot(to, to); float R = uLampPos[i].w;
    float fall = clamp(1.0 - d2 * d2 / (R * R * R * R), 0.0, 1.0); fall = fall * fall / (d2 + 0.6);
    if (fall > 0.0) {
      vec3 L = normalize((viewMatrix * vec4(to, 0.0)).xyz); float nl = saturate(dot(normal, L));
      vec3 lit = uLampCol[i] * fall * uLampOn;
      #ifndef BAKED
      reflectedLight.directDiffuse += lit * mix(nl, 0.5 + 0.5 * dot(normal, L), 0.25) * diffuseColor.rgb * openY;
      #endif
      reflectedLight.directSpecular += lit * nl * BRDF_GGX(L, normalize(vViewPosition), normal, material) * 3.14159;
    }
  }
  #endif
  #ifdef LEAFY
  // Light comes through a leaf from behind.
  #if NUM_DIR_LIGHTS > 0
  float through = saturate(dot(-normal, directionalLights[0].direction)) * 0.55 + pow(saturate(dot(-normalize(vViewPosition), directionalLights[0].direction)), 4.0) * 0.5;
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.15, 0.5) * directionalLights[0].color * RECIPROCAL_PI * through * leafSun;
  #endif
  #endif
}
`;

export interface Baked {
  day: Texture;
  dark: Texture;
  darkMax: number;
}

type Skin = "solid" | "coat" | "glass" | "leaf";

/** What one model is drawn with. */
function dress(m: MeshStandardMaterial, skin: Skin, baked: Baked | null, deep: { value: number }, guest: boolean) {
  m.defines = { ...m.defines };
  if (baked) m.defines.BAKED = "";
  if (skin === "leaf") m.defines.LEAFY = "";
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, REAL, { uDeep: deep });
    if (baked) Object.assign(s.uniforms, { uDay: { value: baked.day }, uDark: { value: baked.dark }, uDarkMax: { value: baked.darkMax } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec4 _mat; ${baked ? "attribute vec2 uv1; varying vec2 vLight;" : ""} varying vec4 vSkin; varying vec2 vTile; varying vec3 vAt;`)
      .replace("#include <uv_vertex>", `#include <uv_vertex>\nvSkin = _mat; vTile = (uv - 0.5) * 64.0; ${baked ? "vLight = uv1;" : ""}`)
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    const chunk = ShaderChunk.shadowmap_pars_fragment;
    const from = chunk.indexOf("float getShadow(");
    const to = chunk.indexOf("vec2 cubeToUV");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${guest ? PARS.replace("uniform sampler2DShadow uShadow;", "") : PARS}\nuniform float uDeep;`)
      .replace("#include <uv_pars_fragment>", ShaderChunk.uv_pars_fragment.replace("varying vec2 vUv;", "varying vec2 vUv;"))
      // (A guest wears the shadows of the world it is in.)
      .replace("#include <shadowmap_pars_fragment>", guest ? chunk : chunk.slice(0, from) + SHADOW.replace("DEEP", "uDeep") + "\n" + chunk.slice(to))
      .replace("#include <map_fragment>", SKIN)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vSkin.y + (0.5 - pic.a) * 0.3 * step(0.2, vSkin.y), 0.03, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSkin.z;")
      .replace("#include <normal_fragment_maps>", skin === "glass" || skin === "coat" ? "" : RELIEF)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = diffuseColor.rgb * vSkin.w * mix(0.12, 3.4, uLampOn);")
      .replace("#include <aomap_fragment>", ROOM)
      .replace("#include <fog_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(uHazeAt.x, uHazeAt.y, length(vViewPosition)) * uHazeAt.z);");
    if (skin === "leaf") {
      s.fragmentShader = s.fragmentShader
        .replace("#include <lights_fragment_begin>", `float leafSun = 1.0;\n${ShaderChunk.lights_fragment_begin.replace("directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]", "leafSun = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]").replace("vDirectionalShadowCoord[ i ] ) : 1.0;", "vDirectionalShadowCoord[ i ] ) : 1.0; directLight.color *= leafSun;")}`)
        // Both sides of a leaf are lit as the crown is, not as the flat leaf.
        .replace("#include <normal_fragment_begin>", ShaderChunk.normal_fragment_begin.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;"));
    }
    if (skin === "glass")
      // Clear straight on, a mirror at a glance; bright reflections stay bright.
      s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `float gnv = saturate(abs(dot(normal, normalize(vViewPosition)))); float ga = 0.13 + 0.87 * pow(1.0 - gnv, 4.0);
        vec3 spec = totalSpecular; float strong = max(spec.r, max(spec.g, spec.b));
        diffuseColor.a = clamp(max(ga * 0.8, strong * 0.55), 0.1, 0.96); outgoingLight = (spec + diffuseColor.rgb * 0.02) / diffuseColor.a;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `real-${skin}-${baked ? 1 : 0}-${guest ? 1 : 0}`;
}

export class RealLight {
  readonly deep = { value: 100 };
  readonly shadowSize: number;
  private pmrem: PMREMGenerator;
  private cube: WebGLCubeRenderTarget;
  private probe: CubeCamera;
  private env: WebGLRenderTarget | null = null;
  private mats: MeshStandardMaterial[] = [];

  constructor(private renderer: WebGLRenderer, readonly key: DirectionalLight, size = 4096) {
    this.shadowSize = size;
    this.pmrem = new PMREMGenerator(renderer);
    this.cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
    this.probe = new CubeCamera(0.3, 2000, this.cube);
    if (!size) return; // a guest: it is lit by the world, and leaves the world's shadows alone
    // The shadow picture with a depth part the graphics card can compare smoothly.
    const map = new WebGLRenderTarget(size, size, { minFilter: NearestFilter, magFilter: NearestFilter });
    const depth = new DepthTexture(size, size, UnsignedIntType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    map.depthTexture = depth;
    key.shadow.map = map;
    key.shadow.mapSize.set(size, size);
    key.castShadow = true;
    REAL.uShadow.value = depth;
  }

  /** Aim the sun or moon at a round patch of ground, in whole shadow pixels so edges never crawl. */
  aim(dir: Vector3, at: Vector3, r: number, high: number) {
    const c = this.key.shadow.camera;
    const depth = r * 2 + high * 2;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 0;
    c.far = depth;
    c.updateProjectionMatrix();
    this.deep.value = depth;
    REAL.uShadowWorld.value = r * 2;
    const m = new Matrix4().lookAt(dir, new Vector3(), new Vector3(0, 1, 0));
    const inv = m.clone().invert();
    const p = at.clone().applyMatrix4(inv);
    const px = (r * 2) / this.shadowSize;
    p.x = Math.round(p.x / px) * px;
    p.y = Math.round(p.y / px) * px;
    p.applyMatrix4(m);
    this.key.target.position.copy(p);
    this.key.position.copy(p).addScaledVector(dir, depth / 2);
    this.key.target.updateMatrixWorld();
    this.key.updateMatrixWorld();
    this.key.shadow.bias = -0.012 / depth;
    this.key.shadow.normalBias = px * 1.4;
  }

  /**
   * Draw a picture whose shadows are up to date. What stands still is drawn
   * into the shadow picture once and kept; each time only what moves is added.
   */
  render(movers: Object3D[], moved: boolean, draw: () => void) {
    const r = this.renderer;
    const map = this.key.shadow.map!;
    if (!this.still) {
      this.still = map.clone();
      const d = new DepthTexture(map.width, map.height, UnsignedIntType);
      d.minFilter = d.magFilter = NearestFilter;
      this.still.depthTexture = d;
      r.initRenderTarget(this.still);
      r.initRenderTarget(map);
    }
    if (this.stillOld) {
      const was = movers.map((m) => m.visible);
      for (const m of movers) m.visible = false;
      r.shadowMap.needsUpdate = true;
      draw();
      this.blit(map, this.still);
      movers.forEach((m, i) => (m.visible = was[i]));
      this.stillOld = false;
      moved = true;
    }
    if (!moved) return draw();
    // Only the moving things cast this time, on top of the kept picture.
    const cast = this.casters.filter((o) => o.castShadow);
    for (const o of cast) o.castShadow = false;
    const clear = r.clear;
    r.clear = () => {
      if (r.getRenderTarget() === map) this.blit(this.still!, map);
      else clear.call(r);
    };
    r.shadowMap.needsUpdate = true;
    draw();
    r.clear = clear;
    for (const o of cast) o.castShadow = true;
  }
  /** Something that stands still changed, or the light did. */
  stillOld = true;
  casters: Object3D[] = [];
  private still: WebGLRenderTarget | null = null;
  private blit(from: WebGLRenderTarget, to: WebGLRenderTarget) {
    const r = this.renderer;
    const gl = r.getContext() as WebGL2RenderingContext;
    const fb = (t: WebGLRenderTarget) => (r.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    const now = r.getRenderTarget();
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from));
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(to));
    gl.disable(gl.SCISSOR_TEST);
    gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.setRenderTarget(now);
  }

  /** What shiny things see: the sky and the scene itself, from one place. */
  reflect(scene: Scene, at: Vector3, hide: Object3D[] = []) {
    const was = hide.map((o) => o.visible);
    // A clear sky lights things paler than it looks overhead: shade stays neutral, not teal.
    const top = LIGHT.uTop.value.clone();
    const mid = LIGHT.uMid.value.clone();
    const day = 1 - LIGHT.uNight.value;
    LIGHT.uTop.value.lerp(new Color(0.46, 0.58, 0.8), 0.8 * day);
    LIGHT.uMid.value.lerp(new Color(0.6, 0.68, 0.8), 0.6 * day);
    for (const o of hide) o.visible = false;
    this.probe.position.copy(at);
    this.probe.update(this.renderer, scene);
    hide.forEach((o, i) => (o.visible = was[i]));
    LIGHT.uTop.value.copy(top);
    LIGHT.uMid.value.copy(mid);
    const old = this.env;
    this.env = this.pmrem.fromCubemap(this.cube.texture);
    scene.environment = this.env.texture;
    old?.dispose();
  }

  material(skin: Skin, baked: Baked | null): MeshStandardMaterial {
    const o = { vertexColors: true, color: 0xffffff, roughness: 1, metalness: 1 } as const;
    const m =
      skin === "coat"
        ? new MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.035 })
        : new MeshStandardMaterial({ ...o, side: skin === "leaf" ? DoubleSide : FrontSide, transparent: skin === "glass", depthWrite: skin !== "glass" });
    m.shadowSide = skin === "leaf" ? DoubleSide : FrontSide;
    m.emissive.set(0xffffff);
    dress(m, skin, baked, this.deep, !this.shadowSize);
    this.mats.push(m);
    return m;
  }

  dispose() {
    for (const m of this.mats) m.dispose();
    this.pmrem.dispose();
    this.cube.dispose();
    this.env?.dispose();
    if (!this.shadowSize) return;
    this.still?.depthTexture?.dispose();
    this.still?.dispose();
    this.key.shadow.map?.depthTexture?.dispose();
    this.key.shadow.map?.dispose();
    this.key.shadow.map = null;
    REAL.uShadow.value = null;
  }
}

// ---------- Loading ----------

let loader: GLTFLoader | null = null;

/** The pixel pictures: colour on the left of the file, height on the right. */
export async function loadSheet(url: string): Promise<void> {
  if (REAL.uSheet.value) return;
  const img = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: "none" });
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const n = img.height / 64;
  const src = g.getImageData(0, 0, img.width, img.height).data;
  const out = new Uint8Array(64 * 64 * 4 * n);
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < 64; x++) {
      const a = (y * img.width + x) * 4;
      const o = (y * 64 + x) * 4;
      out[o] = src[a];
      out[o + 1] = src[a + 1];
      out[o + 2] = src[a + 2];
      out[o + 3] = src[a + 256];
    }
  const t = new DataArrayTexture(out, 64, 64, n);
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 16;
  t.needsUpdate = true;
  REAL.uSheet.value = t;
}

/**
 * A picture of light, a strip at a time (with a rest between strips, once the world is running): sent to
 * the graphics card in one piece, it stops everything for a tenth of a second.
 */
async function pour(r: WebGLRenderer, whole: ImageBitmap, t: Texture, rest: number) {
  const { width, height } = whole;
  const rows = rest ? 96 : 512;
  t.source.dataReady = false; // room for it first, still empty
  r.initTexture(t);
  // Sent by hand: three's own copy first asks the card for its settings, and that question waits for all the work before it.
  const gl = r.getContext() as WebGL2RenderingContext;
  const own = (r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture;
  for (let y = 0; y < height; y += rows) {
    if (rest) await new Promise((k) => window.setTimeout(k, rest));
    const part = await createImageBitmap(whole, 0, y, width, Math.min(rows, height - y), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    r.state.activeTexture(gl.TEXTURE0);
    r.state.bindTexture(gl.TEXTURE_2D, own);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, part);
    part.close();
    if (y + rows >= height) {
      if (rest) await new Promise((k) => window.setTimeout(k, rest));
      r.state.bindTexture(gl.TEXTURE_2D, own);
      gl.generateMipmap(gl.TEXTURE_2D); // the smaller copies once, at the end
    }
    r.state.unbindTexture();
  }
  whole.close(); // (the graphics card has it: the page's own copy, up to 16 MB, goes)
}

/** `half`: half as wide and half as high, a quarter of the memory (phones: their picture of a building is no wider than that). */
export async function loadBaked(base: string, darkMax: number, to: WebGLRenderer | null = null, rest = 0, half = false): Promise<Baked> {
  const one = async (u: string) => {
    // Unpacked off to the side: done while drawing, one of these stops the picture for a tenth of a second.
    const r = await fetch(u);
    if (!r.ok) throw new Error(u);
    let whole = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    if (half && whole.width > 1024) {
      const big = whole;
      whole = await createImageBitmap(big, { resizeWidth: big.width / 2, resizeHeight: big.height / 2, resizeQuality: "high", colorSpaceConversion: "none", premultiplyAlpha: "none" });
      big.close();
    }
    const t = new Texture(whole);
    t.colorSpace = LinearSRGBColorSpace;
    t.minFilter = LinearMipmapLinearFilter;
    t.needsUpdate = true;
    t.flipY = false;
    t.anisotropy = 8;
    t.userData.wide = whole.width;
    if (to) await pour(to, whole, t, rest);
    return t;
  };
  const [day, dark] = await Promise.all([one(`${base}-day.webp`), one(`${base}-night.webp`)]);
  return { day, dark, darkMax };
}

export interface Model {
  root: Object3D;
  node: (name: string) => Object3D | undefined;
  /** Named places (a door, a lamp), in the model's own space. */
  marks: Map<string, { at: Vector3; extra: Record<string, unknown> }>;
  gltf: GLTF;
  /** Its light, when it was traced beforehand. */
  baked?: Baked;
}

export async function loadModel(url: string, light: { material(skin: Skin, baked: Baked | null, wear?: { rooms?: boolean; pool?: boolean }): Material }, baked: Baked | null = null, pool = false): Promise<Model> {
  loader ??= new GLTFLoader().setMeshoptDecoder(Unpacker as never);
  const gltf = await loader.loadAsync(url);
  const made = new Map<string, Material>();
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const marks: Model["marks"] = new Map();
  const drop: Object3D[] = [];
  root.traverse((o) => {
    if (o.name.startsWith("@") || (o.userData.name as string | undefined)?.startsWith("@")) {
      marks.set(String(o.userData.name ?? o.name).slice(1), { at: o.getWorldPosition(new Vector3()), extra: o.userData });
      drop.push(o);
      return;
    }
    if (!(o instanceof Mesh)) return;
    const skin = (((o.material as { name?: string }).name ?? "solid").split(".")[0] || "solid") as Skin;
    const g = o.geometry as BufferGeometry;
    const lit = baked && g.getAttribute("uv1") ? baked : null;
    const k = `${skin}${lit ? 1 : 0}`;
    // ("room": painted glass, with rooms behind it drawn by the shader.)
    const rooms = (skin as string) === "room";
    if (!made.has(k)) made.set(k, light.material(rooms ? "solid" : skin, lit, rooms ? { rooms } : pool ? { pool } : undefined));
    o.material = made.get(k)!;
    o.castShadow = skin !== "glass";
    o.receiveShadow = skin !== "glass";
    if (skin === "glass") o.renderOrder = 3;
  });
  for (const o of drop) o.removeFromParent();
  return { root, node: (n) => root.getObjectByName(n), marks, gltf };
}
