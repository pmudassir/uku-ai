import { useEffect, useRef } from 'react';
import { getAudioContext, heardTime } from '../audio/context';
import { type StrumPattern, slotSeconds } from '../music/strumPatterns';
import type { AlignedStrum } from '../practice/rhythm';
import './components.css';

interface Props {
  pattern: StrumPattern;
  bars: number;
  /** Live run: playhead follows the audio clock from `start` (AudioContext time of bar 1, beat 1). */
  clock?: { start: number; bpm: number } | null;
  /** Per-strum results (live or final). */
  results?: readonly AlignedStrum[];
}

const COUNTS = ['1', '&', '2', '&', '3', '&', '4', '&'];
const Down = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v16M6 14l6 6 6-6" /></svg>;
const Up = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20V4M6 10l6-6 6 6" /></svg>;
const Rest = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="3" /></svg>;

const EARLY_LATE_MS = 40;

export function StrummingVisualizer({ pattern, bars, clock, results = [] }: Props) {
  const root = useRef<HTMLDivElement>(null);

  // Playhead: written straight to the DOM each animation frame (no React re-render per frame).
  useEffect(() => {
    if (!clock) return;
    const ctx = getAudioContext();
    const slot = slotSeconds(clock.bpm);
    let raf = 0;
    let lastIdx = -2;
    const tick = () => {
      const idx = Math.floor((heardTime(ctx) - clock.start) / slot);
      if (idx !== lastIdx) {
        root.current?.querySelectorAll<HTMLElement>('[data-index]').forEach((el) => {
          el.dataset.active = String(Number(el.dataset.index) === idx);
        });
        lastIdx = idx;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      root.current?.querySelectorAll<HTMLElement>('[data-index]').forEach((el) => (el.dataset.active = 'false'));
    };
  }, [clock]);

  const byIndex = new Map(results.map((r) => [r.index, r]));
  return (
    <div className="strum-bars" ref={root} aria-label={`${pattern.name}: ${pattern.slots.join(' ')}`} role="img">
      {Array.from({ length: bars }, (_, bar) => (
        <div className="strum-row" key={bar}>
          {pattern.slots.map((stroke, i) => {
            const index = bar * 8 + i;
            const r = byIndex.get(index);
            let cls = '';
            let mark = '';
            if (r) {
              if (r.offsetMs === null) { cls = 'miss'; mark = 'missed'; }
              else if (r.offsetMs < -EARLY_LATE_MS) { cls = 'early'; mark = 'early'; }
              else if (r.offsetMs > EARLY_LATE_MS) { cls = 'late'; mark = 'late'; }
              else cls = 'hit';
            }
            return (
              <div key={i} data-index={index} className={`strum-cell ${stroke === '-' ? 'rest' : ''} ${i % 2 === 0 ? 'on-beat' : ''} ${cls}`}>
                <span className="count">{COUNTS[i]}</span>
                {stroke === 'D' ? <Down /> : stroke === 'U' ? <Up /> : <Rest />}
                {mark && <span className="mark">{mark}</span>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
