// Phase 30: one flight as a strip of pictures, taken on a clock of our own, so
// every picture is exact however slow the machine is. Local dev server only.
// node scripts/skyline/flight.mjs <out dir> <tier 0..4> <level> [mode=light|dark] [WxH] [every ms] [seat] [q]  (PLACE=harbour for another place)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, tier, level, mode = "light", size = "1280x800", every = "250", seat = "behind", q = "1"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
p.on("console", (m) => m.type() === "error" && !/Failed to load/.test(m.text()) && console.log("ERR", m.text().slice(0, 900)));
await p.addInitScript(() => {
  const real = performance.now.bind(performance);
  const raf = window.requestAnimationFrame.bind(window);
  let now = null;
  let queue = [];
  let id = 1e6;
  performance.now = () => now ?? real();
  window.requestAnimationFrame = (f) => (now === null ? raf((t) => (now === null ? f(t) : queue.push([id++, f]))) : (queue.push([id, f]), id++));
  window.hold = () => (now = real());
  window.step = (ms) => { now += ms; const run = queue; queue = []; for (const [, f] of run) f(now); };
});
const box = width < height ? "0,0.06,1,0.5" : "0.02,0.12,0.6,0.8";
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?level=${level}&q=high&feats=&tiers=&box=${box}&mode=${mode}${process.env.PLACE ? `&place=${process.env.PLACE}` : ""}`);
await p.waitForFunction("window.ready && window.world.plane", null, { timeout: 15000 });
await p.waitForTimeout(Number(process.env.WAIT ?? 4000));
await p.evaluate(async (s) => (await import("/src/lib/rise.ts")).setSeat(s), seat);
await p.evaluate(() => window.hold());
await p.evaluate(() => { for (let i = 0; i < 3; i++) window.step(16); });
const { all } = await p.evaluate(async ([t, q, l]) => {
  const { flightLength } = await import("/src/lib/rise.ts");
  const up = [5, 3, 2, 1, 0][t];
  window.done = false;
  window.world.result(q, t, Math.min(25, l + up), () => (window.word = true)).then(() => (window.done = true));
  return { all: flightLength(t) * 1000 };
}, [Number(tier), Number(q), Number(level)]);
let n = 0;
const fine = 1000 / 60;
const [from, to] = [Number(process.env.FROM ?? 0), Number(process.env.TO ?? 1e9)]; // only between these two moments (ms)
const last = Math.min(all + 250, to);
for (let t = 0; t <= last; ) {
  if (t >= from && t <= to) await p.screenshot({ path: `${out}/f${String(n++).padStart(3, "0")}.png` });
  const k = Math.round(Number(every) / fine);
  await p.evaluate(([k, f]) => { for (let i = 0; i < k; i++) window.step(f); }, [k, fine]);
  t += k * fine;
}
console.log(`${n} pictures, ${all} ms, done ${await p.evaluate(() => window.done)}`);
await b.close();
