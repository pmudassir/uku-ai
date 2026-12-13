const LOOKAHEAD_SEC = 0.12;
const TICK_MS = 25;

export interface MetronomeOptions {
  bpm: number;
  beatsPerBar: number;
  /** AudioContext time of the first click. */
  startAt: number;
  /** false = silent (visual beat only), e.g. when the click bleeds into the mic. */
  audible: boolean;
}

/** Look-ahead Web Audio scheduler: clicks are placed on the audio clock, not setTimeout's. */
export class Metronome {
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly nodes = new Set<OscillatorNode>();

  constructor(private readonly ctx: AudioContext) {}

  start({ bpm, beatsPerBar, startAt, audible }: MetronomeOptions): void {
    this.stop();
    const beat = 60 / bpm;
    let n = 0;
    const schedule = () => {
      while (startAt + n * beat < this.ctx.currentTime + LOOKAHEAD_SEC) {
        if (audible) this.click(startAt + n * beat, n % beatsPerBar === 0);
        n++;
      }
    };
    schedule();
    this.timer = setInterval(schedule, TICK_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.nodes.forEach((o) => {
      try {
        o.stop();
      } catch {
        // already stopped; nothing to clean up
      }
    });
    this.nodes.clear();
  }

  private click(at: number, accent: boolean): void {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.frequency.value = accent ? 1760 : 1320;
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, at + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    osc.connect(env).connect(this.ctx.destination);
    osc.start(at);
    osc.stop(at + 0.05);
    this.nodes.add(osc);
    osc.onended = () => this.nodes.delete(osc);
  }
}
