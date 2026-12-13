import { useEffect, useMemo, useRef, useState } from 'react';
import { resumeAudio } from '../audio/context';
import { estimatedLatencySec, useClockIndex, useLiveEngine, usePracticeTimer } from '../audio/hooks';
import { Metronome } from '../audio/metronome';
import { LevelMeter } from '../components/LevelMeter';
import { MicGate } from '../components/MicGate';
import { PracticeFeedback } from '../components/PracticeFeedback';
import { StrummingVisualizer } from '../components/StrummingVisualizer';
import { STRUM_PATTERNS, getPattern, slotSeconds } from '../music/strumPatterns';
import { alignStrums, rhythmFeedback, toleranceSec } from '../practice/rhythm';
import { COUNT_IN_BEATS, type StrumSessionConfig, initialStrumSession, sessionExpected, stepStrumSession } from '../practice/strumSession';
import { actions, useProgress } from '../progress/store';

const BARS = 4;
const NEEDS = {};

export function StrumPanel({ patternId: fixedPattern, onDone }: { patternId?: string; onDone?: (hitRate: number) => void }) {
  const { settings } = useProgress();
  const [patternId, setPatternId] = useState(fixedPattern ?? 'downs');
  const pattern = getPattern(patternId) ?? STRUM_PATTERNS[0]!;
  const [bpm, setBpm] = useState(70);
  const [cfg, setCfg] = useState<StrumSessionConfig | null>(null);
  const metronome = useRef<Metronome | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  const [state, reset] = useLiveEngine(
    initialStrumSession,
    (s, f) => (cfgRef.current ? stepStrumSession(s, f, cfgRef.current) : s),
    NEEDS,
    (prev, next) => {
      if (!next.result || prev.result) return;
      metronome.current?.stop();
      const r = next.result;
      actions.recordStrumRun({ patternId: pattern.id, bpm, hitRate: r.hitRate, meanOffsetMs: r.meanOffsetMs, spreadMs: r.spreadMs, extras: r.extras.length });
      onDone?.(r.hitRate);
    },
  );
  usePracticeTimer(actions.addPracticeSeconds);
  useEffect(() => () => metronome.current?.stop(), []);

  const start = async () => {
    const ctx = await resumeAudio();
    const beat = 60 / bpm;
    const clickStart = ctx.currentTime + 0.25;
    const latencySec = settings.calibration ? settings.calibration.latencyMs / 1000 : estimatedLatencySec();
    const next = { pattern, bpm, bars: BARS, start: clickStart + COUNT_IN_BEATS * beat, latencySec };
    cfgRef.current = next; // before reset: an audio hop may arrive before React re-renders
    reset(initialStrumSession);
    setCfg(next);
    metronome.current ??= new Metronome(ctx);
    metronome.current.start({ bpm, beatsPerBar: 4, startAt: clickStart, audible: settings.metronomeSound });
  };
  const stop = () => {
    metronome.current?.stop();
    cfgRef.current = null;
    setCfg(null);
    reset(initialStrumSession);
  };

  const running = cfg !== null && !state.result;
  const beatClock = useMemo(() => (running && cfg ? { start: cfg.start, period: 60 / cfg.bpm } : null), [running, cfg]);
  const beat = useClockIndex(beatClock);
  const slotClock = useMemo(() => (running && cfg ? { start: cfg.start, bpm: cfg.bpm } : null), [running, cfg]);

  // Live marks: judge every expected strum whose window has fully passed.
  const marks = useMemo(() => {
    if (!cfg) return [];
    if (state.result) return state.result.strums;
    if (beat === null || beat < 0) return [];
    const tol = toleranceSec(slotSeconds(cfg.bpm));
    const now = cfg.start + (beat * 60) / cfg.bpm;
    return alignStrums(sessionExpected(cfg).filter((e) => e.time + tol < now), state.onsets, tol).strums;
  }, [cfg, state, beat]);

  const fb = state.result ? rhythmFeedback(state.result) : null;
  const bleed = state.result && state.countInOnsets >= 2;

  return (
    <div className="stack">
      {!fixedPattern && (
        <div className="chips" role="group" aria-label="Strumming pattern">
          {STRUM_PATTERNS.map((p) => (
            <button key={p.id} type="button" className="chip" aria-pressed={p.id === patternId} disabled={running} onClick={() => setPatternId(p.id)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      <div className="panel stack">
        <h3>{pattern.name}</h3>
        <p className="muted">{pattern.tip}</p>
        <StrummingVisualizer pattern={pattern} bars={cfg ? BARS : 1} clock={slotClock} results={marks} />
        <p className="small muted">D = down-strum (fingernail), U = up-strum (finger pad), · = keep moving but don’t touch the strings. No chord needed: strumming the open strings is fine.</p>
      </div>
      <MicGate>
        <div className="stack">
          <div className="panel stack">
            <label className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
              <span className="spread"><span>Tempo</span><b className="tabular">{bpm} BPM</b></span>
              <input type="range" min={40} max={140} step={5} value={bpm} disabled={running} onChange={(e) => setBpm(Number(e.target.value))} />
            </label>
            <div className="beat-dots" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="beat-dot" data-on={beat !== null && ((beat % 4) + 4) % 4 === i} />
              ))}
            </div>
            <p className="small muted" style={{ textAlign: 'center', minHeight: 20 }} aria-live="polite">
              {running ? (beat !== null && beat < 0 ? `Get ready… ${-beat}` : `Bar ${Math.min(BARS, Math.floor(Math.max(0, beat ?? 0) / 4) + 1)} of ${BARS}`) : ''}
            </p>
            {running ? (
              <button type="button" className="btn block" onClick={stop}>Stop</button>
            ) : (
              <button type="button" className="btn primary block" onClick={() => void start()}>
                {state.result ? 'Try again' : 'Start'}: 4 clicks to count you in
              </button>
            )}
          </div>
          {fb && (
            <PracticeFeedback
              tone={state.result!.missCount === 0 && Math.abs(state.result!.meanOffsetMs) < 30 ? 'good' : 'try'}
              headline={fb[0]!}
              hint={fb.slice(1).join(' ')}
            />
          )}
          {state.result && (
            <p className="small muted tabular">
              Measured: {state.result.hitCount}/{state.result.strums.length} strums on time · average {state.result.meanOffsetMs >= 0 ? '+' : ''}
              {state.result.meanOffsetMs.toFixed(0)} ms · spread ±{state.result.spreadMs.toFixed(0)} ms
            </p>
          )}
          {bleed && (
            <PracticeFeedback tone="neutral" headline="I heard sounds during the count-in" hint="If you weren’t playing yet, your speaker’s click is reaching the microphone. Use headphones, or turn off the click sound in Settings for a silent, visual beat." />
          )}
          <LevelMeter />
        </div>
      </MicGate>
    </div>
  );
}
