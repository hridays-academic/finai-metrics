import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSheet } from "../../hooks/useSheet";
import { bonusAt, suggestions } from "../../lib/skyline";
import ActionButton from "../ActionButton";

// "Name the company" (phase 22): one guess a day, typed with autocomplete
// across a wide list. The earlier you're right, the more it's worth; a wrong
// guess costs nothing but the bonus, and the story carries on. DRAFT.
interface Props {
  turn: number;
  onGuess: (name: string) => Promise<boolean>;
  onClose: () => void;
}

export default function NameSheet({ turn, onGuess, onClose }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  useSheet(sheet, onClose);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const list = picked ? [] : suggestions(q);
  const listId = useId();

  function choose(name: string) {
    setPicked(name);
    setQ(name);
  }

  // Outside the page: useSheet makes .app-shell-content inert and pauses its animations.
  return createPortal(
    <>
      <div className="settings-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="settings-panel sheet sky-name-sheet" role="dialog" aria-modal="true" aria-labelledby="sky-name-title" ref={sheet} tabIndex={-1}>
        <div className="settings-panel-header">
          <h2 id="sky-name-title">Name the company</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <p className="section-text">One guess today. Right now it's worth {bonusAt(turn)} points. A wrong guess costs nothing else, and the story carries on.</p>
        <label className="field-label" htmlFor="sky-name-input">
          Company
        </label>
        <input
          id="sky-name-input"
          className="input"
          role="combobox"
          aria-expanded={list.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={list.length ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPicked(null);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (!list.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(list.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(list[active]);
            }
          }}
          placeholder="Start typing a company"
        />
        <ul className="sky-name-list" id={listId} role="listbox" aria-label="Companies">
          {list.map((n, i) => (
            <li key={n} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" className={`sky-name-option ${i === active ? "is-active" : ""}`} tabIndex={-1} onClick={() => choose(n)}>
                {n}
              </button>
            </li>
          ))}
        </ul>
        <ActionButton
          className="btn btn-primary"
          busyLabel="Checking..."
          disabled={!picked}
          onAction={async () => {
            if (!picked) return false;
            await onGuess(picked);
            onClose();
          }}
          data-main-action
        >
          Name it
        </ActionButton>
        {!picked && q.trim() && list.length === 0 && <p className="field-hint">Pick a name from the list.</p>}
      </div>
    </>,
    document.body
  );
}
