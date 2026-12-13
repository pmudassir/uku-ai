import { describe, expect, it } from 'vitest';
import { type AnalysisFrame, analyzeSignal } from '../src/dsp/analyzer';
import { getChord, soundingNotes } from '../src/music/chords';
import { expectedStrums, getPattern, slotSeconds } from '../src/music/strumPatterns';
import { TUNINGS } from '../src/music/tuning';
import { alignStrums, rhythmFeedback, toleranceSec } from '../src/practice/rhythm';
import { initialStrumSession, stepStrumSession } from '../src/practice/strumSession';
import { initialFreeSwitch, initialTimedSwitch, shouldSpeedUp, stepFreeSwitch, stepTimedSwitch } from '../src/practice/switching';
import { initialTuner, stepTuner, tunerMessage } from '../src/practice/tuner';
import { rms } from '../src/dsp/level';
import { mixPluck, mixStrum, seededRandom } from '../src/dsp/synth';
import { SR, addNoise, concat, detune, silence, strums, tone } from './helpers';

const run = <S>(frames: AnalysisFrame[], init: S, step: (s: S, f: AnalysisFrame) => S): S => frames.reduce(step, init);
const G = soundingNotes(getChord('G')!, 'standard');
const Em = soundingNotes(getChord('Em')!, 'standard');

describe('tuner', () => {
  // Real sessions start before the first pluck, so lead in with 0.3 s of quiet room noise.
  const tune = (freq: number, target: number | null = null, tuning: 'standard' | 'lowG' = 'standard') =>
    run(analyzeSignal(addNoise(concat(silence(0.3), tone(freq, 1.5)), 0.001), SR, { pitch: true }), initialTuner, (s, f) => stepTuner(s, f, tuning, target));

  it('identifies each open string automatically and confirms in tune after holding', () => {
    TUNINGS.standard.strings.forEach((s, i) => {
      const st = tune(s.freq);
      expect(st.reading?.stringIndex).toBe(i);
      expect(st.reading?.status).toBe('in-tune');
      expect(st.reading?.held).toBe(true);
      expect(st.tuned[i]).toBe(true);
    });
  });
  it('says a flat G string is flat and how to fix it', () => {
    const st = tune(detune(392, -30));
    expect(st.reading?.status).toBe('flat');
    expect(st.reading!.cents).toBeCloseTo(-30, 0);
    expect(tunerMessage(st.reading, 'standard').headline).toBe('Your G string is flat');
    expect(tunerMessage(st.reading, 'standard').hint).toMatch(/tighten/);
  });
  it('says a slightly sharp A string is slightly sharp', () => {
    const st = tune(detune(440, 10));
    expect(st.reading?.status).toBe('almost');
    expect(tunerMessage(st.reading, 'standard').headline).toMatch(/A string is slightly sharp/);
    expect(st.tuned[3]).toBe(false);
  });
  it('tunes a low-G string', () => {
    const st = tune(196, null, 'lowG');
    expect(st.reading?.stringIndex).toBe(0);
    expect(st.reading?.status).toBe('in-tune');
  });
  it('measures against the chosen string even when far off', () => {
    const st = tune(detune(392, -150), 0);
    expect(st.reading?.status).toBe('flat');
    expect(tunerMessage(st.reading, 'standard').headline).toMatch(/much too low/);
  });
  it('shows nothing for background noise', () => {
    const st = run(analyzeSignal(addNoise(silence(2), 0.02), SR, { pitch: true }), initialTuner, (s, f) => stepTuner(s, f, 'standard', null));
    expect(st.reading).toBeNull();
  });
});

describe('rhythm alignment', () => {
  const pattern = getPattern('downs')!;
  const exp = expectedStrums(pattern, 80, 1, 2); // 8 strums
  const tol = toleranceSec(slotSeconds(80));

  it('perfect timing gets praise', () => {
    const r = alignStrums(exp, exp.map((e) => e.time + 0.005), tol);
    expect(r.hitRate).toBe(1);
    expect(rhythmFeedback(r)[0]).toMatch(/Great/);
  });
  it('detects rushing', () => {
    const r = alignStrums(exp, exp.map((e) => e.time - 0.06), tol);
    expect(r.meanOffsetMs).toBeCloseTo(-60, 0);
    expect(rhythmFeedback(r)[0]).toMatch(/ahead of the beat/);
  });
  it('names the missed strum and counts extras', () => {
    const onsets = exp.filter((_, i) => i !== 2).map((e) => e.time);
    onsets.push(exp[5]!.time + 0.3); // extra between beats
    const r = alignStrums(exp, onsets, tol);
    expect(r.missCount).toBe(1);
    expect(r.extras).toHaveLength(1);
    const fb = rhythmFeedback(r);
    expect(fb).toContain('Your 3rd strum was missed.');
    expect(fb.some((l) => l.includes('1 extra strum'))).toBe(true);
  });
});

describe('strum session (through the real analyzer)', () => {
  it('scores a steady 4-down strum at 90 BPM end to end', () => {
    const pattern = getPattern('downs')!;
    const cfg = { pattern, bpm: 90, bars: 2, start: 1.0, latencySec: 0 };
    const exp = expectedStrums(pattern, 90, 1.0, 2);
    const sig = addNoise(strums(exp.map((e) => ({ at: e.time, notes: G })), 7.5), 0.002);
    const st = run(analyzeSignal(sig, SR, {}), initialStrumSession, (s, f) => stepStrumSession(s, f, cfg));
    expect(st.result?.hitRate).toBe(1);
    expect(Math.abs(st.result!.meanOffsetMs)).toBeLessThan(15);
    expect(st.countInOnsets).toBe(0);
  });
  it('flags a missed and an extra strum', () => {
    const pattern = getPattern('downs')!;
    const cfg = { pattern, bpm: 90, bars: 2, start: 1.0, latencySec: 0 };
    const exp = expectedStrums(pattern, 90, 1.0, 2);
    const times = exp.filter((_, i) => i !== 4).map((e) => e.time);
    times.push(exp[1]!.time + 0.33);
    const sig = addNoise(strums(times.map((at) => ({ at, notes: G })), 7.5), 0.002);
    const st = run(analyzeSignal(sig, SR, {}), initialStrumSession, (s, f) => stepStrumSession(s, f, cfg));
    expect(st.result?.missCount).toBe(1);
    expect(st.result?.extras).toHaveLength(1);
  });
  it('counts sounds during the count-in (speaker click bleed check)', () => {
    const pattern = getPattern('downs')!;
    const cfg = { pattern, bpm: 90, bars: 1, start: 3.0, latencySec: 0 };
    const sig = addNoise(strums([0.4, 1.1, 1.75, 2.4].map((at) => ({ at, notes: G })), 6), 0.002);
    const st = run(analyzeSignal(sig, SR, {}), initialStrumSession, (s, f) => stepStrumSession(s, f, cfg));
    expect(st.countInOnsets).toBe(4);
  });
});

describe('chord switching', () => {
  it('times a G → Em switch from the prompt to the first clean Em strum', () => {
    // G at 0.3 s (confirmed ~0.7 s later at ≈1.0 s), Em at 3.0 s → ~2.0 s transition.
    const sig = addNoise(strums([{ at: 0.3, notes: G }, { at: 3.0, notes: Em }], 4.2), 0.002);
    const st = run(analyzeSignal(sig, SR, { spectrum: true }), initialFreeSwitch(['G', 'Em']), (s, f) => stepFreeSwitch(s, f, 'standard'));
    expect(st.times).toHaveLength(1);
    expect(st.times[0]!.from).toBe('G');
    expect(st.times[0]!.to).toBe('Em');
    expect(st.times[0]!.sec).toBeGreaterThan(1.9);
    expect(st.times[0]!.sec).toBeLessThan(2.05);
    expect(st.target).toBe(0); // now asking for G again
  });
  it('a wrong chord after the prompt counts as a try, not a transition', () => {
    const C = soundingNotes(getChord('C')!, 'standard');
    const sig = addNoise(strums([{ at: 0.3, notes: G }, { at: 1.8, notes: C }], 3.2), 0.002);
    const st = run(analyzeSignal(sig, SR, { spectrum: true }), initialFreeSwitch(['G', 'Em']), (s, f) => stepFreeSwitch(s, f, 'standard'));
    expect(st.times).toHaveLength(0);
    expect(st.tries).toBe(1);
  });
  it('timed mode: clean bars at tempo lead to a speed-up suggestion; a silent beat breaks the streak', () => {
    const bpm = 80;
    const beat = 60 / bpm;
    const cfg = { pair: ['G', 'Em'] as const, bpm, start: 0.5, latencySec: 0, tuning: 'standard' as const, maxBars: 8 };
    const events = Array.from({ length: 4 * 4 }, (_, i) => ({ at: 0.5 + i * beat, notes: Math.floor(i / 4) % 2 ? Em : G }));
    const sig = addNoise(strums(events, 0.5 + 16 * beat + 0.5), 0.002);
    const frames = analyzeSignal(sig, SR, { spectrum: true });
    const st = run(frames, initialTimedSwitch, (s, f) => stepTimedSwitch(s, f, cfg));
    expect(st.bars.map((b) => b.clean)).toEqual([true, true, true, true]);
    expect(shouldSpeedUp(st)).toBe(true);

    const gappy = addNoise(strums(events.filter((_, i) => i !== 6), 0.5 + 16 * beat + 0.5), 0.002);
    const st2 = run(analyzeSignal(gappy, SR, { spectrum: true }), initialTimedSwitch, (s, f) => stepTimedSwitch(s, f, cfg));
    expect(st2.bars[1]!.beatsHit).toBe(3);
    expect(shouldSpeedUp(st2)).toBe(false);
  });
});

describe('review regressions', () => {
  it('a quick change (Em 0.6 s after G, before the prompt) is judged on its own and timed strum-to-strum', () => {
    // Lifting fingers to change chord damps the old strings, so G decays faster than a held chord.
    const sig = new Float32Array(SR * 2);
    const rand = seededRandom(9);
    mixStrum(sig, 0.3, G, SR, { gain: 0.18, decaySec: 0.8 }, rand);
    mixStrum(sig, 0.9, Em, SR, { gain: 0.18, decaySec: 1.6 }, rand);
    const st = run(analyzeSignal(addNoise(sig, 0.002), SR, { spectrum: true }), initialFreeSwitch(['G', 'Em']), (s, f) => stepFreeSwitch(s, f, 'standard'));
    expect(st.times).toHaveLength(1);
    expect(st.times[0]!.to).toBe('Em');
    expect(st.times[0]!.sec).toBeGreaterThan(0.55);
    expect(st.times[0]!.sec).toBeLessThan(0.65);
  });
  it('timed switching never closes more bars than the run has, even after a long gap', () => {
    const cfg = { pair: ['G', 'Em'] as const, bpm: 80, start: 0.5, latencySec: 0, tuning: 'standard' as const, maxBars: 8 };
    const late = { time: 60, levelDb: -60, floorDb: -60, gateDb: -48, onset: null };
    expect(stepTimedSwitch(initialTimedSwitch, late, cfg).bars).toHaveLength(8);
  });
});

describe('tuner on a real ukulele: neighbouring strings ring too (from the learner’s clips, 13 Dec)', () => {
  /** One pluck scaled to an exact RMS (Karplus-Strong excitation levels are otherwise random). */
  function pluckAt(sig: Float32Array, t: number, freq: number, targetRms: number, decaySec: number, rand: () => number) {
    const one = new Float32Array(sig.length);
    mixPluck(one, Math.round(t * SR), freq, SR, { gain: 1, decaySec, brightness: 0.4 }, rand);
    const level = rms(one, Math.round(t * SR), Math.round((t + 0.5) * SR));
    one.forEach((v, i) => (sig[i]! += (v * targetRms) / level));
  }
  /** Pluck `freq` every 2 s while a neighbour string rings `neighbourDb` below it, in a noisy room. */
  function plucks(freq: number, neighbour: number, neighbourDb: number, seed = 3): Float32Array {
    const sig = new Float32Array(SR * 7);
    const rand = seededRandom(seed);
    for (const t of [0.5, 2.5, 4.5]) {
      pluckAt(sig, t, freq, 0.025, 1.5, rand); // ≈ −32 dB, like the learner's clip
      pluckAt(sig, t + 0.03, neighbour, 0.025 * 10 ** (neighbourDb / 20), 2, rand);
    }
    return addNoise(sig, 0.005, seed); // room ≈ −46 dB: plucks only ~14 dB above it
  }
  /** The last reading shown before the final pluck faded. */
  const lastReading = (sig: Float32Array) => {
    let s = initialTuner;
    let last = s.reading;
    for (const f of analyzeSignal(sig, SR, { pitch: true })) {
      s = stepTuner(s, f, 'standard', null);
      last = s.reading ?? last;
    }
    return last;
  };
  const seen = (sig: Float32Array) => {
    const strings = new Map<string, number>();
    let s = initialTuner;
    for (const f of analyzeSignal(sig, SR, { pitch: true })) {
      s = stepTuner(s, f, 'standard', null);
      if (f.pitch !== undefined && s.reading) {
        const k = s.reading.stringIndex === null ? s.reading.note : 'GCEA'[s.reading.stringIndex]!;
        strings.set(k, (strings.get(k) ?? 0) + 1);
      }
    }
    return strings;
  };

  it('reads a slightly flat G as G (not C) while the C string rings 2 dB quieter', () => {
    const g = detune(392, -15);
    const sig = plucks(g, 261.63, -2);
    const counts = seen(sig);
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    expect((counts.get('G') ?? 0) / total).toBeGreaterThan(0.9);
    const r = lastReading(sig);
    expect(r?.stringIndex).toBe(0);
    expect(r!.cents).toBeGreaterThan(-19);
    expect(r!.cents).toBeLessThan(-11);
  });

  it('recognises a quiet A string while the E string rings', () => {
    const counts = seen(plucks(detune(440, -6), 329.63, -11));
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(20);
    expect((counts.get('A') ?? 0) / total).toBeGreaterThan(0.9);
  });
});

describe('tuner reads the harmonic series, not just a body-skewed fundamental', () => {
  it('a G whose fundamental peak is pulled 10¢ flat (but harmonics are true) reads about −5¢, not −10¢', () => {
    const sig = new Float32Array(SR * 2);
    for (let i = Math.round(0.3 * SR); i < sig.length; i++) {
      const t = i / SR - 0.3;
      const env = Math.exp(-t * 2);
      sig[i] = env * (0.3 * Math.sin(2 * Math.PI * detune(392, -10) * t) + 0.25 * Math.sin(2 * Math.PI * 784 * t) + 0.1 * Math.sin(2 * Math.PI * 1176 * t));
    }
    let s = initialTuner;
    let last = s.reading;
    for (const f of analyzeSignal(addNoise(sig, 0.001), SR, { pitch: true })) {
      s = stepTuner(s, f, 'standard', null);
      last = s.reading ?? last;
    }
    expect(last?.stringIndex).toBe(0);
    expect(last!.cents).toBeGreaterThan(-7);
    expect(last!.cents).toBeLessThan(-3);
  });
});
