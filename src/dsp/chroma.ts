import { freqToMidi, midiToFreq } from './notes';

/** Semitone spectrum covers C3..E7: ukulele fundamentals (incl. low-G) plus their first harmonics. */
export const SPEC_MIDI_LO = 48;
export const SPEC_MIDI_HI = 100;
export const SPEC_SIZE = SPEC_MIDI_HI - SPEC_MIDI_LO + 1;

export interface SemitoneSpectrum {
  /** Strongest spectral peak assigned to each semitone (MIDI SPEC_MIDI_LO..HI). */
  spec: Float32Array;
  /** That peak's offset from the exact note, in cents (−50..+50). */
  cents: Float32Array;
}

/**
 * Find real spectral peaks (parabolic interpolation for true frequency and height) and file each
 * under its nearest semitone. Unlike reading fixed windows around exact notes, this still finds a
 * string that is out of tune by up to ±50 cents, and window sidelobes never become notes.
 */
export function semitoneSpectrum(mags: Float32Array, sampleRate: number, fftSize: number): SemitoneSpectrum {
  const binHz = sampleRate / fftSize;
  const spec = new Float32Array(SPEC_SIZE);
  const cents = new Float32Array(SPEC_SIZE);
  const kLo = Math.max(2, Math.floor(midiToFreq(SPEC_MIDI_LO - 0.5) / binHz));
  const kHi = Math.min(mags.length - 2, Math.ceil(midiToFreq(SPEC_MIDI_HI + 0.5) / binHz));
  for (let k = kLo; k <= kHi; k++) {
    const m = mags[k]!;
    if (!(m > mags[k - 1]! && m >= mags[k + 1]!)) continue;
    const a = Math.log(mags[k - 1]! + 1e-12);
    const b = Math.log(m + 1e-12);
    const c = Math.log(mags[k + 1]! + 1e-12);
    const denom = a - 2 * b + c;
    const p = denom === 0 ? 0 : (0.5 * (a - c)) / denom;
    const midi = freqToMidi((k + p) * binHz);
    const i = Math.round(midi) - SPEC_MIDI_LO;
    if (i < 0 || i >= SPEC_SIZE) continue;
    const height = Math.exp(b - 0.25 * (a - c) * p);
    if (height > spec[i]!) {
      spec[i] = height;
      cents[i] = (midi - Math.round(midi)) * 100;
    }
  }
  return { spec, cents };
}

export const specIndex = (midi: number): number => midi - SPEC_MIDI_LO;

/** Chroma ignores partials above C6: high harmonics (e.g. the 7th ≈ ♭7) blur chord identity. */
export const CHROMA_MIDI_HI = 84;
/** Bins this far below the loudest (≈ −24 dB) are leakage or room noise, not notes. */
const CHROMA_FLOOR = 0.06;

/** Fold to 12 pitch classes (sqrt-compressed so one loud partial can't dominate), L2-normalised. */
export function chromaFromSpectrum(spec: Float32Array): Float64Array {
  const chroma = new Float64Array(12);
  const top = specIndex(CHROMA_MIDI_HI);
  let peak = 0;
  for (let i = 0; i <= top; i++) peak = Math.max(peak, spec[i] ?? 0);
  if (peak === 0) return chroma;
  for (let i = 0; i <= top; i++) {
    const v = (spec[i] ?? 0) / peak;
    if (v >= CHROMA_FLOOR) chroma[(SPEC_MIDI_LO + i) % 12]! += Math.sqrt(v);
  }
  return normalize(chroma);
}

export function normalize(v: Float64Array): Float64Array {
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm);
  return norm > 0 ? v.map((x) => x / norm) : v;
}

export function cosine(a: Float64Array, b: Float64Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i]! * b[i]!;
  return dot; // both inputs are already unit vectors
}
