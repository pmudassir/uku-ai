import { Link } from 'react-router-dom';
import { ALL_LESSONS } from '../content/lessons';
import { CHORDS } from '../music/chords';
import { getPattern } from '../music/strumPatterns';
import { chordStats, lastDays, streakDays, totalSeconds, transitionStats } from '../progress/stats';
import { useProgress } from '../progress/store';
import { PageHead, formatMinutes } from './common';

export function Progress() {
  const d = useProgress();
  const total = totalSeconds(d.practiceSecondsByDay);
  const streak = streakDays(d.practiceSecondsByDay);
  const days = lastDays(d.practiceSecondsByDay, 14);
  const lessons = ALL_LESSONS.filter((l) => d.lessonsDone[l.id]).length;
  const chords = CHORDS.map((c) => ({ c, s: chordStats(d, c.id) })).filter((x) => x.s.heard > 0);
  const pairs = transitionStats(d);
  const runs = d.strumRuns.slice(-5).reverse();
  const empty = total === 0 && d.chordAttempts.length === 0 && d.strumRuns.length === 0;

  return (
    <div>
      <PageHead title="Progress" sub="Everything here is counted from your actual playing, on this device." />

      {empty && (
        <div className="panel stack" style={{ marginBottom: 24 }}>
          <h2>Nothing measured yet</h2>
          <p className="muted">Play something with the mic on and your progress will show up here.</p>
          <Link className="btn primary" to="/practice/tuner">Start with the tuner</Link>
        </div>
      )}

      <div className="grid-2" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="panel tight"><p className="small muted">Practice time</p><p className="big-number tabular" style={{ fontSize: 30 }}>{formatMinutes(total)}</p></div>
        <div className="panel tight"><p className="small muted">Streak</p><p className="big-number tabular" style={{ fontSize: 30 }}>{streak} {streak === 1 ? 'day' : 'days'}</p></div>
        <div className="panel tight"><p className="small muted">Lessons</p><p className="big-number tabular" style={{ fontSize: 30 }}>{lessons}/{ALL_LESSONS.length}</p></div>
      </div>
      <div className="row section" style={{ '--gap': '6px', marginTop: 16 } as React.CSSProperties} aria-label="Practice in the last 14 days">
        {days.map((day) => (
          <span
            key={day.key}
            title={`${day.key}: ${formatMinutes(day.seconds)}`}
            style={{ flex: 1, height: 10, borderRadius: 5, background: day.seconds > 0 ? 'var(--accent)' : 'var(--surface-2)', opacity: day.seconds > 0 ? Math.min(1, 0.4 + day.seconds / 900) : 1 }}
          />
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 6 }}>Last 14 days. Darker means more practice.</p>

      <section className="section">
        <h2>Chords</h2>
        {chords.length === 0 ? (
          <p className="muted">No chords played yet.</p>
        ) : (
          <ul className="list">
            {chords.map(({ c, s }) => (
              <li key={c.id} className="list-row">
                <b style={{ width: 44, fontFamily: 'var(--font-display)', fontSize: 20 }}>{c.id}</b>
                <span style={{ flex: 1 }} className="tabular">
                  {s.clean}/{s.heard} clean strums
                  <span className="small muted"> · last {Math.min(20, s.heard)}: {Math.round(s.recentRate * 100)}%</span>
                </span>
                <span className={`tag ${s.status === 'mastered' ? 'good' : s.status === 'needs-work' ? 'try' : ''}`}>
                  {s.status === 'mastered' ? 'Mastered' : s.status === 'needs-work' ? 'Needs practice' : 'Learning'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Chord changes</h2>
        {pairs.length === 0 ? (
          <p className="muted">Try <Link to="/practice/switch">chord switching</Link> to measure your changes.</p>
        ) : (
          <ul className="list">
            {pairs.map((p) => (
              <li key={p.pair} className="list-row tabular">
                <b style={{ flex: 1 }}>{p.pair}</b>
                <span>typical {p.medianSec.toFixed(1)} s</span>
                <span className="small muted">best {p.bestSec.toFixed(1)} s · {p.count}×</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Strumming</h2>
        {runs.length === 0 ? (
          <p className="muted">Try a <Link to="/practice/strum">strumming exercise</Link> to measure your timing.</p>
        ) : (
          <ul className="list">
            {runs.map((r) => (
              <li key={r.at} className="list-row tabular">
                <span style={{ flex: 1 }}><b>{getPattern(r.patternId)?.name ?? r.patternId}</b> <span className="small muted">at {r.bpm} BPM</span></span>
                <span>{Math.round(r.hitRate * 100)}% on time</span>
                <span className="small muted">±{r.spreadMs.toFixed(0)} ms</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="small muted section">
        <b>Measured</b>: clean strums, change times and timing come straight from what the mic heard. <b>Estimated</b>: “Mastered” means at least 10 strums with
        80%+ clean over your last 20; “Needs practice” means under 50%. Practice time counts only while the app is listening.
      </p>
    </div>
  );
}
