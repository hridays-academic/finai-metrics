// Phase 43: the loading screen, filmed on the real page with the world held back: four pictures of the wait, then the ending.
//   node scripts/skyline/loading.mjs <out.png> [WxH] [light|dark] [slow=8] [still]      (needs vite and the API up)
// slow: seconds over which the models are let through. Prints when the first picture of the site was there.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
const [out, size = "390x844", mode = "light", slow = "7", still] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const cpu = Number(process.env.CPU ?? 1);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const dir = `${out}-frames`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const ctx = await b.newContext({ viewport: { width, height }, colorScheme: mode, reducedMotion: still ? "reduce" : "no-preference" });
const p = await ctx.newPage();
await p.addInitScript((m) => {
  localStorage.setItem("stackly_guide_seen", "1");
  localStorage.setItem("stackly-mode", m);
  const seen = () => {
    if (document.querySelector(".sky-load-what") && !window.__words) window.__words = Math.round(performance.now());
    if (document.querySelector(".sky-load.is-drawn") && !window.__site) window.__site = Math.round(performance.now());
    if (document.querySelector(".sky-load.is-open") && !window.__open) window.__open = Math.round(performance.now());
    if (document.querySelector(".sky-intro .btn-play") && getComputedStyle(document.querySelector(".sky-panel")).visibility === "visible" && !window.__play) window.__play = Math.round(performance.now());
    requestAnimationFrame(seen);
  };
  requestAnimationFrame(seen);
}, mode);
const t0 = Date.now();
let n = 0;
await p.route(/\.(glb|json)$/, async (r) => {
  if (!/models/.test(r.request().url())) return r.continue();
  const at = (++n / 46) * Number(slow) * 1000;
  setTimeout(() => r.continue().catch(() => {}), Math.max(0, at - (Date.now() - t0)));
});
if (cpu > 1) await (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: cpu });
p.on("pageerror", (e) => console.log("ERR", e.message));
p.on("console", (m) => m.type() === "error" && !/404|Failed to load/.test(m.text()) && console.log("ERR", m.text().slice(0, 300)));
// Every picture the browser really showed, with its time.
const cdp = await ctx.newCDPSession(p);
const shots = [];
cdp.on("Page.screencastFrame", (e) => {
  shots.push({ t: e.metadata.timestamp, data: e.data });
  void cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: Math.min(width, 900), maxHeight: 900, everyNthFrame: 1 });
await p.goto(`http://127.0.0.1:5173/${process.env.Q ?? ""}#/skyline?day=${process.env.DAY ?? 1}`, { waitUntil: "commit" });
await p.waitForFunction(() => window.__open, null, { timeout: 45000 });
await p.waitForTimeout(2200);
console.log(JSON.stringify(await p.evaluate(() => ({ words: window.__words, site: window.__site, open: window.__open, play: window.__play }))));
const open = await p.evaluate(() => (performance.timeOrigin + window.__open) / 1000);
await cdp.send("Page.stopScreencast");
await b.close();
const [back, long, every] = [process.env.BACK ?? 1.6, process.env.LONG ?? 3.2, process.env.EVERY ?? 0.16].map(Number);
const times = [-5.2, -3.8, -2.6];
for (let t = -back; t < long - back; t += every) times.push(t);
const near = shots.filter((f) => f.t > open - back && f.t < open - back + long).map((f) => f.t);
const gaps = near.slice(1).map((t, i) => Math.round((t - near[i]) * 1000));
console.log("ending:", near.length, "pictures; longest waits:", gaps.map((g, i) => [g, (near[i] - open).toFixed(2)]).sort((x, y) => y[0] - x[0]).slice(0, 6).map(([g, t]) => `${g} ms at ${t} s`).join(", "));
times.forEach((t, i) => {
  const f = shots.filter((x) => x.t <= open + t).pop();
  if (f) writeFileSync(`${dir}/${String(i).padStart(2, "0")}.jpg`, Buffer.from(f.data, "base64"));
});
execFileSync("node", ["scripts/skyline/tile.mjs", out, width > height ? "4" : "8", width > height ? "640" : "300", ...readdirSync(dir).filter((f) => f.endsWith(".jpg")).sort().map((f) => `${dir}/${f}`)], { stdio: "inherit" });
