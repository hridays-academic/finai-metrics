// Where a frame's time goes on the slow-laptop stand-in (no graphics card, CPU slowed 2x), on Low.
//   node scripts/skyline/slow.mjs [levels=0,14,25] [mode=light] [size=1440x900]   PROFILE=1 for the functions
import { chromium } from "playwright";
const [levels = "0,14,25", mode = "light", size = "1440x900"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const level of levels.split(",")) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 3 : 2 });
  await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 2 });
  p.on("pageerror", (e) => console.log(String(e).slice(0, 300)));
  const t0 = Date.now();
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?level=${level}&q=low&mode=${mode}&feats=${process.env.FEATS ?? ""}&tiers=${process.env.TIERS ?? ""}&box=${width < 700 ? "0,0.08,1,0.42" : "0.03,0.1,0.62,0.84"}${process.env.Q ?? ""}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 120000 }).catch(() => console.log("not ready"));
  const ready = Date.now() - t0;
  const r = await p.evaluate(async () => {
    const w = window.world;
    const out = { secs: [] };
    let n = 0, js = 0;
    const d = w.draw.bind(w);
    w.draw = () => { const s = performance.now(); d(); js += performance.now() - s; n++; };
    for (let i = 0; i < 12; i++) { n = 0; js = 0; const s = performance.now(); await new Promise((ok) => setTimeout(ok, 1500)); const e = performance.now(); out.secs.push(`${((n * 1000) / (e - s)).toFixed(1)}/${n ? (js / n).toFixed(0) : "-"}ms`); }
    return { ...out, ...w.stats() };
  });
  console.log(level, mode, "ready", ready, JSON.stringify(r));
  await p.close();
}
await b.close();
