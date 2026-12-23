// Phase 33: plays a day of ideas in the real 3D page, with pictures and checks: a mistake and its reason, the result card,
// the five ideas, the score, best answers and Home. Nothing may be cut off or run off the side.
//   node scripts/skyline/ideas-play.mjs <base> <out dir> <WxH> <light|dark> [day] [answer|answer|...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, size, mode, day = "4", said = "ice cream|tax on sales>rent|blacksmith|street lights|shop cat"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const phone = width < 700;
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
await c.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
const p = await c.newPage();
let bad = 0;
p.on("pageerror", (e) => (bad++, console.log("ERROR", e.message)));
p.on("console", (m) => m.type() === "error" && (bad++, console.log("CONSOLE", m.text().slice(0, 200))));
const shot = async (name) => {
  await p.screenshot({ path: `${out}/${size}-${mode}-${name}.jpg`, type: "jpeg", quality: 85 });
  const r = await p.evaluate(() => {
    const el = document.querySelector(".sky-panel");
    const box = el?.getBoundingClientRect();
    const cut = [...document.querySelectorAll(".sky-panel p, .sky-panel li, .sky-panel h1, .sky-panel h2, .sky-panel button")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !e.closest(".visually-hidden") && !e.matches(".visually-hidden, .sky-send")).map((e) => e.textContent.slice(0, 30));
    return { side: document.documentElement.scrollWidth > innerWidth, panel: box && [box.top, box.bottom].map(Math.round), high: innerHeight, scrolls: el && el.scrollHeight > el.clientHeight + 1, cut };
  });
  if (r.side || r.cut.length || (r.panel && r.panel[1] > r.high + 1 && phone)) bad++;
  console.log(name, JSON.stringify(r));
};
await p.goto(`${base}/#/skyline?day=${day}`);
await p.waitForSelector(".sky-intro .btn-play", { timeout: 60000 });
await p.waitForSelector(".world-back.is-3d", { timeout: 60000 });
await p.waitForTimeout(1500);
await shot("1-intro");
await p.click(".sky-how summary");
await p.waitForTimeout(300);
await shot("2-how");
await p.click(".sky-intro .btn-play");
for (const [i, turn] of said.split("|").entries()) {
  await p.waitForSelector(".sky-turn .btn-play");
  if (i === 0) { await p.waitForTimeout(500); await shot("3-ready"); }
  await p.click(".sky-turn .btn-play");
  for (const a of turn.split(">")) {
    await p.waitForSelector(".sky-answer:not([disabled])");
    await p.fill(".sky-answer", a);
    await p.keyboard.press("Enter");
    await p.waitForSelector(".sky-result, .sky-miss, .sky-mean", { state: "attached" });
    if (await p.$(".sky-miss")) await shot("4-miss");
  }
  await p.waitForSelector(".sky-result", { state: "attached" });
  await p.waitForTimeout(300);
  await p.mouse.click(width / 2, 140); // a tap skips the flight
  await p.waitForFunction(() => !document.querySelector(".sky-game.is-aside"));
  await p.waitForTimeout(600);
  await shot(`5-result${i + 1}`);
  if (i === 1) { await p.click(".sky-result .sky-more"); await p.waitForTimeout(250); await shot("5-details"); }
  await p.click(".answer-bar-continue");
}
await p.waitForSelector(".sky-card", { timeout: 20000 });
await p.waitForTimeout(900);
await shot("6-five-ideas");
await p.mouse.click(width / 2, 140);
await p.waitForSelector(".sky-end");
await p.waitForTimeout(3600);
await shot("7-end");
await p.click("#sky-tab-best");
await p.waitForTimeout(300);
await shot("8-best");
await p.goto(`${base}/#/`);
await p.waitForSelector(".sky-home .btn-play");
await p.waitForSelector(".world-back.is-3d", { timeout: 60000 });
await p.waitForTimeout(1500);
await shot("9-home");
await b.close();
console.log(bad ? `${bad} problems` : "all fine");
process.exit(bad ? 1 : 0);
