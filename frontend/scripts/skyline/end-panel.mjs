// Phase 30: the end panel at every screen size: equal space above and below (phase 35: where it can't stand beside the city, it leaves the city room above), the name, the score and Share always in sight.
// node scripts/skyline/end-panel.mjs <out dir> [base] [modes]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, base = "http://127.0.0.1:5173", modes = "light,dark"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SIZES = process.env.SIZES?.split(",") ?? ["360x640", "390x844", "820x1180", "1280x720", "1440x900", "2560x1440"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, ignoreDefaultArgs: ["--hide-scrollbars"], args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
let bad = 0;
await Promise.all(modes.split(",").map(async (mode) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => (bad++, console.log("ERR", e.message)));
  await p.goto(`${base}/#/skyline?day=1`);
  await p.click(".sky-intro .btn-play");
  for (const a of (process.env.ANSWERS ?? "ice cream|cleaner||street lights|shop cat").split("|")) {
    await p.waitForSelector(".sky-turn .btn-play"); await p.click(".sky-turn .btn-play"); await p.waitForSelector(".sky-answer");
    if (a) { await p.fill(".sky-answer", a); await p.keyboard.press("Enter"); }
    else { await p.evaluate(() => { const n = Date.now(); Date.now = () => n + 40000; }); }
    await p.waitForSelector(".sky-result", { state: "attached" }); await p.waitForTimeout(250);
    await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
  }
  await p.waitForSelector(".sky-card, .sky-end", { timeout: 15000 });
  await p.waitForTimeout(900); await p.click(".sky-card .btn");
  await p.waitForSelector(".sky-end-tabs"); await p.waitForTimeout(700);
  for (const size of SIZES) {
    const [width, height] = size.split("x").map(Number);
    await p.setViewportSize({ width, height }); await p.waitForTimeout(700);
    for (const tab of ["day", "best"]) {
      await p.click(`#sky-tab-${tab}`); await p.waitForTimeout(150);
      if (tab === "best" && size === "390x844") { await p.click(".best-pick button:nth-child(2)"); await p.click(".best-row:nth-child(2) button"); }
      const r = await p.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const panel = box(".sky-panel"), head = box(".app-header");
        const bar = [...document.querySelectorAll("nav")].map((n) => n.getBoundingClientRect()).find((n) => n.height > 30 && n.top > innerHeight - 90 && n.width > innerWidth * 0.8);
        const seen = (s) => { const x = box(s); const e = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return x.top >= panel.top && x.bottom <= panel.bottom + 1 && !!e?.closest(s); };
        const mid = document.querySelector(".sky-end-middle");
        return { above: Math.round(panel.top - head.bottom), below: Math.round((bar?.top ?? innerHeight) - panel.bottom), h: Math.round(panel.height), name: seen(".sky-reveal"), score: seen(".sky-total"), share: seen(".sky-end-foot .btn-primary"), middle: Math.round(mid.clientHeight), all: mid.scrollHeight, scrolls: mid.scrollHeight > mid.clientHeight + 1, side: mid.scrollWidth > mid.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, page: document.querySelector(".app-shell-content")?.scrollTop ?? 0 };
      });
      const ok = (width < 1024 ? r.above >= r.below && r.below >= 0 && r.above >= (height > 800 && tab === "day" ? 200 : 0) : Math.abs(r.above - r.below) <= 2 && r.above >= 0) && r.name && r.score && r.share && !r.side && r.middle > 150;
      if (!ok) bad++;
      console.log(`${ok ? "ok " : "BAD"} ${mode} ${size} ${tab}: ${JSON.stringify(r)}`);
      await p.screenshot({ path: `${out}/${mode}-${size}-${tab}.png` });
    }
  }
}));
console.log(bad ? `${bad} problems` : "all sizes good");
await b.close();
