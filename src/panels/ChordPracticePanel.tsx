import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveEngine, usePracticeTimer } from '../audio/hooks';
import { playStrum } from '../audio/playback';
import { FingerLegend } from '../components/FingerLegend';
import { ChordDiagram, type DiagramView } from '../components/ChordDiagram';
import { SpeakerIcon } from '../components/Icons';
import { LevelMeter } from '../components/LevelMeter';
import { MicGate } from '../components/MicGate';
import { PracticeFeedback } from '../components/PracticeFeedback';
import type { StringReading } from '../music/chordRecognizer';
import { type ChordId, getChord, soundingNotes } from '../music/chords';
import { type ChordListenerState, type StrumOutcome, initialChordListener, stepChordListener } from '../practice/chordListener';
import { chordFeedback } from '../practice/feedback';
import { actions, useProgress } from '../progress/store';

interface Session {
  listener: ChordListenerState;
  last: StrumOutcome | null;
  strums: number;
  clean: number;
}
const initial: Session = { listener: initialChordListener, last: null, strums: 0, clean: 0 };
const NEEDS = { spectrum: true };

export function DiagramWithToggle({ chordId, highlight = [] }: { chordId: ChordId; highlight?: readonly number[] }) {
  const { settings } = useProgress();
  const [view, setView] = useState<DiagramView>('chart');
  const chord = getChord(chordId)!;
  return (
    <div className="diagram-wrap">
      <ChordDiagram chord={chord} tuning={settings.tuning} view={view} leftHanded={settings.leftHanded} size="lg" highlight={highlight} />
      <FingerLegend chords={[chord]} />
      <div className="row" style={{ justifyContent: 'center' }}>
        <div className="chips" role="group" aria-label="Diagram view">
          <button type="button" className="chip" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>Chord chart</button>
          <button type="button" className="chip" aria-pressed={view === 'held'} onClick={() => setView('held')}>As you hold it</button>
        </div>
        <button type="button" className="btn quiet" onClick={() => void playStrum(soundingNotes(chord, settings.tuning))}>
          <SpeakerIcon /> Hear it
        </button>
      </div>
    </div>
  );
}

export function ChordPracticePanel({ chordId, onClean }: { chordId: ChordId; onClean?: () => void }) {
  const { settings } = useProgress();
  const chord = getChord(chordId)!;
  const [state] = useLiveEngine<Session>(
    initial,
    (s, f) => {
      const listener = stepChordListener(s.listener, f, chordId, settings.tuning);
      if (listener === s.listener) return s;
      const o = listener.outcome;
      if (!o) return { ...s, listener };
      const clean = o.kind === 'heard' && o.rec.verdict === 'correct';
      return { listener, last: o, strums: s.strums + 1, clean: s.clean + (clean ? 1 : 0) };
    },
    NEEDS,
    (prev, next) => {
      if (next.last === prev.last || !next.last) return;
      actions.recordChordAttempt(chordId, next.last.kind === 'quiet' ? 'quiet' : next.last.rec.verdict);
      if (next.clean > prev.clean) onClean?.();
    },
  );
  usePracticeTimer(actions.addPracticeSeconds);
  const fb = chordFeedback(state.last, settings.tuning);
  const heardAs = state.last?.kind === 'heard' && state.last.rec.verdict !== 'uncertain' ? state.last.rec.best.name : '–';

  return (
    <div className="stack">
      <div className="panel">
        <DiagramWithToggle chordId={chordId} highlight={fb.strings} />
        <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>{chord.tip}</p>
      </div>
      <MicGate>
        <div className="stack">
          <div className="live-chord">
            <div className="cell"><div className="label">Play</div><div className="value">{chord.id}</div></div>
            <div className="cell"><div className="label">I heard</div><div className="value">{heardAs}</div></div>
          </div>
          <PracticeFeedback tone={fb.tone} headline={fb.headline} hint={fb.hint} />
          {fb.tuneFirst && <Link className="btn" to="/practice/tuner">Open the tuner</Link>}
          {state.last?.kind === 'heard' && state.last.rec.strings.length > 0 && <StringReport strings={state.last.rec.strings} />}
          {state.strums > 0 && (
            <p className="small muted tabular">This session: {state.clean} clean out of {state.strums} strum{state.strums === 1 ? '' : 's'}</p>
          )}
          {state.strums - state.clean >= 4 && (
            <p className="small muted">
              Sure you’re playing it right? <Link to={`/settings?record=chord-${chordId}#record`}>Record a 12-second clip</Link> so it can be checked.
            </p>
          )}
          <LevelMeter />
        </div>
      </MicGate>
    </div>
  );
}

const LABEL: Record<StringReading['state'], (s: StringReading) => string> = {
  ok: () => 'In tune ✓',
  flat: (s) => `${Math.abs(s.cents!)}¢ flat${s.sharedWith.length ? '?' : ''}`,
  sharp: (s) => `${s.cents}¢ sharp${s.sharedWith.length ? '?' : ''}`,
  silent: () => 'Not ringing',
  unclear: () => 'Unclear',
};

/** What each string actually sounded like on the last strum. */
function StringReport({ strings }: { strings: readonly StringReading[] }) {
  return (
    <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
      <span className="small muted">What each string sounded like</span>
      <div className="string-chips" style={{ maxWidth: 'none' }}>
        {strings.map((s) => (
          <div key={s.string} className={`string-chip ${s.state === 'ok' ? 'tuned' : s.state === 'silent' ? '' : 'off'}`} aria-label={`${s.name} string, ${s.note}: ${LABEL[s.state](s)}`}>
            <b>{s.name}</b>
            <span>{s.note} · {LABEL[s.state](s)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
