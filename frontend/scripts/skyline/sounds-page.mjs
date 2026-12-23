// Phase 30: #/sounds with the audio it really plays. Records what each result
// sends to the speakers and says when each part starts, next to the flight's
// own times. Local dev server only.
// node scripts/skyline/sounds-page.mjs <out dir> [WxH] [set] [points,...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, size = "1440x900", sets = "clicks,desk,real", points = "0,25,50,85,100"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu", "--autoplay-policy=no-user-gesture-required"] });
const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.addInitScript(() => {
  // Every sound the page starts, with when and how long.
  window.heard = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (t = 0) {
    window.heard.push({ at: performance.now() + Math.max(0, t - this.context.currentTime) * 1000, ms: Math.round(this.buffer.duration * 1000), buffer: this.buffer });
    return start.apply(this, arguments);
  };
});
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/#/sounds`);
await p.waitForSelector(".world-back.is-3d", { timeout: 40000 });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/page-${size}.png` });
console.log("overflow", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
const names = { clicks: "Soft clicks", desk: "Wood and paper", real: "Real bricks and coins" };
for (const s of sets.split(","))
  for (const n of points.split(",")) {
    await p.evaluate(() => { window.heard = []; window.wordAt = 0; const o = new MutationObserver(() => { if (document.querySelector(".sky-rise") && !window.wordAt) window.wordAt = performance.now(); }); o.observe(document.body, { childList: true, subtree: true }); });
    await p.click(`button[aria-label^="${n}, "][aria-label$="${names[s]}"]`);
    await p.waitForFunction(() => window.heard.length > 0, null, { timeout: 5000 });
    if (s === sets.split(",")[0]) { await p.waitForTimeout(n === "100" ? 2450 : 900); await p.screenshot({ path: `${out}/${s}-${n}-${size}.png` }); }
    await p.waitForFunction(() => !document.querySelector(".is-playing"), null, { timeout: 12000 });
    const r = await p.evaluate(() => { const h = window.heard; const t0 = h[0].at; return { list: h.map((x) => `${Math.round(x.at - t0)}(${x.ms})`).join(" "), word: Math.round(window.wordAt - t0) }; });
    console.log(s, n, "| word", r.word, "| starts", r.list);
  }
await b.close();
