// Phase 27: how much the 3D draws. Auto picks from this device's measured
// speed (world/engine.ts); High and Low are the player's own choice. Kept on
// this device only.
export type GraphicsPref = "auto" | "high" | "low";
export type Quality = "high" | "medium" | "low";
const KEY = "stackly-graphics";
const EVENT = "stackly-graphics";

export function getGraphics(): GraphicsPref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "high" || v === "low" ? v : "auto";
  } catch {
    return "auto";
  }
}
export function setGraphics(v: GraphicsPref) {
  try {
    if (v === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, v);
  } catch {
    // storage blocked: applies for this visit only
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: v }));
}
export function onGraphics(f: (v: GraphicsPref) => void): () => void {
  const h = (e: Event) => f((e as CustomEvent<GraphicsPref>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}
/** The interface follows: glass blurs only where the machine can spare it (skyglass.css). */
export function tellQuality(q: Quality | null) {
  if (q) document.documentElement.dataset.quality = q;
  else delete document.documentElement.dataset.quality;
}
