// What each upgrade adds to one picture: node scripts/skyline/parts-cost.mjs "<lab query>"  (1440x900 on 2x; taken in turns, so a warming Mac doesn't tilt it)
import { chromium } from "playwright";
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu", "--window-position=0,0"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?q=high&${process.argv[2]}`);
await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
await p.waitForTimeout(9000);
console.log(await p.evaluate(() => {
  const w = window.world, gl = w.renderer.getContext(), px = new Uint8Array(4);
  cancelAnimationFrame(w.raf); w.frame = () => {};
  const one = () => { const a = performance.now(); w.step = 0.016; w.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
  const things = [["nothing", { visible: true }], ...w.made.map((m) => [`q${m.q} tier ${m.tier}`, m.f.group]), ["coins", w.coins.root], ["building", w.stage], ["folk", w.land.folk.root], ["glows", w.glows.points], ["cones", w.cones.mesh], ["pools", w.pools.mesh]];
  const sums = things.map(() => []);
  for (let r = 0; r < 14; r++) things.forEach(([, o], i) => { const all = one(); o.visible = false; one(); const less = one(); o.visible = true; one(); if (r > 1) sums[i].push(one() / 2 + all / 2 - less); });
  return things.map(([n], i) => `${n} ${sums[i].sort((a, c) => a - c)[6].toFixed(1)}`).join(" ms, ") + " ms";
}));
await b.close();
