// Phase 28: what one picture of the world costs on this Mac, part by part (each part is switched off in turn).
// node scripts/skyline/cost.mjs [levels=0,22] [mode=light]   (needs the dev server; under a minute)
import { chromium } from "playwright";
const [levels = "0,22", mode = "light"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const level of levels.split(",")) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?level=${level}&q=high&feats=0,0,0,0,0&tiers=0,0,0,0&box=0.03,0.1,0.62,0.84&mode=${mode}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  await p.waitForTimeout(3500);
  console.log(`level ${level} ${mode}`, await p.evaluate(async () => {
    const w = window.world, gl = w.renderer.getContext(), px = new Uint8Array(4);
    cancelAnimationFrame(w.raf);
    const N = 12;
    const cost = (sh = false) => { const s = performance.now(); let js = 0; for (let i = 0; i < N; i++) { if (sh) { w.shadowDirty = true; w.shadowTick = 9; } const a = performance.now(); w.draw(); js += performance.now() - a; } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [(performance.now() - s) / N, js / N]; };
    cost(); const r = (x) => +x.toFixed(1);
    const [all, js] = cost(); const [withShadow] = cost(true);
    const out = { canvas: w.renderer.domElement.width, frame: r(all), scripts: r(js), shadowRedraw: r(withShadow - all) };
    const c = w.scene.children.map((o) => o.visible);
    const info = w.stats(); out.calls = info.calls; out.triangles = info.triangles;
    const post = w.post; if (post) { const fx = post.fx; post.fx = false; out.shadeAndGlow = r(all - cost()[0]); post.fx = fx; }
    w.scene.children.forEach((o) => (o.visible = false)); out.emptyScene = r(cost()[0]); w.scene.children.forEach((o, i) => (o.visible = c[i]));
    const at = w.density; w.cut = 0.75; w.resize(); out["at 0.75 of that"] = r(cost()[0]); w.cut = 0.5; w.resize(); out["at half"] = r(cost()[0]);
    return JSON.stringify(out);
  }));
  await p.close();
}
await b.close();
