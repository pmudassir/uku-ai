import { midiToFreq } from './notes';

export interface PluckOptions {
  gain?: number;
  /** Time for the string to decay by 60 dB. */
  decaySec?: number;
  /** 0..1: lower = softer, darker attack (fingertip), higher = brighter (nail/pick). */
  brightness?: number;
}

/** Deterministic PRNG so synthesized test signals are reproducible. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Karplus-Strong plucked string, mixed into `out` starting at `startSample`.
 * Loop delay = N (integer) + 0.5 (two-point average) + allpass fractional delay, so pitch is exact.
 */
export function mixPluck(
  out: Float32Array,
  startSample: number,
  freq: number,
  sampleRate: number,
  { gain = 0.25, decaySec = 2.5, brightness = 0.5 }: PluckOptions = {},
  rand: () => number = Math.random,
): void {
  const total = sampleRate / freq;
  const n = Math.max(2, Math.floor(total - 0.6));
  const frac = total - 0.5 - n; // in [0.1, 1.1): keeps the allpass coefficient well-behaved
  const c = (1 - frac) / (1 + frac);
  const size = n + 2;
  const hist = new Float32Array(size);
  const rho = 10 ** (-3 / (decaySec * freq));
  let w = 0;
  let lpPrev = 0;
  let apPrev = 0;
  let excite = 0;
  for (let i = 0; startSample + i < out.length; i++) {
    const lp = 0.5 * (hist[(w - n + size) % size]! + hist[(w - n - 1 + size) % size]!);
    const ap = c * lp + lpPrev - c * apPrev;
    lpPrev = lp;
    apPrev = ap;
    let e = 0;
    if (i < n) {
      excite += brightness * (rand() * 2 - 1 - excite);
      e = excite;
    }
    const y = e + rho * ap;
    hist[w] = y;
    w = (w + 1) % size;
    if (startSample + i >= 0) out[startSample + i]! += gain * y;
  }
}

export interface StrumOptions extends PluckOptions {
  /** Delay between successive strings as the finger brushes across. */
  spreadMs?: number;
  /** Down-strum hits the top (G) string first. */
  direction?: 'down' | 'up';
}

/** Mix a strum of the given string pitches (null = muted / not played) at `startSec`. */
export function mixStrum(
  out: Float32Array,
  startSec: number,
  midis: readonly (number | null)[],
  sampleRate: number,
  { spreadMs = 15, direction = 'down', ...pluck }: StrumOptions = {},
  rand: () => number = Math.random,
): void {
  const order = direction === 'down' ? midis : [...midis].reverse();
  order.forEach((midi, i) => {
    if (midi === null) return;
    const start = Math.round((startSec + (i * spreadMs) / 1000) * sampleRate);
    mixPluck(out, start, midiToFreq(midi), sampleRate, pluck, rand);
  });
}
