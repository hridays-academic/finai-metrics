// stills of the light band: node band.mjs out.png "<query>|<tier>|<k,k>" ...
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const [out, ...jobs] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } });
p.on("pageerror", (e) => console.log("ERR", e.message));
const files = [];
for (const job of jobs) {
  const [q, tier, ks] = job.split("|");
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?named&${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 25000 });
  await p.waitForTimeout(700);
  for (const k of ks.split(",")) {
    await p.evaluate(([t, k]) => { const w = window.world; const C = [0xffd23f, 0xb79bff, 0x6fc3ff, 0xff8f7a]; if (!w.lit2) { w.lit2 = 1; w.inEffect++; w.rebuild.light(w.built, C[t], t); } w.rebuild.rise(k); }, [Number(tier), Number(k)]);
    await p.waitForTimeout(350);
    const f = `${out}.${files.length}.png`;
    await p.screenshot({ path: f });
    files.push(f);
  }
}
await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, "4", "480", ...files]);
