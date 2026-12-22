import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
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

export default function Pieces({ what, how, pick, onPick, disabled }: Props) {
  const slot = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; kind: "what" | "how"; x: number; y: number; text: string } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const sentence = planSentence(what, how, pick);
  const w = what.find((x) => x.id === pick.what);
  const h = how.find((x) => x.id === pick.how);

  function choose(kind: "what" | "how", id: string) {
    if (disabled) return;
    onPick({ ...pick, [kind]: pick[kind] === id ? null : id });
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
        <span className={`sky-plan-half is-what ${w ? "is-set" : ""}`}>{w ? w.text : "What"}</span>
        <span className="sky-plan-join" aria-hidden="true" />
        <span className={`sky-plan-half is-how ${h ? "is-set" : ""}`}>{h ? h.text : "How"}</span>
        {sentence && <span className="visually-hidden">Your plan: {sentence}</span>}
        {w && h && <span className="sky-spark" aria-hidden="true" />}
      </div>
      {group("what", what, "What")}
      {group("how", how, "How")}
      {drag && (
        <span className={`sky-piece is-${drag.kind} is-ghost`} style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {drag.text}
        </span>
      )}
    </div>
  );
}
