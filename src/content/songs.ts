export interface Song {
  id: string;
  title: string;
  credit: string;
  timeSignature: '3/4' | '4/4' | '6/8';
  bpm: number;
  strum: string;
  difficulty: 'Very easy' | 'Easy' | 'Medium';
  /** Fret to capo at to match the recording; the chart plays fine without it. */
  capo: number;
  /** ChordPro-style lines; '# ' starts a section heading. Chord-only lines are one bar per chord. */
  lines: readonly string[];
  /** Changes worth drilling in Switching practice. */
  drill: readonly [string, string];
}

// Popular songs are chord charts only: chord progressions aren't copyrightable, lyrics are, so we never ship them.
export const SONGS: readonly Song[] = [
  {
    id: 'twinkle', title: 'Twinkle Twinkle Little Star', credit: 'Traditional (public domain)', timeSignature: '4/4', bpm: 80, capo: 0,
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
    id: 'happy-birthday', title: 'Happy Birthday', credit: 'Traditional (public domain)', timeSignature: '3/4', bpm: 90, capo: 0,
    strum: 'One down-strum per beat (3 per bar)', difficulty: 'Very easy', drill: ['C', 'G7'],
    lines: [
      'Happy [C]birthday to [G7]you,',
      'Happy birthday to [C]you,',
      'Happy birthday dear [F]friend,',
      'Happy [C]birthday [G7]to [C]you.',
    ],
  },
  {
    id: 'perfect', title: 'Perfect', credit: 'Ed Sheeran', timeSignature: '6/8', bpm: 63, capo: 1,
    strum: 'Count 1-2-3 4-5-6 per bar: D – D U D U. Start with one down-strum per bar', difficulty: 'Easy', drill: ['C', 'D'],
    lines: [
      '# Intro',
      '[G] [Em] [C] [D] ×2',
      '# Verse',
      '[G] [Em] [C] [D] ×2',
      '# Pre-chorus',
      '[Em] [C] [G] [D]',
      '[G] [Em] [C] [D]',
      '# Chorus',
      '[Em] [C] [G] [D] ×4',
      '[G]',
      '# Turnaround',
      '[G] [D] [Em] [D] [C] [D]',
      '# Verse 2 → Pre-chorus → Chorus (same chords)',
      '# Interlude: two bars on each chord',
      '[G] [Em] [C] [D]',
      '# Last chorus, then end on',
      '[C] [D] [G]',
    ],
  },
  {
    id: 'im-yours', title: 'I’m Yours', credit: 'Jason Mraz', timeSignature: '4/4', bpm: 75, capo: 0,
    strum: 'Island strum per chord: D – D U – U D U', difficulty: 'Easy', drill: ['Am', 'F'],
    lines: [
      '# Intro, Verse and Chorus: the same four chords all the way',
      '[C] [G] [Am] [F] ×4',
      '# Bridge',
      '[C] [G] [Am] [G] [F] [D] ×2',
      '# Back to the verse and chorus',
      '[C] [G] [Am] [F]',
    ],
  },
  {
    id: 'photograph', title: 'Photograph', credit: 'Ed Sheeran', timeSignature: '4/4', bpm: 108, capo: 4,
    strum: 'D – D U – U D U, one pattern per chord', difficulty: 'Easy', drill: ['Am', 'F'],
    lines: [
      '# Intro and Verse',
      '[C] [Am] [G] [F] ×2',
      '# Pre-chorus',
      '[Am] [F] [C] [G] ×2',
      '# Chorus',
      '[C] [G] [Am] [F] ×2',
      '# Verse 2 → Pre-chorus → Chorus (same chords)',
      '# Outro',
      '[C] [Am] [G] [F] [C]',
    ],
  },
  {
    id: 'let-her-go', title: 'Let Her Go', credit: 'Passenger', timeSignature: '4/4', bpm: 75, capo: 7,
    strum: 'D – D U – U D U, one pattern per chord', difficulty: 'Easy', drill: ['F', 'G'],
    lines: [
      '# Intro',
      '[F] [G] [Am] [G] ×2',
      '# Chorus',
      '[G] [F] [C]',
      '[G] [Am] [F] [C] ×2',
      '[G]',
      '# Verse',
      '[Am] [F] [G] [Em]',
      '[Am] [F] [G] [G] ×2',
      '# Chorus → Verse 2 → Chorus',
      '# Bridge',
      '[Am] [F] [G] [G] ×2',
      '# Last chorus',
      '[G] [F] [C]',
      '[G] [Am] [F] [C]',
    ],
  },
  {
    id: 'riptide', title: 'Riptide', credit: 'Vance Joy', timeSignature: '4/4', bpm: 102, capo: 1,
    strum: 'D – D U – U D U. Am and G get two beats each, C gets a whole bar', difficulty: 'Medium', drill: ['Am', 'G'],
    lines: [
      '# Intro',
      '[Am] [G] [C] ×2',
      '# Verse',
      '[Am] [G] [C] ×4',
      '# Pre-chorus',
      '[Am] [G] [C] ×2',
      '# Chorus',
      '[Am] [G] [C] ×4',
      '# Verse 2 → Pre-chorus → Chorus (same chords)',
      '# Bridge',
      '[Am] [G] [C] [F]',
      '[Am] [G] [C] [F]',
      '[Am] [G] [C] ×2',
      '# Last chorus: keep cycling to the end',
      '[Am] [G] [C]',
    ],
  },
  {
    id: 'arz-kiya-hai', title: 'Arz Kiya Hai', credit: 'Anuv Jain (Coke Studio Bharat)', timeSignature: '4/4', bpm: 100, capo: 1,
    strum: 'D – D U – U D U, one pattern per chord', difficulty: 'Easy', drill: ['Em', 'D'],
    lines: [
      '# Intro',
      '[Em] [G] [C] [C]',
      '[Em] [D] [C] [D]',
      '# Verse and Pre-chorus',
      '[Em] [D] [C] [D] ×4',
      '# Chorus',
      '[Em] [D] [Em] [D]',
      '[Em] [D] [C] [D] ×2',
      '# Verse 2 → Pre-chorus → Chorus (same chords)',
      '# Sargam',
      '[Em] [D] [C] [D] ×3',
      '# Bridge',
      '[Em] [D] [C] [D] ×3',
      '[D]',
      '# Last chorus, then outro',
      '[Em] [D] [C] [D] [Em]',
    ],
  },
];

export function getSong(id: string): Song | undefined {
  return SONGS.find((s) => s.id === id);
}
