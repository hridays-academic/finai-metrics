// The game's world on its own, one picture for each query, several at a time in one browser.
//   node scripts/skyline/lab-shot.mjs <out folder> "<name>|<lab query>|1440x900@1" ...
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, ...shots] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const s of shots) {
  const [name, q, size = "1440x900@1", js] = s.split("|"); // js: something to change before the picture
  const [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/);
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +d });
  const log = [];
  p.on("console", (m) => /error|warn/.test(m.type()) && log.push(m.text().slice(0, 400)));
  p.on("pageerror", (e) => log.push(String(e.stack ?? e).slice(0, 600)));
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?${q.includes("q=") ? "" : "q=high&"}${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 40000 }).catch(() => log.push("not ready"));
  await p.waitForTimeout(+(process.env.WAIT ?? 900));
  if (js) await p.evaluate(js).then(() => p.waitForTimeout(400)).catch((e) => log.push(String(e)));
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(await p.evaluate(() => (window.world ?? window.engine)?.stats?.() ?? null)), [...new Set(log)].slice(0, 5).join("\n"));
  await p.close();
}
await b.close();
