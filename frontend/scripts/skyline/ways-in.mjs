// Phase 43: the ways into the game page besides opening it: Play on Home, then a refresh in the middle of a question.
//   node scripts/skyline/ways-in.mjs <out.png> [WxH]
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const [out, size = "390x844"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width, height } });
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.addInitScript(() => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", "light"); });
const files = [];
const shot = async (name) => { const f = `${out}-${name}.png`; await p.screenshot({ path: f }); files.push(f); };
const seen = () => p.evaluate(() => ({ load: !!document.querySelector(".sky-load"), cls: document.querySelector(".sky-game")?.className, card: document.querySelector(".sky-panel") && getComputedStyle(document.querySelector(".sky-panel")).visibility }));
await p.goto(`http://127.0.0.1:5173/#/`);
await p.waitForSelector(".btn-play", { timeout: 20000 });
await p.waitForTimeout(Number(process.env.WAIT ?? 4500)); // (1000: before the town is here; 9000: long after)
console.log("the town is here:", await p.evaluate(() => window.sky?.isWhole));
await shot("0home");
await p.click(".btn-play");
await p.waitForTimeout(150); await shot("1"); console.log("0.15 s", await seen());
await p.waitForTimeout(600); await shot("2"); console.log("0.8 s", await seen());
await p.waitForTimeout(2500); await shot("3"); console.log("3.3 s", await seen());
if (process.env.SHORT) await b.close();
const play = p.locator(".sky-intro .btn-play");
if (!process.env.SHORT && (await play.count())) {
  await play.click();
  await p.click(".sky-turn .btn-play", { timeout: 6000 });
  await p.waitForSelector(".sky-game.step-play", { timeout: 6000 });
  await p.waitForTimeout(1200); await shot("4question");
  await p.reload();
  await p.waitForTimeout(700); await shot("5"); console.log("refresh 0.7 s", await seen());
  await p.waitForTimeout(3500); await shot("6"); console.log("refresh 4.2 s", await seen());
}
if (!process.env.SHORT) await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, "8", "300", ...files], { stdio: "inherit" });
