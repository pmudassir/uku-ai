// Flats for E♭/B♭ read more naturally in ukulele chord charts (C7 contains B♭, not A♯).
export const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'] as const;

export const freqToMidi = (freq: number): number => 69 + 12 * Math.log2(freq / 440);
export const midiToFreq = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const centsBetween = (freq: number, ref: number): number => 1200 * Math.log2(freq / ref);
export const pitchClass = (midi: number): number => ((Math.round(midi) % 12) + 12) % 12;
export const pcName = (pc: number): string => NOTE_NAMES[((pc % 12) + 12) % 12]!;
export const noteName = (midi: number): string => `${pcName(midi)}${Math.floor(Math.round(midi) / 12) - 1}`;
