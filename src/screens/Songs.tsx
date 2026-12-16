import { Link, useParams } from 'react-router-dom';
import { SONGS, getSong } from '../content/songs';
import { ChordDiagram } from '../components/ChordDiagram';
import { FingerLegend } from '../components/FingerLegend';
import { ChevronIcon } from '../components/Icons';
import { chordsInSheet, parseSheetLine } from '../music/chordSheet';
import { getChord } from '../music/chords';
import { getPattern } from '../music/strumPatterns';
import { StrummingVisualizer } from '../components/StrummingVisualizer';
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
  const pattern = song.strumId ? getPattern(song.strumId) : undefined;
  // Learners start at ~70% of the record's tempo, rounded to the metronome's 5 BPM steps.
  const slowBpm = Math.round((song.bpm * 0.7) / 5) * 5;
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
        <h3 style={{ marginBottom: 8 }}>Chords in this song</h3>
        <div style={{ marginBottom: 12 }}>
          <FingerLegend chords={chords.flatMap((c) => getChord(c) ?? [])} />
        </div>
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
      </section>

      <section className="section panel stack">
        <h2>How to learn it</h2>
        <ol className="learn-steps">
          <li>
            <b>Learn the chords.</b> Tap any chord above to practise it. The mic tells you which notes ring.
          </li>
          <li>
            <b>Smooth the hardest change: {a} → {b}.</b> Switch back and forth until it doesn’t break your rhythm.
            <Link className="btn" style={{ marginTop: 8 }} to={`/practice/switch?from=${a}&to=${b}`}>Practise {a} → {b}</Link>
          </li>
          <li>
            <b>Strum.</b> Start with one down-strum per chord. When that feels easy, use the song’s pattern: {song.strum}.
            {pattern && (
              <div className="stack" style={{ '--gap': '8px', marginTop: 8 } as React.CSSProperties}>
                <StrummingVisualizer pattern={pattern} bars={1} />
                <Link className="btn" to={`/practice/strum?pattern=${pattern.id}`}>Practise the {pattern.name.toLowerCase()}</Link>
              </div>
            )}
          </li>
          <li>
            <b>Play it slowly.</b> Start around {slowBpm} BPM (the record is about {song.bpm}). Play one section without singing, then add the words.
            {song.capo > 0 && ` Want to play along with the record? Put a capo on fret ${song.capo}.`}
          </li>
        </ol>
      </section>

      <section className="section">
        <h2>{hasLyrics ? 'Chords and lyrics' : 'Chord chart'}</h2>
        {hasLyrics ? (
          <p className="small muted" style={{ marginTop: 4 }}>
            Switch to a chord on the word under it, then keep strumming that chord until the next chord name, even onto the next line.
            The underline shows how long each chord lasts. Words before a line’s first chord are still on the previous chord.
          </p>
        ) : (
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
                    {/* Underline = how long this chord lasts; alternating tints keep neighbouring chords apart. */}
                    <span className={seg.chord ? `sheet-span tint-${segs.slice(0, j).filter((x) => x.chord).length % 2}` : undefined}>{seg.text || ' '}</span>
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

    </div>
  );
}
