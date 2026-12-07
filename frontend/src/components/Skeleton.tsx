// Loading placeholders shaped like what's coming (S9; phase 17, A14 and A15):
// each holds the space of its content, so nothing moves when the data
// arrives (CLS 0). Screen readers hear the label once (aria-busy).

export function SkeletonTiles({ count = 3, label, title = true }: { count?: number; label: string; title?: boolean }) {
  return (
    <section className="section" aria-busy="true" aria-label={label}>
      {title && <div className="skeleton skeleton-title" />}
      <ul className="company-grid practice-grid">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <div className="skeleton skeleton-tile" />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Lines of text: a heading bar and `lines` body lines, the last one shorter.
export function SkeletonText({ lines = 3, label, heading = false }: { lines?: number; label?: string; heading?: boolean }) {
  return (
    <div className="skeleton-text" aria-busy={label ? "true" : undefined} aria-label={label}>
      {heading && <div className="skeleton skeleton-line skeleton-line-head" />}
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`skeleton skeleton-line ${i === lines - 1 ? "is-short" : ""}`} />
      ))}
    </div>
  );
}

// Rows of a list or table.
export function SkeletonRows({ rows = 4, label }: { rows?: number; label?: string }) {
  return (
    <div className="skeleton-rows" aria-busy={label ? "true" : undefined} aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton skeleton-row" />
      ))}
    </div>
  );
}

// A round (a practice quarter or a company page): the header, one slab per
// number and the facts table beside or under them.
export function SkeletonRound({ label, numbers = 3 }: { label: string; numbers?: number }) {
  return (
    <div className="page skeleton-round" aria-busy="true" aria-label={label}>
      <div className="skeleton skeleton-line skeleton-line-head" />
      <div className="skeleton skeleton-title" />
      <div className="skeleton-round-body">
        <div className="skeleton-round-slabs">
          {Array.from({ length: numbers }, (_, i) => (
            <div key={i} className="skeleton skeleton-slab" />
          ))}
        </div>
        <div className="skeleton skeleton-table" />
      </div>
    </div>
  );
}
