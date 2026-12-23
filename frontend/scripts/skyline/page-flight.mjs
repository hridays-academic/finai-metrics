// Phase 30: one result on the real page as a strip of pictures, on a clock of our own (exact, however slow the machine).
// node scripts/skyline/page-flight.mjs <out dir> <points> [mode] [WxH] [every ms] [building name] [question] [seat]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, points, mode = "light", size = "1440x900", every = "250", building = "", q = "1", seat = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: width < 600, hasTouch: width < 600 });
await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
await ctx.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  let t = null, frames = new Map(), id = 1e9;
  performance.now = () => (t === null ? now() : t);
  window.requestAnimationFrame = (f) => { if (t === null) return raf((x) => (t === null ? f(x) : frames.set(++id, f))); frames.set(++id, f); return id; };
  const seen = new WeakSet();
  window.__hold = () => { t = now(); };
  window.__step = async (dt) => {
    t += dt;
    await new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); });
    const go = frames; frames = new Map(); for (const f of go.values()) f(t);
    for (const a of document.getAnimations()) { if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; continue; } const end = a.effect?.getComputedTiming().endTime ?? Infinity; const n = Number(a.currentTime ?? 0) + dt; if (n >= end) a.finish(); else a.currentTime = n; }
  };
});
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/#/skyline?day=1`);
await p.waitForSelector(".sky-intro .btn-play", { timeout: 60000 });
await p.waitForTimeout(5000);
const tool = (t) => p.evaluate((t) => { if (!document.querySelector(".sky-tools-panel")) document.querySelector(".sky-tools-toggle").click(); return new Promise((ok) => setTimeout(() => { const b = [...document.querySelectorAll(".sky-tools-panel .chip")].filter((x) => x.textContent.trim() === t).at(-1); b?.click(); ok(!!b); }, 60)); }, t);
if (building) { await tool(building); await p.waitForTimeout(1500); }
if (q !== "1") await tool(q);
if (seat) await tool(seat);
await p.evaluate(() => { if (document.querySelector(".sky-tools-panel")) document.querySelector(".sky-tools-toggle").click(); });
await p.addStyleTag({ content: ".sky-tools{visibility:hidden}" });
await p.waitForTimeout(500);
if (points === "rest") { await p.screenshot({ path: `${out}/rest.png` }); await b.close(); process.exit(); }
await p.evaluate(() => document.querySelector(".sky-tools-toggle").click()); await p.waitForTimeout(100);
await p.evaluate(() => window.__hold());
await p.evaluate((t) => [...document.querySelectorAll(".sky-tools-panel .chip")].filter((x) => x.textContent.trim() === t).at(-1).click(), points);
const all = { 100: 5900, 85: 4600, 50: 3800, 25: 3300, 0: 1500 }[points];
let n = 0;
const k = Math.max(1, Math.round(Number(every) / (1000 / 60)));
for (let t = 0; t <= all; t += (k * 1000) / 60) {
  await p.screenshot({ path: `${out}/f${String(n++).padStart(3, "0")}.png` });
  await p.evaluate(async (k) => { for (let i = 0; i < k; i++) await window.__step(1000 / 60); }, k);
}
await b.close();
