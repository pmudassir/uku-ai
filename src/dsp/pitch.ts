export interface PitchResult {
  freq: number;
  /** Normalised correlation at the chosen period: ~1 for a clean single note, low for noise. */
  clarity: number;
}

/**
 * McLeod Pitch Method (McLeod & Wyvill, 2005). Uses the normalised square difference function
 * and picks the *first* peak that is nearly as strong as the strongest, which avoids the
 * octave-down errors YIN made on real plucked ukulele strings (learner's clips, 13 Dec).
 * Assumes ONE note: when neighbouring strings ring, use the tuner's per-string spectrum instead.
 */
export function detectPitch(buf: Float32Array, sampleRate: number, minFreq = 70, maxFreq = 1100, k = 0.9): PitchResult | null {
  const n = buf.length;
  const tauMax = Math.min(Math.floor(sampleRate / minFreq), Math.floor(n / 2));
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
  const nsdf = new Float32Array(tauMax + 2);
  for (let tau = 0; tau <= tauMax + 1; tau++) {
    let acf = 0;
    let m = 0;
    for (let j = 0; j < n - tau; j++) {
      acf += buf[j]! * buf[j + tau]!;
      m += buf[j]! * buf[j]! + buf[j + tau]! * buf[j + tau]!;
    }
    nsdf[tau] = m > 0 ? (2 * acf) / m : 0;
  }
  // Key maxima: the highest point between each positive-going and negative-going zero crossing.
  const keys: number[] = [];
  let t = 1;
  while (t <= tauMax && nsdf[t]! > 0) t++; // skip the zero-lag lobe
  while (t <= tauMax) {
    while (t <= tauMax && nsdf[t]! <= 0) t++;
    let best = -1;
    while (t <= tauMax && nsdf[t]! > 0) {
      if (best === -1 || nsdf[t]! > nsdf[best]!) best = t;
      t++;
    }
    if (best >= tauMin) keys.push(best);
  }
  if (!keys.length) return null;
  const highest = Math.max(...keys.map((i) => nsdf[i]!));
  const tau = keys.find((i) => nsdf[i]! >= k * highest)!;
  const a = nsdf[tau - 1]!;
  const b = nsdf[tau]!;
  const c = nsdf[tau + 1]!;
  const denom = a - 2 * b + c;
  const shift = denom === 0 ? 0 : (0.5 * (a - c)) / denom;
  return { freq: sampleRate / (tau + shift), clarity: Math.min(1, b - 0.25 * (a - c) * shift) };
}
