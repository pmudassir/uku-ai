import type { AnalysisFrame } from '../dsp/analyzer';
import { type Recognition, recognize } from '../music/chordRecognizer';
import type { ChordId } from '../music/chords';
import type { TuningId } from '../music/tuning';
import { type ChordListenerState, type StrumOutcome, initialChordListener, stepChordListener } from './chordListener';
import { toleranceSec } from './rhythm';

// ---------- Free mode: play A, get confirmation, switch to B; we time the switch. ----------

export interface FreeSwitchState {
  pair: readonly [ChordId, ChordId];
  /** Index into pair of the chord we're listening for. */
  target: 0 | 1;
  /** First clean chord not yet confirmed: no switch is being timed yet. */
  warmingUp: boolean;
  /** Time the "switch now" prompt appeared. */
  promptAt: number;
  /** Onset of the strum that confirmed the previous chord. */
  prevOnset: number;
  listener: ChordListenerState;
  /** Strums since the prompt that weren't the target chord. */
  tries: number;
  /** Completed transitions in seconds, oldest first. */
  times: readonly { from: ChordId; to: ChordId; sec: number }[];
  last: StrumOutcome | null;
}

export const initialFreeSwitch = (pair: readonly [ChordId, ChordId]): FreeSwitchState => ({
  pair, target: 0, warmingUp: true, promptAt: 0, prevOnset: 0, listener: initialChordListener, tries: 0, times: [], last: null,
});

export function stepFreeSwitch(state: FreeSwitchState, frame: AnalysisFrame, tuning: TuningId): FreeSwitchState {
  const expected = state.pair[state.target];
  const listener = stepChordListener(state.listener, frame, expected, tuning);
  const outcome = listener.outcome;
  if (!outcome) return { ...state, listener };
  const correct = outcome.kind === 'heard' && outcome.rec.verdict === 'correct';
  if (!correct) return { ...state, listener, tries: state.tries + 1, last: outcome };

  const next = (state.target === 0 ? 1 : 0) as 0 | 1;
  // Normally: prompt → first clean strum. If they changed before the prompt appeared, strum → strum.
  const sec = outcome.at >= state.promptAt ? outcome.at - state.promptAt : outcome.at - state.prevOnset;
  const times = state.warmingUp ? state.times : [...state.times, { from: state.pair[next], to: expected, sec }];
  return { ...state, listener, target: next, warmingUp: false, promptAt: frame.time, prevOnset: outcome.at, tries: 0, times, last: outcome };
}

// ---------- Timed mode: metronome, one chord per bar, strum on every beat. ----------

export const BEATS_PER_BAR = 4;
/** Ignore the first part of each bar for chord judgement: the change happens on beat 1. */
const CHANGE_GRACE_SEC = 0.25;
export const CLEAN_BARS_TO_SPEED_UP = 4;
export const SPEED_STEP_BPM = 5;

export interface TimedSwitchConfig {
  pair: readonly [ChordId, ChordId];
  bpm: number;
  /** AudioContext time of beat 1 of the first bar (after the count-in). */
  start: number;
  latencySec: number;
  tuning: TuningId;
  /** The run ends after this many bars; no bar beyond it is ever closed. */
  maxBars: number;
}

export interface BarResult {
  chord: ChordId;
  /** null: nothing audible in the bar. */
  rec: Recognition | null;
  beatsHit: number;
  clean: boolean;
}

export interface TimedSwitchState {
  bar: number;
  sum: Float32Array | null;
  frames: number;
  onsets: readonly number[];
  bars: readonly BarResult[];
  cleanStreak: number;
}

export const initialTimedSwitch: TimedSwitchState = { bar: 0, sum: null, frames: 0, onsets: [], bars: [], cleanStreak: 0 };

export const barSeconds = (bpm: number): number => (60 / bpm) * BEATS_PER_BAR;
export const chordForBar = (cfg: TimedSwitchConfig, bar: number): ChordId => cfg.pair[bar % 2]!;

function closeBar(state: TimedSwitchState, cfg: TimedSwitchConfig): TimedSwitchState {
  const beat = 60 / cfg.bpm;
  const barStart = cfg.start + state.bar * barSeconds(cfg.bpm);
  const tol = toleranceSec(beat / 2);
  let beatsHit = 0;
  for (let b = 0; b < BEATS_PER_BAR; b++) {
    if (state.onsets.some((o) => Math.abs(o - (barStart + b * beat)) <= tol)) beatsHit++;
  }
  const chord = chordForBar(cfg, state.bar);
  const rec = state.sum && state.frames > 0 ? recognize(state.sum.map((v) => v / state.frames), chord, cfg.tuning) : null;
  const clean = rec?.verdict === 'correct' && beatsHit === BEATS_PER_BAR;
  const nextBarStart = barStart + barSeconds(cfg.bpm);
  return {
    bar: state.bar + 1,
    sum: null,
    frames: 0,
    // A slightly early strum on the next bar's beat 1 belongs to the next bar.
    onsets: state.onsets.filter((o) => o >= nextBarStart - tol),
    bars: [...state.bars, { chord, rec, beatsHit, clean }],
    cleanStreak: clean ? state.cleanStreak + 1 : 0,
  };
}

export function stepTimedSwitch(state: TimedSwitchState, frame: AnalysisFrame, cfg: TimedSwitchConfig): TimedSwitchState {
  if (state.bars.length >= cfg.maxBars) return state;
  const t = frame.time - cfg.latencySec;
  const barLen = barSeconds(cfg.bpm);
  const barStart = cfg.start + state.bar * barLen;
  const tol = toleranceSec(30 / cfg.bpm);
  if (t > barStart + barLen + tol) return stepTimedSwitch(closeBar(state, cfg), frame, cfg);

  let next = state;
  if (frame.onset !== null) next = { ...next, onsets: [...next.onsets, frame.onset - cfg.latencySec] };
  if (frame.spectrum && t >= barStart + CHANGE_GRACE_SEC && t < barStart + barLen) {
    const spec = frame.spectrum;
    next = { ...next, sum: next.sum ? next.sum.map((v, i) => v + spec[i]!) : Float32Array.from(spec), frames: next.frames + 1 };
  }
  return next;
}

export const shouldSpeedUp = (s: TimedSwitchState): boolean => s.cleanStreak >= CLEAN_BARS_TO_SPEED_UP;
