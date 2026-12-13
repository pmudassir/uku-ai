import { TUNINGS, type TuningId } from '../music/tuning';
import { IN_TUNE_CENTS, type TunerReading } from '../practice/tuner';
import './components.css';

interface Props {
  reading: TunerReading | null;
  tuning: TuningId;
  target: number | null;
  onTarget: (i: number | null) => void;
  tuned: readonly boolean[];
}

const RANGE = 50;
const MAX_DEG = 60;
const cx = 180;
const cy = 190;
const r = 150;

const point = (deg: number, radius: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)] as const;
};
const arc = (from: number, to: number, radius: number) => {
  const [x1, y1] = point(from, radius);
  const [x2, y2] = point(to, radius);
  return `M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`;
};

export function TunerMeter({ reading, tuning, target, onTarget, tuned }: Props) {
  const strings = TUNINGS[tuning].strings;
  const cents = reading ? Math.max(-RANGE, Math.min(RANGE, reading.cents)) : 0;
  const deg = (cents / RANGE) * MAX_DEG;
  const zone = (IN_TUNE_CENTS / RANGE) * MAX_DEG;
  const name = reading ? (reading.stringIndex !== null ? strings[reading.stringIndex]!.name : reading.note.replace(/\d+$/, '')) : '–';
  const sign = reading && reading.cents > 0 ? '+' : '';

  return (
    <div className="tuner" data-status={reading?.status ?? 'idle'}>
      <svg className="tuner-gauge" viewBox="0 0 360 200" aria-hidden="true">
        <path d={arc(-MAX_DEG, MAX_DEG, r)} stroke="var(--surface-2)" strokeWidth={18} fill="none" strokeLinecap="round" />
        <path d={arc(-zone, zone, r)} stroke="var(--good)" strokeWidth={18} fill="none" />
        {[-50, -25, 0, 25, 50].map((c) => {
          const [x1, y1] = point((c / RANGE) * MAX_DEG, r - 18);
          const [x2, y2] = point((c / RANGE) * MAX_DEG, r - 28);
          return <line key={c} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink-3)" strokeWidth={2} />;
        })}
        <text x={point(-MAX_DEG, r - 44)[0]} y={point(-MAX_DEG, r - 44)[1]} textAnchor="middle" fontSize={14} fill="var(--ink-2)">flat</text>
        <text x={point(MAX_DEG, r - 44)[0]} y={point(MAX_DEG, r - 44)[1]} textAnchor="middle" fontSize={14} fill="var(--ink-2)">sharp</text>
        <g className="tuner-needle" style={{ transform: `rotate(${deg}deg)`, opacity: reading ? 1 : 0.25 }}>
          <line x1={cx} y1={cy} x2={cx} y2={cy - r + 4} stroke="var(--ink)" strokeWidth={4} strokeLinecap="round" />
        </g>
        <circle cx={cx} cy={cy} r={8} fill="var(--ink)" />
      </svg>
      <div className="tuner-note" aria-hidden="true">{name}</div>
      <p className="tuner-readout tabular" aria-live="off">
        {reading ? `${reading.freq.toFixed(1)} Hz · ${sign}${reading.cents.toFixed(0)} cents` : 'Listening…'}
      </p>
      <div className="string-chips" role="group" aria-label="Choose a string to tune, or Auto">
        {strings.map((s, i) => (
          <button
            key={s.note}
            type="button"
            className={`string-chip${tuned[i] ? ' tuned' : ''}${reading?.stringIndex === i ? ' current' : ''}`}
            aria-pressed={target === i}
            onClick={() => onTarget(target === i ? null : i)}
          >
            <b>{s.name}</b>
            <span>{tuned[i] ? 'In tune ✓' : `${s.note} · ${s.freq.toFixed(0)} Hz`}</span>
          </button>
        ))}
      </div>
      <p className="small muted">{target === null ? 'Auto: I’ll detect which string you play. Tap a string to tune just that one.' : 'Tuning one string. Tap it again for Auto.'}</p>
    </div>
  );
}
