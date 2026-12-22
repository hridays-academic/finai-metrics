// Records Skyline's upgrade at a desktop size (phase 22): Test tools jump to
// the Factory (right versions), one turn is played, then the building grows.
// node scripts/skyline/upgrade.mjs <base url> <out dir> [width] [height] [day]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, w = "1440", h = "900", day = "3"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, recordVideo: { dir: out, size: { width: +w, height: +h } } });
const p = await ctx.newPage();
await p.goto(`${base}/#/skyline?day=${day}`);
await p.locator(".sky-tools-toggle").click();
await p.getByRole("button", { name: "Factory" }).click();
const ready = p.getByRole("button", { name: "Ready" });
await ready.waitFor({ timeout: 20000 });
await p.waitForTimeout(1500);
await ready.click();
await p.locator(".sky-lock").waitFor();
if (await p.locator(".sky-piece.is-what").count()) {
  await p.locator(".sky-piece.is-what").first().click();
  await p.locator(".sky-piece.is-how").first().click();
} else {
  await p.getByRole("slider").first().focus();
  for (let k = 0; k < 8; k++) await p.keyboard.press("ArrowRight");
}
await p.locator(".sky-lock").click();
await p.locator(".sky-result").waitFor();
await p.waitForTimeout(2000);
await p.locator(".answer-bar-continue").click();
await p.waitForTimeout(3500);
await p.screenshot({ path: `${out}/after-upgrade.png` });
await ctx.close();
await b.close();
console.log("done");
