// Phase 30: one typed day played on the real page, with a picture of each step (reduced motion, so it is quick).
// node scripts/skyline/day-play.mjs <out dir> <day> "<five answers, | between>" [base] [WxH] [light|dark]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, day, answers, base = "http://127.0.0.1:5173", size = "390x844", mode = "light"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const ctx = await b.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
const shot = (n) => p.screenshot({ path: `${out}/d${day}-${size}-${mode}-${n}.png` });
await p.goto(`${base}/#/skyline?day=${day}`);
await p.waitForSelector(".sky-intro .btn-play"); await p.waitForSelector(".world-back.is-3d", { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(1500);
await shot("0-intro");
await p.click(".sky-intro .btn-play");
let t = 0;
for (const a of answers.split("|")) {
  t++;
  await p.waitForSelector(".sky-turn .btn-play"); await p.click(".sky-turn .btn-play"); await p.waitForSelector(".sky-answer");
  await p.waitForTimeout(400); await shot(`${t}-ask`);
  await p.fill(".sky-answer", a); await p.keyboard.press("Enter");
  await p.waitForSelector(".sky-result", { state: "attached", timeout: 20000 }); await p.waitForTimeout(700); await shot(`${t}-result`);
  console.log(day, t, a, "|", (await p.locator(".sky-result").innerText()).replace(/\s+/g, " ").slice(0, 260));
  await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
}
await p.waitForSelector(".sky-card, .sky-end", { timeout: 15000 }); await p.waitForTimeout(1200); await shot("6-card");
await p.evaluate(() => document.querySelector(".sky-card .btn, .sky-card")?.click());
await p.waitForSelector(".sky-end-tabs"); await p.waitForTimeout(1200); await shot("7-end");
await p.click("#sky-tab-best"); await p.waitForTimeout(400); await shot("8-best");
await b.close();
