// Phase 31: every building on the real page, by day and by night, set with Test tools (previews and local only).
// node scripts/skyline/real-shots.mjs <base> <out folder> [1440x900@1.5] [light,dark] [upgrades: None or All 100]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, size = "1440x900@1.5", modes = "light,dark", ups = "None"] = process.argv.slice(2);
const [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const mode of modes.split(",")) {
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +d });
  await c.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); localStorage.setItem("stackly-graphics", "high"); }, mode);
  const p = await c.newPage();
  p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto(`${base}/#/skyline?day=1`);
  await p.waitForSelector(".sky-intro .btn-play", { timeout: 60000 });
  await p.waitForFunction(() => document.querySelector("canvas.world-canvas")?.dataset.drawn, null, { timeout: 60000 });
  await p.click(".sky-intro .btn-play");
  await p.waitForSelector(".sky-turn .btn-play");
  await p.waitForTimeout(6000);
  const open = () => p.evaluate(() => { if (!document.querySelector(".sky-tools-panel")) document.querySelector(".sky-tools-toggle").click(); });
  const row = (t) => p.evaluate((t) => [...document.querySelectorAll(".sky-tools-row")].find((x) => x.firstElementChild?.textContent === t)?.querySelectorAll("button").length, t);
  await open();
  const n = await row("Building");
  for (let i = 0; i < n; i++) {
    await open();
    const name = await p.evaluate((i) => { const r = [...document.querySelectorAll(".sky-tools-row")].find((x) => x.firstElementChild?.textContent === "Building").querySelectorAll("button")[i]; r.click(); return r.textContent.trim(); }, i);
    await p.evaluate((u) => [...document.querySelectorAll(".sky-tools-panel .chip")].find((x) => x.textContent.trim() === u)?.click(), ups);
    await p.evaluate(() => document.querySelector(".sky-tools-toggle").click());
    await p.waitForTimeout(i > 2 ? 5000 : 3500);
    const file = `${i + 1} ${name.toLowerCase()} ${mode === "dark" ? "night" : "day"}.png`;
    await p.screenshot({ path: `${out}/${file}` });
    console.log(file);
  }
  await c.close();
}
await b.close();
