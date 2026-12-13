export type Stroke = 'D' | 'U' | '-';

export interface StrumPattern {
  id: string;
  name: string;
  /** Eight eighth-note slots per 4/4 bar: down on the beat, up on the "and". */
  slots: readonly Stroke[];
  level: 'first' | 'beginner' | 'next';
  tip: string;
}

const p = (s: string): Stroke[] => s.split('') as Stroke[];

export const STRUM_PATTERNS: readonly StrumPattern[] = [
  { id: 'downs', name: 'Four downs', slots: p('D-D-D-D-'), level: 'first',
    tip: 'One relaxed down-strum on every beat. Let the strings ring in between.' },
  { id: 'eighths', name: 'Down-up', slots: p('DUDUDUDU'), level: 'beginner',
    tip: 'Your hand never stops: down on the beat, up on the “and”.' },
  { id: 'dduddu', name: 'D DU D DU', slots: p('D-DUD-DU'), level: 'beginner',
    tip: 'Keep your hand moving on the empty slots, just don’t touch the strings.' },
  // The brief's "D DU UDU" and "D - DU - UDU" are the same rhythm on an eighth-note grid.
  { id: 'island', name: 'Island strum', slots: p('D-DU-UDU'), level: 'next',
    tip: 'The classic ukulele strum. The gap after the 2nd up is a “ghost” down: miss the strings on purpose.' },
];

export function getPattern(id: string): StrumPattern | undefined {
  return STRUM_PATTERNS.find((s) => s.id === id);
}

export interface ExpectedStrum {
  time: number;
  /** Index into the whole run (bar * 8 + slot). */
  index: number;
  stroke: Exclude<Stroke, '-'>;
}

export const slotSeconds = (bpm: number): number => 60 / bpm / 2;

/** Times (s) at which a strum is expected, starting at `start` for `bars` bars. */
export function expectedStrums(pattern: StrumPattern, bpm: number, start: number, bars: number): ExpectedStrum[] {
  const out: ExpectedStrum[] = [];
  const slot = slotSeconds(bpm);
  for (let bar = 0; bar < bars; bar++) {
    pattern.slots.forEach((stroke, i) => {
      if (stroke !== '-') out.push({ time: start + (bar * 8 + i) * slot, index: bar * 8 + i, stroke });
    });
  }
  return out;
}
