import type { ChordShape } from '../music/chords';

export const FINGER_NAMES = ['', 'Index', 'Middle', 'Ring', 'Pinky'] as const;

/** Fingers (1–4) any of these chords use, in order. */
export function fingersUsed(chords: readonly ChordShape[]): number[] {
  return [1, 2, 3, 4].filter((f) => chords.some((c) => c.fingers.includes(f)));
}

/** Key for the coloured dots on chord diagrams: shows only the fingers these chords need. */
export function FingerLegend({ chords }: { chords: readonly ChordShape[] }) {
  const used = fingersUsed(chords);
  if (used.length === 0) return null;
  return (
    <ul className="finger-legend" aria-label="Which finger each colour means">
      {used.map((f) => (
        <li key={f}>
          <span className="finger-dot" style={{ background: `var(--finger-${f})` }} aria-hidden="true">{f}</span>
          {FINGER_NAMES[f]}
        </li>
      ))}
    </ul>
  );
}
