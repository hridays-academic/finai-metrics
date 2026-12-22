// Phase 20: browser checks for the glass layer (styles/glass.css).
// - html.no-backdrop when backdrop-filter is missing (solid fallback).
// - html.refract adds a small SVG edge refraction on Chromium desktops only,
//   where backdrop-filter accepts url() filters; never needed to read.
// - An empty touchstart listener lets iOS Safari show :active press states
//   on pointer-down.

export function initGlass(): void {
  const html = document.documentElement;
  const blur = typeof CSS !== "undefined" && (CSS.supports("backdrop-filter", "blur(1px)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)"));
  if (!blur) html.classList.add("no-backdrop");
  document.addEventListener("touchstart", () => {}, { passive: true });

  const chromium = Boolean((navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands?.some((b) => /Chromium/.test(b.brand)));
  const desktop = window.matchMedia("(min-width: 901px) and (pointer: fine)").matches;
  if (blur && chromium && desktop) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    // A gentle displacement near the edges: the bar bends what passes under it.
    svg.innerHTML =
      '<filter id="glass-refract" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.006 0.02" numOctaves="1" seed="4" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/>' +
      "</filter>";
    document.body.appendChild(svg);
    html.classList.add("refract");
  }
}
