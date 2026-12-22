// Phase 22: screenshots and a clipping check of the local stack (Vite 5199 -> local API 8000).
// Usage: node shoot.mjs <outdir> [filter]
import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2];
const only = process.argv[3] ?? "";
fs.mkdirSync(out, { recursive: true });
const TOKEN = JSON.parse(fs.readFileSync(process.env.SIGNUP_JSON)).token;
const PAGES = [
  ["home-out", "#/", false],
  ["home-in", "#/", true],
  ["skyline", "#/skyline?day=1", false],
  ["league", "#/league", true],
  ["shop", "#/shop", true],
  ["me", "#/me", true],
  ["boards", "#/boards", true],
  ["research", "#/research", true],
  ["learn", "#/learn", false],
];
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = [];
const SIZES = (process.env.SIZES ?? "1440x900,390x844").split(",").map((x) => x.split("x").map(Number));
const MODES = (process.env.MODES ?? "dark,light").split(",");
for (const [w, h] of SIZES) {
  for (const mode of MODES) {
    for (const [name, hash, signed] of PAGES) {
      if (only && !name.includes(only)) continue;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: mode });
      await ctx.addInitScript(([t, m, s]) => {
        localStorage.setItem("stackly-mode", m);
        localStorage.setItem("stackly_guide_seen", "1");
        if (s) localStorage.setItem("stackly_auth_token", t);
      }, [TOKEN, mode, signed]);
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(`http://localhost:5199/${hash}`);
      await page.waitForTimeout(2500);
      // Clipping: elements wider than the viewport, or text cut by overflow.
      const clip = await page.evaluate(() => {
        const bad = [];
        const vw = document.documentElement.clientWidth;
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(el);
          if (cs.position === "fixed" || el.closest("[aria-hidden='true'],.visually-hidden,svg,canvas")) continue;
          if (r.right > vw + 1 || r.left < -1) bad.push(`out:${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`);
          if ((cs.overflow === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 2 && el.children.length === 0 && el.textContent.trim())
            bad.push(`cut:${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`);
        }
        return [...new Set(bad)].slice(0, 8);
      });
      const tall = await page.evaluate(() => {
        const els = [document.scrollingElement, ...document.querySelectorAll(".app-shell-content, main, .app-main")].filter(Boolean);
        return Math.max(...els.map((e) => e.scrollHeight));
      });
      await page.setViewportSize({ width: w, height: Math.min(Math.max(h, tall), 7000) });
      await page.waitForTimeout(600);
      const file = `${out}/${name}-${w}-${mode}.png`;
      await page.screenshot({ path: file, fullPage: true });
      report.push(`${name} ${w} ${mode}: ${clip.length ? clip.join(" ") : "ok"}${errors.length ? " ERR " + errors[0] : ""}`);
      await ctx.close();
    }
  }
}
await browser.close();
fs.writeFileSync(`${out}/report.txt`, report.join("\n") + "\n");
console.log(report.join("\n"));
