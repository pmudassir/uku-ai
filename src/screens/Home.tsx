import { Link } from 'react-router-dom';
import { ALL_LESSONS, MODULES, nextLesson } from '../content/lessons';
import { ChevronIcon, ChordIcon, SettingsIcon, TunerIcon } from '../components/Icons';
import { chordStats, streakDays } from '../progress/stats';
import { dayKey, useProgress } from '../progress/store';
import { StatusDot } from './common';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const JOURNEY = [
  { label: 'Standard tuning', lesson: 'tune', chord: null },
  { label: 'C major', lesson: 'chord-c', chord: 'C' },
  { label: 'A minor', lesson: 'chord-am', chord: 'Am' },
  { label: 'F major', lesson: 'chord-f', chord: 'F' },
  { label: 'G major', lesson: 'chord-g', chord: 'G' },
  { label: 'G ↔ Em changes', lesson: 'switch-g-em', chord: 'Em' },
] as const;

export function Home() {
  const d = useProgress();
  const next = nextLesson(d.lessonsDone);
  const doneCount = ALL_LESSONS.filter((l) => d.lessonsDone[l.id]).length;
  const currentModule = next?.module ?? MODULES.at(-1)!;
  const todayMin = Math.floor((d.practiceSecondsByDay[dayKey()] ?? 0) / 60);
  const goal = d.settings.dailyGoalMin;
  const streak = streakDays(d.practiceSecondsByDay);
  const recentChords = [...new Set(d.chordAttempts.filter((a) => a.verdict === 'correct').map((a) => a.chord).reverse())].slice(0, 4);
  const isNew = doneCount === 0 && d.chordAttempts.length === 0;

  return (
    <div>
      <header className="spread" style={{ alignItems: 'flex-start', marginBottom: 20 }}>
        <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          <p className="muted">{greeting()}</p>
          <h1>{isNew ? 'Hey! Ready to play your first notes?' : 'Hey! Ready to play something today?'}</h1>
        </div>
        <Link to="/settings" className="btn quiet" aria-label="Settings"><SettingsIcon /></Link>
      </header>

      <section className="panel stack">
        <div className="spread">
          <span className="tag accent">Module {currentModule.number} of {MODULES.length} · {currentModule.title}</span>
          {streak > 0 && <span className="tag">{streak}-day streak</span>}
        </div>
        {next ? (
          <>
            <div>
              <h2>{next.title}</h2>
              <p className="muted">{next.module.summary} · about {next.minutes} min</p>
            </div>
            <Link className="btn primary block" to={`/learn/${next.id}`}>{isNew ? 'Start learning' : 'Continue learning'}</Link>
          </>
        ) : (
          <>
            <h2>You’ve finished every lesson</h2>
            <Link className="btn primary block" to="/songs">Play a song</Link>
          </>
        )}
      </section>

      <section className="section">
        <div className="spread" style={{ marginBottom: 8 }}>
          <h3>Today’s practice</h3>
          <span className="muted tabular">{Math.min(todayMin, goal)} / {goal} min</span>
        </div>
        <div className="meter-bar" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(todayMin, goal)} aria-label="Today’s practice goal">
          <span style={{ width: `${Math.min(100, (todayMin / goal) * 100)}%` }} />
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>Counts time while the app is listening to you play.</p>
      </section>

      <section className="section">
        <h2>Your learning journey</h2>
        <ul className="list">
          {JOURNEY.map((j) => {
            const stats = j.chord ? chordStats(d, j.chord) : null;
            const state = d.lessonsDone[j.lesson] ? 'done' : stats && stats.heard > 0 ? 'progress' : 'todo';
            return (
              <li key={j.lesson}>
                <Link className="list-link" to={`/learn/${j.lesson}`}>
                  <StatusDot state={state} />
                  <span className="grow">{j.label}</span>
                  <span className="small muted">{state === 'done' ? 'Completed' : state === 'progress' ? 'In progress' : 'Not started'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section grid-2">
        <Link to="/practice/tuner" className="panel list-link" style={{ padding: 18 }}>
          <TunerIcon width={28} height={28} />
          <span className="grow"><b>Tuner</b><br /><span className="small muted">Tune before you play</span></span>
          <ChevronIcon width={20} />
        </Link>
        <Link to="/practice/chords" className="panel list-link" style={{ padding: 18 }}>
          <ChordIcon width={28} height={28} />
          <span className="grow"><b>Chord practice</b><br /><span className="small muted">{recentChords.length ? `Recently: ${recentChords.join(', ')}` : 'Play a chord, I’ll listen'}</span></span>
          <ChevronIcon width={20} />
        </Link>
      </section>

      {d.lastActivity && (
        <p className="small muted section">
          Last practised: <Link to={d.lastActivity.path}>{d.lastActivity.label}</Link>
        </p>
      )}
    </div>
  );
}
