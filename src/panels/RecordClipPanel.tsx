import { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../audio/engine';
import { useFrames } from '../audio/hooks';
import { LevelMeter } from '../components/LevelMeter';
import { MicGate } from '../components/MicGate';
import { writeWav } from '../dsp/wav';
import { CHORDS } from '../music/chords';
import { TUNINGS } from '../music/tuning';
import { useProgress } from '../progress/store';

const SECONDS = 12;

/**
 * Save what the mic hears as a WAV file on this device, named for `pnpm eval:audio`.
 * Nothing is uploaded: the file goes to your Downloads folder.
 */
export function RecordClipPanel({ initialLabel }: { initialLabel?: string }) {
  const { settings } = useProgress();
  const labels = [
    ...CHORDS.map((c) => ({ value: `chord-${c.id}`, text: `Chord: ${c.id} (strum every ~2 s)` })),
    ...TUNINGS[settings.tuning].strings.map((s) => ({ value: `string-${s.note}`, text: `Open ${s.name} string (pluck every ~2 s)` })),
    { value: 'noise', text: 'Room noise (don’t play)' },
  ];
  const [label, setLabel] = useState(labels.some((l) => l.value === initialLabel) ? initialLabel! : 'chord-Am');
  const [elapsed, setElapsed] = useState<number | null>(null);
  const chunks = useRef<Float32Array[]>([]);
  const rate = useRef(48_000);
  const untap = useRef<(() => void) | null>(null);
  useFrames(() => undefined); // keep the mic open while this panel is shown
  useEffect(() => () => untap.current?.(), []);

  const finish = () => {
    untap.current?.();
    untap.current = null;
    const total = chunks.current.reduce((n, c) => n + c.length, 0);
    const all = new Float32Array(total);
    let o = 0;
    for (const c of chunks.current) {
      all.set(c, o);
      o += c.length;
    }
    const bytes = writeWav(all, rate.current);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/wav' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${label}__${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setElapsed(null);
  };

  const start = () => {
    chunks.current = [];
    setElapsed(0);
    untap.current = audioEngine.tap((samples, sr) => {
      rate.current = sr;
      chunks.current.push(samples.slice());
      const secs = chunks.current.length * samples.length / sr;
      setElapsed(Math.floor(secs));
      if (secs >= SECONDS) finish();
    });
  };

  return (
    <MicGate>
      <div className="panel stack">
        <label className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          <b>What will you play?</b>
          <select value={label} disabled={elapsed !== null} onChange={(e) => setLabel(e.target.value)}>
            {labels.map((l) => <option key={l.value} value={l.value}>{l.text}</option>)}
          </select>
        </label>
        {elapsed === null ? (
          <button type="button" className="btn primary" onClick={start}>Record {SECONDS} seconds</button>
        ) : (
          <p aria-live="polite"><b>Recording… {elapsed}s / {SECONDS}s</b> Keep playing.</p>
        )}
        <p className="small muted">The clip is saved to your Downloads folder and never uploaded. Put it in the project’s <code>audio-fixtures/</code> folder and run <code>pnpm eval:audio</code>.</p>
        <LevelMeter />
      </div>
    </MicGate>
  );
}
