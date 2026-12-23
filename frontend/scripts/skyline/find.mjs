// Which thing draws this? node find.mjs "<query>" x y w h : hides each child of the scene in turn and says which changes that patch.
import { chromium } from "playwright";
const [q, x, y, w, h] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
await p.goto(`http://127.0.0.1:5173/#/studio?still&${q}`);
await p.waitForFunction(() => window.studioReady, null, { timeout: 40000 });
await p.addStyleTag({ content: ".studio-bar{display:none!important}" });
await p.waitForTimeout(700);
const r = await p.evaluate(async ([x, y, w, h]) => {
  const { a } = window.studio;
  const gl = a.renderer.getContext();
  const see = () => { a.moved = true; a.draw(); const d = new Uint8Array(w * h * 4); gl.readPixels(x, a.canvas.height - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  const all = []; a.scene.traverse((o) => (o.isMesh || o.isPoints) && all.push(o));
  const dark = (d) => { let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i+1] + d[i+2] < 24 ? 1 : 0; return n; }; const base = see(); const out = [["dark", dark(base)]];
  for (const o of all) { if (!o.visible) continue; o.visible = false; const d = see(); o.visible = true; let n = 0; for (let i = 0; i < d.length; i += 4) n += Math.abs(d[i] - base[i]) + Math.abs(d[i + 1] - base[i + 1]) > 14 ? 1 : 0; if (n) out.push([n, dark(d), o.name || o.parent?.name, o.material.name, o.parent?.parent?.name, o.type, o.geometry.type, o.count, (o.material.fragmentShader ?? "").slice(0, 90)]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 12);
}, [x, y, w, h].map(Number));
console.log(r.map((v) => v.join(" ")).join("\n"));
await b.close();
