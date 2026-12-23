// What one picture costs on the graphics card, whole and with parts left out. node studio-cost.mjs full|brief "<query>" … (a visible window; nothing else running)
import { chromium } from "playwright";
const [brief, ...qs] = process.argv.slice(2); // "full" or "brief", then the queries
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--window-size=1440,980"] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 })).newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
for (const q of qs) {
await p.goto("about:blank"); await p.bringToFront();
await p.goto(`http://127.0.0.1:5173/#/studio?still&${q}`);
await p.waitForFunction(() => window.studioReady, null, { timeout: 60000 });
await p.waitForTimeout(1500);
const r = await p.evaluate(async (brief) => {
  const { a } = window.studio; const gl = a.renderer.getContext(); const px = new Uint8Array(4); const out = [];
  let t = 1; const one = (o = {}) => { t += 0.016; if (o.tick !== false) a.tick(t, 0.016); else a.moved = !!o.moved; if (o.moved === false) a.moved = false; a.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const time = (name, o) => { for (let i = 0; i < 4; i++) one(o); const n = 24; const s = performance.now(); for (let i = 0; i < n; i++) one(o); out.push(`${name.padEnd(28)} ${((performance.now() - s) / n).toFixed(1)} ms`); };
  const hide = (l, name, o) => { const was = l.map((x) => x.visible); l.forEach((x) => (x.visible = false)); time(name, o); l.forEach((x, i) => (x.visible = was[i])); };
  time("whole"); time("nothing moved (no shadows)", { moved: false });
  a.renderer.info.autoReset = false; a.renderer.info.reset(); one(); out.push(`triangles ${a.renderer.info.render.triangles}, calls ${a.renderer.info.render.calls}`);
  if (a.renderer.info.render.triangles < 1000 || a.canvas.width < 2000) return "NOT DRAWN, ignore"; a.renderer.info.autoReset = true; if (brief) return out.join("\n");
  hide([a.folk.root], "without people"); hide([a.car.root], "without the car"); hide([a.plane.root], "without the plane");
  const m = a.mirror; a.mirror = 0; time("without the mirror"); a.mirror = m;
  const s = Date.now(); for (let i = 0; i < 60; i++) a.tick(t += 0.016, 0.016); out.push(`moving everything (script)   ${((Date.now() - s) / 60).toFixed(2)} ms`);
  return out.join("\n");
}, brief === "brief");
console.log(`== ${q}\n${r}`);
}
await b.close();
