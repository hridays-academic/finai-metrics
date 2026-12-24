// Phase 28: a true 60 fps video of the real page. The page's clock is stepped by a sixtieth of a second and every step is
// saved, so the video shows every frame the game draws (how fast it runs live is measured by frames.mjs, not here).
//   node scripts/skyline/sixty.mjs <out folder> <light|dark> <WxH> <results|card> [base]
// FPS=30 saves every other frame, for a smaller and quicker one. (Phase 30: a flight can last 15 seconds.)
// results: 25, 85, 0, 50 and 100, then the company card. card: the ending only. Needs ffmpeg.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
const [out, mode, wh, what, base = "http://127.0.0.1:5173"] = process.argv.slice(2);
const [width, height] = wh.split("x").map(Number);
const phone = width < 600;
const tmp = `${out}/frames-${mode}-${width}-${what}`;
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
await ctx.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  const set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window), date = Date.now.bind(Date);
  let t = null, skew = 0, id = 1e9, frames = new Map(), timers = new Map();
  performance.now = () => (t === null ? now() : t);
  Date.now = () => (t === null ? date() : skew + t);
  window.requestAnimationFrame = (f) => { if (t === null) return raf(f); frames.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => { frames.delete(i); caf(i); };
  window.setTimeout = (f, ms = 0, ...a) => { if (t === null) return set(f, ms, ...a); timers.set(++id, { at: t + Number(ms || 0), f: () => f(...a) }); return id; };
  window.clearTimeout = (i) => { timers.delete(i); clear(i); };
  const si = window.setInterval.bind(window);
  window.setInterval = (f, ms, ...a) => { if (t === null) return si(f, ms, ...a); const i = ++id; const go = () => { timers.set(i, { at: t + ms, f: () => { go(); f(...a); } }); }; go(); return i; };
  const ci = window.clearInterval.bind(window);
  window.clearInterval = (i) => { timers.delete(i); ci(i); };
  const seen = new WeakSet();
  window.__hold = () => { t = now(); skew = date() - t; };
  window.__step = async (dt) => {
    t += dt;
    for (const [i, x] of [...timers].sort((p, q) => p[1].at - q[1].at)) if (x.at <= t && timers.get(i) === x) { timers.delete(i); x.f(); }
    await new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); });
    const go = frames;
    frames = new Map();
    for (const f of go.values()) f(t);
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; continue; }
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      const next = Number(a.currentTime ?? 0) + dt;
      if (next >= end) a.finish(); else a.currentTime = next;
    }
  };
});
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
let n = 0, tick = 0;
const FPS = Number(process.env.FPS ?? 60);
const step = async (ms, dt = 1000 / 60, keep = false) => {
  for (let i = 0; i < Math.round(ms / dt); i++) {
    await p.evaluate((d) => window.__step(d), dt);
    if (keep && tick++ % (60 / FPS) === 0) await p.screenshot({ path: `${tmp}/${String(++n).padStart(5, "0")}.jpg`, type: "jpeg", quality: 93 });
  }
};
const until = async (sel) => { for (let i = 0; i < 1500; i++) { if (await p.$(sel)) return; await step(20, 20); await p.waitForTimeout(4); } throw new Error(`never saw ${sel}`); };
await p.goto(`${base}/#/skyline?day=1`);
await p.waitForSelector(".sky-stage.is-3d");
await p.waitForTimeout(2500);
await p.evaluate(() => window.__hold());
await p.evaluate(() => document.querySelector(".sky-intro .btn-play").click());
const all = what === "results";
for (const [i, a] of (all ? ["the moon", "jingle", null, "make the workers happy", "leather"] : ["dhobi", "jingle", "soap", "machines", "leather"]).entries()) {
  await until(".sky-turn .btn-play");
  await step(900, 20);
  await p.evaluate(() => document.querySelector(".sky-turn .btn-play").click());
  await until(".sky-answer");
  await step(600, 20);
  if (a) { await p.fill(".sky-answer", a); if (all) await step(500, undefined, true); await p.evaluate(() => document.querySelector(".sky-typed").requestSubmit()); }
  else await step(29000, 100);
  for (let k = 0; k < 1600 && !(await p.$(".sky-result")); k++) { await step(17, undefined, all); await p.waitForTimeout(4); }
  // The panel is away while you fly and while the building goes up.
  for (let k = 0; k < 1600 && (await p.$(".sky-game.is-aside")); k++) { await step(17, all ? undefined : 40, all); await p.waitForTimeout(2); }
  await step(i === 4 ? 3400 : 2600, all ? undefined : 40, all);
  await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
}
for (let k = 0; k < 900 && !(await p.$(".sky-card")); k++) await step(17, undefined, true);
await step(3400, undefined, true);
await p.evaluate(() => document.querySelector(".sky-card .btn")?.click());
for (let k = 0; k < 400 && !(await p.$(".sky-end")); k++) await step(17, undefined, true);
await step(3200, undefined, true);
await b.close();
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${tmp}/%05d.jpg`, "-c:v", "libx264", "-crf", "23", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${out}/${what}-${mode}-${width}.mp4`]);
rmSync(tmp, { recursive: true });
console.log(`${what}-${mode}-${width}.mp4: ${n} frames, ${(n / FPS).toFixed(1)} s`);
