// A strip of pictures of somebody walking. node walk.mjs <out.png dir> [steps]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 420, height: 560 } });
await p.goto(`http://127.0.0.1:5173/#/studio?still&look=new&hour=14&view=people&x=-14&dist=9&az=20`);
await p.waitForFunction(() => window.studioReady, null, { timeout: 60000 });
await p.addStyleTag({ content: ".studio-bar,.studio-name{display:none!important}" });
await p.waitForTimeout(500);
for (let i = 0; i < 12; i++) {
  await p.evaluate((i) => { const { a, eye, kick } = window.studio; const s = i === 0 ? 5 * 60 : 5; for (let k = 0; k < s; k++) a.tick((window.T = (window.T ?? 0) + 1 / 60), 1 / 60); eye.current.at.x = -14 + a.walked; a.look(eye.current); a.draw(); }, i);
  await p.screenshot({ path: `${out}/${String(i).padStart(2, "0")}.png` });
}
await b.close();
