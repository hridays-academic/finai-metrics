import { useLayoutEffect, useRef, useState } from "react";

// The range bar (2026-11-15, v3): a recessed dark track, the student's range
// as a raised gold capsule, the actual result as a glossy white dot, and last
// year / the crowd as small ticks. Used on the forecast form, the results
// page, the worksheet and Home's recent results.

export interface RangeMark {
  key: string;
  value: number;
  // Short text above the tick, e.g. "actual 13%". Omit for no label.
  label?: string;
  kind: "actual" | "ref"; // ref = last year, crowd: small grey ticks
}

interface RangeLineProps {
  low: number | null;
  high: number | null;
  marks?: RangeMark[];
  // The scale never gets narrower than this many units, so a narrow range
  // reads as narrow instead of filling the whole line.
  minSpan?: number;
  compact?: boolean;
  // Values the scale must always include (T10: last year +-8 or +-10), so
  // the line fits the metric before anything is typed.
  domain?: [number, number];
  // With a label the line is an image for screen readers; without one it is
  // decorative (the same figures are in the text next to it).
  ariaLabel?: string;
}

const NICE = [1, 2, 2.5, 5, 10];


export function niceStep(span: number, targetTicks: number): number {
  const raw = span / Math.max(targetTicks, 1);
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = NICE.find((n) => n * mag >= raw) ?? 10;
  return step * mag;
}

// The visible scale: every value plus some room, at least `minSpan` wide,
// widened to whole ticks.
export function lineScale(values: number[], minSpan: number, targetTicks: number) {
  const vals = values.filter((v) => Number.isFinite(v));
  let min = vals.length ? Math.min(...vals) : 0;
  let max = vals.length ? Math.max(...vals) : 1;
  const pad = Math.max((max - min) * 0.15, 0.5);
  min -= pad;
  max += pad;
  if (max - min < minSpan) {
    const mid = (min + max) / 2;
    min = mid - minSpan / 2;
    max = mid + minSpan / 2;
  }
  const step = niceStep(max - min, targetTicks);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 1000; t += step) ticks.push(Number(t.toFixed(6)));
  return { lo, hi, step, ticks };
}

function tickText(v: number, step: number): string {
  const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  const text = v.toFixed(digits);
  return text === "-0" ? "0" : text;
}

const CHAR_PX = 8;
const LANE = 20;

// A37 (7 Dec audit): labels are measured in the font they're drawn in (the
// old 7 px-a-character guess was short once labels grew to 14 px).
let measurer: CanvasRenderingContext2D | null | undefined;
export function labelWidth(text: string): number {
  if (measurer === undefined) {
    try {
      if (/jsdom/i.test(navigator.userAgent)) throw new Error("no canvas in tests");
      measurer = document.createElement("canvas").getContext("2d");
      if (measurer) {
        const family = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim() || "sans-serif";
        measurer.font = `600 14px ${family}`;
      }
    } catch {
      measurer = null;
    }
  }
  const measured = measurer?.measureText(text).width;
  return (measured && measured > 0 ? measured : text.length * CHAR_PX) + 8;
}

// Labels take the first row where they don't touch the previous label in that
// row: row 0 above the line, row 1 below it (under the numbers), more rows
// above. Close values never overlap (A37).
export function placeLabels(marks: RangeMark[], x: (v: number) => number, width: number) {
  const lanesEnd: number[] = [];
  return marks
    .filter((m) => m.label)
    .sort((a, b) => a.value - b.value)
    .map((m) => {
      const w = labelWidth(m.label as string);
      const left = Math.min(Math.max(0, x(m.value) - w / 2), Math.max(0, width - w));
      let lane = lanesEnd.findIndex((end) => left >= end + 4);
      if (lane === -1) {
        lane = lanesEnd.length;
        lanesEnd.push(0);
      }
      lanesEnd[lane] = left + w;
      return { ...m, left, lane };
    });
}

export default function RangeLine({
  low,
  high,
  marks = [],
  minSpan = 2,
  compact = false,
  ariaLabel,
  domain,
}: RangeLineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth || 320);
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hasRange = low !== null && high !== null && Number.isFinite(low) && Number.isFinite(high) && low <= high;
  const values = [...(hasRange ? [low as number, high as number] : []), ...marks.map((m) => m.value), ...(domain ?? [])];
  const inset = 10; // room for the dot and the edge numbers
  const usable = Math.max(width - inset * 2, 1);
  const { lo, hi, step, ticks } = lineScale(values, minSpan, compact ? 3 : Math.max(3, Math.round(usable / 70)));
  const x = (v: number) => inset + ((v - lo) / (hi - lo || 1)) * usable;

  const placed = placeLabels(marks, x, width);
  const below = placed.some((p) => p.lane === 1);
  // Rows above the line: row 0, then rows 2, 3, ...
  const aboveRow = (lane: number) => (lane === 0 ? 0 : lane - 1);
  const aboveLanes = placed.length ? Math.max(...placed.filter((p) => p.lane !== 1).map((p) => aboveRow(p.lane) + 1), 0) : 0;
  const top = aboveLanes * LANE + (aboveLanes ? 4 : 0);
  const track = compact ? 8 : 10;
  const cy = top + (compact ? 9 : 11);
  const ticksBottom = cy + (compact ? 22 : 28);
  const height = ticksBottom + (below ? LANE : 0);
  const dot = compact ? 6 : 8;

  return (
    <div
      className={`range-line ${compact ? "range-line-compact" : ""}`}
      ref={ref}
      {...(ariaLabel ? { role: "img", "aria-label": ariaLabel } : { "aria-hidden": true })}
    >
      {width > 0 && (
        <>
          <svg width={width} height={height} className="range-line-svg" focusable="false">
            <rect x={inset} y={cy - track / 2} width={usable} height={track} rx={track / 2} className="rl-track" />
            <line x1={inset + track / 2} x2={width - inset - track / 2} y1={cy + track / 2 - 0.5} y2={cy + track / 2 - 0.5} className="rl-track-edge" />
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={cy + track / 2 + 1} y2={cy + track / 2 + 4} className="rl-tick" />
                <text x={x(t)} y={cy + (compact ? 19 : 24)} className="rl-tick-text" textAnchor="middle">
                  {tickText(t, step)}
                </text>
              </g>
            ))}
            {hasRange && (
              <rect
                x={x(low as number) - track / 2}
                y={cy - track / 2}
                width={Math.max(x(high as number) - x(low as number), 0) + track}
                height={track}
                rx={track / 2}
                fill="var(--gold)"
                className="rl-range"
              />
            )}
            {marks
              .filter((m) => m.kind === "ref")
              .map((m) => (
                <line key={m.key} x1={x(m.value)} x2={x(m.value)} y1={cy - track} y2={cy + track} className="rl-ref" />
              ))}
            {marks
              .filter((m) => m.kind === "actual")
              .map((m) => (
                <circle key={m.key} cx={x(m.value)} cy={cy} r={dot} fill="#f7f8fa" className="rl-actual" />
              ))}
          </svg>
          {placed.map((p) => (
            <span
              key={p.key}
              className={`rl-label ${p.kind === "actual" ? "rl-label-actual" : ""}`}
              style={{ left: p.left, top: p.lane === 1 ? ticksBottom : aboveRow(p.lane) * LANE }}
            >
              {p.label}
            </span>
          ))}
        </>
      )}
    </div>
  );
}
