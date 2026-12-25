// The place standard (docs/claude/design-system.md): the same pictures of every place, to lay beside the green village.
//   node scripts/skyline/standard.mjs <out> [places] [modes] [shots] [WxH]      Local dev server only.
//   shots: 0, 11, 25 (levels), f50, f100 (a moment in a flight)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, places = "village,harbour,snow,desert,bazaar", modes = "light,dark", shots = "0,11,25,f50,f100", size = "1440x900"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const place of places.split(","))
  for (const mode of modes.split(",")) {
    const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR ?? 1) })).newPage();
    const log = new Set();
    p.on("pageerror", (e) => log.add(`ERR ${e.message}`));
    p.on("console", (m) => /error|warn/.test(m.type()) && !/Failed to load/.test(m.text()) && log.add(m.text().slice(0, 700)));
    await p.addInitScript(() => {
      const real = performance.now.bind(performance);
      const raf = window.requestAnimationFrame.bind(window);
      let now = null;
      let queue = [];
      let id = 1e6;
      performance.now = () => now ?? real();
      window.requestAnimationFrame = (f) => (now === null ? raf((t) => (now === null ? f(t) : queue.push([id++, f]))) : (queue.push([id, f]), id++));
      window.hold = () => (now = real());
      window.step = (ms) => { now += ms; const run = queue; queue = []; for (const [, f] of run) f(now); };
    });
    const first = shots.split(",")[0].replace(/^f.*/, "8");
    await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?q=high&named=1&mode=${mode}&level=${first}${place === "village" ? "" : `&place=${place}`}${process.env.Q ?? ""}`);
    await p.waitForFunction("window.ready && window.world.plane", null, { timeout: 60000 }).catch(() => log.add("not ready"));
    await p.waitForFunction(() => Object.values(window.world.land.crowds).filter((c) => c.parcel).every((c) => c.parcel.sizes[0]), null, { timeout: 60000 }).catch(() => log.add("no close sizes"));
    let held = false;
    for (const s of shots.split(",")) {
      if (s[0] !== "f") {
        await p.evaluate((l) => window.world.world({ level: l, features: [], tiers: [] }), Number(s));
        await p.waitForTimeout(Number(process.env.WAIT ?? 1800));
      } else {
        const [tier, level, up, ks] = s === "f50" ? [2, 6, 2, [0.42]] : [0, 8, 5, [0.36, 0.62]];
        if (held) await p.waitForTimeout(100);
        await p.evaluate((l) => window.world.world({ level: l, features: [], tiers: [] }), level);
        if (!held) await p.waitForTimeout(1500);
        const all = await p.evaluate(async ([t, l]) => {
          const { flightLength } = await import("/src/lib/rise.ts");
          window.hold();
          for (let i = 0; i < 4; i++) window.step(16);
          window.over = false;
          window.world.result(1, t, l, () => undefined).then(() => (window.over = true));
          return flightLength(t) * 1000;
        }, [tier, level + up]);
        held = true;
        let done = 0;
        for (const [i, k] of ks.entries()) {
          for (; done < k * all; done += 1000 / 30) await p.evaluate(() => window.step(1000 / 30));
          await p.screenshot({ path: `${out}/${place}-${mode}-${s}${"ab"[i]}.png` });
        }
        for (let i = 0; i < 700 && !(await p.evaluate(() => window.over)); i++) await p.evaluate(() => window.step(1000 / 30));
        continue;
      }
      await p.screenshot({ path: `${out}/${place}-${mode}-${s}.png` });
    }
    console.log(place, mode, [...log].slice(0, 4).join("\n"));
    await p.context().close();
  }
await b.close();
