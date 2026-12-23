// Phase 28: how steady the real page is, on this Mac's own graphics, at 1440 x 900 on a 2x screen.
// node scripts/skyline/frames.mjs <base> [modes=light,dark] [size=1440x900]   WEAK=1 for the slow-laptop stand-in; DUR=1 short; FLAGS="?q" extra query
// For each part: pages a second and the slowest 1% (from the browser's own frame clock), world pictures a second,
// and where the time went (scripts, style and layout) from the browser's counters.
import { chromium } from "playwright";
const [base = "http://127.0.0.1:5173", modes = "light,dark", size = "1440x900"] = process.argv.slice(2);
const weak = !!process.env.WEAK;
const ANSWERS = (process.env.ANSWERS ?? "dhobi|money back guarantee|dishwash bar|make soda ash|leather").split("|");
const [width, height] = size.split("x").map(Number);
const args = weak ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const probe = () => {
  const raf = (window.__raf = []);
  const loop = (t) => { raf.push(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const at = (window.__at = []);
  const clear = WebGL2RenderingContext.prototype.clear;
  WebGL2RenderingContext.prototype.clear = function (m) { const t = performance.now(); if (t - (at[at.length - 1] ?? -9) > 5) at.push(t); return clear.call(this, m); };
};
for (const mode of modes.split(",")) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 3 : 2, isMobile: width < 700, hasTouch: width < 700 });
  await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
  await ctx.addInitScript(probe);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("ERR", e.message));
  const cdp = await ctx.newCDPSession(p);
  if (weak) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 2 });
  await cdp.send("Performance.enable");
  const counters = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const yard = () => p.evaluate(() => { const s = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x = (x * 31 + i) | 0; return Math.round(performance.now() - s) + (x === 7 ? 1 : 0); });
  const all = [];
  const during = async (tag, fn) => {
    const c0 = await counters();
    const from = await p.evaluate(() => performance.now());
    await fn();
    const c1 = await counters();
    const r = await p.evaluate((a) => {
      const f = window.__raf.filter((t) => t >= a);
      const g = f.slice(1).map((t, i) => t - f[i]);
      const d = window.__at.filter((t) => t >= a);
      return { g, secs: (f[f.length - 1] - f[0]) / 1000, drawn: d.length };
    }, from);
    const g = r.g.slice().sort((x, y) => y - x);
    const worst = g.slice(0, Math.max(1, Math.ceil(g.length / 100)));
    const pct = (k) => ((100 * (c1[k] - c0[k])) / (c1.Timestamp - c0.Timestamp)).toFixed(0);
    if (!tag.startsWith("(")) all.push(...r.g);
    console.log(`${mode} ${tag.padEnd(12)} ${(r.g.length / r.secs).toFixed(0).padStart(3)} fps  worst 1%: ${(1000 / (worst.reduce((x, y) => x + y, 0) / worst.length)).toFixed(0).padStart(3)}  longest ${g[0].toFixed(0).padStart(4)} ms  world ${(r.drawn / r.secs).toFixed(0).padStart(3)}/s  scripts ${pct("ScriptDuration")}% layout ${pct("LayoutDuration")}% style ${pct("RecalcStyleDuration")}%`);
  };
  await p.goto(`${base}/#/skyline?day=1`);
  await p.waitForSelector(".sky-intro .btn-play", { timeout: 60000 });
  await p.waitForTimeout(5000);
  console.log(`${mode} yardstick ${await yard()} ms, quality ${await p.evaluate(() => document.documentElement.dataset.quality)}, canvas ${await p.evaluate(() => document.querySelector("canvas.world-canvas")?.width)}`);
  await during("idle", () => p.waitForTimeout(3000));
  await during("dragging", async () => {
    const x = width * 0.35, y = height * 0.25;
    await p.mouse.move(x, y); await p.mouse.down();
    for (let i = 0; i < 100; i++) { await p.mouse.move(x + Math.sin(i / 14) * width * 0.2, y); await p.waitForTimeout(16); }
    await p.mouse.up();
  });
  await p.click(".sky-intro .btn-play");
  for (const [i, a] of ANSWERS.entries()) {
    await p.waitForSelector(".sky-turn .btn-play"); await p.waitForTimeout(900);
    await p.click(".sky-turn .btn-play"); await p.waitForSelector(".sky-answer");
    await during(`typing ${i + 1}`, async () => { await p.type(".sky-answer", a, { delay: 90 }); await p.waitForTimeout(500); });
    await during(`result ${i + 1}`, async () => { await p.keyboard.press("Enter"); await p.waitForSelector(".sky-result", { state: "attached" }); await p.waitForTimeout(6000); });
    await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
  }
  await during("ending", () => p.waitForTimeout(8000));
  const g = all.sort((x, y) => y - x);
  const w = g.slice(0, Math.ceil(g.length / 100));
  console.log(`${mode} ALL ${(1000 / (g.reduce((x, y) => x + y, 0) / g.length)).toFixed(1)} fps, worst 1% ${(1000 / (w.reduce((x, y) => x + y, 0) / w.length)).toFixed(0)}, quality now ${await p.evaluate(() => document.documentElement.dataset.quality)}, canvas ${await p.evaluate(() => document.querySelector("canvas.world-canvas")?.width)}, yardstick ${await yard()} ms`);
  await ctx.close();
}
await b.close();
