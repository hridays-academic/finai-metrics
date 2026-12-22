// Before/after screenshots (phase 22): the same pages on two previews.
// node scripts/skyline/compare.mjs <out dir> <token file> <label=url>...
import { chromium } from "playwright";
import fs from "node:fs";
const [out, tokenFile, ...sites] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const TOKEN = JSON.parse(fs.readFileSync(tokenFile)).token;
const PAGES = (process.env.PAGES ?? "home=#/,shop=#/shop,me=#/me").split(",").map((x) => x.split("="));
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist"] });
for (const site of sites) {
  const [label, url] = site.split("=");
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const [name, hash] of PAGES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
    await ctx.addInitScript((t) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly_auth_token", t); }, TOKEN);
    const p = await ctx.newPage();
    await p.goto(`${url}/${hash}`);
    await p.waitForTimeout(3500);
    await p.screenshot({ path: `${out}/${name}-${w}-${label}.png` });
    await ctx.close();
  }
}
await b.close();
console.log("done");
