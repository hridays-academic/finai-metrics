import type { SkylineIdea } from "../../lib/api";
import { useMoveOn } from "./CompanyCard";

// Phase 33, where the company card was: the day's five ideas, each with its
// one-line meaning. It moves the same way (after a while, or at a tap or a
// key), and the list stays in the score panel, so nobody has to rush.
// Every line here is DRAFT.
export const IDEAS_MS = 9000;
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
  const ref = useMoveOn(IDEAS_MS, onDone);
  return (
    <section ref={ref} tabIndex={-1} className="sky-card is-ideas" aria-labelledby="sky-card-title">
      <h2 className="sky-card-title" id="sky-card-title">
        {IDEAS_TITLE}
      </h2>
      <IdeasList ideas={ideas} />
    </section>
  );
}
