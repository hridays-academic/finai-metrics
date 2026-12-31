// Phase 46: how much ground a building needs: its foot, what every upgrade reaches, the largest pile of coins, and which part of the ground the first look shows.
//   node scripts/skyline/room.mjs [place]
import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?q=low&still=1&named=1&level=0${process.argv[2] ? `&place=${process.argv[2]}` : ""}`);
await p.waitForFunction(() => window.ready && window.world.upgrades.model, null, { timeout: 60000 });
const LOW = [0, 1, 3, 5, 8, 11, 14, 18, 22];
for (const [type, level] of LOW.entries()) {
  const r = await p.evaluate(async ([type, level]) => {
    const e = window.world;
    await e.heroes.load(type);
    const all = [1e9, 1e9, -1e9, -1e9];
    const each = [];
    for (let t = 0; t < 4; t++) {
      e.world({ level, features: [t, t, t, t, t], tiers: [0, 0, 0, 0, 0] });
      await new Promise((r) => setTimeout(r, 60));
      const V = e.camera.position.constructor;
      const box = [1e9, 1e9, -1e9, -1e9];
      const v = new V();
      for (const root of e.features?.root ? [e.features.root] : e.upgrades.root ? [e.upgrades.root] : [])
        root.traverse((o) => {
          if (!o.isMesh || !o.visible) return;
          o.geometry.computeBoundingBox();
          const q = o.geometry.boundingBox;
          o.updateWorldMatrix(true, false);
          for (let i = 0; i < 8; i++) {
            v.set(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z).applyMatrix4(o.matrixWorld);
            box[0] = Math.min(box[0], v.x); box[1] = Math.min(box[1], v.z); box[2] = Math.max(box[2], v.x); box[3] = Math.max(box[3], v.z);
          }
        });
      each.push(box.map((q) => +q.toFixed(1)));
    }
    const s = e.pileSpot(500);
    const o = e.built;
    e.camera.updateMatrixWorld();
    const see = [[-1, -1], [1, -1], [-1, -0.4], [1, -0.4]].map(([x, y]) => {
      const V = e.camera.position.constructor;
      const d = new V(x, y, 0.5).unproject(e.camera).sub(e.camera.position).normalize();
      const k = -e.camera.position.y / d.y;
      return k > 0 ? [+(e.camera.position.x + d.x * k).toFixed(1), +(e.camera.position.z + d.z * k).toFixed(1)] : null;
    });
    return { foot: o.foot.map((q) => +q.toFixed(1)), door: [o.door.x, o.door.z].map((q) => +q.toFixed(1)), pile: [s.x - s.wide, s.z - s.wide, s.x + s.wide, s.z + s.front].map((q) => +q.toFixed(1)), upgrades: each, see, cam: e.camera.position.toArray().map((q) => +q.toFixed(1)) };
  }, [type, level]);
  console.log(level, JSON.stringify(r));
}
await b.close();
