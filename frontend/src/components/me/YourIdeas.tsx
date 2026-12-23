import { useEffect, useState } from "react";
import { fetchMyIdeas, type SkylineIdea } from "../../lib/api";
import { ON_PREVIEW_HOST } from "../../lib/features";

// Your ideas (phase 33, DRAFT wording): every idea from the Skyline days
// you've finished, by family, each with its meaning and its example. It only
// grows: no count to reach, no streak and nothing to keep up. Read from your
// finished days, so nothing new is kept about you.
export default function YourIdeas() {
  const [ideas, setIdeas] = useState<SkylineIdea[]>([]);
  const [sample, setSample] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let list = await fetchMyIdeas();
      // A preview saves no days, so it shows what the page would look like.
      const show = !list.length && ON_PREVIEW_HOST;
      if (show) list = await fetchMyIdeas(true);
      if (cancelled) return;
      setIdeas(list);
      setSample(show);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  if (!ideas.length) return null;
  const families = [...new Set(ideas.map((i) => i.family))];
  return (
    <section className="section me-ideas" aria-labelledby="me-ideas-title">
      <h2 className="section-title" id="me-ideas-title">
        Your ideas
      </h2>
      <p className="section-text">{sample ? "Preview: this shows every idea in the days so far. Nothing is saved." : "Every idea you've met in Skyline."}</p>
      {families.map((f) => (
        <div key={f} className="me-family">
          <h3>{f}</h3>
          <dl>
            {ideas
              .filter((i) => i.family === f)
              .map((i) => (
                <div key={i.id}>
                  <dt>{i.name}</dt>
                  <dd>
                    {i.meaning}
                    {i.example && (
                      <span className="me-idea-real">
                        In real life: {i.example}{" "}
                        {i.source && (
                          <a href={i.source} target="_blank" rel="noopener noreferrer">
                            Source<span className="visually-hidden"> for {i.name} (opens in a new tab)</span>
                          </a>
                        )}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      ))}
    </section>
  );
}
