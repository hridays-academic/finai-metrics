// The loading scene draws here, beside the page, so nothing the page does can
// hold it up (phase 43).
import { Site, type Look } from "./site";

export type Say = { is: "begin"; canvas: OffscreenCanvas; look: Look; k: number } | { is: "look"; look: Look } | { is: "come"; k: number; done: boolean };
export type Answer = "drawn" | "open" | "gone" | "failed";

let site: Site | null = null;
const tell = (a: Answer) => (self as unknown as Worker).postMessage(a);
const next = (f: () => void) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : setTimeout(f, 16));

self.onmessage = ({ data }: MessageEvent<Say>) => {
  if (data.is === "begin") {
    try {
      site = new Site(data.canvas, data.look);
    } catch {
      return tell("failed");
    }
    site.come(data.k, false);
    site.onOpen = () => tell("open");
    site.onGone = () => tell("gone");
    let last = 0;
    let first = true;
    const draw = () => {
      const t = performance.now();
      site!.frame(last ? Math.min(0.05, (t - last) / 1000) : 0);
      last = t;
      if (first) tell("drawn");
      first = false;
      if (!data.look.still) next(draw);
    };
    draw();
  } else if (data.is === "look") {
    site?.size(data.look);
    if (data.look.still) site?.frame(0);
  } else site?.come(data.k, data.done);
};
