// Runs real recordings through the exact analysis pipeline the app uses and reports accuracy.
//
//   pnpm eval:audio [--tuning lowG] [dir]
//
// File naming (in audio-fixtures/ by default):
//   chord-G__phone-30cm.wav     strums of a G chord (any of the 10 library chords)
//   string-E4__slightly-flat.wav  one open string plucked repeatedly (expected note)
//   noise__kitchen.wav          room noise, no playing: nothing should be "correct"
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { analyzeSignal } from '../src/dsp/analyzer';
import { centsBetween, freqToMidi, noteName } from '../src/dsp/notes';
import { magnitudeSpectrum } from '../src/dsp/spectrum';
import { readWav } from '../src/dsp/wav';
import { CHORDS, type ChordId, getChord } from '../src/music/chords';
import type { TuningId } from '../src/music/tuning';
import { initialChordListener, stepChordListener } from '../src/practice/chordListener';
import { initialTuner, stepTuner } from '../src/practice/tuner';
import { TUNINGS } from '../src/music/tuning';

const args = process.argv.slice(2);
const tIdx = args.indexOf('--tuning');
const tuningArg = tIdx >= 0 ? args[tIdx + 1] : 'standard';
if (tuningArg !== 'standard' && tuningArg !== 'lowG') {
  console.error(`Unknown tuning "${tuningArg}". Use --tuning standard or --tuning lowG.`);
  process.exit(1);
}
const tuning: TuningId = tuningArg;
const positional = args.filter((a, i) => !a.startsWith('--') && !(tIdx >= 0 && i === tIdx + 1));
const dir = positional[0] ?? join(import.meta.dirname, '..', 'audio-fixtures');

const files = readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.wav')).sort();
if (!files.length) {
  console.log(`No .wav files in ${dir}. See audio-fixtures/README.md for how to record them.`);
  process.exit(0);
}

let hits = 0, judged = 0, falseCorrect = 0, crossChecks = 0;
const confusion = new Map<string, number>();

function verdicts(frames: ReturnType<typeof analyzeSignal>, expected: ChordId) {
  let st = initialChordListener;
  const out: { verdict: string; heardAs: string; strings: string }[] = [];
  for (const f of frames) {
    st = stepChordListener(st, f, expected, tuning);
    if (!st.outcome) continue;
    if (st.outcome.kind === 'quiet') out.push({ verdict: 'quiet', heardAs: '-', strings: '' });
    else {
      const r = st.outcome.rec;
      const strings = r.strings.map((s) => `${s.name}:${s.state === 'ok' ? 'ok' : s.cents !== null ? `${s.cents > 0 ? '+' : ''}${s.cents}¢` : s.state}`).join(' ');
      out.push({ verdict: r.verdict, heardAs: r.best.name, strings });
    }
  }
  return out;
}

for (const file of files) {
  const label = file.split('__')[0]!;
  let wav;
  try {
    wav = readWav(readFileSync(join(dir, file)));
  } catch (err) {
    console.log(`✗ ${file}: ${(err as Error).message}`);
    continue;
  }

  if (label.startsWith('chord-')) {
    const id = label.slice(6) as ChordId;
    if (!getChord(id)) { console.log(`✗ ${file}: unknown chord "${id}"`); continue; }
    const frames = analyzeSignal(wav.samples, wav.sampleRate, { spectrum: true });
    const own = verdicts(frames, id);
    const ok = own.filter((v) => v.verdict === 'correct').length;
    hits += ok;
    judged += own.length;
    for (const v of own) {
      const key = `${id} → ${v.verdict}${v.verdict === 'different' ? ` (${v.heardAs})` : ''}`;
      confusion.set(key, (confusion.get(key) ?? 0) + 1);
    }
    for (const other of CHORDS) {
      if (other.id === id) continue;
      const vs = verdicts(frames, other.id);
      crossChecks += vs.length;
      falseCorrect += vs.filter((v) => v.verdict === 'correct').length;
    }
    console.log(`${ok === own.length && own.length ? '✓' : '·'} ${file}: ${ok}/${own.length} strums judged clean ${id}`);
    own.forEach((v, i) => console.log(`    strum ${i + 1}: ${v.verdict}${v.verdict === 'different' ? ` (sounded like ${v.heardAs})` : ''}  ${v.strings}`));
  } else if (label.startsWith('string-')) {
    diagnoseString(file, label.slice(7), wav.samples, wav.sampleRate);
  } else if (label === 'noise') {
    const frames = analyzeSignal(wav.samples, wav.sampleRate, { spectrum: true });
    const fp = CHORDS.flatMap((c) => verdicts(frames, c.id)).filter((v) => v.verdict === 'correct').length;
    falseCorrect += fp;
    console.log(`${fp === 0 ? '✓' : '✗'} ${file}: ${fp} false "correct" verdicts`);
  } else {
    console.log(`? ${file}: unrecognised name (see header of scripts/eval-audio.ts)`);
  }
}

console.log('\n--- summary ---');
if (judged) console.log(`Chord hit rate: ${hits}/${judged} (${((hits / judged) * 100).toFixed(0)}%)`);
console.log(`False "correct" when expecting a different chord: ${falseCorrect}/${crossChecks}`);
if (confusion.size) {
  console.log('Outcomes:');
  [...confusion].sort().forEach(([k, n]) => console.log(`  ${k}: ${n}`));
}

/**
 * Tuner diagnosis: compares the app's YIN reading with an independent FFT harmonic measurement,
 * and explains why frames were rejected (below the gate, low clarity, octave errors).
 */
function diagnoseString(file: string, expected: string, samples: Float32Array, sr: number): void {
  const frames = analyzeSignal(samples, sr, { pitch: true }).filter((f) => f.pitch !== undefined);
  const gated = frames.filter((f) => f.pitch === null).length;
  const pitched = frames.filter((f) => f.pitch);
  const clear = pitched.filter((f) => f.pitch!.clarity >= 0.85);
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
  console.log(`  ${file} (expected ${expected})`);
  console.log(`    frames: ${frames.length} analysed · ${gated} below noise gate · ${pitched.length - clear.length} low clarity · ${clear.length} usable`);
  const levels = frames.map((f) => f.levelDb);
  console.log(`    level: peak ${Math.max(...levels).toFixed(0)} dB · gate ~${med(frames.map((f) => f.gateDb)).toFixed(0)} dB · floor ~${med(frames.map((f) => f.floorDb)).toFixed(0)} dB`);
  if (clear.length) {
    const notes = new Map<string, number>();
    clear.forEach((f) => { const n = noteName(Math.round(freqToMidi(f.pitch!.freq))); notes.set(n, (notes.get(n) ?? 0) + 1); });
    console.log(`    YIN notes: ${[...notes].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}×${c}`).join(' ')}`);
    const target = clear.filter((f) => noteName(Math.round(freqToMidi(f.pitch!.freq))) === expected).map((f) => f.pitch!.freq);
    if (target.length) {
      const f0 = med(target);
      const ref = 440 * 2 ** ((Math.round(freqToMidi(f0)) - 69) / 12);
      console.log(`    YIN: ${f0.toFixed(2)} Hz (${centsBetween(f0, ref).toFixed(1)}¢)`);
    }
  }
  // What the learner would actually see: the tuner engine's readings over the clip.
  let st = initialTuner;
  const shown = new Map<string, number[]>();
  for (const f of analyzeSignal(samples, sr, { pitch: true })) {
    const prev = st;
    st = stepTuner(st, f, tuning, null);
    if (f.pitch === undefined || !st.reading || st.reading === prev.reading) continue;
    const key = st.reading.stringIndex === null ? st.reading.note : `${TUNINGS[tuning].strings[st.reading.stringIndex]!.name} string`;
    shown.set(key, [...(shown.get(key) ?? []), st.reading.cents]);
  }
  const totalShown = [...shown.values()].reduce((n, c) => n + c.length, 0);
  console.log(`    TUNER SHOWS: ${[...shown].sort((a, b) => b[1].length - a[1].length).map(([k, c]) => `${k} ${Math.round((c.length / totalShown) * 100)}% (median ${med(c).toFixed(0)}¢)`).join(' · ') || 'nothing'}`);
  // Independent check: high-resolution FFT of the loudest second, f0 from the first harmonics.
  const n = 65536;
  if (samples.length >= n) {
    let bestStart = 0;
    let bestE = 0;
    for (let s0 = 0; s0 + n <= samples.length; s0 += 4800) {
      let e = 0;
      for (let i = s0; i < s0 + n; i += 16) e += samples[i]! * samples[i]!;
      if (e > bestE) { bestE = e; bestStart = s0; }
    }
    const mags = magnitudeSpectrum(samples.subarray(bestStart, bestStart + n), n);
    const binHz = sr / n;
    const expectedHz = 440 * 2 ** ((noteToMidi(expected) - 69) / 12);
    const estimates: string[] = [];
    const f0s: number[] = [];
    for (let h = 1; h <= 4; h++) {
      const lo = Math.floor((expectedHz * h * 2 ** (-1 / 12)) / binHz);
      const hi = Math.ceil((expectedHz * h * 2 ** (1 / 12)) / binHz);
      let k = lo;
      for (let j = lo; j <= hi; j++) if (mags[j]! > mags[k]!) k = j;
      const a = Math.log(mags[k - 1]! + 1e-12), b = Math.log(mags[k]! + 1e-12), c = Math.log(mags[k + 1]! + 1e-12);
      const p = (0.5 * (a - c)) / (a - 2 * b + c || 1);
      const f = ((k + p) * binHz) / h;
      f0s.push(f);
      estimates.push(`h${h}→${f.toFixed(2)}`);
    }
    const f0 = med(f0s);
    console.log(`    FFT harmonics: ${estimates.join(' ')}  ⇒ ${f0.toFixed(2)} Hz (${centsBetween(f0, expectedHz).toFixed(1)}¢ vs ${expected})`);
  }
}

function noteToMidi(name: string): number {
  const m = /^([A-G])([♯#b♭]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note ${name}`);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'];
  const acc = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + base + acc;
}
