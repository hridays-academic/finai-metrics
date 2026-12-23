// Which shaders are first used in the middle of a flight, and how long each holds the picture up.
// node scripts/skyline/late.mjs [level=0] [tier 0..4 =0] [mode=light]   (dev server)
import { chromium } from "playwright";
const [level = "0", tier = "0", mode = "light"] = process.argv.slice(2);
const b = await chromium.launch({ headless: false, executablePath: process.env.PW_CHROMIUM });
const p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
await p.addInitScript((cold) => {
  if (cold) { // as on a machine that has never seen the game: every shader is a little different from last time
    const G = WebGL2RenderingContext.prototype, src = G.shaderSource, k = String(Math.floor(Math.random() * 90000 + 10000));
    G.shaderSource = function (s, t) { return src.call(this, s, t.replace(/void main\s*\(\s*(void)?\)\s*\{/, (m) => m).replace(/0\.31831\b/g, "0.31831" + k).replace(/gl_Position = ([^;]+);/, (m, e) => `gl_Position = (${e}) * 1.0000${k};`)); };
  }
  const G = WebGL2RenderingContext.prototype, log = G.getProgramInfoLog; window.__late = [];
  G.getProgramInfoLog = function (x) { const a = performance.now(); const r = log.call(this, x); const ms = performance.now() - a; const src = this.getAttachedShaders(x).map((s) => this.getShaderSource(s)); window.__late.push({ at: a, ms, d: [...new Set(src.join("\n").match(/^#define (?!vary|varying|attribute|texture|PI|EPS|REC|saturate|white|gl_|pc_|LEGACY|IS_)\w+/gm) ?? [])].map((s) => s.slice(8)).join(" "), k: src[1].length, end: src[1].slice(-160).replace(/\s+/g, " ") }); return r; };
}, !!process.env.COLD);
await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?level=${level}&q=high&feats=&tiers=&box=0.02,0.12,0.6,0.8&mode=${mode}`);
await p.waitForFunction("window.ready && window.world.plane", null, { timeout: 40000 });
const t0 = Date.now();
if (process.env.WAIT) await p.waitForTimeout(+process.env.WAIT); else await p.waitForFunction("window.world?.settled && !window.world.job", null, { timeout: 40000, polling: 200 }).catch(() => console.log("never settled"));
console.log("ready for anything after", Date.now() - t0, "ms", await p.evaluate(() => [window.world.cold?.length, !!window.world.job, [...window.world.stock.keys()].join()].join(" ")));
const r = await p.evaluate(async ([l, t]) => { const n = performance.now(); const f = []; let go = 1, z = n; const tick = (x) => { f.push([Math.round(x - n), Math.round(x - z)]); z = x; go && requestAnimationFrame(tick); }; requestAnimationFrame(tick); await window.world.result(1, t, Math.min(25, l + [5, 3, 1, 0, 0][t]), () => {}); await new Promise((k) => setTimeout(k, 2500)); go = 0; return { slow: f.filter((x) => x[1] > 24), late: window.__late.filter((x) => x.at > n).map((x) => ({ ...x, at: Math.round(x.at - n), ms: Math.round(x.ms) })), before: window.__late.length }; }, [+level, +tier]);
console.log("slow pictures [when, how long]", JSON.stringify(r.slow)); console.log(r.before, "used before"); for (const x of r.late) console.log(x.at, x.ms + " ms", x.d, x.k, "\n     ", x.end);
await b.close();
