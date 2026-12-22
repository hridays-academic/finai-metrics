// Phase 25: the two looks side by side. node scripts/skyline/styles.mjs <base> <out> [modes=light]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, modes = "light"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const style of (process.env.STYLES || "sign,cream").split(",")) {
  for (const mode of modes.split(",")) {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
      await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
      const p = await ctx.newPage();
      const errs = [];
      p.on("pageerror", (e) => errs.push(e.message));
      const tag = `${style}-${w}-${mode === "dark" ? "night" : "day"}`;
      await p.goto(`${base}/?style=${style}#/`);
      await p.waitForTimeout(3000);
      await p.screenshot({ path: `${out}/home-${tag}.png` });
      await p.goto(`${base}/?style=${style}#/skyline?day=1`);
      await p.waitForTimeout(3500);
      await p.locator(".sky-intro .btn-play").click();
      await p.waitForTimeout(900);
      await p.locator(".sky-turn .btn-play").click();
      await p.waitForTimeout(900);
      await p.screenshot({ path: `${out}/question-${tag}.png` });
      await p.locator(".sky-answer").fill("dhobi");
      await p.locator(".sky-send").click();
      await p.waitForTimeout(3200);
      await p.screenshot({ path: `${out}/result-${tag}.png` });
      console.log(tag, errs.length ? errs.join(" | ") : "no errors");
      await ctx.close();
    }
  }
}
await b.close();
