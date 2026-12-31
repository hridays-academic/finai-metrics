// Phase 34: finds drawing faults in the running game world. Loaded into lab.html by faults.mjs; never part of the site.
//
// flicker: the same picture is drawn several times with the depth scale changed by a hair. Every pixel must come out the
//   same; one that doesn't is two surfaces fighting for the same place, however briefly you would have looked.
// backs:   the picture is drawn once as it is and once with both sides of everything. Where the second finds something
//   nearer, you are looking at the back of a surface that isn't drawn: a hole, or a face turned the wrong way.
// touch:   everything is cut into small cubes. A cube two things share is where one goes into the other.
// people:  a minute or two of walking and driving, looking for anyone in anyone else, in a wall or in a car.
import * as THREE from "three";

export function make(e) {
  const r = e.renderer;
  const gl = r.getContext();
  e.sleep(true);
  let main = null, fine = null, seen = null, w = 0, h = 0;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t, v).r, 0.0, 0.0, 1.0); }", uniforms: { t: { value: null } }, depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  const flat = new THREE.Scene().add(quad), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function size() {
    const c = r.domElement;
    if (main && c.width === w && c.height === h) return;
    w = c.width; h = c.height;
    main = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType });
    main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    main.depthTexture.minFilter = main.depthTexture.magFilter = THREE.NearestFilter;
    seen = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    r.initRenderTarget(main);
    fine = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, samples: 4 }); // (edges smoothed as in the game)
  }
  /** Stand somewhere: turned (degrees), up, closer (pull under 1) or further, and draw everything once so it is ready. */
  function stand(yaw = 0, rise = 0, pull = 1) {
    e.yaw = (yaw * Math.PI) / 180;
    e.view.rise = (rise * Math.PI) / 180;
    e.view.pull = pull;
    e.boxAt = null;
    e.placeCamera();
    e.camera.updateMatrixWorld();
    e.draw();
    size();
  }
  function shot(near = 1.5, to = main) {
    const c = e.camera, was = c.near;
    c.near = near;
    c.updateProjectionMatrix();
    r.setRenderTarget(to);
    r.render(e.scene, c);
    const px = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(to, 0, 0, w, h, px);
    c.near = was;
    c.updateProjectionMatrix();
    r.setRenderTarget(null);
    return px;
  }
  /** How far away each pixel is (for the shot just taken). */
  function away(near = 1.5) {
    quad.material.uniforms.t.value = main.depthTexture;
    r.setRenderTarget(seen);
    r.render(flat, eye);
    const d = new Float32Array(w * h * 4);
    r.readRenderTargetPixels(seen, 0, 0, w, h, d);
    r.setRenderTarget(null);
    const f = e.camera.far, out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = (near * f) / (f - d[i * 4] * (f - near));
    return out;
  }
  const v = new THREE.Vector3(), ray = new THREE.Raycaster();
  function place(x, y, dist) {
    // From a pixel and how deep it is to a place in the world.
    v.set(((x + 0.5) / w) * 2 - 1, ((y + 0.5) / h) * 2 - 1, 0.5).unproject(e.camera).sub(e.camera.position);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(e.camera.quaternion);
    v.multiplyScalar(dist / v.dot(fwd));
    return v.clone().add(e.camera.position);
  }
  function what(x, y, dist) {
    ray.setFromCamera(new THREE.Vector2(((x + 0.5) / w) * 2 - 1, ((y + 0.5) / h) * 2 - 1), e.camera);
    const names = new Set();
    const roots = [e.stage, e.featureRoot, e.coins.root, e.plane?.root, e.land.floor, e.land.banks, e.land.hill, ...Object.values(e.land.crowds).map((c) => c.root)].filter(Boolean);
    const far = place(x, y, dist).distanceTo(e.camera.position);
    for (const t of ray.intersectObjects(roots, true)) {
      if (!t.object.visible || Math.abs(t.distance - far) > 0.12 + far * 0.0015) continue;
      names.add(nameOf(t.object, t.instanceId));
    }
    if (!names.size) {
      // (Copied models aren't hit by the ray: the ones whose middle is nearest are named instead.)
      const at = place(x, y, dist), all = [];
      for (const [n, c] of Object.entries(e.land.crowds)) for (const o of c.list) {
        const d = Math.hypot(o.c.x - at.x, o.c.y - at.y, o.c.z - at.z);
        if (d < o.r * 1.1) all.push([d / o.r, `${n}:${[...c.kinds].find(([, k]) => k === o.k)[0]}(${o.m.elements[12].toFixed(1)},${o.m.elements[14].toFixed(1)})`]);
      }
      return all.sort((a, b) => a[0] - b[0]).slice(0, 2).map((a) => "?" + a[1]).join(" ");
    }
    return [...names].slice(0, 4).join(" + ");
  }
  const kinds = new Map();
  function nameOf(o, id) {
    if (!kinds.size || !kinds.has(o)) for (const [n, c] of Object.entries(e.land.crowds)) for (const [k, q] of c.kinds) q.sets.forEach((s, z) => s.forEach((x) => kinds.set(x.mesh, `${n}:${k}${z}`)));
    if (kinds.has(o)) return kinds.get(o);
    if (o === e.land.floor) return "ground";
    if (o === e.land.banks) return "banks";
    for (let p = o; p; p = p.parent) if (/^(upgrades-f\d\d|supercars-car\d|[a-z]+-(?!mesh)[a-z0-9_]+)$/.test(p.name)) return p.name;
    return o.name || o.type;
  }
  /** Marked pixels, gathered into places. */
  function gather(mark, dist, most = 24) {
    marked = mark;
    const B = 12, W = Math.ceil(w / B), n = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const m = mark[y * w + x];
      if (!m) continue;
      const k = Math.floor(y / B) * W + Math.floor(x / B);
      const q = n.get(k) ?? { n: 0, x, y, m: 0 };
      q.n++;
      if (m > q.m) { q.m = m; q.x = x; q.y = y; }
      n.set(k, q);
    }
    const all = [...n.values()].filter((q) => q.n >= 3).sort((a, b) => b.n - a.n);
    const out = [];
    for (const q of all.slice(0, most * 3)) {
      const p = place(q.x, q.y, dist[q.y * w + q.x]);
      const old = out.find((o) => Math.hypot(o.at[0] - p.x, o.at[1] - p.y, o.at[2] - p.z) < 2.5 + dist[q.y * w + q.x] * 0.02);
      if (old) { old.n += q.n; continue; }
      if (out.length >= most) continue;
      out.push({ n: q.n, m: q.m, x: q.x, y: h - 1 - q.y, d: +dist[q.y * w + q.x].toFixed(0), at: [p.x, p.y, p.z].map((a) => +a.toFixed(2)), what: what(q.x, q.y, dist[q.y * w + q.x]) });
    }
    return { total: all.reduce((s, q) => s + q.n, 0), spots: out.sort((a, b) => b.n - a.n) };
  }
  /** The view as a picture, with what the last check marked painted over it. */
  let marked = null;
  function picture(paint = true) {
    e.draw();
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.drawImage(r.domElement, 0, 0);
    if (paint && marked) {
      const d = g.getImageData(0, 0, w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (marked[(h - 1 - y) * w + x]) d.data.set([255, 0, 200, 255], (y * w + x) * 4);
      g.putImageData(d, 0, 0);
    }
    return c.toDataURL("image/jpeg", 0.9);
  }
  /** The worst places close up, before and after painting them: a strip of pairs. */
  function crops(spots, n = 6, half = 45) {
    const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
    return Promise.all([load(picture(false)), load(picture(true))]).then((im) => {
      const c = document.createElement("canvas"), z = 270;
      c.width = z * Math.min(n, spots.length); c.height = z * 2;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      spots.slice(0, n).forEach((s, i) => im.forEach((m, j) => g.drawImage(m, Math.max(0, Math.min(w - 2 * half, s.x - half)), Math.max(0, Math.min(h - 2 * half, s.y - half)), 2 * half, 2 * half, i * z, j * z, z - 4, z - 4)));
      return c.toDataURL("image/jpeg", 0.92);
    });
  }
  const NEARS = () => [1, 1.0007, 1.0031, 1.0093].map((k) => e.camera.near * k);
  function flicker(most) {
    const [a, ...rest] = NEARS();
    const first = shot(a);
    const mark = new Uint16Array(w * h);
    for (const n of rest) {
      const q = shot(n);
      for (let i = 0; i < mark.length; i++) {
        const d = Math.abs(q[i * 4] - first[i * 4]) + Math.abs(q[i * 4 + 1] - first[i * 4 + 1]) + Math.abs(q[i * 4 + 2] - first[i * 4 + 2]);
        if (d > 14 && d > mark[i]) mark[i] = d;
      }
    }
    shot(a);
    return gather(mark, away(a), most);
  }
  function backs(most) {
    const near = e.camera.near;
    shot(near);
    const one = away(near);
    const on = gl.enable;
    gl.enable = function (c) { return c === gl.CULL_FACE ? gl.disable(c) : on.call(gl, c); };
    gl.disable(gl.CULL_FACE);
    r.state.reset();
    shot(near);
    const two = away(near);
    gl.enable = on;
    r.state.reset();
    const mark = new Uint16Array(w * h);
    for (let i = 0; i < mark.length; i++) if (one[i] < 900 && one[i] - two[i] > 0.06 + one[i] * 0.0006) mark[i] = 1 + Math.min(999, (one[i] - two[i]) * 10);
    const g = gather(mark, two, most);
    return g;
  }

  /**
   * A slow turn round the building, half a degree at a time, as a finger drags it. Two things are looked for:
   * shimmers: the same places looked up in three pictures running. Before and after agree and the middle one doesn't: flicker, crawling shade, wrong order;
   * pops:     the same view just before and just after the game picks nearer or plainer models. A patch that differs is a swap you can see.
   */
  function turn({ rise = 0, pull = 1, from = -24, to = 24, step = 0.5 } = {}, most = 12) {
    const out = { shimmer: [], pop: [], frames: 0 }, B = 12, R = 40;
    stand(from, rise, pull);
    for (let i = 0; i < 6; i++) e.draw(); // (the near and far models are chosen while drawing)
    const c = e.camera, W = Math.ceil(w / B);
    const bit = (px, x, y) => {
      const d = new Uint8ClampedArray(R * R * 16);
      for (let j = 0; j < R * 2; j++) for (let i = 0; i < R * 2; i++) {
        const s = (Math.min(h - 1, Math.max(0, y + R - j)) * w + Math.min(w - 1, Math.max(0, x - R + i))) * 4;
        d.set([px[s], px[s + 1], px[s + 2], 255], (j * R * 2 + i) * 4);
      }
      return new ImageData(d, R * 2, R * 2);
    };
    const note = (kind, f, n, need, yaw, shots) => {
      for (const [k, q] of n) {
        if (q < need) continue;
        const x = (k % W) * B + B / 2, y = Math.floor(k / W) * B + B / 2, i = Math.min(h - 1, y) * w + Math.min(w - 1, x), d = f.dist[i];
        const p = new THREE.Vector3(((x + 0.5) / w) * 2 - 1, ((y + 0.5) / h) * 2 - 1, 0.5).applyMatrix4(f.back).sub(f.eye);
        p.multiplyScalar(d / p.dot(f.fwd)).add(f.eye);
        if (p.y < -0.8) continue;
        const old = out[kind].find((o) => Math.hypot(o.at[0] - p.x, o.at[1] - p.y, o.at[2] - p.z) < 3 + d * 0.03);
        if (old) old.n++;
        else out[kind].push({ n: 1, yaw, d: Math.round(d), at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), what: what(x, y, d), pics: shots.map((s) => bit(s, x, y)) });
      }
    };
    const far = (p, i, q, j) => Math.abs(p[i * 4] - q[j * 4]) + Math.abs(p[i * 4 + 1] - q[j * 4 + 1]) + Math.abs(p[i * 4 + 2] - q[j * 4 + 2]);
    // The nearest colour round a place: half a pixel of movement at an edge is not a fault.
    const near = (p, i, q, x, y) => { let m = 999; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) m = Math.min(m, far(p, i, q, Math.min(h - 1, Math.max(0, y + b)) * w + Math.min(w - 1, Math.max(0, x + a)))); return m; };
    const take = (px) => ({ px, dist: away(c.near), see: new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), back: new THREE.Matrix4().multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse), eye: c.position.clone(), fwd: new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion) });
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    /** Where a place in the world was in another frame, if that frame could see it. */
    const find = (f) => {
      const z = q.copy(p).sub(f.eye).dot(f.fwd);
      q.copy(p).applyMatrix4(f.see);
      const x = Math.floor(((q.x + 1) / 2) * w), y = Math.floor(((q.y + 1) / 2) * h);
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return null;
      return Math.abs(f.dist[y * w + x] - z) < 0.05 + z * 0.004 ? [x, y] : null;
    };
    // (People walk on between two pictures, so they are left out; so is the river, whose mirror is drawn afresh for each one.)
    e.land.folk.root.visible = false;
    let a = null, b = null;
    for (let yaw = from; yaw <= to + 1e-6; yaw += step) {
      e.yaw = (yaw * Math.PI) / 180;
      e.boxAt = null;
      e.placeCamera();
      c.updateMatrixWorld();
      const before = shot(c.near, fine);
      e.step = 1 / 60; // (as while playing: models change places by a dissolve)
      e.draw();
      shot(c.near); // (for how far away everything is)
      const now = take(shot(c.near, fine));
      const n = new Map();
      if (b) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (far(before, y * w + x, now.px, y * w + x) > 36) { const k = Math.floor(y / B) * W + Math.floor(x / B); n.set(k, (n.get(k) ?? 0) + 1); }
      note("pop", now, n, B * B * 0.45, yaw, [before, now.px]);
      if (a) {
        // Every third pixel of the frame between: the same place just before and just after. If those two agree and this one doesn't, it shimmers.
        const m = new Map(), ray = new THREE.Vector3();
        for (let y = 1; y < h - 1; y += 3) for (let x = 1; x < w - 1; x += 3) {
          const i = y * w + x, d = b.dist[i];
          if (!(d < 1500)) continue;
          ray.set(((x + 0.5) / w) * 2 - 1, ((y + 0.5) / h) * 2 - 1, 0.5).applyMatrix4(b.back).sub(b.eye);
          p.copy(ray).multiplyScalar(d / ray.dot(b.fwd)).add(b.eye);
          const u = find(a);
          if (!u) continue;
          const t = find(now);
          if (!t || near(b.px, i, a.px, u[0], u[1]) < 45 || near(b.px, i, now.px, t[0], t[1]) < 45) continue;
          if (far(a.px, u[1] * w + u[0], now.px, t[1] * w + t[0]) > 24) continue;
          const k = Math.floor(y / B) * W + Math.floor(x / B);
          m.set(k, (m.get(k) ?? 0) + 1);
        }
        note("shimmer", b, m, 4, yaw - step, [a.px, b.px, now.px]);
      }
      a = b; b = now;
      out.frames++;
    }
    e.land.folk.root.visible = true;
    for (const k of ["shimmer", "pop"]) out[k] = out[k].sort((p, q) => q.n - p.n).slice(0, most);
    // One picture: a column for each place, its frames under each other (shimmers first, then pops).
    const all = [...out.shimmer, ...out.pop], c2 = document.createElement("canvas"), g = c2.getContext("2d");
    c2.width = Math.max(1, all.length) * R * 2; c2.height = R * 6;
    all.forEach((o, i) => { o.pics.forEach((d, k) => g.putImageData(d, i * R * 2, k * R * 2)); delete o.pics; });
    out.sheet = c2.toDataURL("image/jpeg", 0.9);
    out.cam = c.position.toArray();
    return out;
  }

  // ---------- What goes into what ----------
  const S = 0.25; // a cube's side
  function cubes(name, tris, to) {
    // tris: a flat list of corners. Every triangle is stepped across in half cubes.
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < tris.length; i += 9) {
      a.fromArray(tris, i); b.fromArray(tris, i + 3); c.fromArray(tris, i + 6);
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (S * 0.6)));
      if (n > 400) continue; // (the ground)
      for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) {
        const u = p / n, t = q / n, s = 1 - u - t;
        const k = `${Math.floor((a.x * s + b.x * u + c.x * t) / S)},${Math.floor((a.y * s + b.y * u + c.y * t) / S)},${Math.floor((a.z * s + b.z * u + c.z * t) / S)}`;
        let l = to.get(k);
        if (!l) to.set(k, (l = new Set()));
        l.add(name);
      }
    }
  }
  function trisOf(o, m = o.matrixWorld) {
    const g = o.geometry, p = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : p.count, out = new Float32Array(n * 3), t = new THREE.Vector3();
    for (let i = 0; i < n; i++) t.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m).toArray(out, i * 3);
    return out;
  }
  const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  /** Everything near your plot as named heaps of triangles. */
  function heaps(reach = 60) {
    e.scene.updateMatrixWorld(true);
    const out = [];
    const b = e.built;
    b.group.traverse((o) => o.isMesh && !o.isInstancedMesh && visible(o) && o.renderOrder < 2 && out.push([nameOf(o).replace(/^([a-z]+)-(body|ground|panes|rooms).*/, "$1-body"), trisOf(o)]));
    e.trim?.traverse((o) => o.isMesh && out.push(["trim", trisOf(o)]));
    for (const { q, tier, f } of e.made) if (f.group.visible) f.group.traverse((o) => o.isMesh && !o.isInstancedMesh && !o.material.transparent && visible(o) && out.push([`f${q}${tier}`, trisOf(o)]));
    if (e.coins.count) out.push(["coins", boxTris(new THREE.Box3().setFromCenterAndSize(e.coins.root.position.clone().setY(1.2), new THREE.Vector3(e.coins.size * 1.6, 2, e.coins.size * 1.6)))]);
    if (e.plane?.root.visible) e.plane.root.traverse((o) => o.isMesh && visible(o) && out.push(["plane", trisOf(o)]));
    const box = new THREE.Box3().setFromCenterAndSize(e.ball.position, new THREE.Vector3(1.1, 1.1, 1.1));
    out.push(["ball", boxTris(box)]);
    for (const [n, c] of Object.entries(e.land.crowds)) {
      if (n === "wheels") continue;
      c.list.forEach((o, i) => {
        if (Math.hypot(o.c.x, o.c.z) > reach + o.r) return;
        const kind = [...c.kinds].find(([, k]) => k === o.k)[0];
        for (const p of o.k.parts[1]) out.push([`${n}:${kind}#${i}@${o.c.x.toFixed(1)},${o.c.z.toFixed(1)}`, trisOf({ geometry: p.geo }, o.m)]);
      });
    }
    return out;
  }
  function boxTris(b) {
    const g = new THREE.BoxGeometry(...b.getSize(new THREE.Vector3()).toArray()).toNonIndexed();
    g.translate(...b.getCenter(new THREE.Vector3()).toArray());
    return g.getAttribute("position").array;
  }
  // Meant to share a place: a model's own parts, houses in a terrace, hedges in a row, leaves of neighbouring trees, a car on its wheels.
  const kind = (n) => n.replace(/#.*/, ""), family = (n) => kind(n).replace(/^(shed|stall|shop|store|factory|tower|mansion|spire|supercars)-.*/, "hero").replace(/^(trim|Mesh|town:shop.)$/, (m) => (m.startsWith("town") ? "shops" : "hero"));
  const meant = (a, b) => family(a) === family(b) || (/^green/.test(a) && /^green/.test(b)) || (/bridge|arch|station|sails|mill|coach|engine/.test(a) && /bridge|arch|station|sails|mill|coach|engine/.test(b));
  /** Pairs that share more than a touch. low: how high above the ground it starts to count. */
  function touch({ reach = 60, low = 0.35 } = {}) {
    const all = new Map();
    for (const [n, t] of heaps(reach)) cubes(n, t, all);
    const pairs = new Map();
    for (const [k, l] of all) {
      if (l.size < 2) continue;
      const [x, y, z] = k.split(",").map((a) => (Number(a) + 0.5) * S);
      if (y < low) continue;
      const names = [...l].sort();
      if (names.every((n) => meant(names[0], n))) continue;
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        if (meant(names[i], names[j])) continue;
        const id = `${names[i]} | ${names[j]}`;
        const p = pairs.get(id) ?? { n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
        p.n++;
        [x, y, z].forEach((a, i) => { p.lo[i] = Math.min(p.lo[i], a); p.hi[i] = Math.max(p.hi[i], a); });
        pairs.set(id, p);
      }
    }
    return [...pairs].map(([id, p]) => ({ id, n: p.n, lo: p.lo.map((a) => +a.toFixed(1)), hi: p.hi.map((a) => +a.toFixed(1)) })).filter((p) => p.n >= 6).sort((a, b) => b.n - a.n);
  }
  /** How far each thing's lowest point is from the ground it stands on (0 on your plot). */
  function float() {
    const out = [];
    const low = new Map();
    for (const [n, t] of heaps(80)) for (let i = 1; i < t.length; i += 3) low.set(n, Math.min(low.get(n) ?? 1e9, t[i]));
    // (In a place that hangs in the air the ground is at many heights: what lies right under each thing counts.)
    const hangs = e.land.place?.hangs, ray = new THREE.Raycaster();
    const on = (n, y) => {
      const at = /@(-?[\d.]+),(-?[\d.]+)$/.exec(n);
      if (!hangs || !at) return false;
      ray.set(new THREE.Vector3(+at[1], y + 1.2, +at[2]), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects([e.land.banks, e.land.floor])[0];
      return !!hit && Math.abs(hit.point.y - y) < 1.2;
    };
    for (const [n, y] of low) if ((y > 0.12 || y < -1.2) && !on(n, y)) out.push([n, +y.toFixed(2)]);
    return out;
  }
  /** Time passes; who is in whom? */
  function people(secs = 90, dt = 0.1) {
    const solid = new Map();
    // (Someone's middle, from the knee to the top of the head, may not be in anything that stands.)
    for (const [n, t] of heaps(75)) if (!/^(cars|moving|plane|ball)/.test(n)) cubes(n, t, solid);
    const folk = e.land.folk, hits = new Map();
    const note = (k, at, t) => { const o = hits.get(k) ?? { n: 0, at, t }; o.n++; hits.set(k, o); };
    const who = (o, i) => `${i}${o.way ? "w" : "s"}(${o.go.cheer ? "cheer" : o.go.sit ? "sit" : o.way ? "walk" : "stand"})`;
    const t0 = e.clock;
    for (let t = 0; t < secs; t += dt) {
      const T = t0 + t;
      e.built.tick?.(T);
      for (const { f } of e.made) f.tick?.(T);
      e.land.tick(T);
      folk.tick(T, dt, null, true);
      const L = folk.list;
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        if (Math.hypot(a.x, a.z) > 120) continue;
        for (let j = i + 1; j < L.length; j++) {
          const b = L[j], d = Math.hypot(a.x - b.x, a.z - b.z);
          if (d < 0.62 && Math.abs(a.y - b.y) < 2) note(`people ${who(a, i)} & ${who(b, j)}`, [a.x, a.y, a.z].map((q) => +q.toFixed(1)), +t.toFixed(1));
        }
        if (t < 60 && Math.round(t / dt) % 3 === 0 && !a.go.sit) {
          const got = new Set();
          for (const y of [0.8, 1.4, 2.0, 2.6]) for (const [dx, dz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) for (const n of solid.get(`${Math.floor((a.x + dx) / S)},${Math.floor((a.y + y * a.h) / S)},${Math.floor((a.z + dz) / S)}`) ?? []) got.add(n);
          for (const n of got) note(`${who(a, i)} in ${n}`, [a.x, a.y, a.z].map((q) => +q.toFixed(1)), +t.toFixed(1));
        }
        for (const q of e.land.go) {
          const m = e.land.crowds.cars.list[q.i].m.elements, half = ({ bus: 5.7, tram: 9, lorry: 3.9, auto: 1.6 })[q.kind] ?? 3.4;
          if (a.y < 2 && Math.abs(a.x - m[12]) < half + 0.2 && Math.abs(a.z - m[14]) < 1.4) note(`${who(a, i)} in front of or inside ${q.kind}`, [a.x, a.y, a.z].map((s) => +s.toFixed(1)), +t.toFixed(1));
        }
      }
      e.land.go.forEach((q, i) => e.land.go.forEach((p, j) => {
        if (j <= i || p.lane !== q.lane) return;
        const L2 = { bus: 11.4, tram: 18, lorry: 7.8, auto: 3.2 };
        const a = e.land.crowds.cars.list[q.i].m.elements, b = e.land.crowds.cars.list[p.i].m.elements;
        if (Math.abs(a[12] - b[12]) < ((L2[q.kind] ?? 6.5) + (L2[p.kind] ?? 6.5)) / 2) note(`cars ${q.kind}${i} in ${p.kind}${j}`, [+a[12].toFixed(0), 0, +a[14].toFixed(0)], +t.toFixed(1));
      }));
    }
    folk.tick(t0, 0, null, true);
    return [...hits].map(([k, o]) => ({ k, ...o })).sort((a, b) => b.n - a.n);
  }
  return { e, THREE, stand, shot, away, flicker, backs, picture, crops, turn, touch, float, people, heaps, size: () => [w, h] };
}
