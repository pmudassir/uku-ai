import { describe, expect, it } from 'vitest';
import { chordsInSheet, parseSheetLine } from '../src/music/chordSheet';
import { computeGate, computeLatency } from '../src/practice/calibration';
import { chordStats, lastDays, streakDays, transitionStats } from '../src/progress/stats';
import { type ProgressData, dayKey, emptyProgress, parseProgress } from '../src/progress/store';

describe('progress validation', () => {
  it('round-trips valid data', () => {
    const d: ProgressData = { ...emptyProgress(), chordAttempts: [{ chord: 'G', verdict: 'correct', at: 1 }] };
    expect(parseProgress(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
  it('rejects unknown versions and non-objects', () => {
    expect(parseProgress({ version: 99 })).toBeNull();
    expect(parseProgress('nope')).toBeNull();
    expect(parseProgress(null)).toBeNull();
  });
  it('drops invalid entries but keeps valid ones', () => {
    const p = parseProgress({
      ...emptyProgress(),
      chordAttempts: [{ chord: 'G', verdict: 'correct', at: 1 }, { chord: 'X', verdict: 'correct', at: 1 }, { chord: 'C', verdict: 'hacked', at: 2 }],
      lastActivity: { label: 'x', path: 'https://evil.example', at: 1 },
      settings: { tuning: 'weird', dailyGoalMin: -5 },
    })!;
    expect(p.chordAttempts).toHaveLength(1);
    expect(p.lastActivity).toBeNull();
    expect(p.settings.tuning).toBe('standard');
    expect(p.settings.dailyGoalMin).toBe(10);
  });
});

describe('stats', () => {
  const DAY = 86_400_000;
  const now = new Date(2026, 11, 13, 12).getTime();
  it('counts a streak across a daylight-saving change (23-hour day)', () => {
    const prevTz = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
      // US clocks went forward on Sun 8 Mar 2026. Just after midnight Monday, practised Sat + Sun.
      const monEarly = new Date(2026, 2, 9, 0, 30).getTime();
      const byDay = { '2026-03-07': 60, '2026-03-08': 60 };
      expect(streakDays(byDay, monEarly)).toBe(2);
      expect(lastDays(byDay, 3, monEarly).map((d) => d.key)).toEqual(['2026-03-07', '2026-03-08', '2026-03-09']);
    } finally {
      process.env.TZ = prevTz;
    }
  });
  it('counts a streak including today or ending yesterday', () => {
    const byDay = { [dayKey(now)]: 60, [dayKey(now - DAY)]: 30, [dayKey(now - 3 * DAY)]: 30 };
    expect(streakDays(byDay, now)).toBe(2);
    expect(streakDays({ [dayKey(now - DAY)]: 10 }, now)).toBe(1);
    expect(streakDays({}, now)).toBe(0);
  });
  it('derives chord status from measured attempts, ignoring quiet strums', () => {
    const d = emptyProgress();
    const attempts = [
      ...Array.from({ length: 17 }, () => ({ chord: 'G' as const, verdict: 'correct' as const, at: 1 })),
      ...Array.from({ length: 3 }, () => ({ chord: 'G' as const, verdict: 'different' as const, at: 2 })),
      { chord: 'G' as const, verdict: 'quiet' as const, at: 3 },
    ];
    const s = chordStats({ ...d, chordAttempts: attempts }, 'G');
    expect(s).toMatchObject({ heard: 20, clean: 17, status: 'mastered' });
    expect(chordStats(d, 'Em').status).toBe('not-started');
  });
  it('groups transitions in both directions', () => {
    const d = { ...emptyProgress(), transitions: [
      { from: 'G' as const, to: 'Em' as const, sec: 2.4, at: 1 },
      { from: 'Em' as const, to: 'G' as const, sec: 1.8, at: 2 },
    ] };
    expect(transitionStats(d)).toEqual([{ pair: 'Em ↔ G', count: 2, medianSec: 2.1, bestSec: 1.8, recentSec: 2.1 }]);
  });
});

describe('calibration', () => {
  it('places the gate between room noise and playing', () => {
    const r = computeGate([-62, -60, -61], [-30, -28, -32]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.gateDb).toBeCloseTo(-61 + 31 * 0.35, 5);
  });
  it('asks the learner to play louder or move closer when headroom is small', () => {
    expect(computeGate([-40], [-35])).toMatchObject({ ok: false, reason: 'too-quiet' });
    expect(computeGate([-40], [])).toMatchObject({ ok: false, reason: 'no-strums' });
  });
  it('measures latency as the median click→strum delay', () => {
    const clicks = [1, 2, 3, 4, 5, 6, 7, 8];
    const onsets = clicks.map((c, i) => c + 0.08 + (i % 2 ? 0.01 : -0.01));
    expect(computeLatency(clicks, onsets)).toBeCloseTo(0.08, 2);
    expect(computeLatency(clicks, [1.1, 2.1])).toBeNull();
  });
});

describe('chord sheet', () => {
  it('splits a line at chords', () => {
    expect(parseSheetLine('[C]Twinkle twinkle [F]little [C]star')).toEqual([
      { chord: 'C', text: 'Twinkle twinkle ' },
      { chord: 'F', text: 'little ' },
      { chord: 'C', text: 'star' },
    ]);
    expect(parseSheetLine('Happy [C]birthday')).toEqual([{ chord: null, text: 'Happy ' }, { chord: 'C', text: 'birthday' }]);
    expect(parseSheetLine('[C][G7]')).toEqual([{ chord: 'C', text: '' }, { chord: 'G7', text: '' }]);
  });
  it('lists chords in order of appearance', () => {
    expect(chordsInSheet(['[C]a [F]b', '[C]c [G7]d'])).toEqual(['C', 'F', 'G7']);
  });
});

import { SONGS } from '../src/content/songs';
import { getChord } from '../src/music/chords';
import { getPattern } from '../src/music/strumPatterns';

describe('song library', () => {
  it('has unique ids and only chords the app can teach and hear', () => {
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(SONGS.length);
    for (const s of SONGS) {
      const chords = chordsInSheet(s.lines);
      expect(chords.length, s.id).toBeGreaterThan(0);
      for (const c of [...chords, ...s.drill]) expect(getChord(c), `${s.id}: ${c}`).toBeDefined();
      for (const c of s.drill) expect(chords, `${s.id} drill`).toContain(c);
    }
  });
  it('lists songs easiest first and only uses real strum patterns', () => {
    const rank = { 'Very easy': 0, Easy: 1, Medium: 2 } as const;
    const ranks = SONGS.map((s) => rank[s.difficulty]);
    expect(ranks).toEqual([...ranks].sort((x, y) => x - y));
    for (const s of SONGS) if (s.strumId) expect(getPattern(s.strumId), s.id).toBeDefined();
  });
  it('ships Perfect in G shapes with a capo-1 note', () => {
    const perfect = SONGS.find((s) => s.id === 'perfect')!;
    expect(chordsInSheet(perfect.lines)).toEqual(['G', 'Em', 'C', 'D']);
    expect(perfect.capo).toBe(1);
  });
});

import { CHORDS } from '../src/music/chords';
import { fingersUsed } from '../src/components/FingerLegend';

describe('finger colours', () => {
  it('every fretted string names a finger 1–4 and open strings name none', () => {
    for (const c of CHORDS) {
      c.frets.forEach((f, i) => {
        if (f > 0) expect(c.fingers[i], `${c.id} string ${i}`).toBeGreaterThanOrEqual(1);
        else expect(c.fingers[i], `${c.id} string ${i}`).toBe(0);
        expect(c.fingers[i]).toBeLessThanOrEqual(4);
      });
    }
  });
  it('the legend lists only the fingers the chords use', () => {
    const g = CHORDS.find((c) => c.id === 'G')!;
    const c = CHORDS.find((x) => x.id === 'C')!;
    expect(fingersUsed([c])).toEqual([3]);
    expect(fingersUsed([g])).toEqual([1, 2, 3]);
    expect(fingersUsed([])).toEqual([]);
  });
});

import { chordFeedback } from '../src/practice/feedback';
import type { Recognition } from '../src/music/chordRecognizer';

describe('chord feedback copy', () => {
  const rec = (r: Partial<Recognition>): Recognition => ({
    verdict: 'correct', expected: 'G', expectedScore: 0.95, best: { name: 'G', score: 0.95 }, runnerUp: { name: 'G7', score: 0.8 },
    missing: [], weak: [], bestComplete: true, extra: [], confidence: 1, strings: [], ...r,
  });
  it('praises a clean chord', () => {
    expect(chordFeedback({ kind: 'heard', rec: rec({}), at: 0 }, 'standard').headline).toBe('Excellent! That’s a clean G major.');
  });
  it('names the string a missing note comes from, without blaming a finger', () => {
    const f = chordFeedback({ kind: 'heard', rec: rec({ verdict: 'partial', missing: ['B'] }), at: 0 }, 'standard');
    expect(f.headline).toBe('Almost! I can’t hear the B note.');
    expect(f.hint).toMatch(/your A string/);
    expect(f.strings).toEqual([3]);
    expect(f.hint).not.toMatch(/index|middle|ring finger|pinky/);
  });
  it('asks for a retry rather than guessing when uncertain', () => {
    expect(chordFeedback({ kind: 'heard', rec: rec({ verdict: 'uncertain' }), at: 0 }, 'standard').headline).toMatch(/trouble hearing/);
  });
});
