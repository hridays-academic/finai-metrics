// Phase 35: the game timed in the real browsers on this computer, not a test one.
//   node scripts/skyline/real-browser.mjs <Google Chrome|Safari> "<name>|<WxH>|<what>|<seconds>" ...
// It serves dist/ (with /api passed on to port 8000), opens one tab in that browser and plays the game in a frame of each
// size. <what>: rest (the intro), level<n>, play<points> (flights from Test tools, one after another), page:<hash>.
// DAY=<n or n&place=harbour> plays another day or place.
// OUT=<file> keeps every reading; SHOT=1 also saves the canvas. The tab closes itself.
import { createServer, request } from "node:http";
import { readFileSync, existsSync, writeFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname, join } from "node:path";
const [app, ...plan] = process.argv.slice(2);
const PORT = +(process.env.PORT ?? 4999), DIST = process.env.DIST ?? "dist";
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".wasm": "application/wasm" };
const jobs = plan.map((x) => { const [name, size, what, s] = x.split("|"); const [w, h] = size.split("x").map(Number); return { name, w, h, what, s: +(s ?? 6) }; });
const DRIVE = `<!doctype html><meta charset=utf-8><title>Stackly speed check</title><style>body{margin:0;background:#223;color:#fff;font:14px system-ui;overflow:hidden}iframe{border:0;position:absolute;left:0;top:0;background:#fff}p{position:fixed;right:8px;bottom:0;z-index:2}</style><p>Stackly speed check. This tab closes itself.</p><script>
const jobs = ${JSON.stringify(jobs)}, MODE = ${JSON.stringify(process.env.MODE ?? "light")}, HOUR = ${JSON.stringify(process.env.HOUR ?? "")}, WAIT = ${+(process.env.WAIT ?? 3000)};
const DAY = ${JSON.stringify(process.env.DAY ?? "4")};
const ONLY = ${process.env.ONLY ? `/${process.env.ONLY}/` : "null"};
const end = () => { document.body.innerHTML = "<p>Finished. You can close this tab.</p>"; window.close(); };
const say = (o) => fetch("/__report", { method: "POST", body: JSON.stringify(o) }).catch(end);
let at = "start"; document.addEventListener("visibilitychange", () => say({ warning: "hidden: " + document.hidden + " at " + at }));
setInterval(() => say({ beat: 1, at }), 2000); // (nobody listening any more: the tab closes itself)
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const until = async (f, ms = 40000) => { const t = performance.now(); while (performance.now() - t < ms) { const v = f(); if (v) return v; await wait(50); } return null; };
const gapsOf = (win, stop) => new Promise((ok) => { const t = []; const go = (now) => { t.push(now); if (stop(now - t[0])) ok(t.slice(1).map((v, i) => v - t[i])); else win.requestAnimationFrame(go); }; win.requestAnimationFrame(go); });
const sum = (g) => { const s = [...g].sort((a, b) => a - b); const all = g.reduce((a, b) => a + b, 0); return { fps: +(1000 * g.length / all).toFixed(1), mid: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), longest: +s.at(-1).toFixed(0), over20: g.filter((x) => x > 20).length, over40: g.filter((x) => x > 40).length, n: g.length, late: (() => { let t = 0; const by = {}; for (const x of g) { t += x; if (x > 20) by[Math.floor(t / 500) / 2] = (by[Math.floor(t / 500) / 2] ?? 0) + 1; } return by; })() }; };
// Waits until everything asked for so far has been drawn, also what was asked after the page's own picture.
const drained = (gl, px) => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
// How long one picture takes from start to finish, with nothing else in the queue (milliseconds: the page's part, the whole).
const cost = (w, moving = true) => { const gl = w.renderer.getContext(), px = new Uint8Array(4), cpu = [], all = []; drained(gl, px);
  for (let i = 0; i < 9; i++) { const a = performance.now(); w.step = 0.016; if (moving && w.resting) w.quiet = false; w.draw(); cpu.push(performance.now() - a); drained(gl, px); all.push(performance.now() - a); }
  const m = (l) => +l.sort((a, b) => a - b)[4].toFixed(1); return [m(cpu), m(all)]; };
// The same with the camera moving, while the kept picture is being made (its dearest step), and once it is made.
const costs = (w) => { if (!w.resting || w.quality !== "high") return { moving: cost(w) }; const gl = w.renderer.getContext(), px = new Uint8Array(4), out = {}; w.quiet = false; out.moving = cost(w); w.quiet = true;
  const by = {}; for (let i = 0; i < 140; i++) { w.draw(); drained(gl, px); const step = w.resting.step + (w.resting.has ? "" : "!"); const a = performance.now(); w.step = 0; w.draw(); drained(gl, px); (by[step] ??= []).push(performance.now() - a); if (w.resting.settled) break; }
  for (const k in by) out[k] = +by[k].sort((x, y) => x - y)[by[k].length >> 1].toFixed(1); out.rest = cost(w, false); return out; };
// What each part costs: the same picture with one thing left out at a time.
const profile = async (w) => {
  const out = {}, px = new Uint8Array(4), many = () => { const a = []; for (let k = 0; k < 3; k++) { drained(w.renderer.getContext(), px); const t = performance.now(); for (let i = 0; i < 10; i++) { if (w.resting) w.quiet = false; w.step = 0.016; w.draw(); } drained(w.renderer.getContext(), px); a.push((performance.now() - t) / 10); } return +a.sort((x, y) => x - y)[1].toFixed(1); }, base = many;
  const gl = w.renderer.getContext();
  const t = async (name, on, off) => { if (ONLY && !ONLY.test(name)) return; at = name; on(); await wait(30); cost(w); out[name] = base(); off(); await wait(30); };
  if (${!!process.env.BARE}) { w.post.main.samples = 0; w.post.main.dispose(); }
  out.stats = w.stats(); out.all = base(); at = "ground out of the way"; { const f = w.fine; w.pace.list[w.pace.at].density = 0.2; w.resize(); cost(w); out["almost no pixels"] = base(); w.pace.list[w.pace.at].density = f; w.resize(); cost(w); }
  { const o = w.post.finish; w.post.finish = () => {}; out["no last steps"] = base(); w.post.finish = o; }
  { const d = w.renderer.render; w.renderer.render = () => {}; out["nothing drawn at all"] = base(); w.renderer.render = d; }
  const hide = (get) => [() => { get().forEach((o) => { o.__v = o.visible; o.visible = false; }); }, () => get().forEach((o) => (o.visible = o.__v))];
  const c = w.land.crowds;
  for (const [n, get] of Object.entries({ town: () => [c.town.root], green: () => [c.green.root], things: () => [c.things.root], cars: () => [c.cars.root, c.wheels.root, c.moving.root], folk: () => [w.land.folk.root], ground: () => [w.land.floor, w.land.banks, w.land.hill], hills: () => [w.land.hills], water: () => [w.land.water.mesh], building: () => [w.stage], upgrades: () => [w.featureRoot], sky: () => [w.sky.root], lampglow: () => [w.glows.points, w.pools.mesh, w.cones.mesh] })) await t("no " + n, ...hide(get));
  { const P = w.post, st = P.steady; if (st) { await t("no laying", () => (st.put = () => {}), () => delete st.put); await t("no last steps, no laying", () => { P.finish = () => {}; st.put = () => {}; }, () => { delete P.finish; delete st.put; }); } await t("no world", () => (w.scene.visible = false), () => (w.scene.visible = true)); }
  const near = w.nearWater; out.mirrorOn = near.call(w); await t("no mirror", () => (w.nearWater = () => false), () => (w.nearWater = near));
  const cs = w.castShadows; await t("no shadow drawing", () => (w.castShadows = () => {}), () => (w.castShadows = cs));
  const p = w.post, corners = p.corners; await t("no AO", () => (p.corners = false), () => (p.corners = corners));
  await t("no fx at all", () => (p.fx = false), () => (p.fx = true));
  for (const n of [2, 0]) await t("samples " + n, () => { p.main.samples = n; p.main.dispose(); }, () => { p.main.samples = 4; p.main.dispose(); });
  const d = w.fine ?? w.density; for (const k of [1, 1.25, 2]) await t("density " + k, () => { w.pace.list[w.pace.at].density = k; w.resize(); }, () => { w.pace.list[w.pace.at].density = d; w.resize(); });
  const mats = w.lux.mats; const def = (f) => { for (const m of mats) { f(m); m.needsUpdate = true; } };
  for (const [n, f, g] of [["4 shadow taps", (m) => (m.defines.SHADOW_TAPS = 4), (m) => (m.defines.SHADOW_TAPS = 10)], ["no sun shadow", (m) => { m.__s = "USE_SHADOW" in m.defines; delete m.defines.USE_SHADOW; }, (m) => { if (m.__s) m.defines.USE_SHADOW = ""; }], ["no relief", (m) => { m.__s = "USE_NORMAL" in m.defines; delete m.defines.USE_NORMAL; }, (m) => { if (m.__s) m.defines.USE_NORMAL = ""; }], ["no patches", (m) => { m.__s = "USE_NOISE" in m.defines; delete m.defines.USE_NOISE; }, (m) => { if (m.__s) m.defines.USE_NOISE = ""; }]]) await t(n, () => def(f), () => def(g));
  out.readback = (() => { const px = new Uint8Array(4), l = []; for (let i = 0; i < 9; i++) { const a = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - a); } return +l.sort((x, y) => x - y)[4].toFixed(1); })();
  return out;
};
addEventListener("error", (e) => say({ error: String(e.message) }));
(async () => {
  try {
  localStorage.setItem("stackly_guide_seen", "1"); const was = localStorage.getItem("stackly-mode"); localStorage.setItem("stackly-mode", MODE);
  await say({ browser: navigator.userAgent.replace(/.*(Chrome|Version)/, "$1"), dpr: devicePixelRatio, window: [innerWidth, innerHeight], screen: [screen.width, screen.height] });
  for (let n = 0; n < jobs.length; n++) { const j = jobs[n]; let covered = false; const see = () => document.hidden && (covered = true);
    document.addEventListener("visibilitychange", see); while (document.hidden) await wait(300); // (another window covers this one: browsers stop drawing then)
    const f = document.createElement("iframe"); f.width = j.w; f.height = j.h; document.body.append(f);
    const hash = j.what.startsWith("page:") ? j.what.slice(5) : "/skyline?day=" + DAY;
    f.contentWindow.location.replace("/?t=" + Math.random() + "#" + hash);
    const W = () => f.contentWindow, q = (s) => f.contentDocument.querySelector(s);
    if (j.what.startsWith("page:")) { await wait(3000); await say({ ...j, ...sum(await gapsOf(W(), (t) => t > j.s * 1000)) }); f.remove(); continue; }
    if (/^bare/.test(j.what)) { // the browser on its own: a canvas of this size with next to nothing drawn on it, or <n> looks a pixel
      await wait(2000); const d = f.contentDocument, c = d.createElement("canvas"), n = +j.what.slice(4) || 0; c.width = j.w * 2; c.height = j.h * 2; c.style.cssText = "position:fixed;inset:0;z-index:99999;width:100vw;height:100vh"; d.body.append(c);
      const gl = c.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }), pr = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, "#version 300 es\\nvoid main(){ gl_Position = vec4(vec2[3](vec2(-1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0, 1); }"], [gl.FRAGMENT_SHADER, "#version 300 es\\nprecision highp float; uniform float t; out vec4 o; void main(){ float a = t; for (int i = 0; i < " + n + "; i++) a = fract(sin(a + gl_FragCoord.x * 0.01) * 43.7 + gl_FragCoord.y * 0.01); o = vec4(a, 0.4, 0.6, 1); }"]]) { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
      gl.linkProgram(pr); gl.useProgram(pr); const px = new Uint8Array(4); let go = true; const tick = (t) => { if (!go) return; gl.uniform1f(gl.getUniformLocation(pr, "t"), t % 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); W().requestAnimationFrame(tick); }; W().requestAnimationFrame(tick);
      await wait(1000); const got = sum(await gapsOf(W(), (t) => t > j.s * 1000)); go = false; await wait(100); const l = []; for (let i = 0; i < 9; i++) { drained(gl, px); const a = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); drained(gl, px); l.push(performance.now() - a); }
      await say({ ...j, ...got, cost: { picture: +l.sort((x, y) => x - y)[4].toFixed(1) } }); f.remove(); continue; }
    const world = await until(() => W().sky, 15000); if (!world) throw new Error("no game: build with VITE_SKYLINE_ENABLED=true, and API on 8000");
    at = j.name + " ready"; await world.ready; at = j.name + " first seconds";
    const from = performance.now();
    if (HOUR) world.testHour?.(+HOUR);
    const lv = /^(level|play)(\\d+)/.exec(j.what);
    const level = +(/level(\\d+)/.exec(j.what)?.[1] ?? 0);
    if (level) { world.world({ level, features: [0, 1, 2, 1, 0], tiers: [0, 1, 2, 1, 0] }); }
    const early = sum(await gapsOf(W(), (t) => t > WAIT));
    const out = { ...j, early };
    if (/profile/.test(j.what)) { await world.settledSoon?.(); out.profile = await profile(world); out.fps = 0; out.early = undefined; out.report = world.report(); await say(out); f.remove(); continue; }
    if (/^long/.test(j.what)) { // <minutes> of play: a rest, a flight, a rest, ... said minute by minute
      const min = +j.what.slice(4); const t0 = performance.now(); let k = 0, on = true; void (async () => { while (on) { await wait(4000); if (k % 5 === 0) world.world({ level: [0, 5, 14, 11][(k / 5) % 4], features: [], tiers: [] }); const tier = [0, 1, 0, 2, 0][k % 5]; await Promise.race([world.result(1 + (k % 5), tier), wait(20000)]); k++; } })();
      for (let m = 1; m <= min; m++) { at = j.name + " minute " + m; const g = await gapsOf(W(), (t) => t > 60000); await say({ name: j.name + " min " + m, ...sum(g), late: undefined, report: world.report() }); }
      on = false; f.remove(); continue; }
    if (/play/.test(j.what)) {
      const tier = [100, 85, 50, 25].indexOf(+/play(\\d+)/.exec(j.what)[1]);
      let done = false; const got = gapsOf(W(), () => done), t0 = performance.now(), log = []; const iv = setInterval(() => log.push(((performance.now() - t0) / 1000).toFixed(1) + (world.resting?.on ? " rest" : "") + " fx" + world.inEffect + " an" + world.anims.length + (world.near ? " river" : "") + " d" + world.camera.position.length().toFixed(0)), 500);
      await world.result(1 + (tier % 5), tier); done = true; clearInterval(iv); out.log = log.filter((_, i) => i % 3 === 0); Object.assign(out, sum(await got));
    } else { const log = [], t0 = performance.now(); const iv = setInterval(() => log.push(((performance.now() - t0) / 1000).toFixed(1) + " " + world.resting?.stats().step + " made" + world.resting?.stats().made), 500); Object.assign(out, sum(await gapsOf(W(), (t) => t > j.s * 1000))); clearInterval(iv); out.log = log; }
    at = j.name + " cost"; out.report = world.report(); out.cost = costs(world);
    if (${!!process.env.SHOT}) { world.step = 0; world.draw(); out.shot = world.renderer.domElement.toDataURL("image/png"); }
    if (covered) { n--; f.remove(); continue; } // (measured again)
    await say(out); f.remove(); await wait(300);
  }
  if (was === null) localStorage.removeItem("stackly-mode"); else localStorage.setItem("stackly-mode", was);
  } catch (e) { await say({ error: String(e?.stack ?? e) }); }
  await say({ done: true }); end();
})();
</script>`;
const server = createServer((q, r) => {
  const path = new URL(q.url, "http://x").pathname;
  if (path === "/__report") { let s = ""; q.on("data", (d) => (s += d)); q.on("end", () => { r.end("ok"); got(JSON.parse(s)); }); return; }
  if (path === "/__drive") return r.writeHead(200, { "content-type": "text/html" }), r.end(DRIVE);
  if (path.startsWith("/api")) { const up = request({ port: 8000, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); }); up.on("error", () => (r.writeHead(502), r.end())); return void q.pipe(up); }
  let file = join(DIST, path);
  if (path === "/" || !existsSync(file)) file = join(DIST, "index.html");
  r.writeHead(200, { "content-type": TYPE[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
  r.end(readFileSync(file));
});
let last = "";
const got = (o) => {
  if (o.beat) return void (last = o.at);
  if (o.shot) { writeFileSync(`${process.env.OUT ?? "real"}-${o.name}.png`, Buffer.from(o.shot.split(",")[1], "base64")); delete o.shot; }
  if (process.env.OUT) appendFileSync(process.env.OUT, JSON.stringify(o) + "\n");
  if (o.done || o.error) { setTimeout(() => process.exit(0), 300); return; }
  if (o.profile) return console.log(o.name, o.report, "\n ", Object.entries(o.profile).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join("\n  "));
  if (o.fps === undefined) return console.log(JSON.stringify(o));
  console.log(`${o.name.padEnd(22)} ${String(o.fps).padStart(5)} fps  middle ${o.mid}  95% ${o.p95}  longest ${o.longest}  over 20 ms: ${o.over20}/${o.n}, over 40: ${o.over40}${o.early ? `  | first ${o.early.fps} fps` : ""}${o.cost ? `  | cost ${JSON.stringify(o.cost)}` : ""}\n    late pictures by second: ${JSON.stringify(o.late)}\n    ${o.report ?? ""}${o.log ? "\n    " + o.log.join(" | ") : ""}`);
};
// "none": nothing is opened, something else opens /__drive. "test" in place of a browser's name: the test browser, out of sight (for finding out what costs what, never for the final word).
const hidden = async () => { const { chromium } = await import("playwright"); const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 }); process.on("exit", () => b.close()); await p.goto(`http://127.0.0.1:${PORT}/__drive`); };
server.listen(PORT, "127.0.0.1", () => app === "none" ? 0 : app === "test" ? hidden() : execFileSync("open", ["-a", app, `http://127.0.0.1:${PORT}/__drive`]));
setTimeout(() => (console.log("no answer in time, at: " + last), process.exit(1)), +(process.env.MAX ?? 110) * 1000);
