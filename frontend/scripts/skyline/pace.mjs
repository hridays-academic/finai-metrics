// Phase 27: pictures a second of the world alone, resting and during a 100.
// node scripts/skyline/pace.mjs [q=low] [levels=0,8,15,22] [sizes]   GL=metal for this Mac's GPU; otherwise SwiftShader with the CPU slowed 2x (the weak stand-in).
import { chromium } from "playwright";
const [q = "low", levels = "0,8,15,22", sizes = "390x844,1440x900"] = process.argv.slice(2);
const metal = process.env.GL === "metal";
const args = metal ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
for (const size of sizes.split(",")) {
  const [width, height] = size.split("x").map(Number);
  for (const level of levels.split(",")) {
    const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 3 : 2 });
    const p = await ctx.newPage();
    if (!metal) await (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 2 });
    const box = width < 700 ? "0,0.08,1,0.42" : "0.03,0.1,0.62,0.84";
    await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?level=${level}&q=${q}&feats=0,0,0,0,0&tiers=0,0,0,0&box=${box}&mode=${process.env.MODE ?? "light"}`);
    await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    const r = await p.evaluate(async (top) => {
      const w = window.world;
      const at = [];
      const d = w.draw.bind(w);
      w.draw = () => { at.push(performance.now()); d(); };
      const rate = (a, z) => {
        const f = at.filter((t) => t >= a && t <= z);
        const g = f.slice(1).map((t, i) => t - f[i]).sort((x, y) => x - y);
        return { fps: Math.round(((f.length - 1) / (f[f.length - 1] - f[0])) * 1000), p95: Math.round(g[Math.floor(g.length * 0.95)] ?? 0) };
      };
      w.__busy = true;
      const s = performance.now();
      await new Promise((ok) => setTimeout(ok, 2500));
      const rest = rate(s, performance.now());
      const s2 = performance.now();
      await w.result(5, 0, Math.min(25, top + 3));
      return { rest, hundred: rate(s2, performance.now()), ...w.stats() };
    }, Number(level));
    console.log(size, "level", level, JSON.stringify(r));
    await ctx.close();
  }
}
await b.close();
