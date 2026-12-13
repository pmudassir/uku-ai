import type { TuningId } from './tuning';
import { TUNINGS } from './tuning';

export type ChordId = 'C' | 'Am' | 'F' | 'G' | 'Em' | 'D' | 'Dm' | 'A' | 'G7' | 'C7';
export type Quality = 'major' | 'minor' | 'dom7';
/** Fret per string in G-C-E-A order: 0 = open, -1 = don't play. */
export type Frets = readonly [number, number, number, number];
/** Fretting finger per string: 1 index, 2 middle, 3 ring, 4 pinky, 0 none. */
export type Fingers = readonly [number, number, number, number];

export interface ChordShape {
  id: ChordId;
  name: string;
  root: number;
  quality: Quality;
  frets: Frets;
  fingers: Fingers;
  about: string;
  tip: string;
}

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9 } as const;

export const CHORDS: readonly ChordShape[] = [
  { id: 'C', name: 'C major', root: PC.C, quality: 'major', frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3],
    about: 'The friendliest first chord: one finger, three open strings.',
    tip: 'Use the tip of your ring finger so it doesn’t touch the E string below it.' },
  { id: 'Am', name: 'A minor', root: PC.A, quality: 'minor', frets: [2, 0, 0, 0], fingers: [2, 0, 0, 0],
    about: 'A softer, more thoughtful sound, and also just one finger.',
    tip: 'Press just behind the 2nd fret wire, not on top of it.' },
  { id: 'F', name: 'F major', root: PC.F, quality: 'major', frets: [2, 0, 1, 0], fingers: [2, 0, 1, 0],
    about: 'Builds on A minor: keep that finger and add your index.',
    tip: 'Arch your fingers so the open C and A strings can ring.' },
  { id: 'G', name: 'G major', root: PC.G, quality: 'major', frets: [0, 2, 3, 2], fingers: [0, 1, 3, 2],
    about: 'A small triangle of three fingers that shows up in countless songs.',
    tip: 'Keep your thumb behind the neck so your fingers can curve over the strings.' },
  { id: 'Em', name: 'E minor', root: PC.E, quality: 'minor', frets: [0, 4, 3, 2], fingers: [0, 3, 2, 1],
    about: 'A diagonal staircase of fingers. It often follows G.',
    tip: 'Each finger is one fret further up than the one before.' },
  { id: 'D', name: 'D major', root: PC.D, quality: 'major', frets: [2, 2, 2, 0], fingers: [1, 2, 3, 0],
    about: 'Three fingers lined up side by side on the 2nd fret.',
    tip: 'Angle your fingers slightly so they fit side by side in the same fret.' },
  { id: 'Dm', name: 'D minor', root: PC.D, quality: 'minor', frets: [2, 2, 1, 0], fingers: [2, 3, 1, 0],
    about: 'Like F with one extra finger. It has a warm, sad sound.',
    tip: 'Put your index finger down first; the other two sit just above it.' },
  { id: 'A', name: 'A major', root: PC.A, quality: 'major', frets: [2, 1, 0, 0], fingers: [2, 1, 0, 0],
    about: 'A bright two-finger chord.',
    tip: 'Keep the E and A strings clear of your fingers so they ring.' },
  { id: 'G7', name: 'G seven', root: PC.G, quality: 'dom7', frets: [0, 2, 1, 2], fingers: [0, 2, 1, 3],
    about: 'A G with a bit of tension that wants to resolve to C.',
    tip: 'It’s a little triangle like G, shifted. Your index finger sits on the 1st fret.' },
  { id: 'C7', name: 'C seven', root: PC.C, quality: 'dom7', frets: [0, 0, 0, 1], fingers: [0, 0, 0, 1],
    about: 'One finger, and it leads naturally to F.',
    tip: 'Use your index finger on the A string’s 1st fret.' },
];

export const CHORD_IDS = CHORDS.map((c) => c.id);

export function getChord(id: string): ChordShape | undefined {
  return CHORDS.find((c) => c.id === id);
}

/** MIDI pitch of each string as fretted (null = not played) for the given tuning. */
export function soundingNotes(chord: ChordShape, tuning: TuningId): (number | null)[] {
  return TUNINGS[tuning].strings.map((s, i) => (chord.frets[i]! < 0 ? null : s.midi + chord.frets[i]!));
}
