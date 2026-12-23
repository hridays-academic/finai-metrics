// What each part of the shader costs: node scripts/skyline/cost2.mjs "<lab query>"
import { chromium } from "playwright";
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const q of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?q=high&${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
  await p.waitForTimeout(6000);
  const r = await p.evaluate(() => {
    const w = window.world, gl = w.renderer.getContext(), px = new Uint8Array(4);
    cancelAnimationFrame(w.raf); w.asleep = true;
    const time = () => { const t = []; for (let i = 0; i < 13; i++) { const a = performance.now(); w.step = 0.016; w.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } return t.sort((a, c) => a - c)[6]; };
    const mats = new Set(); w.scene.traverse((o) => { if (o.material?.defines && o.material.fragmentShader?.includes("skyLight")) mats.add(o.material); });
    const out = []; time(); const all = time(); out.push(["all", all]);
    const def = (n, f, g) => { const was = new Map(); for (const m of mats) { was.set(m, { d: { ...m.defines }, f: m.fragmentShader }); f(m); m.needsUpdate = true; } time(); out.push([n, time() - all]); for (const m of mats) { const k = was.get(m); m.defines = k.d; m.fragmentShader = k.f; m.needsUpdate = true; } };
    const d = (k) => (m) => { delete m.defines[k]; };
    def("noise", d("USE_NOISE")); def("normal", d("USE_NORMAL")); def("rough", d("USE_ROUGH")); def("shadow", d("USE_SHADOW")); def("taps 4", (m) => (m.defines.SHADOW_TAPS = 4)); def("taps 8", (m) => (m.defines.SHADOW_TAPS = 8)); def("sss", d("USE_SSS")); def("rim", d("USE_RIM")); def("fog", d("USE_FOG")); def("rooms", d("ROOMS"));
    const swap = (a, b) => (m) => { m.fragmentShader = m.fragmentShader.replaceAll(a, b); };
    def("lamps", swap("if (uLampOn > 0.001) for", "if (false) for"));
    def("plain colour", (m) => { m.fragmentShader = m.fragmentShader.replace("void main() {", "void main() { gl_FragColor = vec4(vCol.rgb, 1.0); if (vCol.r >= 0.0) return;"); });
    const pl = w.plane?.root; if (pl) { const v = pl.visible; pl.visible = false; time(); out.push(["plane", time() - all]); pl.visible = v; }
    const m = w.land.mirror; w.land.mirror = () => {}; w.land.water.uniforms.uMirrorOn.value = 0; time(); out.push(["mirror", time() - all]); w.land.mirror = m;
    out.push(["all again", time()]);
    return out;
  });
  console.log(q); for (const v of r) console.log("  ", v[0].padEnd(14), v[1].toFixed(1));
  await p.close();
}
await b.close();
