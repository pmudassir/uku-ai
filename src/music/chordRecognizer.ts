import { CHROMA_MIDI_HI, chromaFromSpectrum, cosine, normalize, specIndex } from '../dsp/chroma';
import { noteName, pcName, pitchClass } from '../dsp/notes';
import { CHORDS, type ChordId, getChord, soundingNotes } from './chords';
import { TUNINGS, type StringName, type TuningId } from './tuning';

/**
 * Template-matching chord recognition.
 *
 * Each candidate is a 12-bin chroma template built from the pitches that actually sound
 * (for library chords: the real ukulele voicing in the active tuning), with harmonics.
 * Thresholds were chosen on synthesized strums AND chords assembled from a learner's real
 * string recordings (13 Dec 2026): the loosest setting with zero false "correct" on both sets
 * (real 31/40, synthetic 57/60, 0/900 false). Re-check with `pnpm eval:audio` on real chord clips.
 */
export const THRESHOLDS = {
  /** Minimum similarity to call a chord "heard". */
  match: 0.85,
  /** Required lead over the runner-up, so near-ties (G vs G7) come back as "not sure". */
  margin: 0.015,
  /** Similarity above which a wrong-ish chord counts as "close, but notes missing/extra". */
  partial: 0.75,
  /** A voicing note quieter than this fraction of the loudest one counts as not ringing. */
  presence: 0.12,
  /** …and quieter than this (≈ −12 dB) counts as too quiet (e.g. a half-muted or unstrummed string). */
  weak: 0.25,
  /** A pitch class this strong in the input but absent from the template counts as extra. */
  extra: 0.34,
} as const;

/**
 * Relative harmonic magnitudes of a real ukulele, measured from a learner's recordings of all four
 * open strings (13 Dec 2026, laptop mic): h2 ≈ −12 dB, h3 ≈ −16 dB, h4 ≈ −23 dB, h5 ≈ −25 dB.
 * (The earlier guess, and Karplus-Strong test strings, were far brighter than a real instrument.)
 */
const HARMONICS: readonly { semis: number; weight: number }[] = [
  { semis: 0, weight: 1 },
  { semis: 12, weight: 0.26 },
  { semis: 19, weight: 0.16 },
  { semis: 24, weight: 0.07 },
  { semis: 28, weight: 0.05 },
];

const SUFFIX = { major: '', minor: 'm', dom7: '7' } as const;
const INTERVALS = { major: [0, 4, 7], minor: [0, 3, 7], dom7: [0, 4, 7, 10] } as const;

function templateFromNotes(midis: readonly number[]): Float64Array {
  const t = new Float64Array(12);
  for (const m of midis) {
    for (const h of HARMONICS) if (m + h.semis <= CHROMA_MIDI_HI) t[pitchClass(m + h.semis)]! += Math.sqrt(h.weight);
  }
  return normalize(t);
}

interface Candidate {
  name: string;
  template: Float64Array;
  /** Pitch classes the chord is made of. */
  pcs: readonly number[];
}

const cache = new Map<TuningId, Candidate[]>();

/** 36 candidates (12 roots × major/minor/7); library voicings replace their generic twin. */
function candidates(tuning: TuningId): Candidate[] {
  const hit = cache.get(tuning);
  if (hit) return hit;
  const list: Candidate[] = [];
  for (let root = 0; root < 12; root++) {
    for (const quality of ['major', 'minor', 'dom7'] as const) {
      const name = pcName(root) + SUFFIX[quality];
      const shape = CHORDS.find((c) => c.root === root && c.quality === quality);
      const notes = shape
        ? soundingNotes(shape, tuning).filter((n): n is number => n !== null)
        : INTERVALS[quality].map((i) => 60 + ((root + i) % 12));
      list.push({ name, template: templateFromNotes(notes), pcs: [...new Set(notes.map(pitchClass))] });
    }
  }
  cache.set(tuning, list);
  return list;
}

export interface Scored {
  name: string;
  score: number;
}

export interface Identification {
  best: Scored;
  runnerUp: Scored;
  /** True when the best match is strong and clearly ahead of the runner-up. */
  confident: boolean;
}

function rank(chroma: Float64Array, tuning: TuningId): Scored[] {
  return candidates(tuning)
    .map((c) => ({ name: c.name, score: cosine(chroma, c.template) }))
    .sort((a, b) => b.score - a.score);
}

/** Free identification: "what chord is this?" */
export function identify(spec: Float32Array, tuning: TuningId): Identification {
  const [best, runnerUp] = rank(chromaFromSpectrum(spec), tuning) as [Scored, Scored];
  const confident = best.score >= THRESHOLDS.match && best.score - runnerUp.score >= THRESHOLDS.margin;
  return { best, runnerUp, confident };
}

export type Verdict = 'correct' | 'different' | 'partial' | 'uncertain';

export interface Recognition {
  verdict: Verdict;
  expected: ChordId;
  expectedScore: number;
  best: Scored;
  runnerUp: Scored;
  /** Pitch classes of the expected chord that aren't ringing. Audio-only: says nothing about fingers. */
  missing: string[];
  /** Pitch classes of the expected chord that ring, but far too quietly. */
  weak: string[];
  /** Every note of the best-matching chord is actually present: a genuinely different chord was played. */
  bestComplete: boolean;
  /** Pitch classes clearly present that don't belong to the expected chord. */
  extra: string[];
  /** 0..1, how far above thresholds the decision was (an estimate, not a probability). */
  confidence: number;
  /** Per-string pitch check (only when cents were measured). */
  strings: StringReading[];
}

/** How far a string's note may drift before we mention it (cents). */
export const STRING_TUNE_CENTS = 15;

export interface StringReading {
  string: number;
  name: StringName;
  /** Expected note on this string for the chord, e.g. "A4". */
  note: string;
  fretted: boolean;
  /** 'silent' = not heard ringing; 'unclear' = ringing but pitch couldn't be pinned down. */
  state: 'ok' | 'flat' | 'sharp' | 'silent' | 'unclear';
  cents: number | null;
  /** Other strings playing the very same note: by sound alone we can't tell which of them is off. */
  sharedWith: StringName[];
}

/**
 * Measure each chord note's actual pitch. Looks a semitone either side so a string that is far
 * out of tune is still found (and named) instead of silently counting as "missing".
 */
function readStrings(spec: Float32Array, cents: Float32Array, notes: readonly (number | null)[], frets: readonly number[], tuning: TuningId, loudest: number): StringReading[] {
  const chordSemis = new Set(notes.filter((n): n is number => n !== null));
  return notes.flatMap((m, i): StringReading[] => {
    if (m === null) return [];
    const sharedWith = notes.flatMap((n, j) => (n === m && j !== i ? [TUNINGS[tuning].strings[j]!.name] : []));
    const base = { string: i, name: TUNINGS[tuning].strings[i]!.name, note: noteName(m), fretted: frets[i]! > 0, sharedWith };
    const locate = (target: number): { level: number; off: number } | null => {
      let best: { level: number; off: number } | null = null;
      for (const b of [target - 1, target, target + 1]) {
        if (b !== target && chordSemis.has(b - (target - m))) continue; // that peak belongs to another chord note
        const level = spec[specIndex(b)] ?? 0;
        const off = (b - target) * 100 + (cents[specIndex(b)] ?? 0);
        if (Math.abs(off) <= 100 && level >= THRESHOLDS.presence * loudest && (!best || level > best.level)) best = { level, off };
      }
      return best;
    };
    const found = locate(m) ?? locate(m + 12);
    if (!found) return [{ ...base, state: 'silent', cents: null }];
    const c = Math.round(found.off);
    return [{ ...base, cents: c, state: Math.abs(c) <= STRING_TUNE_CENTS ? 'ok' : c < 0 ? 'flat' : 'sharp' }];
  });
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Compare what was heard against the chord the learner is trying to play. */
export function recognize(spec: Float32Array, expected: ChordId, tuning: TuningId, cents?: Float32Array): Recognition {
  const shape = getChord(expected);
  if (!shape) throw new Error(`Unknown chord ${expected}`);
  const chroma = chromaFromSpectrum(spec);
  const ranked = rank(chroma, tuning);
  const best = ranked[0]!;
  const runnerUp = ranked[1]!;
  const expectedTemplate = candidates(tuning).find((c) => c.name === expected)!.template;
  const expectedScore = cosine(chroma, expectedTemplate);

  // Which of the expected notes are actually ringing (fundamentals only).
  const notes = soundingNotes(shape, tuning).filter((n): n is number => n !== null);
  // Fundamental or its octave: small mics often capture a string's 2nd harmonic more than its fundamental.
  const level = (m: number) => Math.max(spec[specIndex(m)] ?? 0, spec[specIndex(m + 12)] ?? 0);
  const loudest = Math.max(...notes.map(level));
  const byPc = new Map<number, number>();
  for (const m of notes) byPc.set(pitchClass(m), Math.max(byPc.get(pitchClass(m)) ?? 0, level(m)));
  const missing = [...byPc]
    .filter(([, v]) => v < THRESHOLDS.presence * loudest)
    .map(([pc]) => pcName(pc));
  // Only where open/low-fret fundamentals live (G3–D5): overtones above, like a C string's G5, aren't played notes.
  const present = (pc: number) => {
    let v = 0;
    for (let m = 55; m <= 74; m++) if (pitchClass(m) === pc) v = Math.max(v, spec[specIndex(m)] ?? 0);
    return v >= THRESHOLDS.presence * loudest;
  };
  const bestComplete = candidates(tuning).find((c) => c.name === best.name)!.pcs.every(present);
  const weak = [...byPc]
    .filter(([, v]) => v >= THRESHOLDS.presence * loudest && v < THRESHOLDS.weak * loudest)
    .map(([pc]) => pcName(pc));
  const extra = [...chroma]
    .map((v, pc) => ({ v, pc }))
    .filter(({ v, pc }) => v > THRESHOLDS.extra && expectedTemplate[pc]! < 0.1)
    .map(({ pc }) => pcName(pc));

  const bestIsExpected = best.name === expected;
  const lead = bestIsExpected ? expectedScore - runnerUp.score : best.score - expectedScore;
  const confidence = clamp01((Math.max(best.score, expectedScore) - THRESHOLDS.partial) / (1 - THRESHOLDS.partial)) *
    clamp01(lead / (THRESHOLDS.margin * 4));

  let verdict: Verdict = 'uncertain';
  if (bestIsExpected && expectedScore >= THRESHOLDS.match && lead >= THRESHOLDS.margin && missing.length === 0) {
    verdict = 'correct';
  } else if (!bestIsExpected && best.score >= THRESHOLDS.match && lead >= THRESHOLDS.margin) {
    verdict = 'different';
  } else if (expectedScore >= THRESHOLDS.partial && (missing.length > 0 || extra.length > 0)) {
    verdict = 'partial';
  }
  const strings = cents ? readStrings(spec, cents, soundingNotes(shape, tuning), shape.frets, tuning, loudest) : [];
  return { verdict, expected, expectedScore, best, runnerUp, missing, weak, bestComplete, extra, confidence, strings };
}
