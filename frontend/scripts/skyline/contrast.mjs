// Phase 25: contrast and warm off-white check on Home and a typed turn (sign style).
// node scripts/skyline/contrast.mjs <base> [style=sign]
import { chromium } from "playwright";
const [base, style = "sign"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const audit = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(",").map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.9) return { c, e };
      if (getComputedStyle(e).backgroundImage.includes("url(")) return null;
    }
    return null;
  };
  const out = [];
  const warm = new Set();
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.opacity === "0") continue;
    const bgc = parse(cs.backgroundColor);
    if (bgc && bgc.a > 0.5 && bgc.b > 200 && bgc.r - bgc.b > 8 && bgc.r >= bgc.g) warm.add(`${el.className || el.tagName} ${cs.backgroundColor}`);
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own) {
      const bg = bgOf(el);
      if (!bg) continue;
      const fg = parse(cs.color);
      const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
      const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
      const k = ratio(fg, bg.c);
      if (k < need) out.push(`TEXT ${k.toFixed(2)} < ${need}: "${el.textContent.trim().slice(0, 30)}" (${el.className})`);
    }
    if (el.matches("input, button, .btn, .sky-timer") && !el.matches(".link-button")) {
      const bc = parse(cs.borderTopColor), bw = parseFloat(cs.borderTopWidth);
      const parentBg = bgOf(el.parentElement);
      if (!parentBg) continue;
      const fill = parse(cs.backgroundColor);
      const edge = bw > 0 && bc && bc.a > 0.5 ? ratio(bc, parentBg.c) : 0;
      const face = fill && fill.a > 0.9 ? ratio(fill, parentBg.c) : 0;
      if (Math.max(edge, face) < 3) out.push(`EDGE ${Math.max(edge, face).toFixed(2)} < 3: ${el.tagName}.${el.className} "${(el.textContent || el.placeholder || "").trim().slice(0, 20)}"`);
    }
  }
  return { out, warm: [...warm] };
};
for (const mode of ["light", "dark"]) {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((m) => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", m); }, mode);
    const p = await ctx.newPage();
    const report = async (tag) => { const r = await p.evaluate(audit); console.log(`${mode} ${w} ${tag}: ${r.out.length} problems${r.warm.length ? `, warm: ${r.warm.join("; ")}` : ""}`); r.out.forEach((x) => console.log("   ", x)); };
    await p.goto(`${base}/?style=${style}#/`);
    await p.waitForTimeout(2500);
    await report("home");
    await p.goto(`${base}/?style=${style}#/skyline?day=1`);
    await p.waitForTimeout(3000);
    await report("intro");
    try {
      await p.locator(".sky-intro .btn-play").click({ timeout: 8000 });
    } catch {
      await p.screenshot({ path: `${process.env.DBG || "/tmp"}/contrast-stuck-${mode}-${w}.png` });
      console.log(`${mode} ${w}: Play not found; reloading`, await p.evaluate(() => document.querySelector(".sky-panel")?.innerText.slice(0, 120)));
      await p.reload();
      await p.waitForTimeout(3000);
      await p.locator(".sky-intro .btn-play").click();
    }
    await p.waitForTimeout(800);
    await p.locator(".sky-turn .btn-play").click();
    await p.waitForTimeout(800);
    await p.locator(".sky-answer").fill("dhob");
    await report("question");
    await p.locator(".sky-send").click();
    await p.waitForTimeout(3000);
    await report("result");
    await ctx.close();
  }
}
await b.close();
