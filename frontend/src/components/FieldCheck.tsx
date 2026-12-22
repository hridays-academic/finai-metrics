// Phase 20 (Stripe's pattern): what's wrong with a field, right under it,
// once you've left it; read out by screen readers through aria-describedby
// and a polite live region. Text and a mark, never colour alone.
export default function FieldCheck({ id, show, error, good }: { id: string; show?: boolean; error: string | null; good?: string }) {
  const text = show ? error ?? good ?? null : null;
  return (
    <span id={id} className={`field-check ${text ? (error ? "is-bad" : "is-good") : ""}`} aria-live="polite">
      {text}
    </span>
  );
}
