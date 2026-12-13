import { semitoneSpectrum } from './chroma';
import { DIGITAL_SILENCE_DB, gateDb, nextNoiseFloor, rms, toDb } from './level';
import { ONSET_FFT, OnsetDetector } from './onset';
import { detectPitch, type PitchResult } from './pitch';
import { magnitudeSpectrum } from './spectrum';

export const HOP = 512;
/** Pitch and chord analysis run every SLOW_EVERY hops (~43 ms at 48 kHz). */
const SLOW_EVERY = 4;
const SEED_CAP_DB = -50;
const TUNER_MARGIN_DB = 6;

export interface AnalyzerNeeds {
  pitch?: boolean;
  spectrum?: boolean;
}

export interface AnalysisFrame {
  /** AudioContext time (s) at the end of the newest hop. */
  time: number;
  levelDb: number;
  floorDb: number;
  gateDb: number;
  /** Strum onset time (s), reported one hop late. */
  onset: number | null;
  /** Present only on slow frames when requested; null = below gate or no pitch. */
  pitch?: PitchResult | null;
  /** High-resolution magnitude spectrum for the tuner (slow frames, with `pitch`). */
  fine?: { mags: Float32Array; binHz: number };
  /** Semitone spectrum (see chroma.ts), slow frames only when requested and above gate. */
  spectrum?: Float32Array;
  /** Cents offset of each semitone's peak (same indexing as spectrum). */
  spectrumCents?: Float32Array;
}

/**
 * The whole analysis pipeline, platform-free: the live AudioEngine and the offline tests/eval
 * script feed it identical hops, so what we test is what runs in the browser.
 */
export class Analyzer {
  readonly sampleRate: number;
  needs: AnalyzerNeeds = {};
  calibratedGateDb: number | undefined;

  private readonly pitchSize: number;
  private readonly specSize: number;
  private readonly fineSize: number;
  private readonly ring: Float32Array;
  private readonly onsets = new OnsetDetector();
  /** Seeded from the first hop so a noisy room is recognised immediately, not after seconds. */
  private floorDb = Number.NaN;
  private hopCount = 0;
  private lastOnset = 0;

  constructor(sampleRate: number, calibratedGateDb?: number) {
    this.sampleRate = sampleRate;
    this.calibratedGateDb = calibratedGateDb;
    const big = sampleRate > 50_000;
    this.pitchSize = big ? 8192 : 4096;
    this.specSize = big ? 16384 : 8192;
    // ~0.34 s window: 2.9 Hz bins, so each string's peak is separated from its ringing neighbours.
    this.fineSize = big ? 32768 : 16384;
    this.ring = new Float32Array(this.fineSize);
  }

  push(hop: Float32Array, startFrame: number): AnalysisFrame {
    const n = hop.length;
    this.ring.copyWithin(0, n);
    this.ring.set(hop, this.ring.length - n);
    this.hopCount++;

    const endTime = (startFrame + n) / this.sampleRate;
    const levelDb = toDb(rms(hop));
    if (Number.isNaN(this.floorDb)) {
      // Cap the seed: if the learner is already strumming when the mic opens, don't mistake that for the room.
      if (levelDb > DIGITAL_SILENCE_DB) this.floorDb = Math.min(levelDb, SEED_CAP_DB);
    } else {
      this.floorDb = nextNoiseFloor(this.floorDb, levelDb, n / this.sampleRate, endTime - this.lastOnset);
    }
    // Until the first real audio arrives, gate everything (floor unknown).
    const gate = Number.isNaN(this.floorDb) ? (this.calibratedGateDb ?? 0) : gateDb(this.floorDb, this.calibratedGateDb);
    const window = this.ring.subarray(this.ring.length - ONSET_FFT);
    const onsetWindowDb = toDb(rms(window));
    const onset = this.onsets.process(window, endTime - ONSET_FFT / 2 / this.sampleRate, onsetWindowDb > gate);

    if (onset !== null) this.lastOnset = onset;
    const frame: AnalysisFrame = { time: endTime, levelDb, floorDb: this.floorDb, gateDb: gate, onset };
    if (this.hopCount % SLOW_EVERY !== 0) return frame;

    const slowWindowDb = toDb(rms(this.ring, this.ring.length - this.pitchSize));
    const audible = slowWindowDb > gate;
    if (this.needs.pitch) {
      // A single plucked string is much softer than a strum and decays into the room noise within a
      // second, so the tuner's spectrum is never level-gated: its per-string peak-prominence check
      // rejects noise far more reliably (a real string peak stands 40+ dB above noise in this spectrum).
      const tunerAudible = !Number.isNaN(this.floorDb) && slowWindowDb > this.floorDb + TUNER_MARGIN_DB;
      frame.pitch = tunerAudible ? detectPitch(this.ring.subarray(this.ring.length - this.pitchSize), this.sampleRate) : null;
      frame.fine = { mags: magnitudeSpectrum(this.ring, this.fineSize), binHz: this.sampleRate / this.fineSize };
    }
    if (this.needs.spectrum && audible) {
      const { spec, cents } = semitoneSpectrum(magnitudeSpectrum(this.ring, this.specSize), this.sampleRate, this.specSize);
      frame.spectrum = spec;
      frame.spectrumCents = cents;
    }
    return frame;
  }
}

/** Run a whole recording through the analyzer (tests, eval script). */
export function analyzeSignal(
  samples: Float32Array,
  sampleRate: number,
  needs: AnalyzerNeeds,
  calibratedGateDb?: number,
): AnalysisFrame[] {
  const a = new Analyzer(sampleRate, calibratedGateDb);
  a.needs = needs;
  const frames: AnalysisFrame[] = [];
  for (let i = 0; i + HOP <= samples.length; i += HOP) frames.push(a.push(samples.subarray(i, i + HOP), i));
  return frames;
}
