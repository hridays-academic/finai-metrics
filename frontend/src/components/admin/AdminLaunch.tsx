import { useEffect, useState } from "react";
import { ApiError, fetchLaunchNumbers, type LaunchDay, type LaunchWeek } from "../../lib/api";
import { formatDay } from "../../lib/leagueFormat";
import ErrorState from "../ErrorState";
import { SkeletonRows } from "../Skeleton";

// Admin > Launch numbers (phase 19, Part E): daily and weekly totals only.
// No per-student view and no new identifiers; signed-out visitors appear only
// in the daily totals. A weekly group under 10 shows as "fewer than 10".
// Pending the DPDP s.9 lawyer check (decisions note).
export default function AdminLaunch() {
  const [data, setData] = useState<{ days: LaunchDay[]; weeks: LaunchWeek[]; min_group: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () =>
    fetchLaunchNumbers()
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the launch numbers."));
  useEffect(() => {
    load();
  }, []);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <SkeletonRows label="Loading launch numbers" />;
  const few = (v: number | null) => (v === null ? `fewer than ${data.min_group}` : String(v));
  return (
    <div className="admin-launch">
      <p className="section-text">
        Totals only, India time. Weekly players are signed-in, consented students; a returning player played in week N and again in week N+1.
      </p>
      <h3 className="section-title">Daily (last 14 days)</h3>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Visits</th>
              <th scope="col">Ripple started</th>
              <th scope="col">Ripple finished</th>
              <th scope="col">League forecasts</th>
              <th scope="col">Practice rounds</th>
              <th scope="col">Shop purchases</th>
              <th scope="col">Share taps</th>
            </tr>
          </thead>
          <tbody>
            {data.days.map((d) => (
              <tr key={d.day}>
                <th scope="row">{formatDay(d.day, false)}</th>
                <td>{d.visits}</td>
                <td>{d.ripple_started}</td>
                <td>{d.ripple_finished}</td>
                <td>{d.forecasts}</td>
                <td>{d.practice_rounds}</td>
                <td>{d.shop_purchases}</td>
                <td>{d.shares}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="section-title">Weekly (last 8 weeks)</h3>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">Ripple players</th>
              <th scope="col">League players</th>
              <th scope="col">Both</th>
              <th scope="col">Ripple: back next week</th>
              <th scope="col">League: back next week</th>
            </tr>
          </thead>
          <tbody>
            {data.weeks.map((w, i) => (
              <tr key={w.week}>
                <th scope="row">{formatDay(w.week, false)}</th>
                <td>{few(w.ripple_players)}</td>
                <td>{few(w.league_players)}</td>
                <td>{few(w.both)}</td>
                <td>{i === 0 && w.ripple_returned === null ? "This week" : few(w.ripple_returned)}</td>
                <td>{i === 0 && w.league_returned === null ? "This week" : few(w.league_returned)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
