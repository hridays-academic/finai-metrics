// Phase 28: every page in the step style, day and night, wide and narrow. Also the smoke pass on a preview: nothing is
// written (every POST, PUT and DELETE is refused, except Skyline's own play calls, which save nothing signed out).
//   node scripts/skyline/contrast.mjs [base]
// Reports page errors, failed calls, sideways overflow, text under 4.5:1 (3:1 for large text) and panels whose text touches the edge.
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://127.0.0.1:5173";
const [DAY, WORDS] = process.env.DAY === "1" ? [1, ["dhobi", "jingle", "sugar", "the moon", "glass"]] : [4, ["ice cream", "cleaner", "blacksmith", "street lights", "shop cat"]]; // DAY=1: a company day
const PAGES = ["skyline", `skyline?day=${DAY}`, "practice", "league", "research", "boards", "me", "learn", "sounds", "privacy", "terms", "nothing"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist"] });
const audit = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(",").map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const over = (a, c) => [0, 1, 2].map((i) => a[i] * a[3] + c[i] * (1 - a[3])).concat(1);
  // A stepped shape is a picture with one flat colour inside: read it from the shape's own fill.
  const fill = (el) => {
    const cs = getComputedStyle(el);
    const c = parse(cs.backgroundColor);
    const m = decodeURIComponent(cs.borderImageSource).match(/fill=['"](#[0-9a-f]{6})['"]/gi);
    if (m && cs.borderImageSlice.includes("fill")) { const h = m[m.length - 1].match(/#([0-9a-f]{6})/i)[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1); }
    return c;
  };
  const out = [];
  const canvas = document.querySelector("canvas");
  // The page's own colour, wherever it's painted (often a layer behind the page, not a parent).
  const probe = document.body.appendChild(Object.assign(document.createElement("i"), { style: "background: var(--page)" }));
  const page = parse(getComputedStyle(probe).backgroundColor);
  probe.remove();
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue; // the whole page, not only the first screen
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) < 0.9) continue;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(" ");
    if (cs.borderImageSource !== "none" && r.width > 220) {
      const walk = document.createTreeWalker(el, 4);
      let left = 99, n;
      while ((n = walk.nextNode())) if (n.textContent.trim()) { const q = document.createRange(); q.selectNodeContents(n); const w = q.getBoundingClientRect(); if (w.width > 2 && w.height > 2 && !n.parentElement.closest(".visually-hidden")) left = Math.min(left, w.left - r.left); }
      if (left < 6) out.push(`TIGHT .${String(el.className).slice(0, 50)} text ${Math.round(left)}px from the edge`);
    }
    if (!text || el.closest(".visually-hidden, [aria-hidden=true], :disabled")) continue;
    let bg = null;
    const stack = [];
    for (let e = el; e; e = e.parentElement) { const c = fill(e); if (c && c[3] > 0) { stack.push(c); if (c[3] > 0.98) { bg = c; break; } } }
    if (!bg) { if (canvas) continue; bg = page; stack.push(bg); }
    let under = stack.pop();
    while (stack.length) under = over(stack.pop(), under);
    const fg = over(parse(cs.color) ?? [0, 0, 0, 1], under);
    const [x, y] = [lum(fg), lum(under)].sort((p, q) => q - p);
    const ratio = (x + 0.05) / (y + 0.05);
    const px = parseFloat(cs.fontSize);
    if (ratio < (px >= 24 || (px >= 18.6 && Number(cs.fontWeight) >= 700) ? 3 : 4.5)) out.push(`LOW ${ratio.toFixed(1)} "${text.slice(0, 40)}" .${String(el.className).slice(0, 40)} ${cs.color}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push(`WIDE by ${document.documentElement.scrollWidth - innerWidth}px`);
  return [...new Set(out)];
};
let bad = 0;
const run = async (mode, width, height) => {
  const ctx = await b.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: "reduce" });
  await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
  await ctx.route("**/api/**", (r) => (r.request().method() === "GET" || /\/api\/skyline\/days\/\d+\//.test(r.request().url()) ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  let at = "";
  const say = (x) => { bad++; console.log(`${mode} ${width} ${at}: ${x}`); };
  p.on("pageerror", (e) => say(`ERROR ${e.message}`));
  p.on("response", (r) => { if (r.status() >= 500 || (r.status() === 404 && !/api/.test(r.url()))) say(`${r.status()} ${r.url()}`); });
  for (const n of PAGES) {
    at = n;
    await p.goto(`${base}/#/${n}`);
    await p.waitForTimeout(1000);
    for (const x of await p.evaluate(audit)) say(x);
  }
  // A whole day: a refused try, the four kinds of result, the card and the score.
  at = "a turn";
  await p.goto(`${base}/#/skyline?day=${DAY}`);
  await p.reload();
  await p.click(".sky-intro .btn-play");
  for (const [i, a] of WORDS.entries()) {
    await p.click(".sky-turn .btn-play");
    if (i === 0) {
      await p.fill(".sky-answer", "banana");
      await p.keyboard.press("Enter");
      await p.waitForSelector(".sky-miss");
      for (const x of await p.evaluate(audit)) say(x);
    }
    await p.fill(".sky-answer", a);
    await p.keyboard.press("Enter");
    await p.waitForSelector(".sky-result", { state: "attached" });
    await p.waitForTimeout(1550);
    at = `result ${i + 1}`;
    for (const x of await p.evaluate(audit)) say(x);
    await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
    if (i < 4) await p.waitForSelector(".sky-turn .btn-play");
  }
  for (const s of [".sky-card", ".sky-end"]) { at = s; await p.waitForSelector(s, { timeout: 15000 }); await p.waitForTimeout(s === ".sky-end" ? 1200 : 100); for (const x of await p.evaluate(audit)) say(x); await p.evaluate(() => document.querySelector(".sky-card .btn")?.click()); }
  await ctx.close();
};
for (const [w, h] of [[1440, 900], [390, 844]]) await Promise.all(["light", "dark"].map((m) => run(m, w, h)));
console.log(bad ? `${bad} to look at` : `clean: ${PAGES.length} pages and a whole day, day and night, two sizes`);
await b.close();
