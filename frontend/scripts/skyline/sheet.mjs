// Phase 25: the stall versions side by side, each scaled to 200 px wide (the "name it in one second" check).
// node scripts/skyline/sheet.mjs <dir> <out.png>
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const [dir, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const p = await b.newPage({ viewport: { width: 700, height: 400 } });
const imgs = {};
for (const mode of ["day", "night"]) for (const v of [1, 2, 3]) imgs[`${mode}-${v}`] = "data:image/png;base64," + readFileSync(`${dir}/intro-1440-${mode}-v${v}.png`).toString("base64");
const data = await p.evaluate(async (imgs) => {
  const c = document.createElement("canvas");
  c.width = 3 * 210 + 10;
  c.height = 2 * 160 + 40;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#222";
  g.font = "14px sans-serif";
  let col = 0;
  for (const v of [1, 2, 3]) g.fillText(`Version ${v}`, 10 + col++ * 210, 18);
  let row = 0;
  for (const mode of ["day", "night"]) {
    let i = 0;
    for (const v of [1, 2, 3]) {
      const im = new Image();
      im.src = imgs[`${mode}-${v}`];
      await im.decode();
      // The building's area on the 1440 x 900 screen (2x shots).
      g.imageSmoothingQuality = "high";
      g.drawImage(im, 120, 420, 1500, 1110, 10 + i * 210, 28 + row * 165, 200, 148);
      i++;
    }
    row++;
  }
  return c.toDataURL("image/png");
}, imgs);
writeFileSync(out, Buffer.from(data.split(",")[1], "base64"));
await b.close();
