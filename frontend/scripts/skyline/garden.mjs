// Phase 24: the garden in day, mid-change and night; optional video of the switch both ways.
// node scripts/skyline/garden.mjs <base> <out> <hash> [sizes=390x844,1440x900] [video=0]
// GL=metal uses the Mac's GPU.
import { chromium } from "playwright";
import { mkdirSync, renameSync } from "node:fs";
const [base, out, hash = "#/skyline?day=1", sizes = "390x844,1440x900", video = "0"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const args = process.env.GL === "metal" ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const name = hash.replace(/[^a-z]+/gi, "-").replace(/^-|-$/g, "") || "home";
for (const sz of sizes.split(",")) {
  const [w, h] = sz.split("x").map(Number);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 3 : 2, ...(video === "1" ? { recordVideo: { dir: out, size: { width: w, height: h } } } : {}) });
  await ctx.addInitScript(() => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", "light"); });
  if (process.env.TOKEN) await ctx.addInitScript((t) => localStorage.setItem("stackly_auth_token", t), process.env.TOKEN);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`${base}/${hash}`);
  await p.waitForTimeout(4500);
  await p.screenshot({ path: `${out}/${name}-${w}-day.png` });
  const btn = p.locator(".daylight-button");
  await btn.click();
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${name}-${w}-mid.png` });
  await p.waitForTimeout(1600);
  await p.screenshot({ path: `${out}/${name}-${w}-night.png` });
  if (video === "1") {
    await p.waitForTimeout(1200);
    await btn.click();
    await p.waitForTimeout(2600);
    await btn.click();
    await p.waitForTimeout(700);
    await btn.click(); // turn round mid-way
    await p.waitForTimeout(2400);
  }
  const v = p.video();
  await ctx.close();
  if (v) renameSync(await v.path(), `${out}/${name}-${w}-switch.webm`);
  console.log(sz, errs.length ? errs.join(" | ") : "no errors");
}
await b.close();
