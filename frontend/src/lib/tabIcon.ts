// The tab's icon while Skyline loads and plays (phase 41): a tiny building
// that grows with the real progress, then stays still.
let was: { link: HTMLLinkElement; href: string; type: string }[] | null = null;
let shown = -1;

/** 0 (a shed) to 5 (the tower). */
export function tabBuilding(step: number) {
  if (step === shown) return;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (!g) return;
  const u = 4; // a grid of 16
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    g.fillStyle = fill;
    g.fillRect(x * u, y * u, w * u, h * u);
  };
  box(0, 0, 16, 16, "#2f7fe0");
  box(0, 14, 16, 2, "#3f9a4c");
  const top = 9 - step * 1.4;
  const y = Math.round(top);
  box(4, y, 8, 14 - y, "#ffd23f");
  if (step === 0) {
    box(3, y, 10, 1, "#b5432f");
    box(5, y - 1, 6, 1, "#b5432f");
    box(7, 11, 2, 3, "#16213e");
  } else {
    for (let r = y + 1; r < 12; r += 2) for (const x of [5, 7, 9]) box(x + (x > 7 ? 1 : 0), r, 1, 1, "#16213e");
    box(7, 12, 2, 2, "#16213e");
    if (step === 5) box(7, 0, 2, y, "#ffd23f");
  }
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
  was ??= links.map((link) => ({ link, href: link.href, type: link.type }));
  shown = step;
  const url = c.toDataURL("image/png");
  for (const link of links) {
    link.type = "image/png";
    link.href = url;
  }
}

/** Leaving Skyline: the site's own icon again. */
export function tabOwn() {
  for (const { link, href, type } of was ?? []) {
    link.type = type;
    link.href = href;
  }
  was = null;
  shown = -1;
}
