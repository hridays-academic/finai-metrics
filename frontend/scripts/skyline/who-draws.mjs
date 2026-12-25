// who-draws.mjs "<lab query>" : what the triangles of one picture go to, by crowd, kind and size.
import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => { console.log("ERR", String(e.stack ?? e).slice(0, 500)); process.exit(1); });
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?q=high&still=1&named=1&${process.argv[2]}`);
await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
await p.waitForFunction(() => Object.values(window.world.land.crowds).filter((c) => c.parcel).every((c) => c.parcel.sizes[0]), null, { timeout: 60000 });
await p.waitForTimeout(1500);
const r = await p.evaluate(() => {
  const out = [];
  for (const [c, crowd] of Object.entries(window.world.land.crowds)) for (const [name, k] of crowd.kinds) k.sets.forEach((sets, q) => sets.forEach((s) => { const n = s.mesh.geometry.instanceCount ?? s.mesh.count ?? 0; const t = (s.mesh.geometry.index?.count ?? s.mesh.geometry.attributes.position.count) / 3; const m = s.mesh.count ?? n; if (m > 0 && s.mesh.visible !== false) out.push([`${c}/${name}${q}`, m, Math.round(t), Math.round((m * t) / 1000)]); }));
  return out.sort((a, b) => b[3] - a[3]);
});
console.log("total k", r.reduce((a, x) => a + x[3], 0)); for (const x of r.slice(0, 26)) console.log(x.join("  "));
await b.close();
