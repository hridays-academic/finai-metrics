// Phase 27: pictures of the 3D world, made from the world itself (the lab
// page; no image generation): what shows before the live 3D has loaded, and
// for anyone without it. Local dev server only.
//   node scripts/skyline/world-stills.mjs [base] [types, e.g. 0,8 or all] [trade: factory, shop, tech, or own (the sign says what the building is)] [place: harbour, snow, ...]
// Writes public/skyline/world/[shop-|tech-|own-|<place>-]b{0..8}-{day,night}-{wide,tall}.webp
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const [base = "http://127.0.0.1:5173", only = "all", trade = "factory", place] = process.argv.slice(2);
const pre = place ? `${place}-` : trade === "factory" ? "" : `${trade}-`;
const out = fileURLToPath(new URL("../../public/skyline/world/", import.meta.url));
mkdirSync(out, { recursive: true });
const LOW = [0, 1, 3, 5, 8, 11, 14, 18, 25];
const types = only !== "all" ? only.split(",").map(Number) : LOW.map((_, i) => i);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const tool = await b.newPage();
// Each size keeps its own browser cache, so the models are fetched once; the two sizes are drawn side by side.
await Promise.all([["wide", 1440, 900, 1.25, "0.1,0.1,0.8,0.84"], ["tall", 390, 844, 2, "0,0.09,1,0.46"]].map(async ([size, width, height, dpr, box]) => {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  for (const t of types)
    for (const mode of ["light", "dark"]) {
      const p = await ctx.newPage();
      await p.goto(`${base}/scripts/skyline/lab.html?level=${LOW[t]}&mode=${mode}&trade=${trade === "own" || place ? "factory&named" : trade}${place ? `&place=${place}` : ""}&q=high&box=${box}${t === 8 ? "&feats=1,0,1,1,2" : ""}`);
      await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
      await p.waitForTimeout(3600); // (the close sizes follow the first picture)
      const png = (await p.screenshot()).toString("base64");
      const webp = await tool.evaluate(async (src) => {
        const i = new Image();
        i.src = `data:image/png;base64,${src}`;
        await i.decode();
        const c = document.createElement("canvas");
        c.width = i.width;
        c.height = i.height;
        c.getContext("2d").drawImage(i, 0, 0);
        return c.toDataURL("image/webp", 0.76).split(",")[1];
      }, png);
      writeFileSync(`${out}/${pre}b${t}-${mode === "dark" ? "night" : "day"}-${size}.webp`, Buffer.from(webp, "base64"));
      await p.close();
    }
}));
await b.close();
console.log("stills written to", out);
