// st.mjs <out> "<name>|<query>|<WxH@dpr>" ...
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => !/500 \(Internal|GPU stall/.test(m.text()) && ["error", "warning"].includes(m.type()) && errs.push(m.text().slice(0, 700)));
for (const job of jobs) {
  const [name, query, size = "1200x900@1.5"] = job.split("|");
  const [wh, dpr = "1.5"] = size.split("@");
  const [width, height] = wh.split("x").map(Number);
  await p.setViewportSize({ width, height });
  await p.goto("about:blank");
  await p.addInitScript(`Object.defineProperty(window,'devicePixelRatio',{get:()=>${dpr}})`);
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/#/studio?still&${query}`);
  await p.waitForFunction(() => window.studioReady, null, { timeout: 40000 }).catch(() => errs.push("not ready"));
  await p.addStyleTag({ content: ".studio-bar{display:none!important}" });
  await p.waitForTimeout(Number(process.env.WAIT ?? 900));
  // (The sky's light is read back a moment after the first picture; ask for the finished one.)
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { window.studio.a.stale = 1; window.studio.kick(); }); await p.waitForTimeout(250); }
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, errs.length ? errs.slice(0, 2).join("\n") : "ok");
  errs.length = 0;
}
await b.close();
