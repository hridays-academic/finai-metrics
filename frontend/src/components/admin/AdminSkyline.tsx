import { useEffect, useState } from "react";
import {
  ApiError,
  adminMoveSkylineDay,
  adminSkylineDays,
  adminSkylineReview,
  adminSetSkylineApproved,
  adminSetSkylinePlace,
  adminSetSkylineStart,
  adminSwapSkylineDays,
  type SkylineAdminDay,
  type SkylineAdminState,
  type SkylinePlace,
  type SkylineReview,
  type SkylineReviewRow,
} from "../../lib/api";
import ErrorState from "../ErrorState";
import { placeTitle } from "../../lib/skyline";
import { SkeletonRows } from "../Skeleton";

// Admin > Skyline (phase 22): Ripple's queue for Skyline's days. Each day's
// full tables, sources and tier names are in the vault note "Skyline days
// (for approval)"; approve a day here only after approving it there. An
// approved day takes the next free date from the start date (India time).
export default function AdminSkyline() {
  const [state, setState] = useState<SkylineAdminState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [start, setStart] = useState("");
  const [swapA, setSwapA] = useState("");
  const [swapB, setSwapB] = useState("");
  const load = () =>
    adminSkylineDays()
      .then((s) => {
        setState(s);
        setStart((old) => old || s.start || "");
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the Skyline days."));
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
  if (!state) return <SkeletonRows rows={7} label="Loading the Skyline days" />;
  const dated = state.days.filter((d) => d.approved && d.date && !d.locked);
  return (
    <div className="admin-ripple">
      <p className="section-text">
        Approve a day once its tables, wording and sources in the vault note "Skyline days (for approval)" are approved. An approved day takes the next free date from the start date. Unapproved days never go live.
      </p>
      <form
        className="admin-ripple-start"
        onSubmit={(e) => {
          e.preventDefault();
          if (start) act(() => adminSetSkylineStart(start));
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
            if (swapA && swapB) act(() => adminSwapSkylineDays(Number(swapA), Number(swapB)));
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
        <AdminSkylineDay key={d.n} d={d} today={state.today} places={state.places} busy={busy} act={act} />
      ))}
      <Review />
    </div>
  );
}

/** Phase 38: answers worth a look by hand. What was typed and how often, never who typed it. */
/** The answers to check, as a file for scripts/skyline_review.py (phase 42). It has the words and how often, never who. */
function saveReview(review: SkylineReview) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(review, null, 1)], { type: "application/json" }));
  a.download = "review.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Review() {
  const [review, setReview] = useState<SkylineReview | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    adminSkylineReview().then(setReview).catch(() => setFailed(true));
  };
  const list = (rows: SkylineReviewRow[], none: string, end: (r: SkylineReviewRow) => string) =>
    rows.length === 0 ? <p>{none}</p> : (
      <ul>
        {rows.map((r) => (
          <li key={`${r.n}.${r.t}.${r.typed}`}>
            <b>{r.typed}</b> · Day {r.n}, question {r.t}: {r.question} {end(r)}
          </li>
        ))}
      </ul>
    );
  return (
    <details className="admin-ripple-day glass panel" onToggle={(e) => e.currentTarget.open && !review && load()}>
      <summary>
        <strong>Answers to check</strong>
      </summary>
      {failed && <ErrorState message="Couldn't load the answers to check." onRetry={load} />}
      {review && (
        <>
          <p>Answers a player thought were scored too low, most often sent first. Nobody's score has changed.</p>
          {list(review.too_low, "None yet.", (r) => `(${r.points}, ${r.times === 1 ? "once" : `${r.times} times`})`)}
          <p>Answers we didn't know, most common first. Add the good ones to the question's list.</p>
          {list(review.unknown, "None yet.", (r) => `(${r.times === 1 ? "once" : `${r.times} times`})`)}
          <p>Answers a lookup accepted, best first. A lookup never gives more than 85. The best can be raised to 100 by hand.</p>
          {list(review.looked_up, "None yet.", (r) => `(${r.kind}, ${r.points})`)}
          <button type="button" className="btn btn-secondary" onClick={() => saveReview(review)}>
            Save as a file
          </button>
        </>
      )}
    </details>
  );
}

function AdminSkylineDay({ d, today, places, busy, act }: { d: SkylineAdminDay; today: string; places: SkylinePlace[]; busy: boolean; act: (f: () => Promise<void>) => void }) {
  const [to, setTo] = useState(d.date ?? "");
  const when = d.date ? `${d.date}${d.number ? ` (Skyline #${d.number})` : ""}${d.locked ? (d.date === today ? ", live today" : ", has been live") : ""}` : d.approved ? "approved, waiting for a start date" : "not approved";
  return (
    <details className="admin-ripple-day glass panel">
      <summary>
        <strong style={{ whiteSpace: "nowrap" }}>Day {d.n}</strong> · {when} · {placeTitle(places.find((p) => p.id === d.place)?.name ?? d.place)} · {d.company} <span className="admin-ripple-state" style={{ whiteSpace: "nowrap" }}>{d.approved ? "Approved" : "Not approved"}</span>
      </summary>
      <p>
        {d.company} ({d.origin}).{d.scene && ` Opening scene: ${d.scene}`}
      </p>
      <p>
        <label>
          Where it happens{" "}
          <select value={d.place} disabled={busy} onChange={(e) => act(() => adminSetSkylinePlace(d.n, e.target.value))}>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {placeTitle(p.name)}
              </option>
            ))}
          </select>
        </label>{" "}
        {d.place_changed && (
          <button type="button" className="btn btn-secondary btn-compact" disabled={busy} onClick={() => act(() => adminSetSkylinePlace(d.n, null))}>
            Back to the planned place
          </button>
        )}
      </p>
      <div className="admin-ripple-actions">
        <button type="button" className={`btn ${d.approved ? "btn-secondary" : "btn-primary"}`} disabled={busy} onClick={() => act(() => adminSetSkylineApproved(d.n, !d.approved))}>
          {d.approved ? `Withdraw day ${d.n}` : `Approve day ${d.n}`}
        </button>
        {d.approved && !d.locked && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (to) act(() => adminMoveSkylineDay(d.n, to));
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
