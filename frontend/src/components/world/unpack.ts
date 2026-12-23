// The page's side of unpack.worker.ts, in the shape GLTFLoader asks for.
type Done = { ok: (out: Uint8Array) => void; no: (e: Error) => void };
let workers: Worker[] = [];
const waiting = new Map<number, Done>();
let next = 0;

function start() {
  if (workers.length) return;
  workers = [0, 1].map(() => {
    const w = new Worker(new URL("./unpack.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ id: number; out?: Uint8Array; error?: string }>) => {
      const d = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (e.data.out) d?.ok(e.data.out);
      else d?.no(new Error(e.data.error));
    };
    w.onerror = () => {
      for (const d of waiting.values()) d.no(new Error("the model decoder did not start"));
      waiting.clear();
    };
    return w;
  });
}

export const Unpacker = {
  supported: true,
  ready: Promise.resolve(),
  decodeGltfBufferAsync(count: number, size: number, source: Uint8Array, mode: string, filter?: string): Promise<Uint8Array> {
    start();
    const id = next++;
    return new Promise((ok, no) => {
      waiting.set(id, { ok, no });
      workers[id % workers.length].postMessage({ id, count, size, source: source.slice(), mode, filter });
    });
  },
};
