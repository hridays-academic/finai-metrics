// Phase 43: the loading scene's building site by itself, stopped at moments.
//   node scripts/skyline/site.mjs <out.png> <WxH> <day|night> "<t:k,t:k,...>"   (t seconds after the last one is reached; k how far the world has come, "d" when it is all here)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const [out, size, when, list] = process.argv.slice(2);
const [W, H] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.DPR ?? 1) });
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto("http://127.0.0.1:5173/robots.txt");
await p.setContent(`<style>body{margin:0;background:${when === "night" ? "linear-gradient(#0a1450, #15298c 62%, #2443ae)" : "linear-gradient(#2f86e0, #6db4ee 62%, #a6d6f5)"}}canvas{position:fixed;inset:0;width:100vw;height:100vh}</style><canvas></canvas>`);
await p.evaluate(async ([W, H, night, dpr]) => {
  const { Site } = await import("/src/components/skyline/site/site.ts");
  const c = document.querySelector("canvas");
  window.site = new Site(c, { W, H, rect: [W * 0.05, 60, W * 0.9, H * 0.72], dpr, night, still: false });
}, [W, H, when === "night", Number(process.env.DPR ?? 1)]);
const files = [];
let ms = 0;
for (const [i, step] of list.split(",").entries()) {
  const [t, k] = step.split(":");
  ms = await p.evaluate(([t, k]) => {
    window.site.come(k === "d" ? 1 : +k, k === "d");
    const n = Math.round(t * 60);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) window.site.frame(1 / 60);
    return (performance.now() - t0) / Math.max(1, n);
  }, [+t, k]);
  const f = `${out}-${i}.png`;
  // (the picture has to be read in the same moment it was drawn)
  const url = await p.evaluate(() => (window.site.frame(0), document.querySelector("canvas").toDataURL()));
  await p.evaluate((u) => { let i = document.querySelector("img"); if (!i) { i = document.createElement("img"); i.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh"; document.querySelector("canvas").style.display = "none"; document.body.append(i); } i.src = u; return i.decode(); }, url);
  await p.screenshot({ path: f });
  files.push(f);
}
console.log("one frame takes", ms.toFixed(2), "ms of the processor");
await b.close();
execFileSync("node", ["scripts/skyline/tile.mjs", out, process.env.COLS ?? "4", process.env.TW ?? "640", ...files], { stdio: "inherit" });
