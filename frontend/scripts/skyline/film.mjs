// Phase 27: film one result in the lab page and cut it into a strip of stills.
//   node scripts/skyline/film.mjs <out> "<name>|<query>|<js>|<seconds>|<WxH>" ...   (EVERY=0.4 seconds between stills, FROM=5 seconds left out at the start)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
const [out, ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const every = Number(process.env.EVERY ?? 0.4);
const from = Number(process.env.FROM ?? 0);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const job of jobs) {
  const [name, query, js, secs = "6", size = "1440x900"] = job.split("|");
  const [width, height] = size.split("x").map(Number);
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width, height } } });
  const p = await ctx.newPage();
  const t0 = Date.now();
  p.on("pageerror", (e) => {
    console.log(name, "ERR", e.message);
    process.exit(1);
  });
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().includes("404") && console.log(name, m.text().slice(0, 500)));
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?${query}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 25000 });
  await p.waitForTimeout(1500);
  const at = (Date.now() - t0) / 1000;
  const took = await p.evaluate(`(async()=>{const t=performance.now();const r=[];let l=t;let go=1;(function f(n){r.push(n-l);l=n;go&&requestAnimationFrame(f)})(t);await (${js});go=0;const s=r.slice(2).sort((a,b)=>a-b);return {ms:Math.round(performance.now()-t),fps:Math.round(1000/(s.reduce((a,b)=>a+b,0)/s.length)),worst:Math.round(s[Math.floor(s.length*.98)])}})()`);
  console.log(name, JSON.stringify(took));
  await p.waitForTimeout(500);
  const v = p.video();
  await ctx.close();
  const file = await v.path();
  const dir = `${out}/${name}-frames`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir);
  execFileSync("ffmpeg", ["-loglevel", "error", "-ss", String(at + from), "-t", secs, "-i", file, "-vf", `fps=${1 / every}`, `${dir}/%02d.png`]);
  rmSync(file);
  const f = readdirSync(dir).sort().map((x) => `${dir}/${x}`);
  execFileSync("node", ["scripts/skyline/tile.mjs", `${out}/${name}.png`, width > height ? "4" : "8", width > height ? "640" : "260", ...f], { stdio: "inherit" });
}
await b.close();
