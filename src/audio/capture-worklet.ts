// Runs on the audio rendering thread. Batches 128-sample render quanta into 512-sample hops
// and posts them (zero-copy transfer) with the frame index of their first sample.
declare const currentFrame: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

const HOP = 512;

class CaptureProcessor extends AudioWorkletProcessor {
  private buf = new Float32Array(HOP);
  private filled = 0;
  private startFrame = 0;

  process(inputs: Float32Array[][]): boolean {
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      if (this.filled === 0) this.startFrame = currentFrame + i;
      this.buf[this.filled++] = ch[i]!;
      if (this.filled === HOP) {
        this.port.postMessage({ startFrame: this.startFrame, samples: this.buf }, [this.buf.buffer]);
        this.buf = new Float32Array(HOP);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor('ukucoach-capture', CaptureProcessor);
