// Phase 30: opens the compressed models away from the page, so the picture
// never waits for it. It is the plain JavaScript decoder: the site's security
// rules allow no WebAssembly, and they stay as they are.
import { MeshoptDecoder } from "meshoptimizer/meshopt_decoder_reference.js";

interface Job {
  id: number;
  count: number;
  size: number;
  source: Uint8Array;
  mode: string;
  filter?: string;
}
const post = self as unknown as { postMessage(m: unknown, t: Transferable[]): void };
self.onmessage = (e: MessageEvent<Job>) => {
  const { id, count, size, source, mode, filter } = e.data;
  try {
    const out = new Uint8Array(count * size);
    MeshoptDecoder.decodeGltfBuffer(out, count, size, source, mode, filter ?? "NONE");
    post.postMessage({ id, out }, [out.buffer]);
  } catch (err) {
    post.postMessage({ id, error: String(err) }, []);
  }
};
