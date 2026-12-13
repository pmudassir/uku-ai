// Generates synthesized ukulele audio that Chromium plays into getUserMedia during e2e tests
// (--use-file-for-fake-audio-capture). It exercises the real capture → worklet → analysis path.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mixPluck, mixStrum, seededRandom } from '../src/dsp/synth';
import { getChord, soundingNotes } from '../src/music/chords';
import { writeWav } from '../src/dsp/wav';

const SR = 48_000;
const dir = join(import.meta.dirname, '..', 'e2e', 'fixtures');
mkdirSync(dir, { recursive: true });
const rand = seededRandom(42);
const noise = (buf: Float32Array, level: number) => buf.forEach((_, i) => (buf[i]! += level * (rand() * 2 - 1)));

// G string plucked every 2 s, in tune: the tuner should show "G" and confirm it.
const tuner = new Float32Array(SR * 12);
for (let t = 0.5; t < 12; t += 2) mixPluck(tuner, Math.round(t * SR), 392, SR, { gain: 0.5, decaySec: 3, brightness: 0.4 }, rand);
noise(tuner, 0.001);
writeFileSync(join(dir, 'tuner-g4.wav'), writeWav(tuner, SR));

// G chord strummed every 1.5 s.
const g = new Float32Array(SR * 12);
for (let t = 0.6; t < 12; t += 1.5) mixStrum(g, t, soundingNotes(getChord('G')!, 'standard'), SR, { gain: 0.25, decaySec: 1.8 }, rand);
noise(g, 0.001);
writeFileSync(join(dir, 'chord-g.wav'), writeWav(g, SR));

console.log(`Wrote fixtures to ${dir}`);
