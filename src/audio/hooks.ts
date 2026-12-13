import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AnalysisFrame, AnalyzerNeeds } from '../dsp/analyzer';
import { getAudioContext, heardTime, outputDelaySec } from './context';
import { type MicStatus, audioEngine } from './engine';

export function useMicStatus(): { status: MicStatus; error: string; start: () => Promise<void> } {
  const status = useSyncExternalStore(audioEngine.subscribeStatus, audioEngine.getStatus);
  return { status, error: audioEngine.getError(), start: () => audioEngine.start() };
}

/** React sees engine state at most ~15×/s; audio runs at ~94 hops/s. */
const PUBLISH_MS = 66;

/**
 * Drive a pure practice engine from live audio. `step` runs on every analysis frame;
 * `onChange(prev, next)` runs for side effects (e.g. saving progress) outside render.
 */
export function useLiveEngine<S>(
  initial: S | (() => S),
  step: (state: S, frame: AnalysisFrame) => S,
  needs: AnalyzerNeeds,
  onChange?: (prev: S, next: S) => void,
  active = true,
): [S, (s: S) => void] {
  const [view, setView] = useState(initial);
  const ref = useRef(view);
  const stepRef = useRef(step);
  const changeRef = useRef(onChange);
  stepRef.current = step;
  changeRef.current = onChange;

  useEffect(() => {
    if (!active) return;
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const publish = () => {
      timer = null;
      last = performance.now();
      setView(ref.current);
    };
    const unsubscribe = audioEngine.listen((frame) => {
      const prev = ref.current;
      const next = stepRef.current(prev, frame);
      if (next === prev) return;
      ref.current = next;
      changeRef.current?.(prev, next);
      if (performance.now() - last >= PUBLISH_MS) publish();
      else timer ??= setTimeout(publish, PUBLISH_MS);
    }, needs);
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [active, needs.pitch, needs.spectrum]);

  const reset = useCallback((s: S) => {
    ref.current = s;
    setView(s);
  }, []);
  return [view, reset];
}

/** Call `fn` with each raw frame (for DOM-direct widgets like the level meter). */
export function useFrames(fn: (frame: AnalysisFrame) => void, active = true): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => (active ? audioEngine.listen((f) => ref.current(f), {}) : undefined), [active]);
}

/** Count practice time while the mic is actually listening and the page is visible. */
export function usePracticeTimer(onFlush: (seconds: number) => void): void {
  const status = useSyncExternalStore(audioEngine.subscribeStatus, audioEngine.getStatus);
  const flushRef = useRef(onFlush);
  flushRef.current = onFlush;
  useEffect(() => {
    if (status !== 'running') return;
    let pending = 0;
    const tick = setInterval(() => {
      if (document.hidden) return;
      pending++;
      if (pending >= 15) {
        flushRef.current(pending);
        pending = 0;
      }
    }, 1000);
    return () => {
      clearInterval(tick);
      if (pending > 0) flushRef.current(pending);
    };
  }, [status]);
}

/**
 * Index of the current period on the audio clock (e.g. which beat is sounding), re-rendering
 * only when it changes. Returns null before `start`.
 */
export function useClockIndex(clock: { start: number; period: number } | null): number | null {
  const [idx, setIdx] = useState<number | null>(null);
  useEffect(() => {
    if (!clock) {
      setIdx(null);
      return;
    }
    let raf = 0;
    const loop = () => {
      const ctx = getAudioContext();
      const t = heardTime(ctx) - clock.start;
      setIdx(t < 0 ? -1 - Math.floor(-t / clock.period) : Math.floor(t / clock.period));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [clock]);
  return idx;
}

/** Latency to compensate when the learner hasn't calibrated: speaker + mic buffering estimate. */
export function estimatedLatencySec(): number {
  const INPUT_ESTIMATE_SEC = 0.02;
  return outputDelaySec(getAudioContext()) + INPUT_ESTIMATE_SEC;
}
