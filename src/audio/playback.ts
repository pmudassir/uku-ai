import { mixStrum } from '../dsp/synth';
import { resumeAudio } from './context';

/** Play a chord voicing as a gentle finger strum (synthesized: no recordings needed). */
export async function playStrum(notes: readonly (number | null)[], direction: 'down' | 'up' = 'down'): Promise<void> {
  const ctx = await resumeAudio();
  const seconds = 2.5;
  const data = new Float32Array(Math.round(seconds * ctx.sampleRate));
  mixStrum(data, 0.02, notes, ctx.sampleRate, { gain: 0.2, decaySec: 2.2, brightness: 0.45, spreadMs: 22, direction });
  const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
  buffer.copyToChannel(data, 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start();
}
