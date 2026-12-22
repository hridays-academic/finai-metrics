// Phase 25: rendered frames a second while dragging, during the 100 effect, and with a keyboard panel open.
// node scripts/skyline/speed.mjs <base> [sizes]   BIG=1 for the Empire with a full pile (phase 26); GL=metal for the GPU; otherwise SwiftShader with the CPU slowed 2x (the weak stand-in).
import { chromium } from "playwright";
const [base, sizes = "390x844,1440x900"] = process.argv.slice(2);
const metal = process.env.GL === "metal";
const args = metal ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const probe = () => {
  let tick = 0;
  const loop = () => { tick++; window.__ticks = tick; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const drawn = [];
  for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
    const clear = C.prototype.clear;
    C.prototype.clear = function (m) {
      if (drawn[drawn.length - 1]?.tick !== tick) drawn.push({ tick, at: performance.now() });
      return clear.call(this, m);
    };
  }
  window.__speed = (from, to) => {
    const f = drawn.filter((d) => d.at >= from && d.at <= to);
    const gaps = f.slice(1).map((d, i) => d.at - f[i].at);
    const g = gaps.sort((x, y) => x - y);
    return { raf: 0, fps: Math.round(1000 / g[Math.floor(g.length / 2)]), p95: Math.round(g[Math.floor(g.length * 0.95)]) };
  };
};
async function window_(p, fn, ms = 2000) {
  const [from, t0] = await p.evaluate(() => [performance.now(), window.__ticks]);
  await fn();
  await p.waitForTimeout(Math.max(0, ms - 100));
  const to = await p.evaluate(() => performance.now());
  return p.evaluate(([a, z, t]) => ({ ...window.__speed(a, z), raf: Math.round(((window.__ticks - t) / (z - a)) * 1000) }), [from, to, t0]);
}
async function drag(p, w) {
  const r = await p.evaluate(() => { const b = document.querySelector(".sky-stage").getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + Math.min(b.height * 0.6, 120) }; });
  const h = r.y / 0.3;
  w = r.x / 0.3;
  await p.mouse.move(w * 0.3, h * 0.3);
  await p.mouse.down();
  for (let i = 0; i < 30; i++) {
    await p.mouse.move(w * 0.3 + Math.sin(i / 5) * w * 0.2, h * 0.3);
    await p.waitForTimeout(50);
  }
  await p.mouse.up();
}
for (const sz of sizes.split(",")) {
  const [w, h] = sz.split("x").map(Number);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 3 : 2 });
  await ctx.addInitScript(() => localStorage.setItem("stackly_guide_seen", "1"));
  await ctx.addInitScript(probe);
  const p = await ctx.newPage();
  if (!metal) (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 2 });
  await p.goto(`${base}/#/skyline?day=1`);
  await p.waitForTimeout(5000);
  const out = {};
  out.drag = await window_(p, () => drag(p, w), 1600);
  await p.locator(".sky-intro .btn-play").click();
  await p.waitForTimeout(900);
  await p.locator(".sky-turn .btn-play").click();
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    document.documentElement.dataset.kbTest = "1";
    document.documentElement.style.setProperty("--kb", "336px");
  });
  await p.waitForTimeout(400);
  out.keyboard = await window_(p, () => drag(p, w), 1600);
  if (process.env.BIG) {
    // Phase 26: the largest building (Empire), every upgrade at 100 and a full pile, through the preview test tools.
    await p.locator(".sky-tools-toggle").click();
    await p.locator(".sky-tools-panel button", { hasText: "All 100" }).click();
    await p.locator(".sky-tools-panel button", { hasText: /^Empire$/ }).first().click();
    await p.locator(".sky-tools-toggle").click();
    await p.waitForTimeout(2500);
    out.bigIdle = await window_(p, async () => {}, 1500);
  }
  out.best = await window_(p, async () => {
    await p.locator(".sky-answer").fill("dhoby", { timeout: 4000 });
    await p.locator(".sky-send").click();
  }, 2400);
  out.detail = await p.evaluate(() => (document.querySelector(".world-host canvas") ? `canvas ${document.querySelector(".world-host canvas").width}px wide` : "switched to the still"));
  console.log(metal ? "metal" : "weak", sz, JSON.stringify(out));
  await ctx.close();
}
await b.close();
