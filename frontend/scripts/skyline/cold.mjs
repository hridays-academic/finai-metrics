// Phase 36: a true first visit. Every shader is made very slightly different on each load, so nothing kept on this computer helps.
//   node scripts/skyline/cold.mjs [base] [seconds=25] [WxH=810x998]      WARM=1: without that, for comparison
// It says when each second's pictures came, each stop over 60 ms, and how many programs were made when.
import { chromium } from "playwright";
const [base = "http://127.0.0.1:4173", secs = "25", size = "810x998"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
await p.addInitScript((warm) => {
  localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", "light");
  const G = WebGL2RenderingContext.prototype, one = (1 + Math.random() * 1e-5).toFixed(12), salt = () => one; // (the same for the whole load: two programs that are really one stay one)
  const t = (window.__cold = { links: [], waits: [], gaps: [], live: 0 });
  const src = G.shaderSource, link = G.linkProgram;
  G.shaderSource = function (sh, s) {
    const vert = this.getShaderParameter(sh, this.SHADER_TYPE) === this.VERTEX_SHADER, k = salt();
    const out = vert ? "gl_Position" : /\bout\s+(?:highp\s+|mediump\s+|lowp\s+)?(?:vec4|vec3|vec2|float)\s+(\w+)/.exec(s)?.[1];
    if (!warm && out && /void\s+main\s*\(/.test(s)) s = s.replace(/void\s+main\s*\(/, "void main_own(") + `\nvoid main() { main_own(); ${out} *= ${k}; }`;
    sh.__s = s; return src.call(this, sh, s);
  };
  const put = G.attachShader; G.attachShader = function (x, sh) { (x.__s ??= []).push(sh.__s); return put.call(this, x, sh); };
  // (three's opening lines differ by the paper it is drawn on; the defines and the first own words name it.)
  const nameOf = (x) => { const [v, f] = x.__s; const own = f; return [f.match(/#define SHADER_NAME (.*)/)?.[1], (f.match(/^#define [A-Z_]+ ?$|^#define (LIVE|CUT|BONES).*$/gm) ?? []).map((d) => d.slice(8).trim()).join("+"), f.includes("sRGBTransferOETF( value )") || /linearToOutputTexel[^}]*sRGB/.test(f) ? "sRGB" : "", v.length + "/" + f.length, own.slice(-420).replace(/\s+/g, " ")].join(" "); };
  G.linkProgram = function (x) { t.links.push(Math.round(performance.now())); (t.names ??= []).push([Math.round(performance.now()), nameOf(x)]); return link.call(this, x); };
  for (const n of ["getProgramParameter", "getUniformLocation", "getActiveUniform", "getProgramInfoLog", "getShaderInfoLog", "drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "readPixels", "texImage2D", "texSubImage2D", "bufferData", "clientWaitSync", "finish"]) {
    const f = G[n]; if (!f) continue;
    G[n] = function (...a) { const s = performance.now(), r = f.apply(this, a), d = performance.now() - s; if (d > 25) t.waits.push([Math.round(s), n, Math.round(d)]); return r; };
  }
  let last = 0; const go = (now) => { if (last) t.gaps.push([now, now - last]); last = now; if (!t.live && document.querySelector(".world-back.is-3d")) t.live = Math.round(now); requestAnimationFrame(go); }; requestAnimationFrame(go);
}, !!process.env.WARM);
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
await p.goto(base + "/#/skyline?day=4"); await p.waitForTimeout(secs * 1000);
const t = await p.evaluate(() => window.__cold); await b.close();
if (process.env.LINKS) console.log(t.names.filter(([at]) => process.env.LINKS === "all" || at > t.live - 300).map(([at, n]) => `${at} ${n}`).join("\n"));
const by = {}; for (const [at, g] of t.gaps) { const s = Math.floor(at / 1000); (by[s] ??= []).push(g); }
const links = {}; for (const l of t.links) links[Math.floor(l / 1000)] = (links[Math.floor(l / 1000)] ?? 0) + 1;
console.log(`live at ${t.live} ms, ${t.links.length} programs`);
console.log("pictures by second:", Object.entries(by).map(([s, g]) => `${s}:${g.length}${links[s] ? `(+${links[s]}p)` : ""}`).join(" "));
console.log("stops over 60 ms:", t.gaps.filter(([, g]) => g > 60).map(([at, g]) => `${Math.round(g)}@${(at / 1000).toFixed(1)}`).join(" ") || "none");
console.log("waits in the drawing calls:", t.waits.map(([at, n, d]) => `${n} ${d}@${(at / 1000).toFixed(1)}`).join(", ").slice(0, 1500) || "none");
