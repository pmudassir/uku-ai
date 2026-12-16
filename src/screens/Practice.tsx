import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChordDiagram } from '../components/ChordDiagram';
import { FingerLegend } from '../components/FingerLegend';
import { ChevronIcon, ChordIcon, StrumIcon, SwitchIcon, TunerIcon } from '../components/Icons';
import { CHORDS, CHORD_IDS, type ChordId, getChord } from '../music/chords';
import { getPattern } from '../music/strumPatterns';
import { ChordPracticePanel } from '../panels/ChordPracticePanel';
import { StrumPanel } from '../panels/StrumPanel';
import { SwitchPanel } from '../panels/SwitchPanel';
import { TunerPanel } from '../panels/TunerPanel';
import { chordStats } from '../progress/stats';
import { useProgress } from '../progress/store';
import { PageHead, useTrackActivity } from './common';
import { NotFound } from './NotFound';

const TOOLS = [
  { to: '/practice/tuner', icon: TunerIcon, title: 'Tuner', body: 'Tune each string with live feedback.' },
  { to: '/practice/chords', icon: ChordIcon, title: 'Chords', body: 'Play a chord; I’ll tell you if it rings true.' },
  { to: '/practice/switch', icon: SwitchIcon, title: 'Chord switching', body: 'Build muscle memory between two chords.' },
  { to: '/practice/strum', icon: StrumIcon, title: 'Strumming', body: 'Patterns with a metronome and timing feedback.' },
];

export function PracticeHub() {
  return (
    <div>
      <PageHead title="Practice" sub="Pick a tool. Each one listens to you play." />
      <ul className="list">
        {TOOLS.map(({ to, icon: Icon, title, body }) => (
          <li key={to}>
            <Link className="list-link" to={to}>
              <Icon width={28} height={28} />
              <span className="grow"><b>{title}</b><br /><span className="small muted">{body}</span></span>
              <ChevronIcon width={18} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TunerScreen() {
  useTrackActivity('Tuner');
  return (
    <div>
      <PageHead title="Tuner" sub="Pluck one open string at a time and let it ring." back={{ to: '/practice', label: 'Practice' }} />
      <TunerPanel />
    </div>
  );
}

const STATUS_LABEL = { mastered: 'Mastered', learning: 'Learning', 'needs-work': 'Needs practice', 'not-started': '' } as const;

export function ChordsScreen() {
  const d = useProgress();
  return (
    <div>
      <PageHead title="Chords" sub="Tap a chord to see it, hear it, and practise it with the mic." back={{ to: '/practice', label: 'Practice' }} />
      <div style={{ marginBottom: 16 }}>
        <FingerLegend chords={CHORDS} />
      </div>
      <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
        {CHORDS.map((c) => {
          const s = chordStats(d, c.id);
          return (
            <Link key={c.id} to={`/practice/chords/${c.id}`} className="panel tight" style={{ textDecoration: 'none', display: 'grid', justifyItems: 'center', gap: 6 }}>
              <b style={{ fontFamily: 'var(--font-display)', fontSize: 26 }}>{c.id}</b>
              <ChordDiagram chord={c} tuning={d.settings.tuning} leftHanded={d.settings.leftHanded} size="sm" />
              <span className={`tag ${s.status === 'mastered' ? 'good' : s.status === 'needs-work' ? 'try' : ''}`} style={{ visibility: s.status === 'not-started' ? 'hidden' : 'visible' }}>
                {STATUS_LABEL[s.status] || '–'}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function ChordScreen() {
  const { chordId = '' } = useParams();
  const chord = getChord(chordId);
  useTrackActivity(chord ? `Chord: ${chord.id}` : 'Chord');
  if (!chord) return <NotFound />;
  return (
    <div>
      <PageHead title={`Let’s learn ${chord.name}`} sub={chord.about} back={{ to: '/practice/chords', label: 'All chords' }} />
      <ChordPracticePanel key={chord.id} chordId={chord.id} />
    </div>
  );
}

const PAIRS: readonly (readonly [ChordId, ChordId])[] = [['G', 'Em'], ['C', 'Am'], ['F', 'G'], ['C', 'G'], ['C', 'F'], ['C', 'G7'], ['Am', 'F'], ['D', 'G']];
const isChord = (v: string | null): v is ChordId => v !== null && (CHORD_IDS as string[]).includes(v);

export function SwitchScreen() {
  const [params, setParams] = useSearchParams();
  const from = params.get('from');
  const to = params.get('to');
  const pair: readonly [ChordId, ChordId] = isChord(from) && isChord(to) && from !== to ? [from, to] : ['G', 'Em'];
  useTrackActivity(`Switching ${pair[0]} → ${pair[1]}`);
  return (
    <div>
      <PageHead title="Chord switching" sub="Play the first chord, then switch when I say so. I’ll time every change." back={{ to: '/practice', label: 'Practice' }} />
      <div className="chips" role="group" aria-label="Chord pair" style={{ marginBottom: 16 }}>
        {PAIRS.map(([a, b]) => (
          <button key={a + b} type="button" className="chip" aria-pressed={pair[0] === a && pair[1] === b} onClick={() => setParams({ from: a, to: b }, { replace: true })}>
            {a} → {b}
          </button>
        ))}
      </div>
      <SwitchPanel key={pair.join()} pair={pair} />
    </div>
  );
}

export function StrumScreen() {
  const [params] = useSearchParams();
  const pattern = getPattern(params.get('pattern') ?? '')?.id;
  useTrackActivity('Strumming');
  return (
    <div>
      <PageHead title="Strumming" sub="Count in, then strum along. I check your timing against the beat." back={{ to: '/practice', label: 'Practice' }} />
      <StrumPanel patternId={pattern} />
    </div>
  );
}
