// Phase 25: shots of the world and a typed day.
// node scripts/skyline/world.mjs <base> <out> [sizes=390x844,1440x900] [modes=light,dark] [flow=intro,play,result,shop]
// GL=metal uses the Mac's GPU. STALL=1|2|3 picks the stall version. KB=336 opens a keyboard-height panel during play.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, sizes = "390x844,1440x900", modes = "light,dark", flow = "intro,play,result,shop"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const args = process.env.GL === "metal" ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const steps = flow.split(",");
const stall = process.env.STALL ? `&stall=${process.env.STALL}` : "";
for (const sz of sizes.split(",")) {
  const [w, h] = sz.split("x").map(Number);
  for (const mode of modes.split(",")) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 3 : 2 });
    await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    await p.goto(`${base}/#/skyline?day=1${stall}`);
    await p.waitForTimeout(4000);
    const tag = `${w}-${mode === "dark" ? "night" : "day"}${process.env.STALL ? `-v${process.env.STALL}` : ""}`;
    if (steps.includes("intro")) await p.screenshot({ path: `${out}/intro-${tag}.png` });
    if (steps.includes("play") || steps.includes("result") || steps.includes("shop")) {
      await p.locator(".sky-intro .btn-play").click();
      await p.waitForTimeout(900);
      await p.locator(".sky-turn .btn-play").click();
      await p.waitForTimeout(700);
      if (process.env.KB) {
        await p.evaluate((kb) => {
          document.documentElement.dataset.kbTest = "1";
          document.documentElement.style.setProperty("--kb", `${kb}px`);
          const k = document.createElement("div");
          k.id = "fake-kb";
          k.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${kb}px;background:#d1d4db;z-index:99999;border-top:1px solid #aaa`;
          document.body.appendChild(k);
        }, Number(process.env.KB));
        await p.waitForTimeout(400);
      }
      if (steps.includes("play")) {
        await p.locator(".sky-answer").fill("the moon");
        await p.locator(".sky-send").click();
        await p.waitForTimeout(500);
        await p.screenshot({ path: `${out}/play-${tag}.png` });
      }
      if (steps.includes("result") || steps.includes("shop")) {
        await p.locator(".sky-answer").fill("dhoby");
        await p.locator(".sky-send").click();
        await p.waitForTimeout(900);
        await p.screenshot({ path: `${out}/burst-${tag}.png` });
        await p.waitForTimeout(1800);
        await p.evaluate(() => document.getElementById("fake-kb")?.remove());
        await p.screenshot({ path: `${out}/result-${tag}.png` });
      }
      if (steps.includes("shop")) {
        await p.locator(".answer-bar-continue").click();
        await p.waitForTimeout(3200);
        await p.screenshot({ path: `${out}/shop-${tag}.png` });
      }
    }
    console.log(sz, mode, errs.length ? errs.slice(0, 4).join(" | ") : "no errors");
    await ctx.close();
  }
}
await b.close();
