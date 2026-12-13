import { describe, expect, it } from 'vitest';
import { analyzeSignal } from '../src/dsp/analyzer';
import { rms } from '../src/dsp/level';
import { CHORDS, type ChordId, getChord, soundingNotes } from '../src/music/chords';
import type { TuningId } from '../src/music/tuning';
import { type StrumOutcome, initialChordListener, stepChordListener } from '../src/practice/chordListener';
import { SR, addNoise, gain, silence, strums } from './helpers';

function judge(sig: Float32Array, expected: ChordId, tuning: TuningId = 'standard'): StrumOutcome[] {
  let state = initialChordListener;
  const outcomes: StrumOutcome[] = [];
  for (const f of analyzeSignal(sig, SR, { spectrum: true })) {
    state = stepChordListener(state, f, expected, tuning);
    if (state.outcome) outcomes.push(state.outcome);
  }
  return outcomes;
}

const notesOf = (id: ChordId, tuning: TuningId = 'standard') => soundingNotes(getChord(id)!, tuning);
const strumOf = (id: ChordId, tuning: TuningId = 'standard', seed = 3) =>
  addNoise(strums([{ at: 0.3, notes: notesOf(id, tuning) }], 1.5, seed), 0.002);

const verdict = (o: StrumOutcome[]) => (o[0]?.kind === 'heard' ? o[0].rec.verdict : o[0]?.kind);

describe('chord recognition', () => {
  it.each(CHORDS.map((c) => c.id))('recognises a clean %s (standard tuning)', (id) => {
    const out = judge(strumOf(id), id);
    expect(out).toHaveLength(1);
    expect(verdict(out)).toBe('correct');
  });

  it.each(CHORDS.map((c) => c.id))('recognises %s in low-G tuning', (id) => {
    expect(verdict(judge(strumOf(id, 'lowG'), id, 'lowG'))).toBe('correct');
  });

  it.each([
    ['G', 20], ['Em', 20], ['C', 20], ['Am', 20], ['G', 15], ['F', 15],
  ] as [ChordId, number][])('recognises %s with room noise %i dB below the ringing chord', (id, snr) => {
    const clean = strums([{ at: 0.3, notes: notesOf(id) }], 1.5, 11);
    const sustainRms = rms(clean, 0.42 * SR, 1.0 * SR);
    expect(verdict(judge(addNoise(clean, sustainRms * 10 ** (-snr / 20)), id))).toBe('correct');
  });

  it.each([-20, -12, 6])('recognises G at %i dB (mic distance / playing volume)', (db) => {
    expect(verdict(judge(gain(strumOf('G'), db), 'G'))).toBe('correct');
  });

  it('a full, different chord still gets "sounded like" (G played when Em expected)', () => {
    const out = judge(strumOf('G'), 'Em');
    if (out[0]?.kind !== 'heard') throw new Error('not heard');
    expect(out[0].rec.bestComplete).toBe(true);
    expect(chordFeedback(out[0], 'standard').headline).toBe('Not quite. That sounded like G.');
  });
  it('says a C is not a G, and names what it heard', () => {
    const out = judge(strumOf('C'), 'G');
    expect(out[0]?.kind).toBe('heard');
    if (out[0]?.kind !== 'heard') return;
    expect(out[0].rec.verdict).toBe('different');
    expect(out[0].rec.best.name).toBe('C');
  });

  it('says Em is not G (they share two notes)', () => {
    const out = judge(strumOf('Em'), 'G');
    expect(verdict(out)).toBe('different');
  });

  it('reports the missing note when the A string is muted on G', () => {
    const notes = notesOf('G');
    notes[3] = null; // B4 not sounding
    const out = judge(addNoise(strums([{ at: 0.3, notes }], 1.5), 0.002), 'G');
    expect(out[0]?.kind).toBe('heard');
    if (out[0]?.kind !== 'heard') return;
    expect(out[0].rec.verdict).not.toBe('correct');
    expect(out[0].rec.missing).toContain('B');
  });

  it('never calls noise a chord', () => {
    const sig = addNoise(silence(2), 0.02, 5);
    // Fake a burst so a strum is triggered: loud noise click.
    for (let i = 0; i < 2000; i++) sig[14_400 + i]! += (i % 7) / 7 - 0.5;
    const out = judge(sig, 'G');
    expect(verdict(out) === 'correct').toBe(false);
  });

  it('judges each strum separately (G then Em)', () => {
    const sig = addNoise(strums([{ at: 0.3, notes: notesOf('G') }, { at: 1.5, notes: notesOf('Em') }], 2.6), 0.002);
    const out = judge(sig, 'Em');
    expect(out.map((o) => (o.kind === 'heard' ? o.rec.verdict : o.kind))).toEqual(['different', 'correct']);
  });
});

describe('accuracy sweep (synthesized strums, 5 random excitations each)', () => {
  const seeds = [21, 22, 23, 24, 25];
  for (const tuning of ['standard', 'lowG'] as TuningId[]) {
    it(`${tuning}: ≥90% hit rate and zero false "correct" across all chord pairs`, () => {
      let hits = 0;
      let total = 0;
      const falseCorrect: string[] = [];
      for (const played of CHORDS) {
        for (const seed of seeds) {
          const sig = addNoise(strums([{ at: 0.3, notes: soundingNotes(played, tuning) }], 1.5, seed), 0.002, seed);
          const frames = analyzeSignal(sig, SR, { spectrum: true });
          for (const expected of CHORDS) {
            let state = initialChordListener;
            let v: string | undefined;
            for (const f of frames) {
              state = stepChordListener(state, f, expected.id, tuning);
              if (state.outcome) v = state.outcome.kind === 'heard' ? state.outcome.rec.verdict : 'quiet';
            }
            if (expected.id === played.id) {
              total++;
              if (v === 'correct') hits++;
            } else if (v === 'correct') {
              falseCorrect.push(`${played.id} judged as ${expected.id} (seed ${seed})`);
            }
          }
        }
      }
      expect(falseCorrect).toEqual([]);
      expect(hits / total).toBeGreaterThanOrEqual(0.9);
    });
  }
});

import { mixPluck, seededRandom } from '../src/dsp/synth';
import { midiToFreq } from '../src/dsp/notes';
import { chordFeedback } from '../src/practice/feedback';

/** A chord where some strings are out of tune (cents per string, G-C-E-A order). */
function detuned(id: ChordId, centsPerString: readonly number[], seed = 4): Float32Array {
  const sig = new Float32Array(SR * 1.5);
  const rand = seededRandom(seed);
  notesOf(id).forEach((m, i) => mixPluck(sig, Math.round((0.3 + i * 0.015) * SR), midiToFreq(m!) * 2 ** (centsPerString[i]! / 1200), SR, { gain: 0.18, decaySec: 1.6 }, rand));
  return addNoise(sig, 0.002);
}

describe('out-of-tune strings (real ukuleles are rarely perfectly in tune)', () => {
  it('still recognises Am with the open A string 40¢ flat, and says which string is off', () => {
    const out = judge(detuned('Am', [0, 0, 0, -40]), 'Am');
    expect(out[0]?.kind).toBe('heard');
    if (out[0]?.kind !== 'heard') return;
    expect(out[0].rec.verdict).toBe('correct');
    const a = out[0].rec.strings.find((s) => s.name === 'A')!;
    expect(a.state).toBe('flat');
    expect(a.cents!).toBeGreaterThan(-48);
    expect(a.cents!).toBeLessThan(-32);
    const fb = chordFeedback(out[0], 'standard');
    expect(fb.headline).toMatch(/Right chord shape! Your [GA] or [GA] string is \d+¢ flat/);
  });
  it('reports every string in tune on a clean chord', () => {
    const out = judge(strumOf('G'), 'G');
    if (out[0]?.kind !== 'heard') throw new Error('not heard');
    expect(out[0].rec.strings.map((s) => s.state)).toEqual(['ok', 'ok', 'ok', 'ok']);
  });
  it('tells you to tune first when a string is badly off (C string 70¢ flat on G)', () => {
    const out = judge(detuned('G', [0, -70, 0, 0]), 'G');
    if (out[0]?.kind !== 'heard') throw new Error('not heard');
    expect(out[0].rec.verdict).not.toBe('correct');
    const fb = chordFeedback(out[0], 'standard');
    expect(fb.tuneFirst).toBe(true);
    expect(fb.headline).toBe('Your C string sounds 70¢ flat');
  });
  it('when two strings share a note (Am: G and A both play A4), it names both instead of guessing', () => {
    const out = judge(detuned('Am', [0, 0, 0, -60]), 'Am');
    if (out[0]?.kind !== 'heard') throw new Error('not heard');
    const fb = chordFeedback(out[0], 'standard');
    expect(fb.headline).toMatch(/^Your (G or A|A or G) string sounds \d+¢ flat$/);
    expect(fb.hint).toMatch(/Both play A4/);
  });
});

describe('a quiet chord note gets named, not just "sounded like X" (learner Am clip, 13 Dec)', () => {
  it('Am with the A note ~18 dB too quiet says the A note is quiet and where it comes from', () => {
    const sig = new Float32Array(SR * 1.5);
    const rand = seededRandom(5);
    // G string fret 2 (A4) and open A (A4) half-muted; C4 and E4 full.
    const levels = [0.07, 1, 1, 0.07]; // two A strings sum to ≈ −17 dB, like the clip
    notesOf('Am').forEach((m, i) => mixPluck(sig, Math.round((0.3 + i * 0.015) * SR), midiToFreq(m!), SR, { gain: 0.18 * levels[i]!, decaySec: 1.6, brightness: 0.3 }, rand));
    const out = judge(addNoise(sig, 0.002), 'Am');
    if (out[0]?.kind !== 'heard') throw new Error('not heard');
    expect(out[0].rec.verdict).not.toBe('correct');
    const fb = chordFeedback(out[0], 'standard');
    expect(fb.headline).toMatch(/^Almost! (I can’t hear the A note\.|The A note is too quiet\.)$/);
    expect(fb.hint).toMatch(/G string \(fret 2\) and A string \(open\)/);
    expect(fb.strings).toEqual([0, 3]);
  });
});
