// Phase 25: stills of the one 3D world, made from the world itself (no image generation).
// node scripts/skyline/world-stills.mjs <base>   (writes public/skyline/world/)
//   garden-{day,night}-{wide,tall}.png  the garden alone, behind other pages and the no-3D fallback
//   home-{day,night}-{wide,tall}.png    the garden with the stall, Home's opening scene
//   {stall,shop}-{day,night}.png        the stage box, for the game without 3D
// GL=metal uses the Mac's GPU.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const [base] = process.argv.slice(2);
const out = fileURLToPath(new URL("../../public/skyline/world/", import.meta.url));
mkdirSync(out, { recursive: true });
const args = process.env.GL === "metal" ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const shots = [
  ["wide", 1440, 900],
  ["tall", 390, 844],
];
for (const mode of ["light", "dark"]) {
  const tag = mode === "dark" ? "night" : "day";
  for (const [size, w, h] of shots) {
    for (const [name, extra] of [["garden", "&bare=1"], ["home", ""]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); localStorage.setItem("stackly-motion", "reduced"); }, mode);
      const p = await ctx.newPage();
      await p.goto(`${base}/#/skyline?day=1${extra}`);
      await p.waitForTimeout(3500);
      await p.addStyleTag({ content: ".app-shell-content,.skip-link{visibility:hidden!important}" });
      await p.waitForTimeout(400);
      await p.screenshot({ path: `${out}/${name}-${tag}-${size}.png` });
      await ctx.close();
    }
  }
  for (const [name, stage] of [["stall", 0], ["shop", 1]]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); localStorage.setItem("stackly-motion", "reduced"); }, mode);
    const p = await ctx.newPage();
    await p.goto(`${base}/#/skyline?day=1&stage=${stage}`);
    await p.waitForTimeout(3500);
    const box = await p.evaluate(() => {
      const r = document.querySelector(".sky-scene")?.getBoundingClientRect();
      return r ? { x: r.left, y: Math.max(0, r.top), width: r.width, height: Math.min(r.height, 900 - Math.max(0, r.top)) } : null;
    });
    if (!box || box.width < 10) throw new Error(`no stage for ${name}: ${JSON.stringify(box)}`);
    await p.addStyleTag({ content: ".app-shell-content,.skip-link{visibility:hidden!important}" });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/${name}-${tag}.png`, clip: box });
    await ctx.close();
  }
}
await b.close();
console.log("stills written to", out);
