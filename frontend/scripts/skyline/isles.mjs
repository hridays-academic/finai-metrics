// Phase 43: each of Home's small islands, close up.   node scripts/skyline/isles.mjs <out.png> [day|night] [place id to leave out]
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const [out, when = "day", place = "bay"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
p.setDefaultTimeout(15000);
await p.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, when === "night" ? "dark" : "light");
await p.route(/\/api\/skyline\/(today|day)/, async (r) => { const res = await r.fetch(); const j = await res.json(); const d = j.day ?? j; if (d.place) d.place = { ...d.place, id: place }; await r.fulfill({ response: res, json: j }); });
await p.goto("http://127.0.0.1:5173/#/");
await p.waitForFunction(() => window.sky?.isles?.here && window.sky.isles.ones.every((o) => o.came >= 1));
await p.addStyleTag({ content: ".sky-home-copy,.app-header{visibility:hidden}" });
const files = [];
for (const i of [0, 1, 2, 3, 4, 5]) {
  const there = await p.evaluate((i) => {
    const s = window.sky, I = s.isles;
    s.isles.ones.forEach((o, k) => { o.spot = { ...o.spot, was: o.spot.was ?? o.spot, wide: k === i ? [0.35, 0.62, 0.36] : [5, 5, 3] }; });
    s.stage.visible = s.tiny.root.visible = false; if (s.plane) s.plane.root.visible = false;
    for (const q of I.puffs) q.root.scale.setScalar(0.001);
    return !!I.ones[i];
  }, i);
  if (!there) continue;
  await p.waitForTimeout(500);
  files.push(`${out}-${i}.png`);
  await p.screenshot({ path: files.at(-1), clip: { x: 300, y: 60, width: 900, height: 740 } });
}
await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, "3", "640", ...files], { stdio: "inherit" });
