// Phase 43: the town growing, stopped at chosen moments (wave.ts's clock, -1 to 2.5).
//   node scripts/skyline/wave.mjs out.png "<query>|<level to>|<t,t,t>" ...      (SIZE=1000x640)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const [out, ...jobs] = process.argv.slice(2);
const [width, height] = (process.env.SIZE ?? "1000x640").split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width, height } });
p.on("pageerror", (e) => console.log("ERR", e.message));
const files = [];
for (const job of jobs) {
  const [q, to, ts] = job.split("|");
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?named&${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 25000 });
  await p.evaluate(async (to) => {
    const w = window.world;
    const type = [0, 1, 3, 5, 8, 11, 14, 18, 22].filter((l) => l <= to).length - 1;
    await w.heroes.load(type);
    const grow = w.growTown.bind(w);
    w.stopAt = -1;
    // (No flight: straight to the finished building, then the wave as far as asked.)
    w.growTown = () => { const g = w.town; if (g) for (let n = 0; n < 400 && g.t < w.stopAt - 1e-6 && w.town; n++) grow(1 / 60); };
    void w.result(2, 2, to);
    w.skip();
  }, Number(to));
  for (const t of ts.split(",")) {
    const wait = Number(process.env.WAIT ?? 450);
    await p.evaluate((t) => { window.world.stopAt = t; }, Number(t));
    await p.waitForTimeout(wait);
    const f = `${out}.${files.length}.png`;
    await p.screenshot({ path: f });
    files.push(f);
  }
}
await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, process.env.COLS ?? "4", process.env.W ?? "640", ...files]);
for (const f of files) execFileSync("rm", [f]);
