import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MODULES, getLesson, type LessonStep } from '../content/lessons';
import { ChevronIcon } from '../components/Icons';
import { getChord } from '../music/chords';
import { getPattern } from '../music/strumPatterns';
import { ChordPracticePanel } from '../panels/ChordPracticePanel';
import { StrumPanel } from '../panels/StrumPanel';
import { SwitchPanel } from '../panels/SwitchPanel';
import { TunerPanel } from '../panels/TunerPanel';
import { actions, useProgress } from '../progress/store';
import { PageHead, StatusDot, useTrackActivity } from './common';
import { NotFound } from './NotFound';

export function Learn() {
  const d = useProgress();
  return (
    <div>
      <PageHead title="Learn" sub="Six short modules from “what is a ukulele?” to your first song. Go in order, or jump anywhere: nothing is locked." />
      <div className="stack" style={{ '--gap': '28px' } as React.CSSProperties}>
        {MODULES.map((m) => {
          const done = m.lessons.filter((l) => d.lessonsDone[l.id]).length;
          return (
            <section key={m.id}>
              <div className="spread" style={{ marginBottom: 10 }}>
                <div>
                  <p className="small muted">Module {m.number}</p>
                  <h2>{m.title}</h2>
                </div>
                <span className={`tag ${done === m.lessons.length ? 'good' : ''}`}>{done}/{m.lessons.length}</span>
              </div>
              <ul className="list">
                {m.lessons.map((l) => (
                  <li key={l.id}>
                    <Link className="list-link" to={`/learn/${l.id}`}>
                      <StatusDot state={d.lessonsDone[l.id] ? 'done' : 'todo'} />
                      <span className="grow">{l.title}</span>
                      <span className="small muted">{l.minutes} min</span>
                      <ChevronIcon width={18} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Whether a live step's goal has been met; read-only steps are always satisfied. */
const isLive = (s: LessonStep) => s.kind === 'tune' || s.kind === 'chord' || s.kind === 'switch' || s.kind === 'strum';

export function LessonScreen() {
  const { lessonId = '' } = useParams();
  // Keyed so step state starts fresh whenever the lesson changes (links, back button).
  return <LessonView key={lessonId} lessonId={lessonId} />;
}

function LessonView({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId);
  const d = useProgress();
  const [stepIdx, setStepIdx] = useState(0);
  const [met, setMet] = useState<Record<number, boolean>>({});
  useTrackActivity(lesson ? `Lesson: ${lesson.title}` : 'Lesson');
  if (!lesson) return <NotFound />;

  const step = lesson.steps[stepIdx]!;
  const last = stepIdx === lesson.steps.length - 1;
  const done = Boolean(d.lessonsDone[lesson.id]);
  const markMet = () => setMet((m) => ({ ...m, [stepIdx]: true }));
  const satisfied = !isLive(step) || met[stepIdx];
  const finish = () => actions.completeLesson(lesson.id);
  const idx = MODULES.flatMap((m) => m.lessons).findIndex((l) => l.id === lesson.id);
  const following = MODULES.flatMap((m) => m.lessons)[idx + 1];

  return (
    <div>
      <PageHead title={lesson.title} sub={`Module ${lesson.module.number} · ${lesson.module.title}`} back={{ to: '/learn', label: 'All lessons' }} />
      <div className="row" style={{ marginBottom: 16 }} aria-label={`Step ${stepIdx + 1} of ${lesson.steps.length}`}>
        {lesson.steps.map((_, i) => (
          <span key={i} style={{ height: 6, flex: 1, borderRadius: 3, background: i <= stepIdx ? 'var(--accent)' : 'var(--surface-2)' }} />
        ))}
      </div>

      <StepView step={step} onMet={markMet} />

      <div className="stack section">
        {isLive(step) && !satisfied && (
          <p className="small muted">
            {step.kind === 'tune' ? 'Tune all four strings to continue.' : step.kind === 'switch' ? `Complete ${step.goal} changes to continue.` : step.kind === 'strum' ? 'Finish one run to continue.' : 'Play one clean chord to continue.'}
            {' '}Is the mic having trouble with your setup?{' '}
            <button type="button" className="btn quiet small" style={{ minHeight: 32, padding: '0 6px', textDecoration: 'underline' }} onClick={markMet}>
              Continue without the check
            </button>
          </p>
        )}
        <div className="row">
          {stepIdx > 0 && <button type="button" className="btn" onClick={() => setStepIdx(stepIdx - 1)}>Back</button>}
          {!last && <button type="button" className="btn primary" disabled={!satisfied} onClick={() => setStepIdx(stepIdx + 1)}>Next</button>}
          {last && !done && <button type="button" className="btn primary" disabled={!satisfied} onClick={finish}>Finish lesson</button>}
        </div>
        {last && done && (
          <div className="panel stack">
            <h2>Lesson complete</h2>
            <p className="muted">Nice work. Come back to any lesson whenever you like.</p>
            {following ? (
              <Link className="btn primary" to={`/learn/${following.id}`}>Next: {following.title}</Link>
            ) : (
              <Link className="btn primary" to="/songs">Play a song</Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function StepView({ step, onMet }: { step: LessonStep; onMet: () => void }) {
  switch (step.kind) {
    case 'read':
      return (
        <article className="panel stack">
          <h2>{step.title}</h2>
          {step.paragraphs.map((p) => <p key={p}>{p}</p>)}
          {step.bullets && <ul style={{ margin: 0, paddingLeft: 20 }} className="stack">{step.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
        </article>
      );
    case 'tune':
      return <TunerPanel onAllTuned={onMet} />;
    case 'chord':
      return (
        <div className="stack">
          <h2>Let’s learn {getChord(step.chord)!.name}</h2>
          <ChordPracticePanel chordId={step.chord} onClean={onMet} />
        </div>
      );
    case 'switch':
      return (
        <div className="stack">
          <h2>{step.pair[0]} → {step.pair[1]}</h2>
          <SwitchPanel pair={step.pair} onProgress={(n) => n >= step.goal && onMet()} />
        </div>
      );
    case 'strum':
      return (
        <div className="stack">
          <h2>{getPattern(step.pattern)?.name}</h2>
          <StrumPanel patternId={step.pattern} onDone={onMet} />
        </div>
      );
    case 'link':
      return (
        <div className="panel stack">
          <h2>{step.title}</h2>
          <p className="muted">{step.body}</p>
          <Link className="btn primary" to={step.to}>{step.label}</Link>
        </div>
      );
  }
}
