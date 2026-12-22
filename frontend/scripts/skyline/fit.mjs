// Phase 23: does a move turn fit one screen? node scripts/skyline/fit.mjs <base> <out> [w] [h] [day]
// Reports where the stage, plan, pieces and Lock in sit, and whether the page scrolled.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, w = "390", h = "844", day = "1"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: +w < 700, isMobile: +w < 700 });
const p = await ctx.newPage();
await p.goto(`${base}/#/skyline?day=${day}`);
await p.getByRole("button", { name: "Play", exact: true }).click({ timeout: 30000 });
await p.getByRole("button", { name: "Ready" }).waitFor({ timeout: 20000 });
await p.waitForTimeout(900);
await p.screenshot({ path: `${out}/fit-${w}x${h}-brief.png` });
const briefTop = await p.evaluate(() => ({ scroll: document.querySelector(".app-shell-content")?.scrollTop, title: document.getElementById("sky-turn-title")?.getBoundingClientRect().top }));
await p.getByRole("button", { name: "Ready" }).click();
await p.locator(".sky-lock").waitFor();
await p.waitForTimeout(700);
await p.screenshot({ path: `${out}/fit-${w}x${h}-whats.png` });
await p.locator(".sky-piece.is-what").first().tap?.().catch(() => {});
if (!(await p.locator(".sky-piece.is-how").count())) await p.locator(".sky-piece.is-what").first().click();
await p.waitForTimeout(300);
await p.screenshot({ path: `${out}/fit-${w}x${h}-hows.png` });
const r = await p.evaluate(() => {
  const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
  return { vh: innerHeight, scroll: document.querySelector(".app-shell-content")?.scrollTop, stage: box(".sky-stage"), title: box("#sky-turn-title"), plan: box(".sky-plan"), pieces: box(".sky-pieces.is-how") ?? box(".sky-pieces"), lock: box(".sky-lock"), tabbar: getComputedStyle(document.querySelector(".primary-nav")).display };
});
console.log(JSON.stringify({ size: `${w}x${h}`, briefTop, ...r, fits: r.lock && r.lock[1] <= r.vh }));
await b.close();
