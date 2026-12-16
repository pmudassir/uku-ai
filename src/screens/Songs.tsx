import { Link, useParams } from 'react-router-dom';
import { SONGS, getSong } from '../content/songs';
import { ChordDiagram } from '../components/ChordDiagram';
import { ChevronIcon } from '../components/Icons';
import { chordsInSheet, parseSheetLine } from '../music/chordSheet';
import { getChord } from '../music/chords';
import { MyLyricsPanel } from '../panels/MyLyricsPanel';
import { useProgress } from '../progress/store';
import { PageHead, useTrackActivity } from './common';
import { NotFound } from './NotFound';

export function Songs() {
  return (
    <div>
      <PageHead title="Songs" sub="Real chord charts. Every song uses only chords from the Learn path." />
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

    </div>
  );
}

/** A bar line like "[G] [Em] [C] [D] ×2": chords plus, at most, a repeat mark. */
function isChordOnly(line: string): boolean {
  return line.includes('[') && !/[A-Za-z]/.test(line.replace(/\[[^\]]*\]/g, ''));
}

export function SongScreen() {
  const { songId = '' } = useParams();
  const song = getSong(songId);
  const { settings } = useProgress();
  useTrackActivity(song ? `Song: ${song.title}` : 'Song');
  if (!song) return <NotFound />;
  const chords = chordsInSheet(song.lines);
  const [a, b] = song.drill;
  const hasLyrics = song.lines.some((l) => !l.startsWith('# ') && !isChordOnly(l));

  return (
    <div>
      <PageHead title={song.title} sub={song.credit} back={{ to: '/songs', label: 'Songs' }} />
      <div className="chips" style={{ marginBottom: 16 }}>
        <span className="tag">{song.difficulty}</span>
        <span className="tag">{song.timeSignature} time</span>
        <span className="tag">~{song.bpm} BPM</span>
        <span className="tag">{song.capo ? `Capo ${song.capo} to match the record (optional)` : 'No capo'} · standard tuning</span>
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
        <h2>{hasLyrics ? 'Chords and lyrics' : 'Chord chart'}</h2>
        {!hasLyrics && (
          <p className="small muted" style={{ marginTop: 4 }}>
            Each chord is one bar unless the strum note says otherwise. Add your own lyrics below to sing along.
          </p>
        )}
        <div className="panel sheet" style={{ marginTop: 12 }}>
          {song.lines.map((line, i) => {
            if (line.startsWith('# ')) return <h3 className="sheet-section" key={i}>{line.slice(2)}</h3>;
            const segs = parseSheetLine(line);
            if (isChordOnly(line)) {
              const repeat = line.replace(/\[[^\]]*\]/g, '').trim();
              return (
                <div className="sheet-bars" key={i}>
                  {segs.filter((seg) => seg.chord).map((seg, j) => <span className="sheet-bar" key={j}>{seg.chord}</span>)}
                  {repeat && <span className="sheet-repeat">{repeat}</span>}
                </div>
              );
            }
            return (
              <div className="sheet-line" key={i}>
                {segs.map((seg, j) => (
                  <span className="sheet-seg" key={j}>
                    <span className="sheet-chord">{seg.chord ?? ''}</span>
                    <span>{seg.text || ' '}</span>
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {!hasLyrics && (
        <section className="section">
          <h2>Your lyrics</h2>
          <div className="panel" style={{ marginTop: 12 }}>
            <MyLyricsPanel key={song.id} songId={song.id} />
          </div>
        </section>
      )}

      <section className="section panel stack">
        <h3>Get the changes smooth first</h3>
        <p className="muted">The trickiest change here is {a} → {b}. A few minutes of switching practice makes the whole song easier.</p>
        <Link className="btn primary" to={`/practice/switch?from=${a}&to=${b}`}>Practise {a} → {b}</Link>
        <p className="small muted">Live play-along with the song is coming in the next phase.</p>
      </section>
    </div>
  );
}
