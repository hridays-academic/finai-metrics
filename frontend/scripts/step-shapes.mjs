// Phase 28: the "step" style's shapes. One corner, a tiny skyline cut into the
// top left, drawn once here for every panel, card and button, as 9-slice
// pictures for border-image. Run: node scripts/step-shapes.mjs
// Also lists every round shape in the older style sheets so they become square.
import postcss from "postcss";
import { fileURLToPath } from "node:url";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const S = 96;
/** The outline clockwise from the lower end of the steps, pulled in by i pixels. */
function outline(steps, w, h, i, dx = 0, dy = 0, r = 2) {
  const p = steps.map(([x, y]) => [x + i, y + i]);
  const c = Math.max(0, r * 2 - i);
  const q = Math.max(0, r - (i ? 1 : 0));
  const corner = (cx, cy, sx, sy) => (c <= 0 ? [[cx, cy]] : [[cx - sx * c, cy], [cx - sx * c, cy + sy * 0], [cx - sx * q, cy], [cx - sx * q, cy + sy * q], [cx, cy + sy * q], [cx, cy + sy * c]]);
  const tr = corner(w - i, i, 1, 1);
  const br = corner(w - i, h - i, 1, -1).reverse();
  const bl = corner(i, h - i, -1, -1);
  return "M" + [...p, ...tr, ...br, ...bl].map(([x, y]) => `${x + dx} ${y + dy}`).join("L") + "Z";
}
const BIG = [[0, 17], [6, 17], [6, 10], [13, 10], [13, 4], [22, 4], [22, 0]];
const SMALL = [[0, 8], [4, 8], [4, 4], [9, 4], [9, 0]];
const svg = (body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${S}' height='${S}' shape-rendering='crispEdges'>${body}</svg>`).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%2C/g, ",")}")`;
const path = (d, c) => `<path d='${d}' fill='${c}'/>`;
/** A panel: line, fill, and a hard shadow down and right (part of the picture, 4 px outside the box). */
const panel = (fill, line, shadow, steps = BIG, lw = 2) => {
  const w = S - 4;
  return svg((shadow ? path(outline(steps, w, w, 0, 4, 4), shadow) : "") + path(outline(steps, w, w, 0), line) + path(outline(steps, w, w, lw), fill));
};
/** A key: a face on a hard lower edge; pressed, the face covers the edge. */
const key = (fill, line, edge, down = false) =>
  svg(down ? path(outline(SMALL, S, S - 4, 0, 0, 4), line) + path(outline(SMALL, S, S - 4, 2, 0, 4), fill) : path(outline(SMALL, S, S, 0), line) + path(outline(SMALL, S, S, 2), edge) + path(outline(SMALL, S, S - 4, 2), fill));
/** The top bar's lower edge steps down around the logo. */
const tab = (fill, line) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='214' height='14' shape-rendering='crispEdges'><path d='M0 0H214V2H198V6H184V10H170V14H0Z' fill='${line}'/><path d='M0 0H198V0H196V4H182V8H168V12H0Z' fill='${fill}'/></svg>`)}")`;

const NAVY = "#16213e";
const day = {
  panel: panel("#ffffff", NAVY, "rgba(22,33,62,.32)"),
  card: panel("#ffffff", "#c3ccdd", "", SMALL),
  main: key("#ffd23f", NAVY, "#d79a00"),
  "main-hover": key("#ffdc66", NAVY, "#d79a00"),
  "main-down": key("#f5c22a", NAVY, "", true),
  quiet: key("#ffffff", NAVY, "#c3ccdd"),
  "quiet-hover": key("#eef2fa", NAVY, "#c3ccdd"),
  "quiet-down": key("#e3e9f5", NAVY, "", true),
  off: key("#e3e8f1", "#8a94aa", "#c9d1df"),
  field: panel("#ffffff", "#5b6784", "", SMALL),
  chip: panel("#ffffff", NAVY, "", SMALL),
  "chip-on": panel(NAVY, NAVY, "", SMALL),
  tab: tab("#ffffff", NAVY),
};
const night = {
  panel: panel("#121b36", "#8ea3db", "rgba(3,6,18,.6)"),
  card: panel("#16203f", "#33426f", "", SMALL),
  main: key("#ffd23f", "#0a1023", "#c98f00"),
  "main-hover": key("#ffdc66", "#0a1023", "#c98f00"),
  "main-down": key("#f5c22a", "#0a1023", "", true),
  quiet: key("#1d2950", "#8ea3db", "#33426f"),
  "quiet-hover": key("#263461", "#8ea3db", "#33426f"),
  "quiet-down": key("#18234a", "#8ea3db", "", true),
  off: key("#222c4c", "#56638c", "#1a2340"),
  field: panel("#0b1228", "#8492bd", "", SMALL),
  chip: panel("#121b36", "#8ea3db", "", SMALL),
  "chip-on": panel("#f4f6ff", "#f4f6ff", "", SMALL),
  tab: tab("#121b36", "#8ea3db"),
};
const vars = (o) => Object.entries(o).map(([k, v]) => `  --st-${k}: ${v};`).join("\n");

// Round things in the older sheets, by selector.
const dir = fileURLToPath(new URL("../src/styles/", import.meta.url));
const round = new Set();
const keepRound = /ball|coin|spinner|ring|moon|sun|timer|::|:hover|:focus|:active|data-look="(?!black)|data-style|marble|radar|orb|chart/i;
for (const f of readdirSync(dir)) {
  if (!f.endsWith(".css") || f.startsWith("step") || f === "world.css") continue;
  postcss.parse(readFileSync(dir + f, "utf8")).walkDecls("border-radius", (d) => {
    if (!/999px|50%|\b(1\d|2\d|3\d)px/.test(d.value) || d.parent.type !== "rule" || d.parent.parent?.name === "keyframes") return;
    for (const s of d.parent.selectors) if (!keepRound.test(s)) round.add(s.replace(/:root(\[[^\]]*\])*\s*|\[data-look="black"\](\[[^\]]*\])*\s*/g, "").trim());
  });
}
round.delete("");
writeFileSync(
  dir + "step-shapes.css",
  `/* Made by scripts/step-shapes.mjs. Don't edit by hand. */
:root[data-style="step"] {
${vars(night)}
}
:root[data-style="step"][data-mode="light"] {
${vars(day)}
}
:root[data-style="step"] :where(${[...round].sort().join(", ")}) {
  border-radius: 4px !important;
}
`
);
console.log(round.size, "round selectors made square");
