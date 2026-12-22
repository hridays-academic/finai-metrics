// Plays one Skyline day end to end in a headless browser (phase 22).
// node scripts/skyline/play.mjs <base url> <out dir> [width] [height] [video=1] [day]
// Screenshots each step; with video=1 records the whole day.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, w = "390", h = "844", video = "0", day = "1"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: process.env.GL === "metal" ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, ...(video === "1" ? { recordVideo: { dir: out, size: { width: +w, height: +h } } } : {}) });
const p = await ctx.newPage();
const logs = [];
p.on("console", (m) => m.type() === "error" && logs.push("console: " + m.text()));
p.on("pageerror", (e) => logs.push("pageerror: " + e.message));
let i = 0;
const shot = async (name) => p.screenshot({ path: `${out}/${String(++i).padStart(2, "0")}-${name}.png` });
await p.goto(`${base}/#/skyline?day=${day}`);
await p.getByRole("button", { name: "Play", exact: true }).waitFor({ timeout: 30000 });
await p.waitForTimeout(1500);
await shot("intro");
await p.getByRole("button", { name: "Play", exact: true }).click();
for (let t = 1; t <= 5; t++) {
  const ready = p.getByRole("button", { name: "Ready" });
  await ready.waitFor({ timeout: 20000 });
  await p.waitForTimeout(400);
  if (t === 1) await shot(`t${t}-brief`);
  await ready.click();
  const lock = p.locator(".sky-lock");
  await lock.waitFor();
  if (await p.locator(".sky-piece.is-what").count()) {
    await p.locator(".sky-piece.is-what").nth(t % 3).click();
    await p.locator(".sky-piece.is-how").nth((t + 1) % 4).click();
  } else {
    const s = p.getByRole("slider").first();
    await s.focus();
    for (let k = 0; k < 6; k++) await p.keyboard.press("ArrowRight");
  }
  await p.waitForTimeout(500);
  await shot(`t${t}-play`);
  await lock.click();
  await p.locator(".sky-result").waitFor();
  await p.waitForTimeout(1300);
  await shot(`t${t}-result`);
  if (t === 2) {
    await p.locator(".sky-hud-name").click();
    await p.locator("#sky-name-input").fill("Nir");
    await p.waitForTimeout(300);
    await shot("name-sheet");
    await p.getByRole("option").first().click().catch(async () => { await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter"); });
    await p.getByRole("button", { name: "Name it" }).click();
    await p.waitForTimeout(800);
  }
  await p.locator(".answer-bar-continue").click();
  if (t < 5) {
    await p.waitForTimeout(700);
    await shot(`t${t}-upgrade`);
  }
}
await p.locator(".sky-end").waitFor({ timeout: 20000 });
await p.waitForTimeout(4000);
await shot("end");
await p.screenshot({ path: `${out}/${String(++i).padStart(2, "0")}-end-full.png`, fullPage: true });
console.log(logs.slice(0, 15).join("\n") || "no errors");
await ctx.close();
await b.close();
