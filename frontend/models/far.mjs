// A plainer copy of a finished model, for when it is small in the picture: node models/far.mjs <name> [share of the corners kept] [how far a surface may move] [name of the copy]
// Same parts, same names, same order of meshes, so the game can swap the shapes one for one (plane.ts).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
const [name, ratio = "0.2", error = "0.01", to = `${process.argv[2]}-far`] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(`public/models/${name}.glb`);
await doc.transform(dequantize(), weld());
let was = 0, now = 0;
for (const m of doc.getRoot().listMeshes())
  for (const p of m.listPrimitives()) {
    const pos = p.getAttribute("POSITION"), idx = p.getIndices(), n = pos.getCount();
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) { pos.getElement(i, v); P.set(v, i * 3); p.getAttribute("NORMAL").getElement(i, v); N.set(v, i * 3); }
    const I = new Uint32Array(idx.getArray());
    // Corners that lie on one another are one corner to it, whatever way they face; afterwards each new
    // face takes, at every corner, the original that faces most nearly its own way.
    const at = new Map(), one = new Uint32Array(n), all = [];
    for (let i = 0; i < n; i++) {
      const k = [0, 1, 2].map((a) => Math.round(P[i * 3 + a] * 4000)).join();
      if (!at.has(k)) { at.set(k, i); all[i] = []; }
      all[(one[i] = at.get(k))].push(i);
    }
    const [flat] = MeshoptSimplifier.simplify(I.map((i) => one[i]), P, 3, Math.floor((I.length * +ratio) / 3) * 3, +error);
    const out = new Uint32Array(flat.length), g = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    for (let t = 0; t < flat.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => g(flat[t + k])), u = a.map((q, k) => b[k] - q), w = a.map((q, k) => c[k] - q);
      const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (let k = 0; k < 3; k++) {
        let best = -9e9;
        for (const i of all[flat[t + k]]) { const d = (N[i * 3] * f[0] + N[i * 3 + 1] * f[1] + N[i * 3 + 2] * f[2]) / Math.hypot(...f); if (d > best) (best = d), (out[t + k] = i); }
      }
    }
    was += I.length / 3; now += out.length / 3;
    p.setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(out)).setBuffer(doc.getRoot().listBuffers()[0]));
  }
await doc.transform(weld(), prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 14, quantizeNormal: 12, quantizeColor: 12, quantizeTexcoord: 14, quantizeGeneric: 12 }));
await io.write(`public/models/${to}.glb`, doc);
console.log(name, Math.round(was / 1000) + "k ->", Math.round(now / 1000) + "k triangles");
