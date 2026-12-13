import type { AnalysisFrame } from '../dsp/analyzer';
import { centsBetween, freqToMidi, midiToFreq, noteName } from '../dsp/notes';
import { TUNINGS, type TuningId } from '../music/tuning';

/** ±8¢ matches what common phone tuners (e.g. GuitarTuna) treat as in tune; inaudible in beginner chords. */
export const IN_TUNE_CENTS = 8;
export const ALMOST_CENTS = 15;
const MIN_CLARITY = 0.85;
/** In tune must hold this long before we say "perfect": a single lucky frame isn't tuned. */
export const HOLD_SEC = 0.5;
const FORGET_SEC = 0.8;
const SMOOTHING = 5;
/** Farther than this from every string, we show the plain note instead of guessing a string. */
const STRING_MATCH_CENTS = 300;

export type TuneStatus = 'in-tune' | 'almost' | 'flat' | 'sharp';

export interface TunerReading {
  freq: number;
  note: string;
  /** Matched string (index into the tuning), or null for a note that isn't near any string. */
  stringIndex: number | null;
  /** Deviation from the matched string's target, or from the nearest semitone. */
  cents: number;
  status: TuneStatus;
  held: boolean;
}

export interface TunerState {
  recent: readonly number[];
  reading: TunerReading | null;
  lastHeardAt: number;
  inTuneSince: number | null;
  /** Strings confirmed in tune (held) during this session. */
  tuned: readonly boolean[];
  /** String currently being tuned (auto mode keeps it until the next pluck). */
  active: number | null;
  /** A pluck was heard since the last spectrum frame: re-decide which string it was. */
  pluck: boolean;
  /** Recent per-string peak levels (dB), oldest first, to see which string just jumped. */
  history: readonly (readonly number[])[];
}

export const initialTuner: TunerState = {
  recent: [], reading: null, lastHeardAt: -Infinity, inTuneSince: null, tuned: [false, false, false, false],
  active: null, pluck: false, history: [],
};

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

export const statusFor = (cents: number): TuneStatus =>
  Math.abs(cents) <= IN_TUNE_CENTS ? 'in-tune' : Math.abs(cents) <= ALMOST_CENTS ? 'almost' : cents < 0 ? 'flat' : 'sharp';

/** How far from its target we search for a string's peak. */
const SEARCH_CENTS = 250;
/** Peaks this close to ANOTHER string's target belong to that string (it's ringing in sympathy). */
const NEIGHBOUR_CENTS = 40;
/** A string's peak must stand this far above its band's median to count as sounding. */
const MIN_PROMINENCE_DB = 20;
/** In auto mode, the plucked string is the loudest one that jumped at least this much. */
const PLUCK_RISE_DB = 6;
const HISTORY = 4;
const H2_SEARCH_BINS = 3;
/** Only trust the 2nd harmonic when it's within this many dB of the fundamental. */
const H2_MAX_BELOW_DB = 25;
/** …and when it roughly agrees with it (otherwise it's probably another string's partial). */
const H2_AGREE_CENTS = 25;

export interface StringPeak {
  freq: number;
  levelDb: number;
}

/**
 * Measure each open string's own peak in a high-resolution spectrum. Neighbouring strings
 * ring when you pluck one (sympathy, or a brushing finger), which fools single-note pitch
 * detectors; reading each string's peak separately is immune to that.
 */
export function measureStrings(mags: Float32Array, binHz: number, targets: readonly number[]): (StringPeak | null)[] {
  return targets.map((target, s) => {
    const lo = Math.max(2, Math.floor((target * 2 ** (-SEARCH_CENTS / 1200)) / binHz));
    const hi = Math.min(mags.length - 2, Math.ceil((target * 2 ** (SEARCH_CENTS / 1200)) / binHz));
    let best = -1;
    for (let k = lo; k <= hi; k++) {
      if (!(mags[k]! > mags[k - 1]! && mags[k]! >= mags[k + 1]!)) continue;
      const f = k * binHz;
      // Skip peaks that belong to another string: its fundamental, or its 2nd/3rd harmonic
      // (in low-G tuning, the G3 string's octave lands right next to the A string).
      const otherString = targets.some((t, j) => j !== s && [1, 2, 3].some((h) => Math.abs(centsBetween(f, t * h)) < NEIGHBOUR_CENTS));
      if (otherString) continue;
      if (best === -1 || mags[k]! > mags[best]!) best = k;
    }
    if (best === -1) return null;
    const band = Array.from(mags.subarray(lo, hi + 1)).sort((a, b) => a - b);
    const prominence = 20 * Math.log10(mags[best]! / Math.max(band[Math.floor(band.length / 2)]!, 1e-12));
    if (prominence < MIN_PROMINENCE_DB) return null;
    const f1 = refinePeak(mags, best) * binHz;
    // The body's resonance drags a ukulele's fundamental a few cents flat (≈10¢ on the G string in
    // the learner's clips) while the 2nd harmonic stays true, so average the two when h2 is clear.
    const k2 = Math.round((2 * f1) / binHz);
    let h2 = -1;
    for (let k = k2 - H2_SEARCH_BINS; k <= k2 + H2_SEARCH_BINS; k++) {
      if (mags[k]! > mags[k - 1]! && mags[k]! >= mags[k + 1]! && (h2 === -1 || mags[k]! > mags[h2]!)) h2 = k;
    }
    const h2Clear = h2 !== -1 && 20 * Math.log10(mags[h2]! / mags[best]!) > -H2_MAX_BELOW_DB;
    const f2 = h2Clear ? (refinePeak(mags, h2) * binHz) / 2 : null;
    const freq = f2 !== null && Math.abs(centsBetween(f2, f1)) < H2_AGREE_CENTS ? Math.sqrt(f1 * f2) : f1;
    return { freq, levelDb: 20 * Math.log10(mags[best]! + 1e-12) };
  });
}

/** Parabolic interpolation on log magnitude: the true peak position, in bins. */
function refinePeak(mags: Float32Array, k: number): number {
  const a = Math.log(mags[k - 1]! + 1e-12);
  const b = Math.log(mags[k]! + 1e-12);
  const c = Math.log(mags[k + 1]! + 1e-12);
  return a - 2 * b + c === 0 ? k : k + (0.5 * (a - c)) / (a - 2 * b + c);
}

/**
 * Which string is being tuned. Decided once per pluck (the loudest string that just jumped,
 * judged as soon as one shows up in the spectrum), then locked until the next pluck: a
 * neighbour that rings in sympathy rises at the same moment and may outlast the plucked string.
 */
function chooseString(state: TunerState, peaks: readonly (StringPeak | null)[], target: number | null): { active: number | null; decided: boolean } {
  if (target !== null) return { active: target, decided: true };
  if (!state.pluck && state.active !== null) return { active: state.active, decided: true };
  const levels = peaks.map((p) => p?.levelDb ?? -Infinity);
  const before = (s: number) => Math.min(...state.history.map((h) => h[s]!), Infinity);
  const plucked = levels
    .map((l, s) => ({ s, l, rise: l - before(s) }))
    .filter((x) => Number.isFinite(x.l) && x.rise >= PLUCK_RISE_DB)
    .sort((x, y) => y.l - x.l)[0];
  if (plucked) return { active: plucked.s, decided: true };
  if (state.active !== null) return { active: state.active, decided: false }; // keep waiting for the pluck to show
  // Listening started mid-note: take the loudest string sounding.
  const loudest = levels.map((l, s) => ({ l, s })).filter((x) => Number.isFinite(x.l)).sort((x, y) => y.l - x.l)[0];
  return { active: loudest?.s ?? null, decided: loudest !== undefined };
}

/**
 * @param target string index the learner chose to tune, or null for automatic string detection
 */
export function stepTuner(state: TunerState, frame: AnalysisFrame, tuning: TuningId, target: number | null): TunerState {
  const pluck = state.pluck || frame.onset !== null;
  if (frame.pitch === undefined) return pluck === state.pluck ? state : { ...state, pluck };
  const strings = TUNINGS[tuning].strings;

  const peaks = frame.fine ? measureStrings(frame.fine.mags, frame.fine.binHz, strings.map((s) => s.freq)) : strings.map(() => null);
  const history = [...state.history, peaks.map((p) => p?.levelDb ?? -120)].slice(-HISTORY);
  const choice = chooseString({ ...state, pluck }, peaks, target);
  const active = choice.active;
  const pluckPending = pluck && !choice.decided;

  let freq: number | null = null;
  let stringIndex: number | null = null;
  if (active !== null && peaks[active]) {
    freq = peaks[active]!.freq;
    stringIndex = active;
  } else if (active !== null) {
    // The chosen string has faded: keep showing it briefly rather than jumping to a neighbour.
  } else if (frame.pitch && frame.pitch.clarity >= MIN_CLARITY && frame.pitch.freq > 150 && frame.pitch.freq < 1000) {
    // No open string is sounding: show the plain note (chromatic fallback).
    freq = frame.pitch.freq;
    const nearest = strings.map((s, i) => ({ i, c: Math.abs(centsBetween(freq!, s.freq)) })).sort((x, y) => x.c - y.c)[0]!;
    stringIndex = target ?? (nearest.c <= STRING_MATCH_CENTS ? nearest.i : null);
  }

  if (freq === null) {
    const forget = frame.time - state.lastHeardAt > FORGET_SEC && state.reading;
    return forget
      ? { ...state, recent: [], reading: null, inTuneSince: null, active: target === null ? null : state.active, pluck: pluckPending, history }
      : { ...state, active, pluck: pluckPending, history };
  }

  const midi = freqToMidi(freq);
  const changedString = state.reading?.stringIndex !== stringIndex;
  const sameNote = !changedString && state.recent.length > 0 && Math.abs(midi - median(state.recent)) < 0.7;
  const recent = [...(sameNote ? state.recent : []), midi].slice(-SMOOTHING);
  const smoothMidi = median(recent);
  const smoothFreq = midiToFreq(smoothMidi);
  const cents = stringIndex === null ? (smoothMidi - Math.round(smoothMidi)) * 100 : centsBetween(smoothFreq, strings[stringIndex]!.freq);

  const status = statusFor(cents);
  const inTuneSince = status === 'in-tune' ? (changedString ? null : state.inTuneSince) ?? frame.time : null;
  const held = inTuneSince !== null && frame.time - inTuneSince >= HOLD_SEC;
  const tuned = held && stringIndex !== null && !state.tuned[stringIndex]
    ? state.tuned.map((t, i) => t || i === stringIndex)
    : state.tuned;

  return {
    recent,
    lastHeardAt: frame.time,
    inTuneSince,
    tuned,
    active,
    pluck: pluckPending,
    history,
    reading: { freq: smoothFreq, note: noteName(Math.round(smoothMidi)), stringIndex, cents, status, held },
  };
}

/** Encouraging, plain-language guidance. We don't say which way to turn the peg: that depends on the headstock. */
export function tunerMessage(reading: TunerReading | null, tuning: TuningId): { headline: string; hint: string } {
  if (!reading) return { headline: 'Pluck one string', hint: 'Let it ring. I’ll tell you which string it is.' };
  if (reading.stringIndex === null) {
    return { headline: `That’s ${reading.note}`, hint: 'That isn’t close to any open string yet. Pluck an open string without pressing any frets.' };
  }
  const name = TUNINGS[tuning].strings[reading.stringIndex]!.name;
  const far = Math.abs(reading.cents) > 100;
  switch (reading.status) {
    case 'in-tune':
      return reading.held
        ? { headline: `Perfect! Your ${name} string is in tune.`, hint: 'Move on to the next string.' }
        : { headline: 'Almost there!', hint: 'Hold it… let the note ring.' };
    case 'almost':
      return reading.cents < 0
        ? { headline: `Your ${name} string is slightly flat`, hint: 'Tighten it just a tiny bit.' }
        : { headline: `Your ${name} string is slightly sharp`, hint: 'Loosen it just a tiny bit.' };
    case 'flat':
      return { headline: `Your ${name} string is ${far ? 'much too low' : 'flat'}`, hint: 'Turn the peg slowly to tighten the string. That raises the pitch.' };
    case 'sharp':
      return { headline: `Your ${name} string is ${far ? 'much too high' : 'sharp'}`, hint: 'Turn the peg slowly to loosen the string. That lowers the pitch.' };
  }
}
