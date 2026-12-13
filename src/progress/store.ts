import { useSyncExternalStore } from 'react';
import type { Verdict } from '../music/chordRecognizer';
import { CHORD_IDS, type ChordId } from '../music/chords';
import type { TuningId } from '../music/tuning';

export const STORAGE_KEY = 'ukucoach.progress';
const VERSION = 1;
const MAX_ATTEMPTS = 2000;
const MAX_TRANSITIONS = 500;
const MAX_RUNS = 300;

export interface Calibration {
  gateDb: number;
  latencyMs: number;
  at: number;
}

export interface Settings {
  tuning: TuningId;
  leftHanded: boolean;
  dailyGoalMin: number;
  metronomeSound: boolean;
  calibration: Calibration | null;
}

export interface ChordAttempt {
  chord: ChordId;
  verdict: Verdict | 'quiet';
  at: number;
}

export interface TransitionRecord {
  from: ChordId;
  to: ChordId;
  sec: number;
  at: number;
}

export interface StrumRun {
  patternId: string;
  bpm: number;
  hitRate: number;
  meanOffsetMs: number;
  spreadMs: number;
  extras: number;
  at: number;
}

export interface ProgressData {
  version: typeof VERSION;
  settings: Settings;
  /** Seconds the mic was listening during practice, keyed by local date (YYYY-MM-DD). */
  practiceSecondsByDay: Record<string, number>;
  chordAttempts: ChordAttempt[];
  transitions: TransitionRecord[];
  strumRuns: StrumRun[];
  lessonsDone: Record<string, number>;
  lastActivity: { label: string; path: string; at: number } | null;
}

export const DEFAULT_SETTINGS: Settings = { tuning: 'standard', leftHanded: false, dailyGoalMin: 10, metronomeSound: true, calibration: null };

export const emptyProgress = (): ProgressData => ({
  version: VERSION,
  settings: DEFAULT_SETTINGS,
  practiceSecondsByDay: {},
  chordAttempts: [],
  transitions: [],
  strumRuns: [],
  lessonsDone: {},
  lastActivity: null,
});

// ---------- validation (localStorage is untrusted: old versions, hand edits, corruption) ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isChord = (v: unknown): v is ChordId => typeof v === 'string' && (CHORD_IDS as string[]).includes(v);
const VERDICTS = ['correct', 'different', 'partial', 'uncertain', 'quiet'];

function parseSettings(v: unknown): Settings {
  if (!isObj(v)) return DEFAULT_SETTINGS;
  const c = v.calibration;
  return {
    tuning: v.tuning === 'lowG' ? 'lowG' : 'standard',
    leftHanded: v.leftHanded === true,
    dailyGoalMin: isNum(v.dailyGoalMin) && v.dailyGoalMin > 0 && v.dailyGoalMin <= 120 ? v.dailyGoalMin : DEFAULT_SETTINGS.dailyGoalMin,
    metronomeSound: v.metronomeSound !== false,
    calibration: isObj(c) && isNum(c.gateDb) && isNum(c.latencyMs) && isNum(c.at) ? { gateDb: c.gateDb, latencyMs: c.latencyMs, at: c.at } : null,
  };
}

const numRecord = (v: unknown): Record<string, number> =>
  isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => isNum(n))) as Record<string, number> : {};

/** Returns null when the blob isn't a progress record we understand. Invalid entries are dropped, valid ones kept. */
export function parseProgress(raw: unknown): ProgressData | null {
  if (!isObj(raw) || raw.version !== VERSION) return null;
  const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const la = raw.lastActivity;
  return {
    version: VERSION,
    settings: parseSettings(raw.settings),
    practiceSecondsByDay: numRecord(raw.practiceSecondsByDay),
    chordAttempts: arr(raw.chordAttempts).filter(
      (a): a is ChordAttempt => isObj(a) && isChord(a.chord) && VERDICTS.includes(a.verdict as string) && isNum(a.at),
    ),
    transitions: arr(raw.transitions).filter(
      (t): t is TransitionRecord => isObj(t) && isChord(t.from) && isChord(t.to) && isNum(t.sec) && isNum(t.at),
    ),
    strumRuns: arr(raw.strumRuns).filter(
      (r): r is StrumRun =>
        isObj(r) && typeof r.patternId === 'string' && [r.bpm, r.hitRate, r.meanOffsetMs, r.spreadMs, r.extras, r.at].every(isNum),
    ),
    lessonsDone: numRecord(raw.lessonsDone),
    lastActivity: isObj(la) && typeof la.label === 'string' && typeof la.path === 'string' && la.path.startsWith('/') && isNum(la.at)
      ? { label: la.label, path: la.path, at: la.at }
      : null,
  };
}

// ---------- store ----------

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // e.g. storage disabled in private mode
  }
}

function load(): ProgressData {
  const s = storage();
  const raw = s?.getItem(STORAGE_KEY);
  if (!raw) return emptyProgress();
  try {
    const parsed = parseProgress(JSON.parse(raw));
    if (parsed) return parsed;
  } catch {
    // fall through to backup
  }
  // Never silently discard someone's history: keep the unreadable copy aside.
  try {
    s?.setItem(`${STORAGE_KEY}.backup.${Date.now()}`, raw);
    console.warn('UkuCoach: saved progress was unreadable; starting fresh and keeping a backup.');
  } catch (err) {
    // e.g. QuotaExceededError: the original is still under STORAGE_KEY until the next save.
    console.error('UkuCoach: saved progress was unreadable and could not be backed up', err);
  }
  return emptyProgress();
}

let data: ProgressData = load();
const listeners = new Set<() => void>();

function commit(next: ProgressData): void {
  data = next;
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    console.error('UkuCoach: could not save progress', err);
  }
  listeners.forEach((l) => l());
}

export const progressStore = {
  get: (): ProgressData => data,
  subscribe: (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  update: (fn: (d: ProgressData) => ProgressData): void => commit(fn(data)),
  /** Test hook / "reset progress" in settings. */
  replace: (next: ProgressData): void => commit(next),
};

export function useProgress(): ProgressData {
  return useSyncExternalStore(progressStore.subscribe, progressStore.get);
}

// ---------- actions ----------

export const dayKey = (t: number = Date.now()): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const capped = <T>(list: T[], item: T, max: number): T[] => [...list, item].slice(-max);

export const actions = {
  recordChordAttempt: (chord: ChordId, verdict: Verdict | 'quiet') =>
    progressStore.update((d) => ({ ...d, chordAttempts: capped(d.chordAttempts, { chord, verdict, at: Date.now() }, MAX_ATTEMPTS) })),
  recordTransition: (from: ChordId, to: ChordId, sec: number) =>
    progressStore.update((d) => ({ ...d, transitions: capped(d.transitions, { from, to, sec, at: Date.now() }, MAX_TRANSITIONS) })),
  recordStrumRun: (run: Omit<StrumRun, 'at'>) =>
    progressStore.update((d) => ({ ...d, strumRuns: capped(d.strumRuns, { ...run, at: Date.now() }, MAX_RUNS) })),
  addPracticeSeconds: (sec: number) =>
    progressStore.update((d) => {
      const key = dayKey();
      return { ...d, practiceSecondsByDay: { ...d.practiceSecondsByDay, [key]: (d.practiceSecondsByDay[key] ?? 0) + sec } };
    }),
  completeLesson: (id: string) =>
    progressStore.update((d) => (d.lessonsDone[id] ? d : { ...d, lessonsDone: { ...d.lessonsDone, [id]: Date.now() } })),
  setLastActivity: (label: string, path: string) =>
    progressStore.update((d) => ({ ...d, lastActivity: { label, path, at: Date.now() } })),
  updateSettings: (patch: Partial<Settings>) =>
    progressStore.update((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
  resetProgress: () => progressStore.replace({ ...emptyProgress(), settings: data.settings }),
};
