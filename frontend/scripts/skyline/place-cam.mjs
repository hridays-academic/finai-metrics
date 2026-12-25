// _cam.mjs out "<lab query>" WxH "name|x,y,z,tx,ty,tz,fov" ...   the world from anywhere
import { chromium } from "playwright"; import { mkdirSync, writeFileSync } from "node:fs";
const [out, q, size, ...shots] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const [w, h] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: w, height: h } }); p.on("pageerror", (e) => { console.log("ERR", String(e.stack ?? e).slice(0, 500)); process.exit(1); });
await p.goto(`${process.env.BASE ?? "http://127.0.0.1:5173"}/scripts/skyline/lab.html?q=high&still=1&named=1&${q}`);
await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
await p.waitForFunction(() => Object.values(window.world.land.crowds).filter((c) => c.parcel).every((c) => c.parcel.sizes[0]), null, { timeout: 60000 }).catch(() => console.log("no close sizes"));
await p.waitForTimeout(2500);
for (const s of shots) {
  const [n, v] = s.split("|");
  const u = await p.evaluate(([x, y, z, a, b, c, f]) => { const e = window.world; const C = e.camera; C.position.set(x, y, z); C.up.set(0, 1, 0); C.fov = f ?? 35; C.updateProjectionMatrix(); C.lookAt(a, b, c); C.updateMatrixWorld(); e.shadowDirty = true; for (let i = 0; i < 5; i++) e.draw(); return e.renderer.domElement.toDataURL("image/jpeg", 0.9); }, v.split(",").map(Number));
  writeFileSync(`${out}/${n}.jpg`, Buffer.from(u.split(",")[1], "base64"));
}
await b.close();
