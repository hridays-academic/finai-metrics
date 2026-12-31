// Phase 34: looks for faults in every scene the game can show. Needs the dev server (npx vite) on 5173.
//   node scripts/skyline/faults.mjs <checks> [levels=all] [feats=none|each|mix] [out folder] [mode=light]
// PLACE=harbour looks at another place (phase 36).
// checks: flicker,backs,turn,touch,float,people (or all). See faults-lab.js for how each one works.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [checks = "all", lv = "all", feats = "none", out = "faults-out", mode = "light"] = process.argv.slice(2);
const want = (c) => checks === "all" || checks.split(",").includes(c);
const LOW = [0, 1, 3, 5, 8, 11, 14, 18, 22];
const NAMES = ["shed", "stall", "shop", "store", "factory", "tower", "mansion", "spire", "skyline"];
const levels = lv === "all" ? LOW : lv.split(",").map(Number);
if (levels.some(Number.isNaN)) throw new Error("levels are numbers: 0,1,3,5,8,11,14,18,22");
mkdirSync(out, { recursive: true });
const [vw, vh, dpr] = (process.env.SIZE ?? "1440x900@1").match(/[\d.]+/g).map(Number);
const views = JSON.parse(process.env.VIEWS ?? "[[0,0,1],[-24,0,1],[24,0,1],[-12,3,0.6],[12,14,1.5],[0,6,3.2]]");
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const report = [];
const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr });
p.on("pageerror", (x) => console.log("ERR", String(x).slice(0, 300)));
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?q=high&still=1&named=1&level=${levels[0]}&mode=${mode}${process.env.PLACE ? `&place=${process.env.PLACE}` : ""}${process.env.HOUR ? `&hour=${process.env.HOUR}` : ""}`);
await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
await p.waitForFunction(() => Object.values(window.world.land.crowds).every((c) => c.parcel.sizes[0]) && window.world.upgrades.model && window.world.plane, null, { timeout: 90000 });
await p.waitForTimeout(500);
await p.evaluate(async () => { window.F = (await import("/scripts/skyline/faults-lab.js")).make(window.world); });
// (A pile of coins as large as a day that far along has: phase 35.)
const PILE = { 0: [], 1: [2], 3: [1], 5: [0], 8: [0, 1], 11: [0, 1, 2], 14: [0, 0, 1], 18: [0, 0, 0, 1], 22: [0, 0, 0, 0, 0] };
const scenes = [];
// Meant to be so (phase 36): wings on their bird, boats in the water and tied to their pier, a pier's piles in the sea bed.
const MEANT = {
  touch: /gull.*gullwing|own:(trawler|dory|yacht)\S* \| town:(jetty|crates)|town:(jetty|crates)\S* \| own:(trawler|dory|yacht)|jetty\S* \| town:(jetty|crates)|crates\S* \| town:jetty/,
  float: /slump|town:(bank[abc]|skyroots|skycrystal)|own:(airship|skybirds|drift|skypebble)|town:jetty|own:(trawler|dory|yacht|ferry|gull|kite|shikara|camelleg)|town:shikara|(shed|stall)-|"Mesh"|cars:/,
};
for (const level of levels) {
  if (feats === "none") scenes.push([level, [], []]);
  if (feats === "each") for (let t = 0; t < 4; t++) scenes.push([level, [t, t, t, t, t], PILE[level] ?? [0, 1, 2]]);
  if (feats === "mix") for (let t = 0; t < 4; t++) scenes.push([level, [t, (t + 1) % 4, (t + 2) % 4, (t + 3) % 4, t], PILE[level] ?? [0, 1, 2]]);
}
for (const [level, f, tiers] of scenes) {
  const type = LOW.filter((l) => l <= level).length - 1;
  await p.evaluate(async (t) => { await window.world.heroes.load(t); }, type);
  await p.evaluate(([level, features, tiers]) => { window.world.world({ level, features, tiers }); window.world.lux.stillOld = true; }, [level, f, tiers]);
  await p.waitForTimeout(150);
  const tag = `${NAMES[type]}${level !== LOW[type] ? `+${level}` : ""}${f.length ? ` f${f.join("")}` : ""}`;
  for (const [yaw, rise, pull] of views) {
    for (const c of ["flicker", "backs"]) {
      if (!want(c)) continue;
      const g = await p.evaluate(([y, r, q, c]) => { window.F.stand(y, r, q); return window.F[c](30); }, [yaw, rise, pull, c]);
      for (const s of g.spots) report.push({ check: c, scene: tag, view: [yaw, rise, pull].join("/"), ...s });
      if (process.env.PICS && g.total > 20) writeFileSync(`${out}/${c}-${tag.replace(/ /g, "_")}-${[yaw, rise, pull].join("_")}.jpg`, Buffer.from((await p.evaluate(() => window.F.picture())).split(",")[1], "base64"));
      if (process.env.CROPS && g.spots.length) writeFileSync(`${out}/close-${c}-${tag.replace(/ /g, "_")}-${[yaw, rise, pull].join("_")}.jpg`, Buffer.from((await p.evaluate((s) => window.F.crops(s), g.spots)).split(",")[1], "base64"));
      console.log(`${tag.padEnd(16)} ${c} ${String([yaw, rise, pull]).padEnd(10)} ${g.total} px`, g.spots.slice(0, +(process.env.TOP ?? 5)).map((s) => `\n      ${s.n}px d${s.d} [${s.at}] ${s.what}`).join(""));
    }
  }
  if (want("turn")) for (const pull of JSON.parse(process.env.PULLS ?? "[1,0.6]")) {
    const g = await p.evaluate((pull) => window.F.turn({ pull }), pull);
    if (process.env.CROPS && g.shimmer.length + g.pop.length) writeFileSync(`${out}/turn-${tag.replace(/ /g, "_")}-${pull}-${mode}.jpg`, Buffer.from(g.sheet.split(",")[1], "base64"));
    for (const k of ["shimmer", "pop"]) report.push(...g[k].map((x) => ({ check: k, scene: tag, pull, ...x })));
    console.log(`${tag.padEnd(16)} turn x${pull}: ${g.shimmer.length} shimmers, ${g.pop.length} pops in ${g.frames} frames${g.cam[0] === g.cam[0] ? "" : " (NO CAMERA)"}`, ["shimmer", "pop"].flatMap((k) => g[k].slice(0, +(process.env.TOP ?? 5)).map((x) => `\n      ${k} ${x.n} yaw ${x.yaw} d${x.d} [${x.at}] ${x.what}`)).join(""));
  }
  for (const c of ["touch", "float", "people"]) {
    if (!want(c)) continue;
    const all = await p.evaluate(([c]) => { window.F.stand(0, 0, 1); return window.F[c](); }, [c]);
    const g = all.filter((x) => !MEANT[c]?.test(c === "touch" ? x.id : JSON.stringify(x)));
    report.push(...g.map((x) => ({ check: c, scene: tag, ...(Array.isArray(x) ? { id: x[0], n: x[1] } : x) })));
    console.log(`${tag.padEnd(16)} ${c}: ${g.length}`, g.slice(0, +(process.env.TOP ?? 5) * 5).map((x) => `\n      ${c === "touch" ? `${x.n} ${x.id}  ${x.lo} to ${x.hi}` : JSON.stringify(x)}`).join(""));
  }
}
writeFileSync(`${out}/${checks}-${feats}-${mode}.json`, JSON.stringify(report, null, 1));
await b.close();
