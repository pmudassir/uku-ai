export interface Song {
  id: string;
  title: string;
  credit: string;
  timeSignature: '3/4' | '4/4' | '6/8';
  bpm: number;
  strum: string;
  difficulty: 'Very easy' | 'Easy';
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
    id: 'someone-you-loved', title: 'Someone You Loved', credit: 'Lewis Capaldi', timeSignature: '4/4', bpm: 110, capo: 1,
    strum: 'Slow and steady: D – D U – U D U, one pattern per chord. Or four down-strums', difficulty: 'Easy', drill: ['G', 'Am'],
    lines: [
      '# Intro',
      '[C] [G] [Am] [F]',
      '# Verse',
      '[C] [G] [Am] [F] ×4',
      '# Chorus',
      '[C] [G] [Am] [F] ×2',
      '# Verse 2 → Chorus (same chords)',
      '# Bridge',
      '[Dm] [Am] [G] [Am]',
      '[Dm] [Am] [G]',
      '# Last chorus, then end on',
      '[C]',
    ],
  },
  {
    id: 'shape-of-you', title: 'Shape of You', credit: 'Ed Sheeran', timeSignature: '4/4', bpm: 96, capo: 4,
    strum: 'D – D U – U D U, one pattern per chord. Keep it bouncy', difficulty: 'Easy', drill: ['Dm', 'G'],
    lines: [
      '# The whole song is one loop',
      '[Am] [Dm] [F] [G]',
      '# Intro',
      '[Am] [Dm] [F] [G]',
      '# Verse and Pre-chorus',
      '[Am] [Dm] [F] [G] ×8',
      '# Chorus',
      '[Am] [Dm] [F] [G] ×8',
      '# Verse 2 → Chorus → Bridge → Chorus (same loop)',
      '# End on',
      '[Am]',
    ],
  },
  {
    id: 'kesariya', title: 'Kesariya', credit: 'Arijit Singh (Brahmāstra)', timeSignature: '4/4', bpm: 94, capo: 0,
    strum: 'D – D U – U D U, one pattern per chord', difficulty: 'Easy', drill: ['F', 'G'],
    lines: [
      '# Verse',
      '[C] [G] [C] [G]',
      '[C] [Am] [F] [G] ×2',
      '# Chorus',
      '[F] [C] [F] [C]',
      '[C7] [F] [C] [F] [G] ×2',
      '# Verse 2',
      '[C] [Am] [F] [G] ×4',
      '# Chorus ×2',
      '# Outro: keep repeating, end on C',
      '[C] [F] [C]',
    ],
  },
  {
    id: 'tum-hi-ho', title: 'Tum Hi Ho', credit: 'Arijit Singh (Aashiqui 2)', timeSignature: '4/4', bpm: 90, capo: 8,
    strum: 'Slow: D – D U – U D U, one pattern per chord', difficulty: 'Easy', drill: ['Em', 'F'],
    lines: [
      '# Intro',
      '[Am] [Em] [Dm] [Am] ×2',
      '# Mukhda',
      '[Am] [Dm] [G] [Em] [F] ×2',
      '# Hook',
      '[Am] [Dm] [G] [Em] [F] ×2',
      '[Am]',
      '# Music',
      '[Am] [Em] [Dm] [Am] ×2',
      '# Antara',
      '[Am] [Dm] [G] [Em] [F] ×2',
      '# Hook ×2, then end on',
      '[Am]',
    ],
  },
  {
    id: 'jo-tum-mere-ho', title: 'Jo Tum Mere Ho', credit: 'Anuv Jain', timeSignature: '4/4', bpm: 94, capo: 4,
    strum: 'Soft: D – D U – U D U, one pattern per chord', difficulty: 'Easy', drill: ['Em', 'F'],
    lines: [
      '# Verse',
      '[Am] [Em] [F] [G] ×2',
      '# Chorus',
      '[Am] [Em] [F] [C] [G] ×2',
      '# Verse 2',
      '[Am] [Em] [F] [G] ×4',
      '# Chorus (same chords)',
      '# Bridge',
      '[Am] [Em] [F] [G] ×2',
      '# Outro',
      '[Am] [Em] [F] [G]',
      '[Am] [Em] [F] [C] [G]',
      '[Am]',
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
