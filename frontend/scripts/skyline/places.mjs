// Phase 43: every link in "Places" on #/days, each in a fresh browser: does it open the right place, at the right size, without an error?
//   node scripts/skyline/places.mjs <base> <out folder> [city]      node scripts/skyline/places.mjs <base> <out> list (pictures of the page itself)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const [base, out, what = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const fresh = async (w = 1000, h = 640, mode = "light") => {
  const c = await b.newContext({ viewport: { width: w, height: h } });
  await c.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
  const p = await c.newPage();
  p.setDefaultTimeout(30000);
  return [c, p];
};
const open = async (p) => { await p.goto(`${base}/#/days`); await p.waitForFunction(() => document.querySelectorAll(".sky-places li").length > 0); };
if (what === "list") {
  for (const [n, w, h, m] of [["wide", 1280, 900, "light"], ["phone", 390, 844, "dark"]]) { const [c, p] = await fresh(w, h, m); await open(p); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/list-${n}.png` }); await c.close(); }
} else {
  const [c0, p0] = await fresh();
  await open(p0);
  const links = await p0.$$eval(".sky-places li", (l) => l.map((x) => [...x.querySelectorAll("a")].map((a) => a.getAttribute("href"))));
  await c0.close();
  const files = [];
  let bad = 0;
  const one = async ([place, city], i) => {
    const href = what === "city" ? city : place;
    const [c, p] = await fresh();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await open(p);
    await p.click(`.sky-places a[href="${href}"]`);
    const ok = await p.waitForFunction(() => window.sky && document.querySelector(".sky-panel .btn-play, .sky-intro .btn-play") && !document.querySelector(".sky-load.is-show"), null, { timeout: 40000 }).then(() => true, () => false);
    await p.waitForTimeout(1800);
    const got = await p.evaluate(() => ({ place: window.sky?.place?.id ?? window.sky?.placeId, level: window.sky?.level ?? window.sky?.state?.level, words: document.querySelector(".sky-panel, .sky-intro")?.textContent?.slice(0, 60) }));
    if (!ok || errs.length) bad++;
    console.log(ok && !errs.length ? "ok " : "BAD", href, JSON.stringify(got), errs.join(" | "));
    files[i] = `${out}/${what || "place"}-${i}.png`;
    await p.screenshot({ path: files[i] });
    await c.close();
  };
  const queue = links.map((l, i) => [l, i]);
  await Promise.all([0, 1].map(async () => { while (queue.length) { const [l, i] = queue.shift(); await one(l, i); } }));
  console.log(links.length, "links,", bad, "bad");
  execFileSync("node", ["scripts/skyline/tile.mjs", `${out}/${what || "place"}.png`, "5", "400", ...files], { stdio: "inherit" });
}
await b.close();
