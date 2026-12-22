import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { SkylinePiece } from "../../lib/api";

// "Make your move" (phase 22): join one What piece and one How piece. Tap a
// piece, or drag it onto the plan; both work by keyboard (they're buttons)
// and screen readers hear the plan read back as one sentence. The two pieces
// snap together with a small spark. DRAFT wording.
interface Props {
  what: SkylinePiece[];
  how: SkylinePiece[];
  pick: { what: string | null; how: string | null };
  onPick: (p: { what: string | null; how: string | null }) => void;
  disabled: boolean;
}

export function planSentence(what: SkylinePiece[], how: SkylinePiece[], p: { what: string | null; how: string | null }): string | null {
  const w = what.find((x) => x.id === p.what);
  const h = how.find((x) => x.id === p.how);
  if (!w || !h) return null;
  return `${w.text}, ${h.text}.`;
}

// Phase 23: on a phone the six Whats come first; picking one moves on to the
// six Hows, with one tap back. Wider screens show both groups.
const NARROW = "(max-width: 760px)";
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(NARROW).matches);
  useEffect(() => {
    const m = window.matchMedia?.(NARROW);
    if (!m) return;
    const on = () => setNarrow(m.matches);
    m.addEventListener?.("change", on);
    return () => m.removeEventListener?.("change", on);
  }, []);
  return narrow;
}

export default function Pieces({ what, how, pick, onPick, disabled }: Props) {
  const narrow = useNarrow();
  const [side, setSide] = useState<"what" | "how">(pick.what ? "how" : "what");
  const slot = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; kind: "what" | "how"; x: number; y: number; text: string } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const sentence = planSentence(what, how, pick);
  const w = what.find((x) => x.id === pick.what);
  const h = how.find((x) => x.id === pick.how);

  function choose(kind: "what" | "how", id: string) {
    if (disabled) return;
    const off = pick[kind] === id;
    onPick({ ...pick, [kind]: off ? null : id });
    if (kind === "what" && !off) setSide("how");
  }

  function down(e: RPointerEvent<HTMLButtonElement>, kind: "what" | "how", p: SkylinePiece) {
    if (disabled || e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, moved: false };
    const move = (ev: PointerEvent) => {
      const s = start.current;
      if (!s) return;
      if (!s.moved && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) > 10) s.moved = true;
      if (s.moved) setDrag({ id: p.id, kind, x: ev.clientX, y: ev.clientY, text: p.text });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const s = start.current;
      start.current = null;
      setDrag(null);
      if (!s?.moved) return; // a tap: the click handler chooses it
      const r = slot.current?.getBoundingClientRect();
      if (r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top - 24 && ev.clientY <= r.bottom + 24) {
        onPick({ ...pick, [kind]: p.id });
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const group = (kind: "what" | "how", list: SkylinePiece[], label: string) => (
    <div className={`sky-pieces is-${kind}`} role="group" aria-label={label}>
      <p className="sky-pieces-label pixel-display">{label}</p>
      <ul>
        {list.map((p) => {
          const on = pick[kind] === p.id;
          return (
            <li key={p.id}>
              <button
                type="button"
                className={`sky-piece is-${kind} ${on ? "is-on" : ""} ${drag?.id === p.id ? "is-lifted" : ""}`}
                aria-pressed={on}
                disabled={disabled}
                onPointerDown={(e) => down(e, kind, p)}
                onClick={() => {
                  if (start.current?.moved) return;
                  choose(kind, p.id);
                }}
              >
                {p.text}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="sky-move">
      <div ref={slot} className={`sky-plan ${w && h ? "is-joined" : ""} ${drag ? "is-target" : ""}`} aria-live="polite">
        <span className={`sky-plan-half is-what ${w ? "is-set" : ""}`}>
          <span className="sky-plan-tag">What</span>
          {w ? w.text : "Not picked yet"}
        </span>
        <span className="sky-plan-join" aria-hidden="true" />
        <span className={`sky-plan-half is-how ${h ? "is-set" : ""}`}>
          <span className="sky-plan-tag">How</span>
          {h ? h.text : "Not picked yet"}
        </span>
        {sentence && <span className="visually-hidden">Your plan: {sentence}</span>}
        {w && h && <span className="sky-spark" aria-hidden="true" />}
      </div>
      {(!narrow || side === "what") && group("what", what, narrow ? "Pick a What (1 of 2)" : "What")}
      {narrow && side === "how" && (
        <button type="button" className="sky-back" onClick={() => setSide("what")} disabled={disabled}>
          Back to the Whats
        </button>
      )}
      {(!narrow || side === "how") && group("how", how, narrow ? "Pick a How (2 of 2)" : "How")}
      {drag && (
        <span className={`sky-piece is-${drag.kind} is-ghost`} style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {drag.text}
        </span>
      )}
    </div>
  );
}
