import type { AnalysisFrame } from '../dsp/analyzer';
import { type ExpectedStrum, type StrumPattern, expectedStrums, slotSeconds } from '../music/strumPatterns';
import { type RhythmResult, alignStrums, toleranceSec } from './rhythm';

export const COUNT_IN_BEATS = 4;

export interface StrumSessionConfig {
  pattern: StrumPattern;
  bpm: number;
  bars: number;
  /** AudioContext time of the first playing beat (after the count-in). */
  start: number;
  /** Measured mic + speaker latency; subtracted from onsets. */
  latencySec: number;
}

export interface StrumSessionState {
  onsets: readonly number[];
  /** Onsets heard during the count-in, when the learner shouldn't be playing yet. */
  countInOnsets: number;
  result: RhythmResult | null;
}

export const initialStrumSession: StrumSessionState = { onsets: [], countInOnsets: 0, result: null };

export function sessionExpected(cfg: StrumSessionConfig): ExpectedStrum[] {
  return expectedStrums(cfg.pattern, cfg.bpm, cfg.start, cfg.bars);
}

export function sessionEnd(cfg: StrumSessionConfig): number {
  return cfg.start + cfg.bars * 8 * slotSeconds(cfg.bpm);
}

export function stepStrumSession(state: StrumSessionState, frame: AnalysisFrame, cfg: StrumSessionConfig): StrumSessionState {
  if (state.result) return state;
  const tol = toleranceSec(slotSeconds(cfg.bpm));
  let next = state;
  if (frame.onset !== null) {
    const t = frame.onset - cfg.latencySec;
    if (t < cfg.start - tol) next = { ...next, countInOnsets: next.countInOnsets + 1 };
    else next = { ...next, onsets: [...next.onsets, t] };
  }
  // Finished once the last slot plus tolerance has passed (in compensated time).
  if (frame.time - cfg.latencySec > sessionEnd(cfg) + tol) {
    const ends = sessionEnd(cfg);
    const inRun = next.onsets.filter((o) => o <= ends + tol);
    return { ...next, result: alignStrums(sessionExpected(cfg), inRun, tol) };
  }
  return next;
}
