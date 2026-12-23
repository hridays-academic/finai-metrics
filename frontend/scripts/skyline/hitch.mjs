// Phase 30: what the page was doing during its longest pauses in a flight. Dev server only (readable names).
// node scripts/skyline/hitch.mjs [tier=100] [first|tools|play]
import { chromium } from "playwright";
const [tier = "100", how = "first"] = process.argv.slice(2);
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM });
const c = await b.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
await c.addInitScript(() => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", "dark"); });
const p = await c.newPage(); p.on("console", (m) => m.text().startsWith("SHADE") && console.log(m.text().slice(0, 400))); const cdp = await c.newCDPSession(p);
await p.goto((process.env.BASE ?? "http://127.0.0.1:5173") + "/#/skyline?day=1"); await p.waitForSelector(".sky-intro .btn-play"); await p.waitForTimeout(how === "play" ? 1500 : 6000);
if (how === "play") { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); await p.waitForTimeout(400); }
await p.click(".sky-intro .btn-play"); await p.waitForSelector(".sky-turn .btn-play"); await p.waitForTimeout(900);
await p.click(".sky-turn .btn-play"); await p.waitForSelector(".sky-answer"); await p.type(".sky-answer", "dhobi", { delay: 90 });
if (how !== "play") { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); }
if (how !== "play") {
const go = async () => { await cdp.send("Profiler.start"); };
if (how === "first") { await go(); await p.waitForTimeout(700); await p.keyboard.press("Enter"); }
else { await p.keyboard.press("Enter"); await p.waitForTimeout(7000); await p.evaluate(() => document.querySelector(".sky-tools-toggle").click()); await go(); await p.evaluate((t) => [...document.querySelectorAll(".sky-tools-panel .chip")].filter((x) => x.textContent === t).at(-1).click(), tier); }
await p.waitForTimeout(6000);
}
const { profile } = await cdp.send("Profiler.stop"); await b.close();
const node = new Map(profile.nodes.map((n) => [n.id, n])); for (const n of profile.nodes) for (const k of n.children ?? []) node.get(k).up = n;
let t = 0; const S = profile.samples.map((id, i) => ({ id, t: (t += profile.timeDeltas[i]) / 1000, d: profile.timeDeltas[i] / 1000 }));
const name = (n) => `${n.callFrame.functionName || "?"}`;
const idle = (id) => /idle|program|garbage/.test(name(node.get(id)));
// Runs of work without a rest of 2 ms.
const runs = []; let run = null;
for (const s of S) { if (name(node.get(s.id)) === "(idle)") { run = null; continue; } if (!run) runs.push((run = [])); run.push(s); }
for (const r of runs.map((r) => ({ r, ms: r.reduce((x, s) => x + s.d, 0) })).sort((x, y) => y.ms - x.ms).slice(0, 5).sort((x, y) => x.r[0].t - y.r[0].t)) {
  console.log(`\nat ${Math.round(r.r[0].t)} ms, busy ${Math.round(r.ms)} ms`);
  const by = new Map();
  for (const s of r.r) { const seen = new Set(); for (let n = node.get(s.id); n; n = n.up) { const k = name(n); if (!seen.has(k)) { seen.add(k); by.set(k, (by.get(k) ?? 0) + s.d); } } }
  console.log([...by].sort((x, y) => y[1] - x[1]).filter(([k, v]) => v > 3 && !/root/.test(k)).slice(0, 22).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", "));
}
