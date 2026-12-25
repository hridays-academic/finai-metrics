import { useEffect, useRef, useState } from "react";
import type { SkylineTry } from "../../lib/api";
import { SKY_SOUND } from "../../lib/skySound";

// Phase 25: one big answer box. Nothing to select, no suggestions while
// typing (they would give answers away). A miss costs nothing: the box
// shakes gently, the text stays selected, try again until time runs out.
// Two close matches: "Did you mean ...?" with both.
// DRAFT wording (phase 28): the lines that let the player try again, at no cost.
// Phase 33, on a day of ideas: a common mistake gets its reason first.
export function againLine(r: Pick<SkylineTry, "status" | "reason"> & { why?: string | null }, ideas = false): string {
  if (r.status === "blocked") return r.reason === "people" ? "Let's leave people's names out. Try another." : "Let's keep it friendly. Try another.";
  if (ideas && r.status === "real") return r.why ? `${r.why} Try another.` : "That doesn't fit this one. Try another.";
  return r.status === "real" ? "That's real, but it doesn't answer this one. Try another." : "We don't know that one yet. Try another?";
}

interface Props {
  question: string;
  left: number | null; // seconds left; null without the clock
  seconds: number;
  hint?: string | null; // the kind of answer wanted ("Type a place"), shown in the empty box
  disabled?: boolean;
  ideas?: boolean; // a day of ideas (phase 33)
  onTry: (text: string) => Promise<SkylineTry | null>;
  onPick: (id: string, text: string) => Promise<SkylineTry | null>;
}

export default function TypedAnswer({ question, left, seconds, hint, disabled, ideas, onTry, onPick }: Props) {
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [miss, setMiss] = useState(0); // bumps to replay the shake
  const [note, setNote] = useState<string | null>(null);
  const [choices, setChoices] = useState<{ id: string; text: string }[]>([]);

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    SKY_SOUND.ready();
  }, []);

  // Replay the gentle shake on each miss, keeping the focus and the text.
  useEffect(() => {
    const el = box.current;
    if (!miss || !el) return;
    el.classList.remove("is-miss");
    void el.offsetWidth;
    el.classList.add("is-miss");
  }, [miss]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const typed = text.trim();
    if (!typed || busy || disabled) return;
    setBusy(true);
    setChoices([]);
    SKY_SOUND.send();
    const r = await onTry(typed);
    setBusy(false);
    if (!r) return;
    if (r.status === "unknown" || r.status === "real" || r.status === "blocked") {
      setNote(againLine(r, ideas));
      SKY_SOUND.no();
      setMiss((m) => m + 1);
      window.requestAnimationFrame(() => box.current?.select());
    } else if (r.status === "unsure") {
      setNote(null);
      setChoices(r.choices);
    }
  }

  async function pick(id: string) {
    if (busy) return;
    setBusy(true);
    SKY_SOUND.send();
    await onPick(id, text.trim());
    setBusy(false);
  }

  const warn = left !== null && left <= 10;
  const low = left !== null && left <= 5;
  return (
    <form className="sky-typed" onSubmit={send} noValidate>
      <div className="sky-typed-row">
        {left !== null && (
          <div className={`sky-timer ${low ? "is-low" : warn ? "is-warn" : ""}`} role="timer" aria-label={`${left} seconds left`} style={{ "--t": Math.max(0, Math.min(1, left / seconds)) } as React.CSSProperties}>
            <span className="sky-timer-n">{left}</span>
          </div>
        )}
        <input
          ref={box}
          className="sky-answer"
          type="text"
          inputMode="text"
          enterKeyHint="send"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={60}
          aria-label={question}
          placeholder={hint ?? "Type your answer"}
          value={text}
          disabled={disabled}
          autoFocus
          onChange={(e) => {
            SKY_SOUND.tap();
            setText(e.target.value);
            setNote(null);
            setChoices([]);
          }}
        />
        <button type="submit" className="btn btn-primary sky-send" disabled={!text.trim() || busy || disabled} data-main-action>
          <span className="send-word">{busy ? "Checking" : "Send"}</span>
          <svg className="send-arrow" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 16.5V4M4.5 9.2L10 3.8l5.5 5.4" />
          </svg>
        </button>
      </div>
      {left !== null && (
        <div className={`sky-timer-bar ${low ? "is-low" : warn ? "is-warn" : ""}`} aria-hidden="true">
          <i style={{ width: `${Math.max(0, Math.min(100, (left / seconds) * 100))}%` }} />
        </div>
      )}
      <div className="sky-typed-note" aria-live="polite">
        {note && <p className="sky-miss">{note}</p>}
        {choices.length > 0 && (
          <p className="sky-mean">
            Did you mean{" "}
            {choices.map((c, i) => (
              <span key={c.id}>
                {i > 0 && " or "}
                <button type="button" className="sky-mean-pick" onClick={() => void pick(c.id)}>
                  {c.text}
                </button>
              </span>
            ))}
            ?
          </p>
        )}
      </div>
    </form>
  );
}
