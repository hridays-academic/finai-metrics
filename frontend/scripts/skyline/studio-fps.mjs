// Phase 30: how steady #/studio is in a real, visible window, with the car and the people moving.
// node scripts/skyline/studio-fps.mjs [base] ; SHOTS=<dir> also saves pictures of the walk
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://127.0.0.1:5173";
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--window-size=1440,980"] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 })).newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
for (const [name, q] of [["new, all, day", "look=new&hour=15&view=all"], ["new, car", "look=new&hour=15&view=car"], ["new, people, night", "look=new&hour=22&view=people"], ["both", "look=both&hour=15&view=store"]]) {
  await p.goto("about:blank");
  const t0 = Date.now();
  await p.goto(`${base}/#/studio?${q}`);
  await p.waitForFunction(() => window.studioReady, null, { timeout: 60000 });
  const load = Date.now() - t0;
  await p.waitForTimeout(4000);
  const g = await p.evaluate(() => new Promise((ok) => { const g = []; let l = 0; const s = performance.now(); const f = (t) => { if (l) g.push(t - l); l = t; if (performance.now() - s < 4000) requestAnimationFrame(f); else ok(g); }; requestAnimationFrame(f); }));
  if (process.env.SHOTS) for (let i = 0; i < 2; i++) { await p.screenshot({ path: `${process.env.SHOTS}/${name.replace(/\W+/g, "-")}-${i}.png` }); await p.waitForTimeout(400); }
  g.sort((x, y) => y - x);
  console.log(`${name.padEnd(20)} ready ${load} ms  ${(1000 / (g.reduce((x, y) => x + y, 0) / g.length)).toFixed(0)} fps  longest ${g[0].toFixed(0)} ms  over 25 ms: ${g.filter((x) => x > 25).length}`);
}
await b.close();
