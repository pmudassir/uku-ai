import type { ExpectedStrum } from '../music/strumPatterns';

export interface AlignedStrum extends ExpectedStrum {
  onset: number | null;
  /** + = late, − = early. */
  offsetMs: number | null;
}

export interface RhythmResult {
  strums: AlignedStrum[];
  extras: number[];
  hitCount: number;
  missCount: number;
  hitRate: number;
  /** Average signed offset of hits: negative = rushing, positive = dragging. */
  meanOffsetMs: number;
  /** Spread of hit offsets: lower = more consistent. */
  spreadMs: number;
}

/** Tolerance around each expected strum: generous for beginners, but never half a slot. */
export const toleranceSec = (slotSec: number): number => Math.min(0.12, slotSec * 0.45);

/** Match detected onsets to expected strums (closest unused onset within tolerance, in time order). */
export function alignStrums(expected: readonly ExpectedStrum[], onsets: readonly number[], tolSec: number): RhythmResult {
  const used = new Set<number>();
  const strums = expected.map((e): AlignedStrum => {
    let best = -1;
    for (let i = 0; i < onsets.length; i++) {
      if (used.has(i) || Math.abs(onsets[i]! - e.time) > tolSec) continue;
      if (best === -1 || Math.abs(onsets[i]! - e.time) < Math.abs(onsets[best]! - e.time)) best = i;
    }
    if (best === -1) return { ...e, onset: null, offsetMs: null };
    used.add(best);
    return { ...e, onset: onsets[best]!, offsetMs: (onsets[best]! - e.time) * 1000 };
  });
  const offsets = strums.flatMap((s) => (s.offsetMs === null ? [] : [s.offsetMs]));
  const mean = offsets.length ? offsets.reduce((a, b) => a + b, 0) / offsets.length : 0;
  const spread = offsets.length > 1 ? Math.sqrt(offsets.reduce((a, b) => a + (b - mean) ** 2, 0) / (offsets.length - 1)) : 0;
  return {
    strums,
    extras: onsets.filter((_, i) => !used.has(i)),
    hitCount: offsets.length,
    missCount: strums.length - offsets.length,
    hitRate: strums.length ? offsets.length / strums.length : 0,
    meanOffsetMs: mean,
    spreadMs: spread,
  };
}

const ordinal = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
};

export const RUSH_MS = 30;
export const STEADY_SPREAD_MS = 35;

/** Short, encouraging feedback lines, most important first. Timing only: we don't judge strum direction. */
export function rhythmFeedback(r: RhythmResult): string[] {
  const lines: string[] = [];
  if (r.hitCount === 0) return ['I didn’t hear strums on the beat. Try strumming a little louder, or move closer to the mic.'];
  if (r.missCount === 0 && r.extras.length === 0 && Math.abs(r.meanOffsetMs) < RUSH_MS && r.spreadMs < STEADY_SPREAD_MS) {
    return ['Great! Every strum landed on time and your rhythm is steady.'];
  }
  if (r.meanOffsetMs <= -RUSH_MS) lines.push('You’re playing slightly ahead of the beat. Relax and wait for the click.');
  if (r.meanOffsetMs >= RUSH_MS) lines.push('You’re a little behind the beat. Get your hand moving a touch earlier.');
  const missed = r.strums.findIndex((s) => s.onset === null);
  if (missed >= 0) {
    lines.push(r.missCount === 1 ? `Your ${ordinal(missed + 1)} strum was missed.` : `${r.missCount} strums were missed, starting with the ${ordinal(missed + 1)}.`);
  }
  if (r.extras.length) lines.push(`I heard ${r.extras.length} extra strum${r.extras.length > 1 ? 's' : ''}. Keep your hand moving, but only touch the strings on the arrows.`);
  lines.push(r.spreadMs < STEADY_SPREAD_MS ? 'Your timing is consistent. Nice!' : 'Your timing wanders a little. A slower tempo will help it settle.');
  return lines;
}
