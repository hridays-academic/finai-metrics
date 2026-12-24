// Phase 35: the Test tools panel, #/days and the first end card must fit every window, with nothing cut off.
// node scripts/skyline/tools-fit.mjs <base> <out>
import { chromium } from "playwright-core";
const [base, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-angle=metal"] });
let bad = 0;
const ANSWERS = ["helmet", "sale", "nice colleagues", "noise", "stock"]; // day 2
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", what); };
for (const [w, h] of [[810, 998], [1280, 720], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 500, isMobile: w < 500, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  const at = `${w}x${h}`;
  const inside = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return "missing"; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && (e.contains(top) || top?.contains(e)) ? "" : JSON.stringify([r.top, r.bottom, innerHeight, r.left, r.right, top?.className]); }, sel);
  await p.goto(`${base}/#/skyline?day=4`);
  await p.waitForSelector(".sky-tools-toggle");
  await p.waitForSelector(".sky-intro .btn-play");
  await p.waitForTimeout(2500);
  await p.click(".sky-tools-toggle");
  await p.waitForSelector(".sky-day-list li:nth-child(10)");
  for (const s of [".sky-tools-panel", ".sky-tools-top .btn"]) { const r = await inside(s); check(!r, `${at} ${s} inside the window ${r}`); }
  await p.screenshot({ path: `${out}/tools-${w}.png` });
  await p.evaluate(() => document.querySelectorAll(".sky-tools-part").forEach((d) => (d.open = true)));
  for (const s of [".sky-tools-panel", ".sky-tools-top .btn"]) { const r = await inside(s); check(!r, `${at} everything open: ${s} ${r}`); }
  const fits = await p.evaluate(() => { const s = document.querySelector(".sky-tools-scroll"); s.scrollTop = 1e5; const l = [...s.querySelectorAll(".sky-tools-part")].at(-1).getBoundingClientRect(); return l.bottom <= innerHeight && s.scrollWidth <= s.clientWidth + 1; });
  check(fits, `${at} the last section can be scrolled to, nothing wider than the panel`);
  await p.screenshot({ path: `${out}/tools-${w}-all.png` });
  // Play to the end; then ask for the same day again.
  await p.evaluate(() => [...document.querySelectorAll(".sky-day-list a")][1].click());
  await p.waitForSelector(".sky-intro .btn-play");
  await p.waitForTimeout(700);
  await p.click(".sky-intro .btn-play");
  for (let i = 0; i < 5; i++) {
    await p.waitForSelector(".sky-turn .btn-play"); await p.click(".sky-turn .btn-play");
    await p.waitForSelector(".sky-answer:not([disabled])");
    await p.fill(".sky-answer", ANSWERS[i]); await p.keyboard.press("Enter");
    await p.waitForSelector(".answer-bar-continue", { timeout: 40000 }); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
  }
  await p.waitForSelector(".sky-card.is-ideas", { timeout: 15000 }); await p.waitForTimeout(900);
  for (const s of [".sky-card", ".sky-card .btn"]) { const r = await inside(s); check(!r, `${at} ${s} ${r}`); }
  const cut = await p.evaluate(() => { const l = document.querySelector(".sky-card .sky-ideas"); return l.scrollHeight - l.clientHeight; });
  check(cut <= 1, `${at} all five meanings show at once (${cut} px over)`);
  await p.screenshot({ path: `${out}/card-${w}.png` });
  await p.waitForTimeout(7000);
  check(!!(await p.$(".sky-card")), `${at} the card waits`);
  await p.click(".sky-card .btn"); await p.waitForSelector(".sky-end"); await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}/end-${w}.png` });
  await p.goto(`${base}/#/days`); await p.waitForSelector(".sky-days li:nth-child(10)"); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/days-${w}.png` });
  await p.click(".sky-days li:nth-child(5) a"); await p.waitForSelector(".sky-intro .btn-play");
  check(true, `${at} #/days opens a day at its intro`);
  await ctx.close();
}
await b.close(); console.log(bad ? `${bad} problems` : "all fine"); process.exit(bad ? 1 : 0);
