// The game's world at rest, timed: node scripts/skyline/lab-fps.mjs "<name>|<lab query>" ... (1440x900 on 2x, five seconds each)
import { chromium } from "playwright";
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu", "--window-position=0,0"] });
for (const s of process.argv.slice(2)) {
  const [name, q] = s.split("|");
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?${q.includes("q=") ? "" : "q=high&"}${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
  await p.waitForTimeout(+(process.env.WAIT ?? 8000));
  const r = await p.evaluate(() => new Promise((ok) => {
    const t = [];
    const go = (now) => { t.push(now); if (now - t[0] < 5000) requestAnimationFrame(go); else ok(t); };
    requestAnimationFrame(go);
  }));
  const gaps = r.slice(1).map((v, i) => v - r[i]).sort((a, c) => a - c);
  const cost = await p.evaluate(() => {
    const w = window.world, gl = w.renderer.getContext(), px = new Uint8Array(4), t = [];
    for (let i = 0; i < 12; i++) { const a = performance.now(); w.step = 0.016; w.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); }
    return t.sort((a, c) => a - c)[6];
  });
  console.log(name, `${(1000 * gaps.length / (r.at(-1) - r[0])).toFixed(1)} fps, longest ${gaps.at(-1).toFixed(0)} ms, 1% ${gaps[Math.floor(gaps.length * 0.99)].toFixed(0)} ms, one picture ${cost.toFixed(1)} ms`, JSON.stringify(await p.evaluate(() => window.world.stats())));
  await p.close();
}
await b.close();
