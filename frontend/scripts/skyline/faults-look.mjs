// Phase 34: pictures for looking at with your own eyes. Needs the dev server on 5173 (or BASE).
//   node scripts/skyline/faults-look.mjs <out folder> [levels=all] [feats=none|each|mix|0123 digits] [modes=light,dark] [VIEWS as faults.mjs]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [out, lv = "all", feats = "none", modes = "light"] = process.argv.slice(2);
const LOW = [0, 1, 3, 5, 8, 11, 14, 18, 22];
const levels = lv === "all" ? LOW : lv.split(",").map(Number);
if (levels.some(Number.isNaN)) throw new Error("levels are numbers: 0,1,3,5,8,11,14,18,22");
const views = JSON.parse(process.env.VIEWS ?? "[[0,0,1]]");
const [w, h] = (process.env.SIZE ?? "960x640").split("x").map(Number);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const mode of modes.split(",")) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on("pageerror", (x) => console.log("ERR", String(x).slice(0, 300)));
  await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?q=high&still=1&named=1&level=${levels[0]}&mode=${mode}${process.env.HOUR ? `&hour=${process.env.HOUR}` : ""}`);
  await p.waitForFunction(() => window.ready && Object.values(window.world.land.crowds).every((c) => c.parcel.sizes[0]) && window.world.upgrades.model && window.world.plane, null, { timeout: 90000 });
  await p.waitForTimeout(400);
  const sets = feats === "none" ? [[]] : feats === "each" ? [0, 1, 2, 3].map((t) => [t, t, t, t, t]) : feats === "mix" ? [0, 1, 2, 3].map((t) => [t, (t + 1) % 4, (t + 2) % 4, (t + 3) % 4, t]) : feats.split(",").map((f) => [...f].map((c) => (c === "-" ? null : +c)));
  for (const level of levels) for (const f of sets) for (const [yaw, rise, pull] of views) {
    const url = await p.evaluate(async ([level, f, yaw, rise, pull]) => {
      const e = window.world;
      await e.heroes.load(e.constructor && [0, 1, 3, 5, 8, 11, 14, 18, 22].filter((l) => l <= level).length - 1);
      const key = level + f.join();
      if (window.key !== key) { e.world({ level, features: f, tiers: f.length ? [0, 1, 1, 2, 0] : [] }); window.key = key; await new Promise((ok) => setTimeout(ok, 200)); }
      e.yaw = (yaw * Math.PI) / 180; e.view.rise = (rise * Math.PI) / 180; e.view.pull = pull; e.boxAt = null;
      e.placeCamera(); e.camera.updateMatrixWorld(); e.shadowDirty = true; e.draw();
      const c = document.createElement("canvas"), s = e.renderer.domElement;
      c.width = s.width; c.height = s.height; c.getContext("2d").drawImage(s, 0, 0);
      return c.toDataURL("image/jpeg", 0.88);
    }, [level, f, yaw, rise, pull]);
    writeFileSync(`${out}/${mode}-${String(level).padStart(2, "0")}-${f.map((x) => x ?? "-").join("") || "none"}-${yaw}_${rise}_${pull}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  }
  await p.close();
}
await b.close();
