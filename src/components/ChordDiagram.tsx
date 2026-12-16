import type { ChordShape } from '../music/chords';
import { TUNINGS, type TuningId } from '../music/tuning';
import { FINGER_NAMES } from './FingerLegend';

export type DiagramView = 'chart' | 'held';

interface Props {
  chord: ChordShape;
  tuning: TuningId;
  view?: DiagramView;
  leftHanded?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** String indices to emphasise (e.g. notes we didn't hear). */
  highlight?: readonly number[];
}

const WIDTHS = { sm: 96, md: 180, lg: 240 } as const;
const FRETS = 4;

/**
 * Chord diagram in two views:
 *  - chart: the standard chord-book picture (strings vertical, nut on top).
 *  - held:  what you see looking down at the neck while holding it (nut on the left, G string on top).
 */
export function ChordDiagram({ chord, tuning, view = 'chart', leftHanded = false, size = 'md', highlight = [] }: Props) {
  const strings = TUNINGS[tuning].strings;
  const showText = size !== 'sm';
  const label = `${chord.name} chord diagram: ${strings
    .map((s, i) => {
      const f = chord.frets[i]!;
      return f < 0 ? `${s.name} string not played` : f === 0 ? `${s.name} string open` : `${s.name} string fret ${f}, ${FINGER_NAMES[chord.fingers[i]!]?.toLowerCase() ?? ''} finger (${chord.fingers[i]})`;
    })
    .join('; ')}`;

  // Draw everything in "chart" coordinates (x = string, y = fret), then transform for the other views.
  const pad = { top: 26, left: 18, right: 18, bottom: showText ? 24 : 10 };
  const gap = 32;
  const fretH = 38;
  const w = pad.left + pad.right + gap * 3;
  const h = pad.top + pad.bottom + fretH * FRETS;
  const held = view === 'held';
  // Chart view mirrors for left-handers; held view always keeps G on top (closest to your face).
  const order = leftHanded && !held ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const sx = (i: number) => pad.left + order.indexOf(i) * gap;
  const fy = (f: number) => pad.top + f * fretH;

  // Held view = transpose (x,y)→(y,x): nut on the left. Left-handed: (x,y)→(h−y,x), nut on the right.
  const transform = held ? (leftHanded ? `matrix(0 1 -1 0 ${h} 0)` : 'matrix(0 1 1 0 0 0)') : undefined;
  const vbW = held ? h : w;
  const vbH = held ? w : h;
  // Text must stay upright: compute its final position instead of letting it rotate.
  const place = (x: number, y: number): [number, number] => {
    if (!held) return [x, y];
    return leftHanded ? [h - y, x] : [y, x];
  };

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${vbW} ${vbH}`}
      width={held ? WIDTHS[size] : WIDTHS[size] * 0.75}
      style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
    >
      <g transform={transform}>
        <rect x={pad.left} y={pad.top - 5} width={gap * 3} height={6} rx={2} fill="var(--ink)" />
        {Array.from({ length: FRETS }, (_, f) => (
          <line key={f} x1={pad.left} x2={pad.left + gap * 3} y1={fy(f + 1)} y2={fy(f + 1)} stroke="var(--fret)" strokeWidth={2} />
        ))}
        {strings.map((_, i) => (
          <line key={i} x1={sx(i)} x2={sx(i)} y1={pad.top} y2={fy(FRETS)} stroke="var(--string)" strokeWidth={1.6 + (3 - i) * 0.25} />
        ))}
        {chord.frets.map((f, i) =>
          f > 0 ? (
            <circle
              key={i}
              cx={sx(i)}
              cy={fy(f) - fretH / 2}
              r={12}
              fill={`var(--finger-${chord.fingers[i]}, var(--dot))`}
              // A string we didn't hear gets a ring, so the finger colour stays visible.
              stroke={highlight.includes(i) ? 'var(--try)' : 'none'}
              strokeWidth={4}
            />
          ) : null,
        )}
      </g>
      {/* Upright text layer */}
      {chord.frets.map((f, i) => {
        if (f > 0 && showText) {
          const [x, y] = place(sx(i), fy(f) - fretH / 2);
          return <text key={`n${i}`} x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#fff">{chord.fingers[i]}</text>;
        }
        if (f <= 0) {
          const [x, y] = place(sx(i), pad.top - 15);
          return f === 0
            ? <circle key={`o${i}`} cx={x} cy={y} r={6} fill="none" stroke="var(--ink-2)" strokeWidth={1.8} />
            : <text key={`x${i}`} x={x} y={y + 5} textAnchor="middle" fontSize={16} fill="var(--ink-2)">×</text>;
        }
        return null;
      })}
      {showText && strings.map((s, i) => {
        const [x, y] = place(sx(i), fy(FRETS) + 17);
        return <text key={`s${i}`} x={x} y={y + (held ? 4 : 0)} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--ink-2)">{s.name}</text>;
      })}
    </svg>
  );
}
