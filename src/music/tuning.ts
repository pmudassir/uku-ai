import { midiToFreq } from '../dsp/notes';

export type TuningId = 'standard' | 'lowG';
export type StringName = 'G' | 'C' | 'E' | 'A';

export interface UkeString {
  name: StringName;
  /** Scientific name, e.g. "G4". */
  note: string;
  midi: number;
  freq: number;
}

const str = (name: StringName, note: string, midi: number): UkeString => ({ name, note, midi, freq: midiToFreq(midi) });

/** Strings listed in playing order: the one nearest your chin (G) first. */
export const TUNINGS: Record<TuningId, { label: string; description: string; strings: readonly UkeString[] }> = {
  standard: {
    label: 'Standard (high G)',
    description: 'G4 C4 E4 A4: the classic, bright ukulele sound. Start here.',
    strings: [str('G', 'G4', 67), str('C', 'C4', 60), str('E', 'E4', 64), str('A', 'A4', 69)],
  },
  lowG: {
    label: 'Low G',
    description: 'G3 C4 E4 A4: the G string is an octave lower for a fuller sound.',
    strings: [str('G', 'G3', 55), str('C', 'C4', 60), str('E', 'E4', 64), str('A', 'A4', 69)],
  },
};
