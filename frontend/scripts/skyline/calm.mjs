// Phase 32: how calm a flight is. Plays each result in the lab at even steps and measures the camera and the plane:
// top speeds, the quickest turn (degrees a second) and the biggest jolt. With a folder, saves a strip of pictures too.
//   node scripts/skyline/calm.mjs "level=3" [tiers=0,1,2,3] [out folder] [WxH] [from level] [every ms]   (HZ=120 or HZ=8: another screen, or a slow device)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [q = "level=3", tiers = "0,1,2,3", out = "", size = "960x600", to = "", every = "600"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
if (out) mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const tier of tiers.split(",").map(Number)) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(async ([tier, to, every, pics, hz]) => {
    const e = window.world, rows = [], shots = [];
    cancelAnimationFrame(e.raf);
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = () => 0; // the loop goes only when asked
    let now = performance.now(), over = false, t = 0;
    e.lastTick = now;
    e.result(1 + tier, tier, to === "" ? undefined : Number(to)).then(() => (over = true));
    const step = 1000 / hz;
    let next = 0;
    while (!over && t < 20000) {
      now += step; t += step;
      e.usual = Math.max(8, Math.min(140, 1000 / hz));
      e.frame(now);
      const c = e.camera, pl = e.plane?.root;
      rows.push([c.position.toArray(), c.quaternion.toArray(), pl?.position.toArray() ?? [0, 0, 0], pl?.quaternion.toArray() ?? [0, 0, 0, 1]]);
      if (pics && t >= next) { shots.push(e.canvas.toDataURL("image/jpeg", 0.8)); next += every; }
      await new Promise((k) => setTimeout(k, 0));
    }
    window.requestAnimationFrame = raf;
    return { rows, shots, ms: t, jump: e.swapped };
  }, [tier, to, Number(every), !!out, Number(process.env.HZ ?? 60)]);
  const ang = (a, b) => { const d = Math.abs(a.reduce((s, x, i) => s + x * b[i], 0)); return (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI * 60; };
  const len = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])) * 60;
  const line = (k, j) => {
    const v = [], w = [];
    for (let i = 1; i < r.rows.length; i++) { v.push(len(r.rows[i][k], r.rows[i - 1][k])); w.push(ang(r.rows[i][j], r.rows[i - 1][j])); }
    const cut = v.map((x) => x > 1500); // the unseen change above the clouds
    const most = (a) => { let m = 0, at = 0; a.forEach((x, i) => { if (!cut[i] && x > m) { m = x; at = i; } }); return `${m.toFixed(0)} at ${(at / 60).toFixed(1)}s`; };
    const acc = v.map((x, i) => (i && !cut[i] && !cut[i - 1] ? Math.abs(x - v[i - 1]) * 60 : 0));
    const wa = w.map((x, i) => (i ? Math.abs(x - w[i - 1]) * 60 : 0));
    return `speed ${most(v)}  speeding up ${most(acc)}  turning ${most(w)} deg/s  jolt ${most(wa)}`;
  };
  console.log(`tier ${tier}  ${(r.ms / 1000).toFixed(2)} s\n  camera ${line(0, 1)}\n  plane  ${line(2, 3)}`);
  if (out) { const { writeFileSync } = await import("node:fs"); r.shots.forEach((s, i) => writeFileSync(`${out}/t${tier}-${String(i).padStart(2, "0")}.jpg`, Buffer.from(s.split(",")[1], "base64"))); }
  await p.close();
}
await b.close();
