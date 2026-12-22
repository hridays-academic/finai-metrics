// Layout shift sources on one page load (phase 22). node scripts/skyline/cls.mjs <url> [width] [height]
import { chromium } from "playwright";
const [url, w = "390", h = "844"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal"] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript(() => {
  localStorage.setItem("stackly_guide_seen", "1");
  window.__s = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__s.push({ v: +e.value.toFixed(4), t: Math.round(e.startTime), src: e.sources.map((s) => (s.node?.className || s.node?.nodeName || "?").toString().slice(0, 50) + ` ${s.previousRect.y}->${s.currentRect.y}`) }); }).observe({ type: "layout-shift", buffered: true });
});
await p.goto(url);
await p.waitForTimeout(5000);
const s = await p.evaluate(() => window.__s);
console.log("total", s.reduce((a, e) => a + e.v, 0).toFixed(4));
for (const e of s) console.log(e.t, e.v, e.src.join(" | "));
await b.close();
