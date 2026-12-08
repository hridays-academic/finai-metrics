import { useEffect, useState } from "react";
import { ApiError, adminRippleDays, adminSetRippleApproved, type RippleAdminDay } from "../../lib/api";
import { countryName } from "../../lib/ripple";
import ErrorState from "../ErrorState";
import { SkeletonRows } from "../Skeleton";

// Admin > Ripple (phase 18): every drafted day with all its facts and
// sources, approved one day at a time. An unapproved day never goes live.
export default function AdminRipple() {
  const [days, setDays] = useState<RippleAdminDay[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const load = () =>
    adminRippleDays()
      .then(setDays)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the Ripple days."));
  useEffect(() => {
    load();
  }, []);

  async function toggle(d: RippleAdminDay) {
    setBusy(d.n);
    try {
      await adminSetRippleApproved(d.n, !d.approved);
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!days) return <SkeletonRows rows={7} label="Loading the Ripple days" />;
  return (
    <div className="admin-ripple">
      <p className="section-text">Approve a day once every fact and source is right. Only approved days go live, on their date.</p>
      {days.map((d) => (
        <details key={d.n} className="admin-ripple-day glass panel">
          <summary>
            <strong>
              #{d.n} · {d.date}
            </strong>{" "}
            {d.event} <span className="admin-ripple-state">{d.approved ? "Approved" : "Not approved"}</span>
          </summary>
          <p>
            Event: {d.event} (<a href={d.event_source} target="_blank" rel="noopener noreferrer">source</a>). Origin: {d.origin}.
          </p>
          <p>Reveal: {d.reveal}</p>
          <ol>
            {d.clues.map((c, i) => (
              <li key={i}>
                {countryName(c.country) ?? "Around the world"}: {c.text} (<a href={c.source} target="_blank" rel="noopener noreferrer">source</a>)
              </li>
            ))}
          </ol>
          <p>Cards (the right one in bold):</p>
          <ol>
            {d.cards.map((c, i) => (
              <li key={i}>{i === d.answer_card ? <strong>{c}</strong> : c}</li>
            ))}
          </ol>
          <ol>
            {d.forward.map((f, i) => (
              <li key={i}>
                [{f.kind}] {f.question} Answer: {f.kind === "map" ? countryName(String(f.answer)) : String(f.answer)}. {f.explain} (
                <a href={f.source} target="_blank" rel="noopener noreferrer">source</a>)
              </li>
            ))}
          </ol>
          <button type="button" className={`btn ${d.approved ? "btn-secondary" : "btn-primary"}`} disabled={busy === d.n} onClick={() => toggle(d)}>
            {d.approved ? `Withdraw day ${d.n}` : `Approve day ${d.n}`}
          </button>
        </details>
      ))}
    </div>
  );
}
