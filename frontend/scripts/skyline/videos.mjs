// Phase 25: videos for the vault. node scripts/skyline/videos.mjs <base> <out> [results|day]
// results: the five results on turn 1 at 1440 (100, 85, 50, 25, then the clock running out for 0).
// day: the whole typed day (five turns and the ending) at 390x844 with a keyboard-height panel open while typing.
import { chromium } from "playwright";
import { mkdirSync, renameSync } from "node:fs";
const [base, out, which = "results,day"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
async function open(w, h, name, mode = "light") {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: w, height: h } } });
  await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
  const p = await ctx.newPage();
  await p.goto(`${base}/#/skyline?day=1`);
  await p.waitForTimeout(3500);
  return { ctx, p, done: async () => { const v = p.video(); await ctx.close(); renameSync(await v.path(), `${out}/${name}.webm`); } };
}
async function ready(p) {
  await p.locator(".sky-intro .btn-play").click();
  await p.waitForTimeout(1000);
  await p.locator(".sky-turn .btn-play").click();
  await p.waitForTimeout(700);
}
async function kb(p, on) {
  await p.evaluate((on) => {
    document.getElementById("fake-kb")?.remove();
    document.documentElement.dataset.kbTest = "1";
    document.documentElement.style.setProperty("--kb", on ? "336px" : "0px");
    if (!on) return;
    const k = document.createElement("div");
    k.id = "fake-kb";
    k.textContent = "keyboard";
    k.style.cssText = "position:fixed;left:0;right:0;bottom:0;height:336px;background:#d1d4db;z-index:99999;border-top:1px solid #aaa;color:#888;font:14px system-ui;display:grid;place-items:center";
    document.body.appendChild(k);
    window.visualViewport.dispatchEvent(new Event("resize"));
  }, on);
  await p.waitForTimeout(900);
}
async function type(p, text) {
  await p.locator(".sky-answer").focus();
  await p.locator(".sky-answer").fill("");
  await p.locator(".sky-answer").pressSequentially(text, { delay: 90 });
  await p.waitForTimeout(300);
  await p.locator(".sky-send").click();
}
if (which.includes("results")) {
  for (const [name, text] of [["r100", "dhobi"], ["r85", "door to door"], ["r50", "market"], ["r25", "shop"], ["r0", ""]]) {
    const s = await open(1440, 900, name);
    await ready(s.p);
    if (text) {
      await type(s.p, text);
      await s.p.waitForTimeout(4000);
    } else {
      await s.p.waitForTimeout(33000);
    }
    await s.done();
    console.log("recorded", name);
  }
}
if (which.includes("day")) {
  // Phase 26: all five typed turns (a slip, a refused try, a 25-level answer), the building growing, then the street and the reveal.
  const s = await open(390, 844, "day-390", "dark");
  const p = s.p;
  await p.waitForTimeout(800);
  await ready(p);
  const turns = [["door to dor"], ["the moon", "free smaples"], ["bath soap"], ["cut costs"], ["glass"]];
  for (const [i, tries] of turns.entries()) {
    if (i > 0) {
      await p.locator(".sky-turn .btn-play").click();
      await p.waitForTimeout(700);
    }
    await kb(p, true);
    for (const [j, text] of tries.entries()) {
      await type(p, text);
      await p.waitForTimeout(j < tries.length - 1 ? 1500 : 500);
    }
    await kb(p, false);
    await p.waitForTimeout(4200);
    await p.locator(".answer-bar-continue").click();
    await p.waitForTimeout(i < 4 ? 4500 : 12500);
  }
  await p.mouse.wheel(0, 600);
  await p.waitForTimeout(2000);
  await s.done();
  console.log("recorded day-390");
}
await b.close();
