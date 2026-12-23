// Phase 27: how much the 3D draws. Auto picks from this device's measured
// speed (world/pace.ts); High and Low are the player's own choice. High is
// kept on this device; Low only for this visit.
export type GraphicsPref = "auto" | "high" | "low";
export type Quality = "high" | "medium" | "low";
const KEY = "stackly-graphics";
const EVENT = "stackly-graphics";

export function getGraphics(): GraphicsPref {
  try {
    // Low is for this visit only: a slow evening must not make every later one plain.
    if (localStorage.getItem(KEY) === "low") localStorage.removeItem(KEY);
    if (sessionStorage.getItem(KEY) === "low") return "low";
    return localStorage.getItem(KEY) === "high" ? "high" : "auto";
  } catch {
    return "auto";
  }
}
export function setGraphics(v: GraphicsPref) {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    if (v === "low") sessionStorage.setItem(KEY, v);
    else if (v === "high") localStorage.setItem(KEY, v);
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
/** The page is told the quality too, so its styles can follow. */
export function tellQuality(q: Quality | null) {
  if (q) document.documentElement.dataset.quality = q;
  else delete document.documentElement.dataset.quality;
}
