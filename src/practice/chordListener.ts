import type { AnalysisFrame } from '../dsp/analyzer';
import { type Recognition, recognize } from '../music/chordRecognizer';
import type { ChordId } from '../music/chords';
import type { TuningId } from '../music/tuning';

/** Skip the strum's noisy attack; judge the ringing chord. */
const WINDOW_START = 0.12;
const WINDOW_END = 0.7;

export type StrumOutcome =
  | { kind: 'heard'; rec: Recognition; at: number }
  /** A strum was detected but nothing tonal stayed above the noise gate. */
  | { kind: 'quiet'; at: number };

export interface ChordListenerState {
  phase: 'waiting' | 'listening';
  onset: number;
  sum: Float32Array | null;
  /** Σ magnitude × cents per semitone, for a magnitude-weighted average tuning offset. */
  centsSum: Float32Array | null;
  frames: number;
  /** Set on the step a strum finishes being judged; cleared on the next step. */
  outcome: StrumOutcome | null;
}

export const initialChordListener: ChordListenerState = { phase: 'waiting', onset: 0, sum: null, centsSum: null, frames: 0, outcome: null };

/**
 * Strum-triggered chord judgement: wait for an onset, average the semitone spectrum over
 * 120–700 ms after it (cut short by the next strum), then compare with the expected chord.
 * One verdict per strum.
 */
export function stepChordListener(
  state: ChordListenerState,
  frame: AnalysisFrame,
  expected: ChordId,
  tuning: TuningId,
): ChordListenerState {
  const base = state.outcome ? { ...state, outcome: null } : state;

  if (base.phase === 'waiting') {
    return frame.onset === null ? base : { ...initialChordListener, phase: 'listening', onset: frame.onset };
  }

  // A new strum while listening: judge what we have so far, then listen to the new one.
  if (frame.onset !== null && frame.onset > base.onset) {
    const next: ChordListenerState = { ...initialChordListener, phase: 'listening', onset: frame.onset };
    return base.sum && base.frames > 0 ? { ...next, outcome: judge(base, expected, tuning) } : next;
  }

  const age = frame.time - base.onset;
  if (frame.spectrum && age >= WINDOW_START && age <= WINDOW_END) {
    const spec = frame.spectrum;
    const cents = frame.spectrumCents;
    const sum = base.sum ? base.sum.map((v, i) => v + spec[i]!) : Float32Array.from(spec);
    const weighted = spec.map((v, i) => v * (cents?.[i] ?? 0));
    const centsSum = base.centsSum ? base.centsSum.map((v, i) => v + weighted[i]!) : weighted;
    return { ...base, sum, centsSum, frames: base.frames + 1 };
  }
  if (age <= WINDOW_END) return base;

  const outcome: StrumOutcome = base.sum && base.frames > 0 ? judge(base, expected, tuning) : { kind: 'quiet', at: base.onset };
  return { ...initialChordListener, outcome };
}

function judge(s: ChordListenerState, expected: ChordId, tuning: TuningId): StrumOutcome {
  const sum = s.sum!;
  const cents = s.centsSum ? s.centsSum.map((v, i) => (sum[i]! > 0 ? v / sum[i]! : 0)) : undefined;
  return { kind: 'heard', rec: recognize(sum.map((v) => v / s.frames), expected, tuning, cents), at: s.onset };
}
