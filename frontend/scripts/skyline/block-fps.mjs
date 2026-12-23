// Phase 31: is the test block (or any studio page) steady in a real, visible window? node block-fps.mjs [base] "<name>|<query>" …
import { chromium } from "playwright";
const [base = "http://127.0.0.1:5173", ...jobs] = process.argv.slice(2);
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--window-size=1440,1010"] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
p.on("console", (m) => m.type() === "warning" && /GL_/.test(m.text()) && console.log(m.text().slice(0, 160)));
for (const job of jobs) {
  const [name, q] = job.split("|");
  await p.goto("about:blank");
  await p.goto(`${base}/#/studio?${q}`);
  await p.bringToFront();
  await p.waitForFunction(() => window.studioReady, null, { timeout: 40000 }).catch(() => console.log("not ready"));
  await p.waitForTimeout(2500);
  const r = await p.evaluate(async () => {
    const g = await new Promise((ok) => { const g = []; let l = 0; const s = performance.now(); const f = (t) => { if (l) g.push(t - l); l = t; if (performance.now() - s < 4500) requestAnimationFrame(f); else ok(g); }; requestAnimationFrame(f); });
    const { a } = window.studio; const gl = a.renderer.getContext(); const px = new Uint8Array(4); let t = 9; const i = a.renderer.info;
    const one = () => { t += 0.016; a.tick(t, 0.016); a.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    for (let k = 0; k < 5; k++) one(); const s = performance.now(); for (let k = 0; k < 30; k++) one(); const cost = (performance.now() - s) / 30;
    let js = performance.now(); for (let k = 0; k < 30; k++) { t += 0.016; a.tick(t, 0.016); for (const c of Object.values(a.crowds ?? {})) { c.old = true; c.see(a.camera, 1679); } } js = (performance.now() - js) / 30;
    i.autoReset = false; i.reset(); one(); const out = { tris: i.render.triangles, calls: i.render.calls }; i.autoReset = true;
    return { g, cost, js, ...out, size: `${a.canvas.width}x${a.canvas.height}`, at: a.camera.position.toArray().map(Math.round).join(","), drawn: Object.fromEntries(Object.entries(a.crowds ?? {}).map(([k, c]) => [k, c.drawn.join("/")])) };
  });
  const g = r.g.sort((x, y) => y - x);
  console.log(`${name.padEnd(16)} ${(1000 / (g.reduce((x, y) => x + y, 0) / g.length)).toFixed(1)} fps  longest ${g[0].toFixed(0)} ms, over 20 ms: ${g.filter((x) => x > 20).length}  | one picture ${r.cost.toFixed(1)} ms, script ${r.js.toFixed(1)} ms, ${Math.round(r.tris / 1000)}k triangles, ${r.calls} calls, ${r.size}, eye ${r.at}  ${JSON.stringify(r.drawn)}`);
}
await b.close();
