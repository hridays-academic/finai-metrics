// Pilot check (30 Dec): Skyline as a phone gets it. This is not a real phone: the graphics chip and the memory are this computer's.
//   node scripts/skyline/phone.mjs <base> <out dir> <android|iphone> <day> "<answer|answer>answer again|...>" [light|dark]
// android: Chrome, 412x915, processor slowed 4 times (CPU=), slow 4G: 1.6 Mbit/s, 150 ms (NET=0 for none), and it says it is a
// mid-range phone (Adreno 610, 4 GB), so the game treats it as one (MEM=8: a good one, Adreno 740). iphone: WebKit, 390x844, no slowing (WebKit has no way to).
// It types like a person, with a drawn keyboard over the page, and says when things came, what was fetched, how the clock ran,
// how smooth the flights were and how much memory the browser took. SKIP=1 taps to skip the flights.
import { chromium, webkit } from "playwright";
import { mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
const [base, out, kind = "android", day = "1", said = "ice cream|rent", mode = "light"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const android = kind === "android", KB = android ? 330 : 336;
const kids = () => execSync("ps -axo pid,ppid,rss,command").toString().split("\n").slice(1).map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map((m) => ({ pid: +m[1], ppid: +m[2], mb: +m[3] / 1024, cmd: m[4] }));
const before = new Set(kids().map((k) => k.pid));
const b = android ? await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] }) : await webkit.launch();
const c = await b.newContext(android
  ? { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36" }
  : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await c.addInitScript(({ m, weak }) => {
  localStorage.setItem("stackly-mode", m);
  if (weak) {
    Object.defineProperty(navigator, "deviceMemory", { get: () => weak });
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 });
    const was = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 0x9246 ? (weak > 4 ? "ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)" : "ANGLE (Qualcomm, Adreno (TM) 610, OpenGL ES 3.2)") : k === 0x9245 ? "Google Inc. (Qualcomm)" : was.call(this, k); };
  }
}, { m: mode, weak: android ? +(process.env.MEM ?? 4) : 0 });
const p = await c.newPage();
let bad = 0;
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1);
p.on("pageerror", (e) => (bad++, console.log("ERROR", e.message.slice(0, 200))));
p.on("console", (m) => m.type() === "error" && (bad++, console.log("CONSOLE", m.text().slice(0, 200))));
p.on("requestfailed", (r) => console.log("FAILED", r.url().slice(-60), r.failure()?.errorText));
const got = {}; let bytes = 0;
if (android) {
  const s = await c.newCDPSession(p);
  await s.send("Network.enable");
  const url = new Map();
  s.on("Network.responseReceived", (e) => url.set(e.requestId, e.response.url));
  s.on("Network.loadingFinished", (e) => { const u = (url.get(e.requestId) ?? "").replace(/\?.*/, ""), k = u.split(".").pop().slice(0, 5); bytes += e.encodedDataLength; got[k] = (got[k] ?? 0) + e.encodedDataLength; if (process.env.LIST) console.log("  ", at(), Math.round(e.encodedDataLength / 1024), "KB", u.replace(base, "")); });
  if (process.env.NET !== "0") await s.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8) * +(process.env.NET ?? 1), uploadThroughput: 750e3 / 8, connectionType: "cellular4g" });
  await s.send("Emulation.setCPUThrottlingRate", { rate: +(process.env.CPU ?? 4) });
}
const shot = (n) => p.screenshot({ path: `${out}/${kind}-d${day}-${n}.jpg`, type: "jpeg", quality: 80 });
const memory = async () => {
  const mine = kids().filter((k) => !before.has(k.pid) && /renderer|gpu|WebContent|WebKit\.GPU|GPU/i.test(k.cmd));
  const heap = await p.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null));
  return `page ${Math.round(mine.filter((k) => /renderer|WebContent/i.test(k.cmd) && !/gpu-process/.test(k.cmd)).reduce((a, k) => Math.max(a, k.mb), 0))} MB, graphics ${Math.round(mine.filter((k) => /gpu-process|WebKit\.GPU/i.test(k.cmd)).reduce((a, k) => a + k.mb, 0))} MB${heap ? `, script ${heap} MB` : ""}`;
};
// The most it has taken at any moment, looked at twice a second: that is what an iPhone ends a page for.
let most = 0; const peak = setInterval(() => { const x = kids().filter((k) => !before.has(k.pid) && /renderer|gpu|WebContent|WebKit\.GPU|GPU/i.test(k.cmd)).reduce((a, k) => a + k.mb, 0); if (x > most) { most = x; mostAt = at(); } }, 500); let mostAt = 0; peak.unref();
const watch = () => p.evaluate(() => { window.__f = []; window.__on = true; const go = (t) => { window.__f.push(t); if (window.__on) requestAnimationFrame(go); }; requestAnimationFrame(go); });
const stop = () => p.evaluate(() => { window.__on = false; const f = window.__f, g = f.slice(1).map((t, i) => t - f[i]), all = g.reduce((a, x) => a + x, 0); return `${(1000 * g.length / all).toFixed(1)} a second over ${(all / 1000).toFixed(1)} s, longest stop ${Math.round(Math.max(...g))} ms, stops over 200 ms: ${g.filter((x) => x > 200).length}`; });
const keyboard = (on) => p.evaluate(({ on, h }) => {
  const r = document.documentElement; document.getElementById("fake-kb")?.remove();
  if (!on) { r.style.setProperty("--kb", "0px"); return; }
  r.dataset.kbTest = "1"; r.style.setProperty("--kb", `${h}px`);
  const k = document.createElement("div"); k.id = "fake-kb"; k.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${h}px;background:#d1d4db;z-index:99999;border-top:1px solid #999`; document.body.appendChild(k);
}, { on, h: KB });
await p.goto(`${base}/#/skyline?day=${day}`, { waitUntil: "commit" });
const first = p.waitForFunction(() => document.querySelector("#root")?.childElementCount, null, { timeout: 90000 }).then(() => console.log(at(), "s  something on the page"));
await p.waitForTimeout(1500); await shot("0-early");
await p.waitForSelector(".sky-intro .btn-play", { timeout: 180000 }); await first;
console.log(at(), "s  the card with Play is here;", await p.evaluate(() => ["is-3d", "is-stills", "is-loading"].find((k) => document.querySelector(`.world-back.${k}`))), Math.round(bytes / 1024), "KB so far", JSON.stringify(Object.fromEntries(Object.entries(got).map(([k, v]) => [k, Math.round(v / 1024)]))));
await p.waitForTimeout(800); await shot("1-intro");
console.log("      device:", await p.evaluate(() => window.sky?.report()));
if (process.env.LOAD) { console.log("memory:", await memory()); await p.waitForTimeout(+process.env.LOAD); console.log(at(), "s ", Math.round(bytes / 1024), "KB; memory:", await memory(), `most ${Math.round(most)} MB at ${mostAt} s`, "|", await p.evaluate(() => window.sky?.report())); await b.close(); process.exit(0); }
await p.tap(".sky-intro .btn-play");
for (const [i, turn] of said.split("|").entries()) {
  const a0 = Date.now();
  await p.waitForSelector(".sky-turn .btn-play", { timeout: 60000 });
  await p.waitForTimeout(700);
  const question = await p.evaluate(() => document.querySelector(".sky-question")?.textContent);
  if (i === 0) await shot("2-ready");
  const r0 = Date.now(); await p.tap(".sky-turn .btn-play", { timeout: 4000 }).catch(() => console.log("      (the 30 seconds had started by themselves)"));
  await p.waitForSelector(".sky-answer:not([disabled])", { timeout: 60000 });
  console.log(`Q${i + 1} "${question}": question ${((r0 - a0) / 1000).toFixed(1)} s after the last tap; box ${Date.now() - r0} ms after Ready`);
  await keyboard(true); await p.waitForTimeout(500);
  const clock = () => p.evaluate(() => +document.querySelector(".sky-timer-n")?.textContent);
  const c0 = await clock(), w0 = Date.now();
  for (const a of turn.split(">")) {
    if (await p.$(".sky-result")) break; // ("Did you mean ...?" was taken)
    await p.fill(".sky-answer", "");
    const k0 = Date.now(); await p.type(".sky-answer", a, { delay: 120 });
    const typed = Date.now() - k0, val = await p.inputValue(".sky-answer");
    const c1 = await clock(), w1 = Date.now();
    const lay = await p.evaluate((KB) => { const f = innerHeight - KB, r = (s) => { const e = document.querySelector(s)?.getBoundingClientRect(); return e && e.width ? [Math.round(e.top), Math.round(e.bottom)] : null; }; const box = r(".sky-answer"), q = r(".sky-question"), send = r(".sky-send"), timer = r(".sky-timer"); const okay = (x) => x && x[0] >= 0 && x[1] <= f; return { above: f, question: q, box, send, timer, fits: okay(box) && okay(q) && okay(send) && (!timer || okay(timer)), side: document.documentElement.scrollWidth > innerWidth, focus: document.activeElement?.className }; }, KB);
    if (!lay.fits || lay.side || val !== a) (bad++, console.log("LAYOUT", JSON.stringify(lay), val));
    if (i < 1) { await shot(`3-typing${i + 1}`); console.log("      typing:", JSON.stringify(lay), `${a.length} letters in ${typed} ms; clock ${c0} to ${c1} in ${((w1 - w0) / 1000).toFixed(1)} s`); }
    const s0 = Date.now(); await p.keyboard.press("Enter"); await watch();
    await p.waitForSelector(".sky-result, .sky-miss, .sky-mean", { state: "attached", timeout: 60000 });
    const note = await p.evaluate(() => document.querySelector(".sky-miss, .sky-mean")?.textContent);
    console.log(`      "${a}": reply in ${Date.now() - s0} ms${note ? ` -> ${note}` : ""}`);
    if (note) { await stop(); await shot(`4-again${i + 1}`); const pick = await p.$(".sky-mean-pick"); if (pick) { await watch(); await pick.tap(); await p.waitForSelector(".sky-result", { state: "attached" }); } }
  }
  if (!(await p.$(".sky-result"))) { console.log("      no answer accepted: waiting for the clock"); await p.waitForSelector(".sky-result", { state: "attached", timeout: 60000 }); }
  await keyboard(false);
  if (process.env.SKIP) { await p.waitForTimeout(400); await p.touchscreen.tap(200, 140); }
  else { await p.waitForTimeout(2600); await shot(`5-flight${i + 1}`); }
  await p.waitForFunction(() => !document.querySelector(".sky-game.is-aside"), null, { timeout: 90000 });
  const f = await stop(); await p.waitForTimeout(900); await shot(`6-result${i + 1}`);
  const card = await p.evaluate(() => { const e = document.querySelector(".sky-panel"), r = e?.getBoundingClientRect(); return { text: document.querySelector(".sky-result")?.innerText.replace(/\s*\n\s*/g, " / ").slice(0, 330), bottom: Math.round(r?.bottom ?? 0), high: innerHeight, scrolls: e && e.scrollHeight > e.clientHeight + 1 }; });
  if (card.bottom > card.high + 1) bad++;
  console.log(`      flight: ${f}`); console.log(`      card: ${JSON.stringify(card)}`);
  if (i % 2 === 0 || process.env.MEMS) console.log("      memory:", await memory(), "|", await p.evaluate(() => window.sky?.report()));
  await p.tap(".answer-bar-continue");
}
if (said.split("|").length === 5) {
  await p.waitForSelector(".sky-card", { timeout: 60000 }); await p.waitForTimeout(1200); await shot("7-ideas");
  await p.tap(".sky-card .btn"); await p.waitForSelector(".sky-end", { timeout: 60000 }); await p.waitForTimeout(4000); await shot("8-end");
  await p.tap("#sky-tab-best"); await p.waitForTimeout(500); await shot("9-best");
  console.log("end:", (await p.evaluate(() => document.querySelector(".sky-end")?.innerText.replace(/\s*\n\s*/g, " / ").slice(0, 700))));
}
console.log(`most memory: ${Math.round(most)} MB at ${mostAt} s`); console.log(at(), "s  finished;", Math.round(bytes / 1024), "KB in all;", bad ? `${bad} problems` : "no problems");
await b.close(); process.exit(bad ? 1 : 0);
