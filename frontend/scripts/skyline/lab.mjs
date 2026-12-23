// Phase 27: shots of the lab page. node scripts/skyline/lab.mjs <out> "<name>|<query>|<WxH@dpr>|<js after load>" ...
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const soft = process.env.GL === "soft";
const args = soft ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
for (const job of jobs) {
  const [name, query, size = "1440x900@2", js] = job.split("|");
  const [wh, dpr = "2"] = size.split("@");
  const [width, height] = wh.split("x").map(Number);
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: Number(dpr) });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && errs.push(m.text().slice(0, 1200)));
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?${query}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch(() => errs.push("not ready"));
  await p.waitForTimeout(700);
  if (js) console.log(name, JSON.stringify(await p.evaluate(js)));
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, errs.length ? errs.slice(0, 3).join("\n") : "ok");
  await p.close();
}
await b.close();
