// Packs the raw models: numbers rounded to what the eye can see, then compressed. node models/pack.mjs <raw dir> <out dir> [names…]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { readdirSync, statSync, mkdirSync } from "node:fs";
const [from, to, ...only] = process.argv.slice(2);
mkdirSync(to, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
for (const f of readdirSync(from).filter((f) => f.endsWith(".glb"))) {
  const name = f.slice(0, -4);
  if (only.length && !only.includes(name)) continue;
  const doc = await io.read(`${from}/${f}`);
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/^COLOR_[1-9]/.test(s)) p.setAttribute(s, null);
  // (A place has many small walls: its numbers are kept a little rounder. Where a picture sits on a wall, to a thirtieth of a dot.)
  const town = /places\/?$/.test(to);
  const tight = town || name === "isles" || /^(folk|green|things|traffic)1$/.test(name); // (what the start waits for)
  if (/-far\d$/.test(name)) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute("TEXCOORD_0", null); // (mountains are drawn by where they stand)
  if (town) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const t = p.getAttribute("TEXCOORD_0"); if (t) { const a = t.getArray(); for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * 2048) / 2048; } }
  await doc.transform(dedup({ keepUniqueNames: true }), weld(), prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: tight ? "high" : "medium", quantizePosition: 14, quantizeNormal: tight ? 8 : 12, quantizeColor: tight ? 8 : 12, quantizeTexcoord: 14, quantizeGeneric: tight ? 10 : 12 }));
  await io.write(`${to}/${name}.glb`, doc);
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
  console.log(name.padEnd(12), `${Math.round(tris / 1000)}k triangles`, `${Math.round(statSync(`${from}/${f}`).size / 1024)} -> ${Math.round(statSync(`${to}/${name}.glb`).size / 1024)} KB`);
}
