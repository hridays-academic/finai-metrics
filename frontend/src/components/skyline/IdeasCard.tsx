import { useEffect, useRef } from "react";
import type { SkylineIdea } from "../../lib/api";

// The first end card: the day's five ideas, each with its one-line meaning
// (phase 35, as it was in phase 33). It stays until Continue is tapped; the
// same meanings are in the score panel after it. Every line here is DRAFT.
export const IDEAS_TITLE = "Today's five ideas";

export function IdeasList({ ideas }: { ideas: SkylineIdea[] }) {
  return (
    <ul className="sky-ideas">
      {ideas.map((i) => (
        <li key={i.id}>
          <b>{i.name}.</b> {i.meaning}
        </li>
      ))}
    </ul>
  );
}

export default function IdeasCard({ ideas, onDone }: { ideas: SkylineIdea[]; onDone: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <section ref={ref} tabIndex={-1} className="sky-card is-ideas" aria-labelledby="sky-card-title">
      <h2 className="sky-card-title" id="sky-card-title">
        {IDEAS_TITLE}
      </h2>
      <IdeasList ideas={ideas} />
      <button type="button" className="btn btn-primary" onClick={onDone}>
        Continue
      </button>
    </section>
  );
}
