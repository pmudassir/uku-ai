export interface Song {
  id: string;
  title: string;
  credit: string;
  timeSignature: '3/4' | '4/4';
  bpm: number;
  strum: string;
  difficulty: 'Very easy' | 'Easy';
  /** ChordPro-style lines; blank string = verse break. */
  lines: readonly string[];
  /** Changes worth drilling in Switching practice. */
  drill: readonly [string, string];
}

// Public-domain songs only. Copyrighted songs need a licensed or user-supplied chord sheet (Phase 2).
export const SONGS: readonly Song[] = [
  {
    id: 'twinkle', title: 'Twinkle Twinkle Little Star', credit: 'Traditional (public domain)', timeSignature: '4/4', bpm: 80,
    strum: 'Four downs per bar', difficulty: 'Very easy', drill: ['C', 'G7'],
    lines: [
      '[C]Twinkle, twinkle, [F]little [C]star,',
      '[F]How I [C]wonder [G7]what you [C]are.',
      '[C]Up a[F]bove the [C]world so [G7]high,',
      '[C]Like a [F]diamond [C]in the [G7]sky.',
      '[C]Twinkle, twinkle, [F]little [C]star,',
      '[F]How I [C]wonder [G7]what you [C]are.',
    ],
  },
  {
    id: 'happy-birthday', title: 'Happy Birthday', credit: 'Traditional (public domain)', timeSignature: '3/4', bpm: 90,
    strum: 'One down-strum per beat (3 per bar)', difficulty: 'Very easy', drill: ['C', 'G7'],
    lines: [
      'Happy [C]birthday to [G7]you,',
      'Happy birthday to [C]you,',
      'Happy birthday dear [F]friend,',
      'Happy [C]birthday [G7]to [C]you.',
    ],
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', credit: 'John Newton, 1779 (public domain)', timeSignature: '3/4', bpm: 80,
    strum: 'One down-strum per beat (3 per bar)', difficulty: 'Easy', drill: ['C', 'F'],
    lines: [
      'A[C]mazing grace, how [C7]sweet the [F]sound',
      'That [C]saved a wretch like [G]me. [G7]',
      'I [C]once was lost, but [C7]now am [F]found,',
      'Was [C]blind, but [G7]now I [C]see.',
    ],
  },
];

/** Requested for the library; added in Phase 2 with licensed or user-supplied arrangements. */
export const PHASE2_SONGS: readonly { title: string; artist: string }[] = [
  { title: 'Perfect', artist: 'Ed Sheeran' },
  { title: 'Let Her Go', artist: 'Passenger' },
  { title: 'Photograph', artist: 'Ed Sheeran' },
  { title: 'I’m Yours', artist: 'Jason Mraz' },
  { title: 'Riptide', artist: 'Vance Joy' },
  { title: 'Arz Kiya Hai', artist: 'Anuv Jain' },
];

export function getSong(id: string): Song | undefined {
  return SONGS.find((s) => s.id === id);
}
