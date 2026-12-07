import { formatDay } from "../../lib/leagueFormat";
import RangeLine from "../RangeLine";
import { n, scoreMetric } from "../../lib/scoring";
import type { EventSummary, OutcomeMetric } from "../../lib/types";

// How a scored company turned out, for everyone (2026-11-12, wording approved
// by Hriday). Shared by the results page (no forecast or signed out), the
// company page after scoring and Home's "Recent results".

export const LEAGUE_FOOTNOTE =
  "These are Stackly's league numbers, worked out from the company's own filing using the league's definitions. " +
  "They can differ from Yahoo Finance figures on the Research page.";

export const NO_FORECAST_LINE = "You didn't forecast this company, so there's no score for you here.";

// Growth metrics read as changes ("+13.0%"); the margin is a level ("18.2%").
export function formatOutcome(value: number | null, metricKey: string, unit: string): string {
  if (value === null) return "N/A";
  const sign = metricKey !== "operating_margin" && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}${unit === "%" ? "%" : ` ${unit}`}`;
}

// Each sector's KPI in a few words, for the one-line summary on Home.
const KPI_SHORT: Record<string, string> = {
  cement: "volume growth",
  fmcg: "volume growth",
  autos: "units sold growth",
  it: "constant-currency growth",
};

const SHORT: Record<string, string> = { revenue_growth_yoy: "revenue growth", operating_margin: "margin" };

// "Revenue growth", "Margin", "Volume growth": the label over Home's small lines.
export function metricShortName(m: OutcomeMetric, sector: string): string {
  const name = SHORT[m.metric_key] ?? KPI_SHORT[sector] ?? m.label.replace(/\s*\(YoY\)$/, "").toLowerCase();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// "Revenue growth +13.0%, margin 18.2%, volume growth +10.0%"
export function outcomeSummary(metrics: OutcomeMetric[], sector: string): string {
  const text = metrics
    .filter((m) => m.actual !== null)
    .map((m) => {
      const name = SHORT[m.metric_key] ?? KPI_SHORT[sector] ?? m.label.replace(/\s*\(YoY\)$/, "").toLowerCase();
      return `${name} ${formatOutcome(m.actual, m.metric_key, m.unit)}`;
    })
    .join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// T23 (master plan, wording approved at Stop 2): IT companies earn mostly in dollars, so
// when reported growth and constant-currency growth differ by more than 2
// points, say it was the rupee and give the gap. Null otherwise.
export function rupeeNote(metrics: { metric_key: string; actual: number | null }[], sector: string): string | null {
  if (sector !== "it") return null;
  const reported = metrics.find((m) => m.metric_key === "revenue_growth_yoy")?.actual ?? null;
  const cc = metrics.find((m) => m.metric_key === "sector_kpi")?.actual ?? null;
  if (reported === null || cc === null) return null;
  const gap = Math.round(Math.abs(reported - cc) * 10) / 10;
  if (gap <= 2) return null;
  const r = formatOutcome(reported, "revenue_growth_yoy", "%");
  const c = formatOutcome(cc, "sector_kpi", "%");
  return reported > cc
    ? `Revenue grew ${r} in rupees but ${c} in constant currency. Most of the ${gap.toFixed(1)}-point gap is the rupee: it was weaker against the dollar, so each dollar earned was worth more rupees.`
    : `Revenue grew ${r} in rupees but ${c} in constant currency. Most of the ${gap.toFixed(1)}-point gap is the rupee: it was stronger against the dollar, so each dollar earned was worth fewer rupees.`;
}

// R4 (Hriday at Stop 2): what the lazy guess, widened to last year's figure
// ±2 points, would have scored on this number. DRAFT wording (vault:
// "Decisions for Hriday (master plan)", Stop 2 answers).
export const LAZY_BAND = 2;
export function lazyBenchmark(actual: number, lazy: number | null, unit: string, metricKey: string): string | null {
  if (lazy === null) return null;
  const lo = Math.round((lazy - LAZY_BAND) * 10) / 10;
  const hi = Math.round((lazy + LAZY_BAND) * 10) / 10;
  const s = scoreMetric(lo, hi, actual, lazy);
  const range = `${formatOutcome(lo, metricKey, unit)} to ${formatOutcome(hi, metricKey, unit)}`;
  return s.hit
    ? `Last year's figure ±${LAZY_BAND} points (${range}) would have scored ${n(s.points)} points.`
    : // A8 (7 Dec audit): "missed, for 58 points" read as a contradiction. DRAFT wording.
      `Last year's figure ±${LAZY_BAND} points (${range}) would have missed by ${missedBy(actual, lo, hi)} points and scored ${n(s.points)}.`;
}

function missedBy(actual: number, lo: number, hi: number): string {
  return (Math.round((actual > hi ? actual - hi : lo - actual) * 10) / 10).toFixed(1);
}

// R1/R6 (master plan): one comparison table, not three identical cards.
// "Last year (the lazy guess)" and "Source" are said once, as column heads.
export function OutcomeList({ metrics, sector = "" }: { metrics: OutcomeMetric[]; sector?: string }) {
  const rupee = rupeeNote(metrics, sector);
  const crowd = metrics.some((m) => m.crowd_median !== null);
  return (
    <>
      <div className="table-wrap">
        <table className="data-table outcome-table">
          <thead>
            <tr>
              <th scope="col">Number</th>
              <th scope="col">Result</th>
              <th scope="col">Last year (the lazy guess)</th>
              {crowd && <th scope="col">Crowd median</th>}
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m, i) => (
              // Rows rise with the scroll (hooks/usePageMotion.ts), as on 24 Nov.
              <tr key={m.metric_key} data-scrub="row" data-i={i}>
                <th scope="row">
                  {m.label}
                  {/* R2: the result against last year, on one small bar. */}
                  {m.actual !== null && (
                    <RangeLine
                      compact
                      low={null}
                      high={null}
                      minSpan={6}
                      marks={[
                        { key: "actual", value: m.actual, kind: "actual", label: `Result ${formatOutcome(m.actual, m.metric_key, m.unit)}` },
                        ...(m.lazy !== null ? [{ key: "lazy", value: m.lazy, kind: "ref" as const, label: `Last year ${formatOutcome(m.lazy, m.metric_key, m.unit)}` }] : []),
                      ]}
                    />
                  )}
                  {m.note && <span className="outcome-row-note">{m.note}</span>}
                  {/* R4: what the lazy guess ±2 points would have scored (DRAFT wording). */}
                  {m.actual !== null && lazyBenchmark(m.actual, m.lazy, m.unit, m.metric_key) && (
                    <span className="outcome-row-note">{lazyBenchmark(m.actual, m.lazy, m.unit, m.metric_key)}</span>
                  )}
                </th>
                <td className="outcome-result">{formatOutcome(m.actual, m.metric_key, m.unit)}</td>
                <td>{formatOutcome(m.lazy, m.metric_key, m.unit)}</td>
                {crowd && <td>{formatOutcome(m.crowd_median, m.metric_key, m.unit)}</td>}
                <td>
                  {m.source_url ? (
                    <a href={m.source_url} target="_blank" rel="noopener noreferrer">
                      {/* R7: the document itself, not the company's homepage. */}
                      Filing ({hostOf(m.source_url)})
                    </a>
                  ) : (
                    "N/A"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Hriday 2026-11-24: one full-width line under the numbers. */}
      {rupee && <p className="outcome-note outcome-rupee">{rupee}</p>}
    </>
  );
}

export function resultsDateLine(event: EventSummary): string {
  return `${event.season_label} results, announced ${formatDay(event.results_date, true)}.`;
}
