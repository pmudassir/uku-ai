export type FeedbackTone = 'neutral' | 'good' | 'try';

export function PracticeFeedback({ tone, headline, hint }: { tone: FeedbackTone; headline: string; hint?: string }) {
  return (
    <div className={`feedback ${tone}`} role="status" aria-live="polite">
      <p className="headline">{headline}</p>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
