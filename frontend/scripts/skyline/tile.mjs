// Several pictures on one sheet: node scripts/skyline/tile.mjs <out.png> <columns> <width each> a.png b.png ...
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const [out, cols, w, ...files] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const p = await b.newPage({ viewport: { width: cols * w, height: 400 } });
const img = (f) => `data:image/${f.endsWith("jpg") ? "jpeg" : "png"};base64,${readFileSync(f).toString("base64")}`;
await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);background:#111}img{width:${w}px;display:block}</style>${files.map((f) => `<img src="${img(f)}">`).join("")}`);
await p.waitForTimeout(300);
await p.screenshot({ path: out, fullPage: true });
await b.close();
