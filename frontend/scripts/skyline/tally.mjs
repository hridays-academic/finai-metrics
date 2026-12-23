// Which things the corners of one picture belong to: node scripts/skyline/tally.mjs "<lab query>" …
import { chromium } from "playwright";
const b = await chromium.launch({ headless: true, executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
for (const q of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:5173/scripts/skyline/lab.html?q=high&${q}`);
  await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
  await p.waitForTimeout(5000);
  const r = await p.evaluate(() => {
    const w = window.world, L = w.land, by = {};
    const name = (o) => {
      for (let a = o; a; a = a.parent) {
        for (const [n, c] of Object.entries(L.crowds)) if (c.root === a) return "crowd " + n;
        if (a === L.folk.root) return "folk"; if (a === w.stage) return "stage"; if (w.plane && a === w.plane.root) return "plane";
        if (a === w.featureRoot) return "features"; if (a === w.coins.root) return "coins"; if (a === w.rebuild.root) return "rebuild"; if (a === w.sky.root) return "sky"; if (a === w.deck) return "deck"; if (a === L.root) return "land " + o.name;
      }
      return "other " + (o.name || o.parent?.name || o.type);
    };
    w.scene.traverseVisible((o) => { if (!o.geometry) return; const g = o.geometry, n = ((g.index?.count ?? g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1) * (o.isPoints ? 0 : 1); const k = name(o); by[k] = (by[k] ?? 0) + n; });
    return Object.entries(by).sort((a, c) => c[1] - a[1]).filter((v) => v[1] > 2000).map(([k, n]) => k + " " + Math.round(n / 1000) + "k").join(", ");
  });
  console.log(q, "\n  ", r); await p.close();
}
await b.close();
