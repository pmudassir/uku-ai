import { describe, expect, it } from 'vitest';
import { analyzeSignal } from '../src/dsp/analyzer';
import { centsBetween, freqToMidi, noteName, pcName } from '../src/dsp/notes';
import { detectPitch } from '../src/dsp/pitch';
import { gateDb, nextNoiseFloor } from '../src/dsp/level';
import { mixPluck, seededRandom } from '../src/dsp/synth';
import { TUNINGS } from '../src/music/tuning';
import { SR, addNoise, concat, detune, silence, strums, tone } from './helpers';

describe('notes', () => {
  it('maps standard ukulele frequencies to notes', () => {
    expect(noteName(Math.round(freqToMidi(392)))).toBe('G4');
    expect(noteName(Math.round(freqToMidi(261.63)))).toBe('C4');
    expect(noteName(Math.round(freqToMidi(329.63)))).toBe('E4');
    expect(noteName(Math.round(freqToMidi(440)))).toBe('A4');
    expect(pcName(10)).toBe('B♭');
  });
  it('tuning tables match the brief', () => {
    expect(TUNINGS.standard.strings.map((s) => s.freq.toFixed(2))).toEqual(['392.00', '261.63', '329.63', '440.00']);
    expect(TUNINGS.lowG.strings[0]!.freq.toFixed(2)).toBe('196.00');
  });
});

describe('pitch (YIN)', () => {
  const window = (buf: Float32Array) => buf.subarray(2400, 2400 + 4096);
  it.each([
    ['G4', 392],
    ['C4', 261.63],
    ['E4', 329.63],
    ['A4', 440],
    ['low G3', 196],
  ])('detects %s within 2 cents', (_, f) => {
    const r = detectPitch(window(tone(f, 0.3)), SR)!;
    expect(Math.abs(centsBetween(r.freq, f))).toBeLessThan(2);
    expect(r.clarity).toBeGreaterThan(0.9);
  });
  it.each([-20, -8, 12, 35])('measures a G string detuned by %i cents', (cents) => {
    const r = detectPitch(window(tone(detune(392, cents), 0.3)), SR)!;
    expect(centsBetween(r.freq, 392)).toBeCloseTo(cents, 0);
  });
  it('still measures pitch with room noise at 20 dB SNR', () => {
    const r = detectPitch(window(addNoise(tone(440, 0.3, 0.3), 0.02)), SR)!;
    expect(Math.abs(centsBetween(r.freq, 440))).toBeLessThan(3);
  });
  it('reports low clarity for pure noise', () => {
    const r = detectPitch(window(addNoise(silence(0.3), 0.05)), SR)!;
    expect(r.clarity).toBeLessThan(0.6);
  });
});

describe('noise floor and gate', () => {
  it('drops instantly, rises slowly with noise, and ignores loud playing', () => {
    expect(nextNoiseFloor(-50, -60, 0.01)).toBe(-60);
    expect(nextNoiseFloor(-60, -52, 0.5)).toBeCloseTo(-59);
    expect(nextNoiseFloor(-60, -20, 30)).toBe(-60);
  });
  it('ignores digital silence and learns a room that got noisier', () => {
    expect(nextNoiseFloor(-60, -200, 0.01)).toBe(-60);
    expect(nextNoiseFloor(-60, -40, 0.5, 1)).toBe(-60); // recent strum: that's playing
    expect(nextNoiseFloor(-60, -40, 0.5, 5)).toBeCloseTo(-59); // no strums for 5 s: room noise
  });
  it('a silent first block does not pin the gate below the room (regression)', () => {
    const frames = analyzeSignal(concat(silence(0.05), addNoise(silence(6), 0.01)), SR, { pitch: true });
    const late = frames.filter((f) => f.time > 4);
    expect(late.every((f) => f.levelDb < f.gateDb)).toBe(true);
  });
  it('uses the calibrated gate when present', () => {
    expect(gateDb(-60)).toBe(-48);
    expect(gateDb(-60, -40)).toBe(-40);
  });
  it('does not report a clear pitch for steady background noise', () => {
    const frames = analyzeSignal(addNoise(silence(3), 0.01), SR, { pitch: true });
    const late = frames.filter((f) => f.time > 1.5 && f.pitch !== undefined);
    expect(late.length).toBeGreaterThan(10);
    expect(late.every((f) => !f.pitch || f.pitch.clarity < 0.85)).toBe(true);
  });
});

describe('onset detection', () => {
  const G = [67, 62, 67, 71];
  it('finds strums at 90 BPM within 12 ms', () => {
    const times = [0.5, 1.1667, 1.8333, 2.5, 3.1667, 3.8333];
    const sig = addNoise(strums(times.map((at) => ({ at, notes: G })), 4.5), 0.003);
    const onsets = analyzeSignal(sig, SR, {}).flatMap((f) => (f.onset === null ? [] : [f.onset]));
    expect(onsets).toHaveLength(times.length);
    onsets.forEach((o, i) => expect(Math.abs(o - times[i]!)).toBeLessThan(0.012));
  });
  it('separates fast eighth-note strums at 120 BPM', () => {
    const times = Array.from({ length: 8 }, (_, i) => 0.5 + i * 0.25);
    const sig = strums(times.map((at, i) => ({ at, notes: i % 2 ? [...G].reverse() : G })), 3);
    const onsets = analyzeSignal(sig, SR, {}).flatMap((f) => (f.onset === null ? [] : [f.onset]));
    expect(onsets).toHaveLength(8);
  });
  it('keeps hearing a long, continuous strumming exercise (floor must not creep up)', () => {
    const times = Array.from({ length: 64 }, (_, i) => 0.5 + i * 0.375); // 24 s of eighths at 80 BPM
    const sig = addNoise(strums(times.map((at) => ({ at, notes: G })), 25), 0.002);
    const onsets = analyzeSignal(sig, SR, {}).filter((f) => f.onset !== null);
    expect(onsets).toHaveLength(64);
  });
  it('ignores steady background noise', () => {
    const onsets = analyzeSignal(addNoise(silence(3), 0.01), SR, {}).filter((f) => f.onset !== null);
    expect(onsets).toHaveLength(0);
  });
});

import { readWav, writeWav } from '../src/dsp/wav';
describe('wav', () => {
  it('round-trips 16-bit PCM', () => {
    const src = tone(440, 0.1);
    const back = readWav(writeWav(src, SR));
    expect(back.sampleRate).toBe(SR);
    expect(back.samples.length).toBe(src.length);
    back.samples.forEach((s, i) => expect(Math.abs(s - src[i]!)).toBeLessThan(1e-4));
  });
});

describe('Karplus-Strong synth (reference "Hear it" sound and test signals)', () => {
  it.each([196, 261.63, 329.63, 392, 440, 523.25])('plucks %d Hz within 5 cents', (f) => {
    const buf = new Float32Array(SR);
    mixPluck(buf, 0, f, SR, {}, seededRandom(1));
    const r = detectPitch(buf.subarray(4800, 4800 + 4096), SR)!;
    expect(Math.abs(centsBetween(r.freq, f))).toBeLessThan(5);
  });
});
