import { useEffect, useState } from "react";
import {
  ApiError,
  adminMoveRippleDay,
  adminRippleDays,
  adminSetRippleApproved,
  adminSetRippleStart,
  adminSwapRippleDays,
  type RippleAdminDay,
  type RippleAdminState,
} from "../../lib/api";
import { countryName } from "../../lib/ripple";
import ErrorState from "../ErrorState";
import { SkeletonRows } from "../Skeleton";

// Admin > Ripple (phase 18, dates phase 19): every drafted day with all its
// facts and sources, approved one day at a time. An approved day takes the
// next free date from the start date (RIPPLE_START, India time); a day can be
// moved or swapped until it has been live. Unapproved days never go live.
export default function AdminRipple() {
  const [state, setState] = useState<RippleAdminState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [start, setStart] = useState("");
  const [swapA, setSwapA] = useState("");
  const [swapB, setSwapB] = useState("");
  const load = () =>
    adminRippleDays()
      .then((s) => {
        setState(s);
        setStart((old) => old || s.start || "");
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the Ripple days."));
  useEffect(() => {
    load();
  }, []);

  async function act(f: () => Promise<void>) {
    setBusy(true);
    setNote(null);
    try {
      await f();
      await load();
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!state) return <SkeletonRows rows={7} label="Loading the Ripple days" />;
  const dated = state.days.filter((d) => d.approved && d.date && !d.locked);
  return (
    <div className="admin-ripple">
      <p className="section-text">
        Approve a day once every fact and source is right. An approved day takes the next free date from the start date. Unapproved days never go live.
      </p>
      <form
        className="admin-ripple-start"
        onSubmit={(e) => {
          e.preventDefault();
          if (start) act(() => adminSetRippleStart(start));
        }}
      >
        <label>
          Start date (India time){" "}
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>{" "}
        <button type="submit" className="btn btn-secondary btn-compact" disabled={busy}>
          {state.start ? "Change start date" : "Set start date"}
        </button>
        <span className="section-text"> {state.start ? `Now ${state.start}. Days not yet live are re-queued from it.` : "No start date yet: approved days wait without a date."}</span>
      </form>
      {dated.length >= 2 && (
        <form
          className="admin-ripple-swap"
          onSubmit={(e) => {
            e.preventDefault();
            if (swapA && swapB) act(() => adminSwapRippleDays(Number(swapA), Number(swapB)));
          }}
        >
          <label>
            Swap day{" "}
            <select value={swapA} onChange={(e) => setSwapA(e.target.value)}>
              <option value="">Pick</option>
              {dated.map((d) => (
                <option key={d.n} value={d.n}>
                  #{d.n} ({d.date})
                </option>
              ))}
            </select>
          </label>{" "}
          <label>
            with{" "}
            <select value={swapB} onChange={(e) => setSwapB(e.target.value)}>
              <option value="">Pick</option>
              {dated.map((d) => (
                <option key={d.n} value={d.n}>
                  #{d.n} ({d.date})
                </option>
              ))}
            </select>
          </label>{" "}
          <button type="submit" className="btn btn-secondary btn-compact" disabled={busy || !swapA || !swapB}>
            Swap
          </button>
        </form>
      )}
      {note && (
        <p className="section-text" role="alert">
          {note}
        </p>
      )}
      {state.days.map((d) => (
        <AdminRippleDay key={d.n} d={d} today={state.today} busy={busy} act={act} />
      ))}
    </div>
  );
}

function AdminRippleDay({ d, today, busy, act }: { d: RippleAdminDay; today: string; busy: boolean; act: (f: () => Promise<void>) => void }) {
  const [to, setTo] = useState(d.date ?? "");
  const when = d.date ? `${d.date}${d.number ? ` (Ripple #${d.number})` : ""}${d.locked ? (d.date === today ? ", live today" : ", has been live") : ""}` : d.approved ? "approved, waiting for a start date" : "not approved";
  return (
    <details className="admin-ripple-day glass panel">
      <summary>
        <strong>Day {d.n}</strong> · {when} · {d.event} <span className="admin-ripple-state">{d.approved ? "Approved" : "Not approved"}</span>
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
      <div className="admin-ripple-actions">
        <button type="button" className={`btn ${d.approved ? "btn-secondary" : "btn-primary"}`} disabled={busy} onClick={() => act(() => adminSetRippleApproved(d.n, !d.approved))}>
          {d.approved ? `Withdraw day ${d.n}` : `Approve day ${d.n}`}
        </button>
        {d.approved && !d.locked && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (to) act(() => adminMoveRippleDay(d.n, to));
            }}
          >
            <label>
              Move to <input type="date" value={to} min={today} onChange={(e) => setTo(e.target.value)} required />
            </label>{" "}
            <button type="submit" className="btn btn-secondary btn-compact" disabled={busy || !to || to === d.date}>
              Move
            </button>
          </form>
        )}
      </div>
    </details>
  );
}
