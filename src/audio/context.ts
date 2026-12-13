let ctx: AudioContext | null = null;

/** One shared AudioContext for capture, metronome and playback, so they share one clock. */
export function getAudioContext(): AudioContext {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext({ latencyHint: 'interactive' });
  return ctx;
}

/** Browsers start contexts suspended until a user gesture; call this from click handlers. */
export async function resumeAudio(): Promise<AudioContext> {
  const c = getAudioContext();
  if (c.state === 'suspended') await c.resume();
  return c;
}

/** Delay from scheduling a sound to it leaving the speaker (context processing + device output). */
export function outputDelaySec(c: AudioContext): number {
  return (c.baseLatency || 0) + (c.outputLatency || 0);
}

/** What the listener hears "now": scheduled time minus output delay. */
export function heardTime(c: AudioContext): number {
  return c.currentTime - outputDelaySec(c);
}
