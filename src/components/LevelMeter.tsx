import { useRef } from 'react';
import { useFrames } from '../audio/hooks';

const MIN_DB = -75;
const MAX_DB = -10;
const pct = (db: number) => `${Math.max(0, Math.min(100, ((db - MIN_DB) / (MAX_DB - MIN_DB)) * 100))}%`;

/** Mic input level with the noise-gate marker. Updates the DOM directly: no React renders per frame. */
export function LevelMeter() {
  const fill = useRef<HTMLDivElement>(null);
  const gate = useRef<HTMLDivElement>(null);
  useFrames((f) => {
    if (!fill.current || !gate.current) return;
    fill.current.style.width = pct(f.levelDb);
    fill.current.classList.toggle('hot', f.levelDb > f.gateDb);
    gate.current.style.left = pct(f.gateDb);
  });
  return (
    <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
      <div className="level" aria-hidden="true">
        <div className="level-fill" ref={fill} />
        <div className="level-gate" ref={gate} />
      </div>
      <span className="small muted">Mic level. The bar turns green when I can hear you over the room.</span>
    </div>
  );
}
