import { useState } from 'react';

const MAX_CHARS = 20_000;
const keyFor = (songId: string) => `ukucoach.lyrics.${songId}`;

// Storage can throw (private mode, blocked site data); lyrics are a convenience, so fail soft.
function load(songId: string): string {
  try {
    return localStorage.getItem(keyFor(songId)) ?? '';
  } catch {
    return '';
  }
}

function save(songId: string, text: string): boolean {
  try {
    if (text) localStorage.setItem(keyFor(songId), text);
    else localStorage.removeItem(keyFor(songId));
    return true;
  } catch {
    return false;
  }
}

/** Lyrics the learner pastes for a copyrighted song. Kept on this device only, never shipped with the app. */
export function MyLyricsPanel({ songId }: { songId: string }) {
  const [saved, setSaved] = useState(() => load(songId));
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');

  const commit = (text: string) => {
    const clean = text.replace(/\s+$/, '').slice(0, MAX_CHARS);
    if (!save(songId, clean)) return setError('Couldn’t save on this device. Your browser may be blocking storage.');
    setError('');
    setSaved(clean);
    setDraft(null);
  };

  if (draft !== null) {
    return (
      <div className="stack">
        <textarea
          className="lyrics-input"
          aria-label="Your lyrics"
          value={draft}
          maxLength={MAX_CHARS}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={'Paste the lyrics here. A chords-over-lyrics sheet works too:\n\nG          Em\nFirst line of the song'}
          rows={12}
        />
        {error && <p className="small" role="alert">{error}</p>}
        <div className="row">
          <button className="btn primary" onClick={() => commit(draft)}>Save lyrics</button>
          <button className="btn quiet" onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
        </div>
      </div>
    );
  }

  if (!saved) {
    return (
      <div className="stack">
        <p className="muted">Paste the lyrics (or a chords-over-lyrics sheet) to sing along here. They’re saved on this device only.</p>
        <button className="btn" onClick={() => setDraft('')}>Add lyrics</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <pre className="lyrics-view">{saved}</pre>
      {error && <p className="small" role="alert">{error}</p>}
      <div className="row">
        <button className="btn" onClick={() => setDraft(saved)}>Edit</button>
        <button className="btn quiet" onClick={() => commit('')}>Remove</button>
      </div>
    </div>
  );
}
