// 2 Jan 2027: the five seconds on Ready, in a real browser. Plays nothing for real; saves nothing.
//   node scripts/skyline/ready.mjs <base> <out dir> [sizes=1440x860,390x844] [modes=light,dark] [day=1]
// For each size and mode: counts down and opens a focused box, a tap starts it early, a reload and another tab give no new seconds, a
// slow line (SLOW=3000 ms each way for the clock's request) loses nothing, and nothing starts without the clock. Pictures at 5, 2 and after.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out, sizes = "1440x860,390x844", modes = "light,dark", day = "1"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SLOW = +(process.env.SLOW ?? 3000);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
let bad = 0;
const ok = (tag, what, good, more = "") => (good || bad++, console.log(`${good ? "ok  " : "BAD "} ${tag} ${what}${more !== "" ? `: ${more}` : ""}`));
for (const size of sizes.split(",")) for (const mode of modes.split(",")) {
  const [width, height] = size.split("x").map(Number), phone = width < 700, tag = `${size} ${mode}`;
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 3 : 2, isMobile: phone, hasTouch: phone, reducedMotion: process.env.STILL ? "reduce" : "no-preference" });
  await c.addInitScript((m) => { if (location.protocol === "about:") return; localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
  const p = await c.newPage(), asked = [];
  // ("isReady": three.js asking after a shader of a world that was left while it loaded. It was so before, and nothing comes of it.)
  p.on("pageerror", (e) => /isReady/.test(e.message) || ok(tag, "page error", false, e.message));
  p.on("request", (r) => /\/(ready|begin)$/.test(r.url()) && asked.push([r.url().split("/").pop(), r.postData(), Date.now()]));
  // Every change of the number, with its time, from the first drawing on.
  await p.addInitScript(() => { window.__n = []; window.__said = []; let last, said; const go = () => { const r = document.querySelector(".sky-ready-n")?.textContent, s = document.querySelector(".sky-timer-n")?.textContent, now = r ? `r${r}` : s ? `s${s}` : "-"; if (now !== last) window.__n.push([(last = now), Date.now(), !!document.querySelector(".sky-load")]); const l = document.querySelector('.sky-game > p[aria-live="polite"]')?.textContent; if (l && l !== said) window.__said.push((said = l)); requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const log = () => p.evaluate(() => window.__n), num = () => p.evaluate(() => document.querySelector(".sky-ready-n")?.textContent ?? null), age = () => p.evaluate((d) => ({ s: +(document.querySelector(".sky-timer-n")?.textContent ?? NaN), r: document.querySelector(".sky-ready-n")?.textContent ?? null, gone: (Date.now() - (JSON.parse(sessionStorage.getItem(`stackly-skyline-run-${d}`) ?? "{}").seen?.at ?? NaN)) / 1000 }), day), sec = () => p.evaluate(() => +(document.querySelector(".sky-timer-n")?.textContent ?? NaN));
  const shot = (n) => p.screenshot({ path: `${out}/${size}-${mode}-${n}.jpg`, type: "jpeg", quality: 85 });
  const fresh = async (q = "") => { await p.goto("about:blank"); await p.goto(`${base}/#/skyline?day=${day}${q}`); await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.locator(".sky-intro .btn-play").waitFor({ timeout: 90000 }); await p.waitForTimeout(1300); await p.evaluate(() => document.querySelector(".sky-intro .btn-play").click()); await p.locator(".sky-turn .btn-play").waitFor(); asked.length = 0; };
  // 1. By itself, on a slow line.
  await p.route("**/ready", async (r) => { await new Promise((k) => setTimeout(k, SLOW)); await r.continue(); });
  await fresh();
  await p.waitForFunction(() => document.querySelector(".sky-ready-n")?.textContent === "5" && !document.querySelector(".panel-was")); await p.waitForTimeout(350); await shot("1-five");
  await p.waitForFunction(() => document.querySelector(".sky-ready-n")?.textContent === "2"); await shot("2-two");
  await p.waitForSelector(".sky-answer"); const focus = await p.evaluate(() => document.activeElement?.className); await p.waitForTimeout(700); await shot("3-box");
  const l = await log(), at = Object.fromEntries(l.map(([k, t]) => [k, t]));
  ok(tag, "counts 5 to 1, then 30", l.map(([k]) => k).filter((k, i, a) => a.indexOf(k) === i && k !== "-").slice(0, 6).join() === "r5,r4,r3,r2,r1,s30", l.map(([k]) => k).join(" "));
  ok(tag, "4 seconds from 4 to the start", Math.abs(at.s30 - at.r4 - 4000) < 700, `${at.s30 - at.r4} ms, with the town redrawn for the new card`);
  ok(tag, "never with the loading scene up", !l.some(([k, , load]) => load && /^r[0-4]|^s/.test(k)));
  ok(tag, "the box is ready to type in", /sky-answer/.test(focus), focus);
  const told = await p.evaluate(() => window.__said);
  ok(tag, "said once", told.filter((x) => /Starts in/.test(x)).join() === "Starts in 5 seconds", told.join(" | "));
  ok(tag, "one clock asked for, none begun early", (process.env.STILL && !asked.length) || asked.map((a) => a[0]).join() === "ready", asked.map((a) => a[1]).join(" "));
  await p.fill(".sky-answer", "zzqx"); const before = await sec(); await p.keyboard.press("Enter"); await p.waitForSelector(".sky-miss", { timeout: 20000 });
  ok(tag, `an answer sent on a slow line costs nothing (${SLOW} ms)`, before - (await sec()) <= 1, `${before} to ${await sec()}`);
  await p.unroute("**/ready");
  // 2. A tap starts it early, and the server is told.
  await fresh(); await p.waitForFunction(() => document.querySelector(".sky-ready-n")?.textContent === "4");
  const t0 = Date.now(); await (phone ? p.tap(".sky-turn .btn-play") : p.click(".sky-turn .btn-play")); await p.waitForSelector(".sky-answer"); const opened = Date.now() - t0;
  await p.waitForTimeout(400); ok(tag, "a tap opens the box at once", opened < 400 && (await sec()) >= 29, `${opened} ms, ${await sec()} s`);
  ok(tag, "and starts the server's clock", asked.some((a) => a[0] === "begin" && a[2] - t0 < 400));
  // 3. A reload while it counts, and one after it.
  await fresh(); await p.waitForFunction(() => document.querySelector(".sky-ready-n")?.textContent === "4"); 
  const k0 = await p.evaluate((d) => JSON.parse(sessionStorage.getItem(`stackly-skyline-run-${d}`)).seen.at, day);
  const fair = (x) => (x.r !== null ? Math.abs(5.5 - x.gone - +x.r) < 1.2 : Math.abs(35.5 - x.gone - x.s) < 1.2), tell = (x) => `${x.gone.toFixed(1)} s after it began: ${x.r !== null ? `Ready ${x.r}` : `${x.s} left`}`;
  await p.reload(); await p.waitForFunction(() => document.querySelector(".sky-ready-n") || document.querySelector(".sky-timer-n"), null, { timeout: 60000 }); await p.waitForTimeout(300); const x1 = await age(); await shot("4-reloaded");
  ok(tag, "a reload gives no new five seconds", fair(x1) && k0 === (await p.evaluate((d) => JSON.parse(sessionStorage.getItem(`stackly-skyline-run-${d}`)).seen.at, day)), tell(x1));
  await p.waitForSelector(".sky-answer", { timeout: 9000 });
  await p.evaluate(() => { location.hash = "#/"; }); await p.waitForTimeout(1500); await p.evaluate((d) => { location.hash = `#/skyline?day=${d}`; }, day);
  await p.waitForFunction(() => document.querySelector(".sky-timer-n"), null, { timeout: 60000 }); await p.waitForTimeout(1500); const x2 = await age();
  ok(tag, "leaving and coming back gives none either", fair(x2), tell(x2));
  // 4. Another tab on top.
  await fresh(); await p.waitForFunction(() => document.querySelector(".sky-ready-n")?.textContent === "4"); const h0 = Date.now() - 1000;
  const other = await c.newPage(); await other.goto("about:blank"); await other.bringToFront(); await other.waitForTimeout(6000); await p.bringToFront(); await p.waitForTimeout(300); await other.close();
  const s3 = await sec(); ok(tag, "another tab doesn't stop it", Math.abs(35 - (Date.now() - h0) / 1000 - s3) < 1.3, `${((Date.now() - h0) / 1000).toFixed(1)} s on: ${s3} left`);
  // 5. Without the clock.
  await p.evaluate(() => localStorage.setItem("stackly-skyline-noclock", "on")); await fresh(); await p.waitForTimeout(7000); await shot("5-no-clock");
  ok(tag, "without the clock nothing counts or starts", (await num()) === null && !!(await p.$(".sky-turn .btn-play")) && asked.length === 0);
  await p.locator(".sky-turn .btn-play").click(); await p.waitForSelector(".sky-answer"); ok(tag, "and Ready still works", Number.isNaN(await sec()));
  await c.close();
}
await b.close();
console.log(bad ? `${bad} problems` : "no problems"); process.exit(bad ? 1 : 0);
