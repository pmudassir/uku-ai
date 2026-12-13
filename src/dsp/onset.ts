import { magnitudeSpectrum } from './spectrum';

export const ONSET_FFT = 1024;
const HISTORY = 16;
/** Minimum spacing between strums; anything closer is the same strum's strings ringing in. */
const MIN_GAP_SEC = 0.1;
/** Strums produce flux ~20–50× the background; 3× the running median rejects noise bumps. */
const THRESHOLD_SCALE = 3;
const THRESHOLD_FLOOR = 1;

/**
 * Causal spectral-flux onset detector. Feed it one hop at a time; it reports a strum one hop
 * late (it needs the next frame to confirm a local peak) but timestamps it at the peak frame.
 * Internal buffers are mutable on purpose: this runs ~94×/s on the audio path.
 */
export class OnsetDetector {
  private prevLogMag: Float32Array | null = null;
  private history: number[] = [];
  private prev = { flux: 0, time: 0, gated: false };
  private prevPrevFlux = 0;
  private lastOnset = -Infinity;

  /** @param window last ONSET_FFT samples; @param time AudioContext time of the window centre */
  process(window: Float32Array, time: number, aboveGate: boolean): number | null {
    const mags = magnitudeSpectrum(window, ONSET_FFT);
    // Only look at the musically useful band (~80 Hz – 5 kHz) to ignore rumble and hiss.
    const loBin = 2;
    const hiBin = Math.min(mags.length, 110);
    const logMag = new Float32Array(hiBin);
    let flux = 0;
    for (let k = loBin; k < hiBin; k++) {
      logMag[k] = Math.log1p(1000 * mags[k]!);
      const diff = logMag[k]! - (this.prevLogMag?.[k] ?? logMag[k]!);
      if (diff > 0) flux += diff;
    }
    this.prevLogMag = logMag;

    const sorted = [...this.history].sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)]! : 0;
    const threshold = Math.max(THRESHOLD_FLOOR, median * THRESHOLD_SCALE);

    const p = this.prev;
    let onset: number | null = null;
    const isPeak = p.flux > this.prevPrevFlux && p.flux >= flux && p.flux > threshold;
    if (isPeak && p.gated && p.time - this.lastOnset >= MIN_GAP_SEC) {
      onset = p.time;
      this.lastOnset = p.time;
    }

    this.history.push(flux);
    if (this.history.length > HISTORY) this.history.shift();
    this.prevPrevFlux = p.flux;
    this.prev = { flux, time, gated: aboveGate };
    return onset;
  }
}
