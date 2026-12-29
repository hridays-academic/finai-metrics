// Phase 43: Home's sky, at any size, place and hour: pictures as the block turns, and what it cost to load.
//   node scripts/skyline/home.mjs <out.png> <WxH> <day|night> [place id] [seconds,seconds,...]      (needs vite and the API)
// FLY=1: pictures of the plane's trip instead, one a second. PLAY=1: then Play is pressed, and five pictures of that.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const [out, size = "1440x900", when = "day", place = "", list = "5,20,45"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR ?? 1), reducedMotion: process.env.STILL ? "reduce" : "no-preference" });
p.setDefaultTimeout(15000);
let bad = false;
p.on("pageerror", (e) => (console.log("ERR", e.message), (bad = true)));
p.on("console", (m) => m.type() === "error" && !/404|Failed to load/.test(m.text()) && console.log("ERR", m.text().slice(0, 300)));
await p.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, when === "night" ? "dark" : "light");
if (place) await p.route(/\/api\/skyline\/(today|day)/, async (r) => { const res = await r.fetch(); const j = await res.json(); const d = j.day ?? j; if (d.place) d.place = { ...d.place, id: place }; await r.fulfill({ response: res, json: j }); });
await p.goto("http://127.0.0.1:5173/#/");
await p.waitForFunction(() => window.sky?.canvas?.dataset.drawn);
const files = [];
const shot = async (n) => { const f = `${out}-${n}.png`; await p.screenshot({ path: f }); files.push(f); };
if (process.env.FLY) {
  await p.waitForFunction(() => window.sky.circuit?.flying);
  for (let i = 0; i < 24 && !bad; i++) { await p.waitForTimeout(860); await shot(`f${i}`); }
} else {
  // (Time goes by at once: the clock and the block's turn are moved on, then it runs for a moment.)
  let at = 0;
  for (const s of list.split(",").map(Number)) {
    if (bad) break;
    if (at === 0) await p.waitForTimeout(Math.min(s, 6) * 1000);
    else await p.evaluate((d) => { window.sky.clock += d; window.sky.yaw += d * 0.075; for (const q of window.sky.isles?.puffs ?? []) q.u += q.speed * d; }, s - at), await p.waitForTimeout(400);
    at = s;
    await shot(`s${s}`);
  }
}
if (process.env.PLAY) { await p.click(".btn-play"); for (let i = 0; i < 6; i++) { await p.waitForTimeout(140); await shot(`p${i}`); } }
await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, String(process.env.COLS ?? (width > height ? 2 : 4)), String(process.env.TW ?? (width > height ? 960 : 420)), ...files], { stdio: "inherit" });
