// Where one picture's time goes: node scripts/skyline/lab-cost.mjs "<lab query>" (each part switched off in turn)
import { chromium } from "playwright";
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const q of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?q=high&${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
  await p.waitForTimeout(7000);
  const r = await p.evaluate(() => {
    const w = window.world, gl = w.renderer.getContext(), px = new Uint8Array(4), L = w.land;
    cancelAnimationFrame(w.raf); w.asleep = true;
    const time = () => { const t = []; for (let i = 0; i < 9; i++) { const a = performance.now(); w.step = 0.016; w.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } return t.sort((a, c) => a - c)[4]; };
    const tri = () => { const i = w.renderer.info; i.autoReset = false; i.reset(); w.draw(); const n = i.render.triangles; i.autoReset = true; return Math.round(n / 1000); };
    const out = []; time();
    const all = [time(), tri()]; out.push(["all", ...all]);
    const off = (n, f, g) => { f(); time(); out.push([n, time() - all[0], tri() - all[1]]); g(); };
    const mir = L.mirror, sh = w.lux.shadows, no = () => {};
    off("mirror", () => { L.mirror = no; L.water.uniforms.uMirrorOn.value = 0; }, () => { L.mirror = mir; });
    off("shadow pass", () => (w.lux.shadows = no), () => (w.lux.shadows = sh));
    const see = L.folk.tick; off("folk tick", () => (L.folk.tick = no), () => (L.folk.tick = see));
    off("folk", () => (L.folk.root.visible = false), () => (L.folk.root.visible = true));
    for (const [n, c] of Object.entries(L.crowds)) off(n, () => (c.root.visible = false), () => (c.root.visible = true));
    off("hero", () => (w.stage.visible = false), () => (w.stage.visible = true));
    for (const n of ["floor", "banks", "hill", "hills"]) off(n, () => (L[n].visible = false), () => (L[n].visible = true));
    const po = w.post; off("post", () => (w.post = null), () => (w.post = po));
    for (const [n, c] of Object.entries(L.crowds)) out.push([n + " drawn", c.drawn.join("/"), ""]);
    return out;
  });
  console.log(q); for (const v of r) console.log("  ", v[0].padEnd(14), typeof v[1] === "number" ? v[1].toFixed(1) : v[1], v[2]);
  await p.close();
}
await b.close();
