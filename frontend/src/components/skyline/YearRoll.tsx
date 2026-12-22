// The year, rolling over like a counter when a stage changes (phase 22).
// Each digit is a column of 0 to 9 that slides; reduced motion: it just changes.
export default function YearRoll({ year }: { year: number }) {
  const digits = String(year).split("").map(Number);
  return (
    <span className="year-roll pixel-display" aria-label={`Year ${year}`} role="text">
      {digits.map((d, i) => (
        <span key={i} className="year-roll-col" aria-hidden="true">
          <span className="year-roll-strip" style={{ transform: `translateY(${-d * 10}%)` }}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
