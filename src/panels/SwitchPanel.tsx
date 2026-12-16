import { useEffect, useMemo, useRef, useState } from 'react';
import { resumeAudio } from '../audio/context';
import { estimatedLatencySec, useClockIndex, useLiveEngine, usePracticeTimer } from '../audio/hooks';
import { Metronome } from '../audio/metronome';
import { ChordDiagram } from '../components/ChordDiagram';
import { FingerLegend } from '../components/FingerLegend';
import { LevelMeter } from '../components/LevelMeter';
import { MicGate } from '../components/MicGate';
import { PracticeFeedback } from '../components/PracticeFeedback';
import type { Recognition } from '../music/chordRecognizer';
import { type ChordId, getChord } from '../music/chords';
import { chordFeedback } from '../practice/feedback';
import {
  BEATS_PER_BAR, SPEED_STEP_BPM, type TimedSwitchConfig, barSeconds, chordForBar, initialFreeSwitch, initialTimedSwitch,
  shouldSpeedUp, stepFreeSwitch, stepTimedSwitch,
} from '../practice/switching';
import { actions, useProgress } from '../progress/store';
import { median } from '../progress/stats';

const NEEDS = { spectrum: true };
const TIMED_BARS = 8;

export function SwitchPanel({ pair, onProgress }: { pair: readonly [ChordId, ChordId]; onProgress?: (transitions: number) => void }) {
  const [mode, setMode] = useState<'free' | 'timed'>('free');
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Practice mode">
        <button type="button" className="chip" aria-pressed={mode === 'free'} onClick={() => setMode('free')}>At your own pace</button>
        <button type="button" className="chip" aria-pressed={mode === 'timed'} onClick={() => setMode('timed')}>With a beat</button>
      </div>
      <MicGate>
        {mode === 'free' ? <FreeSwitch key={pair.join()} pair={pair} onProgress={onProgress} /> : <TimedSwitch key={pair.join()} pair={pair} />}
      </MicGate>
    </div>
  );
}

function PairDiagrams({ pair, active }: { pair: readonly [ChordId, ChordId]; active: 0 | 1 | null }) {
  const { settings } = useProgress();
  return (
    <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
    <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
      {pair.map((id, i) => (
        <div key={id} className="panel tight" style={{ display: 'grid', justifyItems: 'center', gap: 6, borderColor: active === i ? 'var(--accent)' : undefined, borderWidth: active === i ? 2 : 1 }}>
          <b style={{ fontFamily: 'var(--font-display)', fontSize: 28 }}>{id}</b>
          <ChordDiagram chord={getChord(id)!} tuning={settings.tuning} leftHanded={settings.leftHanded} size="sm" />
        </div>
      ))}
    </div>
    <FingerLegend chords={pair.map((id) => getChord(id)!)} />
    </div>
  );
}

function FreeSwitch({ pair, onProgress }: { pair: readonly [ChordId, ChordId]; onProgress?: (n: number) => void }) {
  const { settings } = useProgress();
  const [state] = useLiveEngine(() => initialFreeSwitch(pair), (s, f) => stepFreeSwitch(s, f, settings.tuning), NEEDS, (prev, next) => {
    if (next.last && next.last !== prev.last) {
      actions.recordChordAttempt(prev.pair[prev.target], next.last.kind === 'quiet' ? 'quiet' : next.last.rec.verdict);
    }
    if (next.times.length > prev.times.length) {
      const t = next.times.at(-1)!;
      actions.recordTransition(t.from, t.to, t.sec);
      onProgress?.(next.times.length);
    }
  });
  usePracticeTimer(actions.addPracticeSeconds);

  const target = pair[state.target];
  const last = state.times.at(-1);
  const med = median(state.times.map((t) => t.sec));
  const goal = med !== null ? Math.max(0.5, Math.floor(med * 0.8 * 10) / 10) : null;
  const wrong = state.last && !(state.last.kind === 'heard' && state.last.rec.verdict === 'correct');
  const fb = wrong ? chordFeedback(state.last, settings.tuning) : null;

  let headline = `Play ${target}`;
  let hint = 'Strum it once and let it ring.';
  if (!state.warmingUp) {
    headline = last ? `Great! Now switch to ${target}.` : `Your ${pair[state.target === 0 ? 1 : 0]} is correct! Now switch to ${target}.`;
    hint = last ? `That change took ${last.sec.toFixed(1)} seconds.${goal ? ` Let’s try getting under ${goal.toFixed(1)} s.` : ''}` : 'I’m timing how long the change takes.';
  }

  return (
    <div className="stack">
      <PairDiagrams pair={pair} active={state.target} />
      {fb ? <PracticeFeedback tone={fb.tone} headline={fb.headline} hint={`${fb.hint} Then go for ${target}.`} /> : <PracticeFeedback tone={last ? 'good' : 'neutral'} headline={headline} hint={hint} />}
      {state.times.length > 0 && (
        <div className="panel tight stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          <div className="spread"><span className="muted">Changes timed</span><b className="tabular">{state.times.length}</b></div>
          <div className="spread"><span className="muted">Typical (median)</span><b className="tabular">{med!.toFixed(1)} s</b></div>
          <div className="spread"><span className="muted">Fastest</span><b className="tabular">{Math.min(...state.times.map((t) => t.sec)).toFixed(1)} s</b></div>
          <p className="small muted">Measured from the “switch” prompt to your first clean strum of the next chord.</p>
        </div>
      )}
      <LevelMeter />
    </div>
  );
}

function TimedSwitch({ pair }: { pair: readonly [ChordId, ChordId] }) {
  const { settings } = useProgress();
  const [bpm, setBpm] = useState(50);
  const [cfg, setCfg] = useState<TimedSwitchConfig | null>(null);
  const metronome = useRef<Metronome | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const [state, reset] = useLiveEngine(initialTimedSwitch, (s, f) => (cfgRef.current ? stepTimedSwitch(s, f, cfgRef.current) : s), NEEDS, (prev, next) => {
    for (const b of next.bars.slice(prev.bars.length)) actions.recordChordAttempt(b.chord, b.rec ? b.rec.verdict : 'quiet');
    if (next.bars.length >= TIMED_BARS && prev.bars.length < TIMED_BARS) metronome.current?.stop();
  });
  usePracticeTimer(actions.addPracticeSeconds);
  useEffect(() => () => metronome.current?.stop(), []);

  const start = async (tempo: number) => {
    const ctx = await resumeAudio();
    const beat = 60 / tempo;
    const clickStart = ctx.currentTime + 0.25;
    const next: TimedSwitchConfig = {
      pair, bpm: tempo, start: clickStart + BEATS_PER_BAR * beat, tuning: settings.tuning, maxBars: TIMED_BARS,
      latencySec: settings.calibration ? settings.calibration.latencyMs / 1000 : estimatedLatencySec(),
    };
    cfgRef.current = next; // before reset: an audio hop may arrive before React re-renders
    reset(initialTimedSwitch);
    setBpm(tempo);
    setCfg(next);
    metronome.current ??= new Metronome(ctx);
    metronome.current.start({ bpm: tempo, beatsPerBar: BEATS_PER_BAR, startAt: clickStart, audible: settings.metronomeSound });
  };
  const stop = () => {
    metronome.current?.stop();
    cfgRef.current = null;
    setCfg(null);
  };

  const done = state.bars.length >= TIMED_BARS;
  const running = cfg !== null && !done;
  const clock = useMemo(() => (running && cfg ? { start: cfg.start, period: 60 / cfg.bpm } : null), [running, cfg]);
  const beat = useClockIndex(clock);
  const bar = beat !== null && beat >= 0 ? Math.floor(beat / BEATS_PER_BAR) : null;
  const current = cfg && bar !== null ? chordForBar(cfg, bar) : pair[0];
  const next = cfg && bar !== null ? chordForBar(cfg, bar + 1) : pair[1];
  const clean = state.bars.filter((b) => b.clean).length;
  const missedBeats = state.bars.reduce((n, b) => n + (BEATS_PER_BAR - b.beatsHit), 0);

  return (
    <div className="stack">
      <div className="live-chord">
        <div className="cell" style={{ background: 'var(--accent-soft)' }}><div className="label">{running ? 'Play now' : 'First chord'}</div><div className="value">{current}</div></div>
        <div className="cell"><div className="label">Next</div><div className="value">{next}</div></div>
      </div>
      <PairDiagrams pair={pair} active={cfg && bar !== null ? ((bar % 2) as 0 | 1) : null} />
      <div className="panel stack">
        <p className="muted">Strum once on every click. Change chord every {BEATS_PER_BAR} clicks: {TIMED_BARS} bars in total, after a 4-click count-in.</p>
        <label className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
          <span className="spread"><span>Tempo</span><b className="tabular">{bpm} BPM</b></span>
          <input type="range" min={40} max={120} step={5} value={bpm} disabled={running} onChange={(e) => setBpm(Number(e.target.value))} />
        </label>
        <div className="beat-dots" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <span key={i} className="beat-dot" data-on={beat !== null && ((beat % 4) + 4) % 4 === i} />)}
        </div>
        <p className="small muted tabular" style={{ textAlign: 'center', minHeight: 20 }} aria-live="polite">
          {running ? (beat !== null && beat < 0 ? `Get ready… ${-beat}` : `Bar ${Math.min(TIMED_BARS, (bar ?? 0) + 1)} of ${TIMED_BARS}`) : ''}
        </p>
        {running ? <button type="button" className="btn block" onClick={stop}>Stop</button> : <button type="button" className="btn primary block" onClick={() => void start(bpm)}>{done ? 'Go again' : 'Start'}</button>}
      </div>
      {done && (
        <PracticeFeedback
          tone={clean === TIMED_BARS ? 'good' : 'try'}
          headline={clean === TIMED_BARS ? 'Great transitions! Every bar was clean.' : `${clean} of ${TIMED_BARS} bars were clean.`}
          hint={[
            missedBeats ? `${missedBeats} beat${missedBeats > 1 ? 's' : ''} had no strum: keep strumming even mid-change, it’s fine if the chord isn’t ready yet.` : 'You never missed a beat.',
            clean < TIMED_BARS / 2 ? 'Let’s slow things down a little.' : '',
          ].join(' ')}
        />
      )}
      {done && shouldSpeedUp(state) && (
        <button type="button" className="btn primary" onClick={() => void start(Math.min(120, bpm + SPEED_STEP_BPM))}>
          You’re ready: try {Math.min(120, bpm + SPEED_STEP_BPM)} BPM
        </button>
      )}
      {done && clean < TIMED_BARS / 2 && bpm > 40 && (
        <button type="button" className="btn" onClick={() => void start(Math.max(40, bpm - SPEED_STEP_BPM))}>Slow down to {Math.max(40, bpm - SPEED_STEP_BPM)} BPM</button>
      )}
      {state.bars.length > 0 && (
        <ol className="list" aria-label="Bar results">
          {state.bars.map((b, i) => (
            <li key={i} className="list-row">
              <span className="tabular muted" style={{ width: 52 }}>Bar {i + 1}</span>
              <b style={{ width: 40 }}>{b.chord}</b>
              <span className="grow" style={{ flex: 1 }}>{barLabel(b.rec)}</span>
              <span className={`tag ${b.clean ? 'good' : 'try'}`}>{b.beatsHit}/{BEATS_PER_BAR} beats</span>
            </li>
          ))}
        </ol>
      )}
      <p className="small muted">Bar length {barSeconds(bpm).toFixed(1)} s. Each bar is judged on the chord heard after its first quarter-second.</p>
      <LevelMeter />
    </div>
  );
}

function barLabel(rec: Recognition | null): string {
  if (!rec) return 'Silent';
  if (rec.verdict === 'correct') return 'Clean chord';
  if (rec.verdict === 'different' && rec.bestComplete) return `Sounded like ${rec.best.name}`;
  if (rec.missing.length) return `${rec.missing.join(', ')} note missing`;
  if (rec.weak.length) return `${rec.weak.join(', ')} note too quiet`;
  return rec.verdict === 'different' ? `Sounded like ${rec.best.name}` : 'Not clear yet';
}
