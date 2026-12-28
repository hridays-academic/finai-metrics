// What each part of a flight's picture costs (after phase 39): the flight is held at the moments asked for, and the
// picture is timed whole and with one part left out. Hidden browser: for finding what is dear, never for the final word.
// PLACE=snow node scripts/skyline/flight-cost.mjs <tier 0..4> <level> [light|dark] [ms,ms,...] [WxH]
import { chromium } from "playwright";
const [tier, level, mode = "light", times = "2000,3500", size = "1440x900", seat = "behind", q = "1"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })).newPage();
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
await p.waitForFunction("window.ready && window.world.plane", null, { timeout: 40000 });
await p.waitForTimeout(Number(process.env.WAIT ?? 4000));
await p.evaluate(async (s) => (await import("/src/lib/rise.ts")).setSeat(s), seat);
await p.evaluate(() => window.hold());
await p.evaluate(() => { for (let i = 0; i < 3; i++) window.step(16); });
await p.evaluate(async ([t, q, l]) => {
  const up = [5, 3, 2, 1, 0][t];
  window.done = false;
  window.world.result(q, t, Math.min(25, l + up), () => (window.word = true)).then(() => (window.done = true));
}, [Number(tier), Number(q), Number(level)]);
const fine = 1000 / 60;
let t = 0;
for (const at of times.split(",").map(Number)) {
  while (t < at) { await p.evaluate((f) => { for (let i = 0; i < 6; i++) window.step(f); }, fine); t += 6 * fine; }
  const got = await p.evaluate(() => {
    const w = window.world, gl = w.renderer.getContext(), px = new Uint8Array(4), real = () => Date.now();
    const drained = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    const base = () => { const l = []; for (let k = 0; k < 5; k++) { drained(); const a = real(); for (let i = 0; i < 12; i++) { w.step = 0.0001; if (w.resting) w.quiet = false; w.draw(); } drained(); l.push((real() - a) / 12); } return +l.sort((a, b) => a - b)[1].toFixed(1); };
    const all = { "far range": [w.land.range?.root], "range woods": [w.land.range?.root.children[1]], clouds: [w.deck], "sky clouds": w.sky.clouds, sky: [w.sky.root], land: [w.land.root], crowds: Object.values(w.land.crowds).map((c) => c.root), stage: [w.stage], globe: [w.globe] };
    for (const [k, c] of Object.entries(w.land.crowds)) all["  " + k] = [c.root];
    w.land.root.children.forEach((o, i) => { if (!Object.values(w.land.crowds).some((c) => c.root === o) && o !== w.land.range?.root) all["  land " + i + " " + (o.name || o.type)] = [o]; });
    // (By turns, so a warm machine doesn't count against whatever comes last.)
    const one = () => { drained(); const a = real(); for (let i = 0; i < 12; i++) { w.step = 0.0001; if (w.resting) w.quiet = false; w.draw(); } drained(); return (real() - a) / 12; };
    const out = { whole: base() }, sums = {};
    for (let r = 0; r < 3; r++)
      for (const [name, list] of Object.entries(all)) {
        const on = list.filter((o) => o?.visible);
        if (!on.length) continue;
        const whole = one();
        on.forEach((o) => (o.visible = false));
        const less = one();
        on.forEach((o) => (o.visible = true));
        (sums[name] ??= []).push(whole - less);
      }
    for (const [name, l] of Object.entries(sums)) { const m = +l.sort((a, b) => a - b)[1].toFixed(1); if (Math.abs(m) >= 0.3) out[name] = m; }
    out.again = base();
    out.triangles = w.renderer.info.render.triangles;
    return out;
  });
  console.log(`${process.env.PLACE ?? "village"} ${mode} tier ${tier} at ${at}:`, JSON.stringify(got));
}
await b.close();
