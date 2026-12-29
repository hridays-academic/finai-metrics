// Phase 43: the one switch and the scroll bar, where they stand on the site.   node scripts/skyline/switches.mjs <out.png>
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const out = process.argv[2];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const files = [];
for (const [n, w, h, hash, m] of [["boards", 1100, 700, "#/boards", "light"], ["boards-p", 390, 844, "#/boards", "dark"], ["price", 1100, 700, "#/research", "light"], ["price-p", 390, 844, "#/research", "dark"]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, m);
  await p.goto(`http://127.0.0.1:5173/${hash}`);
  p.setDefaultTimeout(8000);
  if (n.startsWith("price")) await p.locator("main a, main button").filter({ hasText: /Infosys|TCS|Reliance/ }).first().click().catch((e) => console.log(n, "no company to open"));
  await p.waitForSelector(".segmented", { timeout: 15000 }).catch(() => console.log(n, "no switch here"));
  await p.locator(".segmented").first().scrollIntoViewIfNeeded().catch(() => {});
  await p.waitForTimeout(500);
  files.push(`${out}-${n}.png`);
  await p.screenshot({ path: files.at(-1) });
  await p.close();
}
await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, "2", "800", ...files], { stdio: "inherit" });
