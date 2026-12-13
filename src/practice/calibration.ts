import { median } from '../progress/stats';

export const MIN_HEADROOM_DB = 10;

export type GateResult =
  | { ok: true; gateDb: number; floorDb: number; playDb: number }
  | { ok: false; reason: 'too-quiet' | 'no-strums'; floorDb: number; playDb: number | null };

/**
 * Put the gate between the room's noise and the learner's playing level, closer to the noise
 * (so soft strums still count) but never within 6 dB of it.
 */
export function computeGate(quietLevelsDb: readonly number[], strumLevelsDb: readonly number[]): GateResult {
  const floorDb = median(quietLevelsDb) ?? -60;
  const playDb = median(strumLevelsDb);
  if (playDb === null) return { ok: false, reason: 'no-strums', floorDb, playDb };
  const headroom = playDb - floorDb;
  if (headroom < MIN_HEADROOM_DB) return { ok: false, reason: 'too-quiet', floorDb, playDb };
  return { ok: true, gateDb: floorDb + Math.max(6, headroom * 0.35), floorDb, playDb };
}

const MATCH_WINDOW_SEC = 0.3;
const MIN_MATCHES = 5;

/**
 * Latency = median delay from each click to the strum played along with it. It folds in speaker,
 * mic and the learner's own reaction bias, which is exactly what we need to compensate.
 */
export function computeLatency(clicks: readonly number[], onsets: readonly number[]): number | null {
  const delays = clicks.flatMap((c) => {
    const near = onsets.filter((o) => o > c - 0.1 && o < c + MATCH_WINDOW_SEC);
    return near.length ? [Math.min(...near.map((o) => o - c))] : [];
  });
  return delays.length >= MIN_MATCHES ? Math.max(0, median(delays)!) : null;
}
