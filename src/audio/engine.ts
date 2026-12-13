import { type AnalysisFrame, Analyzer, type AnalyzerNeeds } from '../dsp/analyzer';
import workletUrl from './capture-worklet.ts?worker&url';
import { getAudioContext } from './context';

export type MicStatus = 'idle' | 'starting' | 'running' | 'denied' | 'no-device' | 'busy' | 'insecure' | 'unsupported' | 'error';

type Listener = (frame: AnalysisFrame) => void;
interface Sub {
  listener: Listener;
  needs: AnalyzerNeeds;
}

/** Keep the mic open briefly after the last screen stops listening, so moving between screens is seamless. */
const IDLE_STOP_MS = 1500;

/**
 * Owns the microphone: permission, the capture worklet, and the shared Analyzer.
 * Screens subscribe with the analyses they need; nothing runs that nobody asked for.
 */
class AudioEngine {
  private status: MicStatus = 'idle';
  private errorMessage = '';
  private readonly statusListeners = new Set<() => void>();
  private readonly subs = new Set<Sub>();
  private readonly taps = new Set<(samples: Float32Array, sampleRate: number) => void>();
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private node: AudioWorkletNode | null = null;
  private sink: GainNode | null = null;
  private analyzer: Analyzer | null = null;
  private calibratedGateDb: number | undefined;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private resumeOnVisible = false;
  private moduleLoaded = false;
  /** Bumped by stop(): a start() still awaiting permission sees it changed and backs out. */
  private generation = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.status === 'running') {
          this.resumeOnVisible = true;
          this.stop(); // release the mic (and the battery) while the app is in the background
        } else if (!document.hidden && this.resumeOnVisible) {
          this.resumeOnVisible = false;
          if (this.subs.size > 0) void this.start();
        }
      });
    }
  }

  getStatus = (): MicStatus => this.status;
  getError = (): string => this.errorMessage;
  get sampleRate(): number {
    return this.analyzer?.sampleRate ?? getAudioContext().sampleRate;
  }

  subscribeStatus = (fn: () => void): (() => void) => {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  };

  setCalibratedGate(db: number | undefined): void {
    this.calibratedGateDb = db;
    if (this.analyzer) this.analyzer.calibratedGateDb = db;
  }

  listen(listener: Listener, needs: AnalyzerNeeds): () => void {
    const sub = { listener, needs };
    this.subs.add(sub);
    this.refreshNeeds();
    if (this.idleTimer) clearTimeout(this.idleTimer);
    return () => {
      this.subs.delete(sub);
      this.refreshNeeds();
      if (this.subs.size === 0) this.idleTimer = setTimeout(() => this.subs.size === 0 && this.stop(), IDLE_STOP_MS);
    };
  }

  /** Raw audio hops (for saving a troubleshooting clip). Only used when the learner asks to record. */
  tap(fn: (samples: Float32Array, sampleRate: number) => void): () => void {
    this.taps.add(fn);
    return () => this.taps.delete(fn);
  }

  async start(): Promise<void> {
    if (this.status === 'running' || this.status === 'starting') return;
    if (!window.isSecureContext) return this.setStatus('insecure');
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') return this.setStatus('unsupported');
    this.setStatus('starting');
    const gen = ++this.generation;
    let stream: MediaStream | null = null;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      // Voice processing (echo cancellation, noise suppression, auto gain) mangles music: turn it off.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
      if (!this.moduleLoaded) {
        await ctx.audioWorklet.addModule(workletUrl);
        this.moduleLoaded = true;
      }
      if (gen !== this.generation) {
        // stop() ran while we waited (e.g. the learner left during the permission prompt): release the mic.
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.analyzer = new Analyzer(ctx.sampleRate, this.calibratedGateDb);
      this.refreshNeeds();
      this.source = ctx.createMediaStreamSource(this.stream);
      this.node = new AudioWorkletNode(ctx, 'ukucoach-capture', { numberOfInputs: 1, numberOfOutputs: 1 });
      this.node.port.onmessage = (e: MessageEvent<{ startFrame: number; samples: Float32Array }>) => this.onHop(e.data);
      // A silent sink keeps the worklet pulled by the graph without playing the mic back.
      this.sink = ctx.createGain();
      this.sink.gain.value = 0;
      this.source.connect(this.node).connect(this.sink).connect(ctx.destination);
      this.stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        this.stop();
        this.setStatus('error', 'Your microphone was disconnected. Reconnect it and press “Start listening”.');
      });
      this.setStatus('running');
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      if (gen !== this.generation) return;
      this.stop();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') this.setStatus('denied');
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') this.setStatus('no-device');
      else if (name === 'NotReadableError' || name === 'AbortError') this.setStatus('busy');
      else if (name === 'NotSupportedError') this.setStatus('unsupported');
      else {
        console.error('Microphone start failed', err);
        this.setStatus('error', 'Something went wrong starting the microphone. Please try again.');
      }
    }
  }

  stop(): void {
    this.generation++;
    this.node?.port.close();
    this.node?.disconnect();
    this.source?.disconnect();
    this.sink?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.node = this.source = this.sink = this.stream = null;
    this.analyzer = null;
    if (this.status === 'running' || this.status === 'starting') this.setStatus('idle');
  }

  private onHop({ startFrame, samples }: { startFrame: number; samples: Float32Array }): void {
    if (!this.analyzer) return;
    this.taps.forEach((t) => t(samples, this.analyzer!.sampleRate));
    const frame = this.analyzer.push(samples, startFrame);
    this.subs.forEach((s) => s.listener(frame));
  }

  private refreshNeeds(): void {
    if (!this.analyzer) return;
    const all = [...this.subs].map((s) => s.needs);
    this.analyzer.needs = { pitch: all.some((n) => n.pitch), spectrum: all.some((n) => n.spectrum) };
  }

  private setStatus(status: MicStatus, message = ''): void {
    this.status = status;
    this.errorMessage = message;
    this.statusListeners.forEach((fn) => fn());
  }
}

export const audioEngine = new AudioEngine();
