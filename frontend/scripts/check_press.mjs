// Phase 20 check: every button, link-button, tab, switch and handle on every
// page has a press state (CDP forces :active and the look must change) and a
// hit area of at least 44 x 44 (its layout box, or an invisible ::before ring).
// Exempt: inline text links inside sentences, and disabled controls.
// Usage: STACKLY_TEST_TOKEN=<a local student's token> node scripts/check_press.mjs <report.txt> [base]
//   base defaults to http://localhost:5173 (the dev server against a local API).
//   PW_CHROMIUM=<path> picks a Chromium build if Playwright's own is missing.
import { chromium } from "playwright";
import fs from "node:fs";
const TOKEN = process.env.STACKLY_TEST_TOKEN ?? "";
const BASE = process.argv[3] ?? "http://localhost:5173";
const PAGES = [["home", "#/", true], ["home-out", "#/", false], ["ripple", "#/ripple", true], ["skyline", "#/skyline?day=1", false], ["practice", "#/practice", true], ["practice-round", "#/practice/0757ac", true],
  ["league", "#/league", true], ["event", "#/event/1", true], ["results", "#/results/5", true], ["research", "#/research", true], ["boards", "#/boards", true],
  ["me", "#/me", true], ["learn", "#/learn", false], ["schools", "#/schools", false], ["classes", "#/classes", true], ["shop", "#/shop", true], ["admin", "#/admin", true], ["notfound", "#/nope", false]];
const SEL = 'button, a.btn, [role="tab"], [role="switch"], [role="slider"], .nav-tab, .link-button, summary, a.ripple-past-item';
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const lines = [];
let total = 0, noPress = 0, small = 0;
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const [name, hash, signed] of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
    await ctx.addInitScript(([t, s]) => { localStorage.setItem("stackly_guide_seen", "1"); if (s) localStorage.setItem("stackly_auth_token", t); }, [TOKEN, signed]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/${hash}`);
    await p.waitForTimeout(2200);
    const info = await p.evaluate((sel) => {
      const out = [];
      document.querySelectorAll(sel).forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || el.closest("[aria-hidden='true'],[inert]")) return;
        el.setAttribute("data-pchk", String(i));
        const b = getComputedStyle(el, "::before");
        const ring = b.content !== "none" && b.position === "absolute" ? [parseFloat(b.width) || 0, parseFloat(b.height) || 0] : [0, 0];
        const inline = el.tagName === "A" && cs.display === "inline";
        const label = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
        out.push({ i, cls: `${el.tagName.toLowerCase()}.${String(el.className).split(" ").filter(Boolean).slice(0, 2).join(".")}`, label, w: el.offsetWidth ?? r.width, h: el.offsetHeight ?? r.height, ring, inline, disabled: el.disabled || el.getAttribute("aria-disabled") === "true" });
      });
      return out;
    }, SEL);
    const cdp = await ctx.newCDPSession(p);
    await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
    const doc = await cdp.send("DOM.getDocument", { depth: -1 });
    const props = ["transform", "filter", "box-shadow", "background-color", "opacity", "translate", "scale"];
    const seen = new Set();
    for (const it of info) {
      if (it.disabled) continue;
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: `[data-pchk="${it.i}"]` });
      if (!nodeId) continue;
      // A handle's look lives on its knob (a child): check that too.
      const knob = (await cdp.send("DOM.querySelector", { nodeId, selector: ".g2-knob, .range-slab-knob" })).nodeId;
      const styleOf = async (id) => { const { computedStyle } = await cdp.send("CSS.getComputedStyleForNode", { nodeId: id }); return props.map((k) => computedStyle.find((c) => c.name === k)?.value).join("|"); };
      const get = async () => (await styleOf(nodeId)) + (knob ? "#" + (await styleOf(knob)) : "");
      const before = await get();
      await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
      await p.waitForTimeout(30);
      const after = await get();
      await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
      const pressOk = before !== after;
      const hitOk = it.inline || (Math.max(it.w, it.ring[0]) >= 43.5 && Math.max(it.h, it.ring[1]) >= 43.5);
      total++;
      const key = `${it.cls} ${it.label}`;
      if (!pressOk || !hitOk) {
        if (!pressOk) noPress++;
        if (!hitOk) small++;
        if (!seen.has(key)) lines.push(`${name} ${w}: ${key} ${!pressOk ? "NO-PRESS" : ""} ${!hitOk ? `SMALL ${Math.round(it.w)}x${Math.round(it.h)}` : ""}`);
        seen.add(key);
      }
    }
    await ctx.close();
  }
}
await browser.close();
const summary = `checked ${total} controls; no press state: ${noPress}; under 44 px: ${small}`;
fs.writeFileSync(process.argv[2], summary + "\n" + lines.join("\n") + "\n");
console.log(summary);
console.log(lines.slice(0, 80).join("\n"));
process.exitCode = noPress + small > 0 ? 1 : 0;
