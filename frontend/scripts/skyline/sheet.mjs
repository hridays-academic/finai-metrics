// sheet.mjs <out.jpg> <title> <cell width> "<label>|<before>|<after>"...   before and after side by side, with labels
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const [out, title, w, ...rows] = process.argv.slice(2);
const src = (f) => `data:image/${f.endsWith("png") ? "png" : "jpeg"};base64,${readFileSync(f).toString("base64")}`;
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const p = await b.newPage({ viewport: { width: 2 * +w + 36, height: 400 } });
await p.setContent(`<style>body{margin:12px;background:#15181d;color:#fff;font:600 20px system-ui}h1{font-size:26px;margin:4px 0 12px}.r{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}img{width:100%;display:block}p{margin:0 0 6px}</style><h1>${title}</h1>${rows.map((r) => { const [l, a, c] = r.split("|"); return `<div class=r><div><p>${l}: before</p><img src="${src(a)}"></div><div><p>${l}: after</p><img src="${src(c)}"></div></div>`; }).join("")}`);
await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
await p.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 84 });
await b.close();
