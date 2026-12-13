import type { ChordId } from '../music/chords';
import { type ProgressData, dayKey } from './store';

/** Local calendar day `k` days before `now` (DST-safe: days can be 23 or 25 hours long). */
const daysAgo = (now: number, k: number): number => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - k, 12).getTime();
};

/** Consecutive days with practice ending today (or yesterday, so the streak survives until you play today). */
export function streakDays(byDay: Record<string, number>, now = Date.now()): number {
  let k = byDay[dayKey(now)] ? 0 : 1;
  let n = 0;
  while ((byDay[dayKey(daysAgo(now, k))] ?? 0) > 0) {
    n++;
    k++;
  }
  return n;
}

export const totalSeconds = (byDay: Record<string, number>): number => Object.values(byDay).reduce((a, b) => a + b, 0);

export type ChordStatus = 'mastered' | 'learning' | 'needs-work' | 'not-started';

export interface ChordStats {
  /** Strums where a chord was audible (quiet strums excluded). */
  heard: number;
  clean: number;
  /** Clean rate over the most recent RECENT strums. */
  recentRate: number;
  status: ChordStatus;
}

const RECENT = 20;
const MASTERED_MIN = 10;

/** Status thresholds are our estimate of mastery; the counts underneath are measured. */
export function chordStats(d: ProgressData, chord: ChordId): ChordStats {
  const heard = d.chordAttempts.filter((a) => a.chord === chord && a.verdict !== 'quiet');
  const recent = heard.slice(-RECENT);
  const clean = heard.filter((a) => a.verdict === 'correct').length;
  const recentRate = recent.length ? recent.filter((a) => a.verdict === 'correct').length / recent.length : 0;
  const status: ChordStatus =
    heard.length === 0 ? 'not-started'
    : heard.length >= MASTERED_MIN && recentRate >= 0.8 ? 'mastered'
    : heard.length >= 5 && recentRate < 0.5 ? 'needs-work'
    : 'learning';
  return { heard: heard.length, clean, recentRate, status };
}

export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export interface PairStats {
  pair: string;
  count: number;
  medianSec: number;
  bestSec: number;
  /** Median of the most recent 5. */
  recentSec: number;
}

export function transitionStats(d: ProgressData): PairStats[] {
  const byPair = new Map<string, number[]>();
  for (const t of d.transitions) {
    const key = [t.from, t.to].sort().join(' ↔ ');
    byPair.set(key, [...(byPair.get(key) ?? []), t.sec]);
  }
  return [...byPair].map(([pair, secs]) => ({
    pair,
    count: secs.length,
    medianSec: median(secs)!,
    bestSec: Math.min(...secs),
    recentSec: median(secs.slice(-5))!,
  }));
}

export function lastDays(byDay: Record<string, number>, days: number, now = Date.now()): { key: string; seconds: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const key = dayKey(daysAgo(now, days - 1 - i));
    return { key, seconds: byDay[key] ?? 0 };
  });
}
