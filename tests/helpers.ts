import { midiToFreq } from '../src/dsp/notes';
import { mixStrum, seededRandom } from '../src/dsp/synth';

export const SR = 48_000;

/** Plucked-string-like tone: fundamental + decaying harmonics, optionally detuned in cents. */
export function tone(freq: number, seconds: number, amp = 0.3, sr = SR): Float32Array {
  const out = new Float32Array(Math.round(seconds * sr));
  const harmonics = [1, 0.5, 0.3, 0.15];
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let s = 0;
    harmonics.forEach((a, h) => (s += a * Math.sin(2 * Math.PI * freq * (h + 1) * t)));
    out[i] = amp * s * Math.exp(-t * 0.8);
  }
  return out;
}

export const detune = (freq: number, cents: number): number => freq * 2 ** (cents / 1200);

export function addNoise(buf: Float32Array, rmsLevel: number, seed = 7): Float32Array {
  const rand = seededRandom(seed);
  // Sum of 3 uniforms ≈ gaussian; scale so RMS ≈ rmsLevel.
  return buf.map((x) => x + rmsLevel * ((rand() + rand() + rand() - 1.5) * 2));
}

export const gain = (buf: Float32Array, db: number): Float32Array => buf.map((x) => x * 10 ** (db / 20));

export function silence(seconds: number, sr = SR): Float32Array {
  return new Float32Array(Math.round(seconds * sr));
}

/** Strums of string pitches (null = muted string) at the given times. */
export function strums(
  events: { at: number; notes: readonly (number | null)[] }[],
  seconds: number,
  seed = 1,
  sr = SR,
): Float32Array {
  const out = new Float32Array(Math.round(seconds * sr));
  const rand = seededRandom(seed);
  for (const e of events) mixStrum(out, e.at, e.notes, sr, { gain: 0.18, decaySec: 1.6 }, rand);
  return out;
}

export { midiToFreq };

export function concat(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
