import FFT from 'fft.js';

// FFT plans and windows are cached per size: these run ~100×/s, so we avoid re-allocating them.
const plans = new Map<number, { fft: FFT; window: Float32Array; input: number[]; out: number[] }>();

function plan(size: number) {
  let p = plans.get(size);
  if (!p) {
    const fft = new FFT(size);
    const window = new Float32Array(size);
    for (let i = 0; i < size; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
    p = { fft, window, input: new Array<number>(size).fill(0), out: fft.createComplexArray() as number[] };
    plans.set(size, p);
  }
  return p;
}

/** Hann-windowed magnitude spectrum of the last `size` samples of `buf` (length size/2). */
export function magnitudeSpectrum(buf: Float32Array, size: number): Float32Array {
  const { fft, window, input, out } = plan(size);
  const offset = buf.length - size;
  for (let i = 0; i < size; i++) input[i] = (buf[offset + i] ?? 0) * window[i]!;
  fft.realTransform(out, input);
  const mags = new Float32Array(size / 2);
  for (let k = 0; k < size / 2; k++) mags[k] = Math.hypot(out[2 * k]!, out[2 * k + 1]!) / size;
  return mags;
}
