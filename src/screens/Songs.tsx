import { Link, useParams } from 'react-router-dom';
import { PHASE2_SONGS, SONGS, getSong } from '../content/songs';
import { ChordDiagram } from '../components/ChordDiagram';
import { ChevronIcon } from '../components/Icons';
import { chordsInSheet, parseSheetLine } from '../music/chordSheet';
import { getChord } from '../music/chords';
import { useProgress } from '../progress/store';
import { PageHead, useTrackActivity } from './common';
import { NotFound } from './NotFound';

export function Songs() {
  return (
    <div>
      <PageHead title="Songs" sub="Simple songs with real chord charts. Each uses chords from the Learn path." />
      <ul className="list">
        {SONGS.map((s) => (
          <li key={s.id}>
            <Link className="list-link" to={`/songs/${s.id}`}>
              <span className="grow">
                <b>{s.title}</b>
                <br />
                <span className="small muted">{s.credit} · {chordsInSheet(s.lines).join(' ')}</span>
              </span>
              <span className="tag">{s.difficulty}</span>
              <ChevronIcon width={18} />
            </Link>
          </li>
        ))}
      </ul>

      <section className="section">
        <h2>Coming next</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          These popular songs need licensed chord charts, or one you enter yourself. They arrive with song mode in the next phase. We don’t copy lyrics or chords from other websites.
        </p>
        <ul className="list">
          {PHASE2_SONGS.map((s) => (
            <li key={s.title} className="list-row">
              <span style={{ flex: 1 }}>{s.title} <span className="muted">· {s.artist}</span></span>
              <span className="tag">Phase 2</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function SongScreen() {
  const { songId = '' } = useParams();
  const song = getSong(songId);
  const { settings } = useProgress();
  useTrackActivity(song ? `Song: ${song.title}` : 'Song');
  if (!song) return <NotFound />;
  const chords = chordsInSheet(song.lines);
  const [a, b] = song.drill;

  return (
    <div>
      <PageHead title={song.title} sub={song.credit} back={{ to: '/songs', label: 'Songs' }} />
      <div className="chips" style={{ marginBottom: 16 }}>
        <span className="tag">{song.difficulty}</span>
        <span className="tag">{song.timeSignature} time</span>
        <span className="tag">~{song.bpm} BPM</span>
        <span className="tag">No capo · standard tuning</span>
      </div>

      <section className="panel">
        <h3 style={{ marginBottom: 12 }}>Chords in this song</h3>
        <div className="row" style={{ '--gap': '20px', alignItems: 'flex-start' } as React.CSSProperties}>
          {chords.map((c) => {
            const shape = getChord(c);
            if (!shape) return <b key={c}>{c}</b>;
            return (
              <Link key={c} to={`/practice/chords/${c}`} style={{ textDecoration: 'none', display: 'grid', justifyItems: 'center', gap: 4 }}>
                <b>{c}</b>
                <ChordDiagram chord={shape} tuning={settings.tuning} leftHanded={settings.leftHanded} size="sm" />
              </Link>
            );
          })}
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>Strum: {song.strum}.</p>
      </section>

      <section className="section">
        <h2>Chords and lyrics</h2>
        <div className="panel sheet" style={{ marginTop: 12 }}>
          {song.lines.map((line, i) => (
            <div className="sheet-line" key={i}>
              {parseSheetLine(line).map((seg, j) => (
                <span className="sheet-seg" key={j}>
                  <span className="sheet-chord">{seg.chord ?? ''}</span>
                  <span>{seg.text || ' '}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="section panel stack">
        <h3>Get the changes smooth first</h3>
        <p className="muted">The trickiest change here is {a} → {b}. A few minutes of switching practice makes the whole song easier.</p>
        <Link className="btn primary" to={`/practice/switch?from=${a}&to=${b}`}>Practise {a} → {b}</Link>
        <p className="small muted">Live play-along with the song is coming in the next phase.</p>
      </section>
    </div>
  );
}
