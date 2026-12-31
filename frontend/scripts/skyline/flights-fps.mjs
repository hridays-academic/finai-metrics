// Phase 30: how steady every flight is on the real page, in a visible window, with a fresh browser profile (nothing stored).
// The first answer is typed as fast as the page allows; then each result is played from Test tools.
// node scripts/skyline/flights-fps.mjs <base> [modes=light,dark] [rounds=1] [tiers=100,85,50,25,0] [size=1440x860]
import { chromium } from "playwright";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
const [base = "http://127.0.0.1:4173", modes = "light,dark", rounds = "1", tiers = "100,85,50,25,0", size = "1440x860"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const phone = width < 700;
const sum = {};
let bad = 0;
for (const mode of modes.split(",")) {
  const dir = mkdtempSync(`${tmpdir()}/sky-`);
  const c = await chromium.launchPersistentContext(dir, { headless: false, executablePath: process.env.PW_CHROMIUM, viewport: { width, height }, deviceScaleFactor: phone ? 3 : 2, isMobile: phone, hasTouch: phone, args: [`--window-size=${Math.max(520, width)},${height + 120}`] });
  await c.addInitScript(([m, cold]) => {
  if (cold) { // as on a machine that has never seen the game: every shader is a little different from last time
    const G = WebGL2RenderingContext.prototype, src = G.shaderSource, k = String(Math.floor(Math.random() * 90000 + 10000));
    G.shaderSource = function (s, t) { return src.call(this, s, t.replace(/void main\s*\(\s*(void)?\)\s*\{/, (m) => m).replace(/0\.31831\b/g, "0.31831" + k).replace(/gl_Position = ([^;]+);/, (m, e) => `gl_Position = (${e}) * 1.0000${k};`)); };
  }
    localStorage.setItem("stackly_guide_seen", "1");
    localStorage.setItem("stackly-mode", m);
    const f = (window.__f = []);
    const go = (t) => (f.push(t), requestAnimationFrame(go));
    requestAnimationFrame(go);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) (window.__long ??= []).push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ["longtask"] });
  }, [mode, !!process.env.COLD]);
  const p = c.pages()[0] ?? (await c.newPage());
  p.on("pageerror", (e) => console.log("ERR", e.message));
  const cut = (from) => p.evaluate((a) => { const f = window.__f.filter((t) => t >= a); return { g: f.slice(1).map((t, i) => Math.round((t - f[i]) * 10) / 10), long: (window.__long ?? []).filter(([s]) => s >= a).map(([s, d]) => `${s - Math.round(a)}+${d}`), q: document.documentElement.dataset.quality, w: document.querySelector("canvas.world-canvas")?.width }; }, from);
  const say = (tag, r, key) => {
    const g = r.g.slice().sort((x, y) => y - x);
    const fps = (1000 * g.length) / g.reduce((x, y) => x + y, 0);
    const over = g.filter((x) => x > 50).length;
    bad += over;
    if (key) (sum[key] ??= []).push([fps, g[0], over]);
    console.log(`${mode.padEnd(5)} ${tag.padEnd(16)} ${fps.toFixed(1).padStart(5)} fps  longest ${String(Math.round(g[0])).padStart(4)} ms  over 50: ${over}  over 25: ${String(g.filter((x) => x > 25).length).padStart(3)}  ${r.q} ${r.w}${r.long.length ? "  page busy " + r.long.slice(0, 5).join(" ") : ""}`);
  };
  await p.goto(`${base}/#/skyline?day=${process.env.DAY ?? 1}`);
  await p.waitForSelector(".sky-intro .btn-play", { timeout: 60000 });
  await p.waitForSelector("canvas.world-canvas", { timeout: 60000 });
  console.log(`${mode} first world picture ${await p.evaluate(async () => { while (!document.querySelector("canvas.world-canvas")?.dataset.drawn) { if (performance.now() > 9000) break; await new Promise((k) => setTimeout(k, 20)); } return Math.round(Number(document.querySelector("canvas.world-canvas")?.dataset.drawn ?? performance.now())); })} ms`);
  // A quick person: Play, Ready and a short answer.
  await p.waitForTimeout(1200);
  const now = () => p.evaluate(() => performance.now());
  let a = await now();
  await p.click(".sky-intro .btn-play");
  await p.waitForSelector(".sky-turn .btn-play"); await p.waitForTimeout(900);
  await p.click(".sky-turn .btn-play"); await p.waitForSelector(".sky-answer");
  await p.type(".sky-answer", process.env.SAY ?? { 1: "crisps", 2: "christmas tree", 3: "banana", 4: "bread", 5: "ferrari", 6: "fish", 7: "crane" }[process.env.DAY ?? 1] ?? "deodorant", { delay: 110 });
  say("before answering", await cut(a));
  a = await now();
  await p.keyboard.press("Enter"); await p.waitForSelector(".sky-result", { state: "attached" }); await p.waitForTimeout(11600);
  say("FIRST ANSWER", await cut(a), `${mode} first`);
  await p.waitForTimeout(500);
  const tool = (text) => p.evaluate((text) => { [...document.querySelectorAll(".sky-tools-panel .chip")].filter((b) => b.textContent.trim() === text).at(/^\d$/.test(text) ? -1 : 0)?.click(); }, text);
  const open = () => p.evaluate(() => { if (!document.querySelector(".sky-tools-panel")) document.querySelector(".sky-tools-toggle").click(); });
  const low = ["Shed", "Village store", "General store", "Warehouse"];
  for (let r = 0; r < Number(rounds); r++)
    for (const t of tiers.split(",")) {
      await open(); await p.waitForTimeout(150);
      const names = await p.evaluate(() => [...[...document.querySelectorAll(".sky-tools-row")].find((x) => /^Building/.test(x.textContent)).querySelectorAll("button")].map((x) => x.textContent.trim()));
      if (names?.length) await tool(names[(r * 2 + 1) % Math.max(1, names.length - 2)]);
      await tool(String((r % 5) + 1));
      await p.waitForTimeout(1600);
      a = await now();
      await open(); await tool(t);
      await p.waitForTimeout({ 100: 11600, 85: 8900, 50: 6600, 25: 4800, 0: 1900 }[t]);
      say(`${t} #${r + 1}`, await cut(a), `${mode} ${t}`);
    }
  await c.close();
  rmSync(dir, { recursive: true, force: true });
}
console.log("\n" + Object.entries(sum).map(([k, v]) => `${k.padEnd(12)} ${v.length} times: ${(v.reduce((s, x) => s + x[0], 0) / v.length).toFixed(1)} fps, longest ${Math.round(Math.max(...v.map((x) => x[1])))} ms, over 50 ms ${v.reduce((s, x) => s + x[2], 0)}`).join("\n"));
console.log(bad ? `${bad} pictures took longer than 50 ms` : "no picture took longer than 50 ms");
