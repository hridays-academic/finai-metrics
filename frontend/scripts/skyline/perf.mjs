// Phase 22 performance check: frames per second during the upgrade, CLS and
// first contentful paint on Home and #/skyline.
// node scripts/skyline/perf.mjs <base url> [gl=metal|swiftshader] [cpu throttle=1]
import { chromium } from "playwright";
const [base, gl = "metal", cpu = "1"] = process.argv.slice(2);
const args = gl === "metal" ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const observe = () => {
  window.__cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
};
const SIZES = (process.env.SIZES ?? "390x844,1440x900").split(",").map((x) => x.split("x").map(Number));
for (const [w, h] of SIZES) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: process.env.DSF ? +process.env.DSF : w < 500 ? 3 : 2 });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: +cpu });
  await p.addInitScript(observe);
  if (process.env.NOBLUR) await p.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}"; document.head.append(st); }));
  await p.addInitScript(() => localStorage.setItem("stackly_guide_seen", "1"));
  for (const hash of ["#/", "#/skyline?day=1"]) {
    await p.goto(`${base}/${hash}`);
    await p.waitForTimeout(4000);
    const m = await p.evaluate(() => ({ cls: window.__cls, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime }));
    console.log(`${w} ${hash} cls=${m.cls.toFixed(4)} fcp=${Math.round(m.fcp ?? -1)}ms`);
  }
  // Frames during one upgrade.
  await p.getByRole("button", { name: "Play", exact: true }).click({ timeout: 60000 });
  await p.getByRole("button", { name: "Ready" }).click({ timeout: 60000 });
  await p.locator(".sky-piece.is-what").first().click();
  await p.locator(".sky-piece.is-how").first().click();
  await p.locator(".sky-lock").click();
  await p.locator(".sky-result").waitFor();
  await p.waitForTimeout(1500);
  const mode = await p.evaluate(() => document.querySelector(".sky-stage")?.className);
  await p.evaluate(() => { window.__frames = []; const tick = (t) => { window.__frames.push(t); if (window.__frames.length < 400) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await p.locator(".answer-bar-continue").click();
  await p.waitForTimeout(1600);
  const fps = await p.evaluate(() => { const f = window.__frames; const span = f[f.length - 1] - f[0]; const gaps = f.slice(1).map((t, i) => t - f[i]).sort((a, b) => a - b); return { fps: Math.round((f.length - 1) / (span / 1000)), p95: Math.round(gaps[Math.floor(gaps.length * 0.95)]) }; });
  console.log(`${w} upgrade (${mode}) fps=${fps.fps} p95 frame=${fps.p95}ms`);
  await ctx.close();
}
await b.close();
