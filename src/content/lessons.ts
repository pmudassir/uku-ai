import type { ChordId } from '../music/chords';

export type LessonStep =
  | { kind: 'read'; title: string; paragraphs: readonly string[]; bullets?: readonly string[] }
  /** Live tuning check: all four strings must be confirmed in tune. */
  | { kind: 'tune' }
  /** Live chord check: one clean strum of the chord. */
  | { kind: 'chord'; chord: ChordId }
  /** Live switching: a number of timed transitions. */
  | { kind: 'switch'; pair: readonly [ChordId, ChordId]; goal: number }
  | { kind: 'strum'; pattern: string }
  | { kind: 'link'; title: string; body: string; to: string; label: string };

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  steps: readonly LessonStep[];
}

export interface Module {
  id: string;
  number: number;
  title: string;
  summary: string;
  lessons: readonly Lesson[];
}

const chordLesson = (chord: ChordId, title: string, place: string, mistakes: readonly string[]): Lesson => ({
  id: `chord-${chord.toLowerCase()}`,
  title,
  minutes: 5,
  steps: [
    { kind: 'read', title: 'Place your fingers', paragraphs: [place, 'Press with your fingertips, just behind the fret wire. You don’t need to press hard, only enough that the string touches the fret.'] },
    { kind: 'read', title: 'Common beginner mistakes', paragraphs: ['If it sounds buzzy or dull, check these:'], bullets: mistakes },
    { kind: 'chord', chord },
  ],
});

export const MODULES: readonly Module[] = [
  {
    id: 'meet', number: 1, title: 'Meet your ukulele', summary: 'The strings, how to hold it, and your first strum.',
    lessons: [
      { id: 'meet-strings', title: 'The four strings', minutes: 3, steps: [
        { kind: 'read', title: 'Four strings, four notes', paragraphs: [
          'Hold the ukulele as if you were about to play. The string closest to your chin is the G string. Then come C, E and A. A is closest to the floor.',
          'A simple way to remember G-C-E-A: “Good Cookies Eat Anytime”.',
          'In standard tuning the G string is actually higher than the C string next to it. That’s normal: it gives the ukulele its bright, sparkly sound.',
        ] },
        { kind: 'read', title: 'Frets', paragraphs: [
          'The metal bars across the neck are frets. “2nd fret” means the space just behind the 2nd metal bar, counting from the top of the neck.',
        ] },
      ] },
      { id: 'meet-hold', title: 'Holding it comfortably', minutes: 3, steps: [
        { kind: 'read', title: 'Sit relaxed', paragraphs: [
          'Sit on a chair without arms. Rest the ukulele’s body lightly against your chest, about where your forearm naturally crosses it.',
          'Your strumming forearm gently holds the ukulele against you. Your other hand supports the neck between thumb and fingers, without gripping hard.',
        ], bullets: ['Shoulders down and relaxed', 'Neck pointing slightly upwards', 'Thumb behind the neck, not wrapped over it'] },
      ] },
      { id: 'meet-strum', title: 'Strumming with your finger', minutes: 4, steps: [
        { kind: 'read', title: 'No pick needed', paragraphs: [
          'Most ukulele players strum with their index finger, so you don’t need to buy anything.',
          'Curl your index finger lightly toward your thumb. Strum over the spot where the neck meets the body.',
        ], bullets: [
          'Down-strum: brush down across all four strings with the back of your fingernail.',
          'Up-strum: brush back up with the soft, fleshy pad of the same finger.',
          'Move from a relaxed wrist, like shaking water off your hand, not from your whole arm.',
          'Light is better than hard. If it sounds harsh, strum more gently.',
        ] },
        { kind: 'strum', pattern: 'downs' },
      ] },
    ],
  },
  {
    id: 'tuning', number: 2, title: 'Learn tuning', summary: 'Tune all four strings with the app listening.',
    lessons: [
      { id: 'tune', title: 'Tune your ukulele', minutes: 5, steps: [
        { kind: 'read', title: 'Why tune first?', paragraphs: [
          'Ukulele strings drift out of tune every day, and new strings stretch a lot. An out-of-tune ukulele makes correct chords sound wrong, so we always tune first.',
          'Pluck one open string at a time (no fingers on the frets) and let it ring. Turn its tuning peg slowly, a little at a time, and watch the meter.',
        ] },
        { kind: 'tune' },
      ] },
    ],
  },
  {
    id: 'first-chords', number: 3, title: 'Your first chords', summary: 'C, Am, F and G: enough to play hundreds of songs.',
    lessons: [
      chordLesson('C', 'C major', 'Put your ring finger (3) on the A string, 3rd fret. The other three strings ring open.', [
        'Your ring finger is lying flat and touching the E string. Use the very tip.',
        'Pressing on top of the fret wire. Move just behind it.',
      ]),
      chordLesson('Am', 'A minor', 'Put your middle finger (2) on the G string, 2nd fret. The other strings ring open.', [
        'Your palm is touching the A string underneath. Keep a gap between your palm and the neck.',
      ]),
      chordLesson('F', 'F major', 'Keep your middle finger (2) on the G string, 2nd fret, from A minor. Add your index finger (1) on the E string, 1st fret.', [
        'Your index finger is muting the A string. Arch it more.',
        'Your middle finger is touching the C string. Come down more vertically.',
      ]),
      chordLesson('G', 'G major', 'Index (1) on the C string, 2nd fret. Middle (2) on the A string, 2nd fret. Ring (3) on the E string, 3rd fret. They make a small triangle.', [
        'One finger is leaning on its neighbour’s string. Curve all three fingers.',
        'Your thumb is wrapped over the top. Move it behind the neck for more reach.',
      ]),
    ],
  },
  {
    id: 'transitions', number: 4, title: 'Chord changes', summary: 'Move between chords smoothly. This is where songs start to happen.',
    lessons: [
      { id: 'switch-c-am', title: 'C ↔ Am', minutes: 5, steps: [
        { kind: 'read', title: 'The easiest change', paragraphs: ['Both chords use one finger. Lift one, place the other. Look at the target string before you move.'] },
        { kind: 'switch', pair: ['C', 'Am'], goal: 4 },
      ] },
      { id: 'switch-g-em', title: 'G ↔ Em', minutes: 6, steps: [
        { kind: 'read', title: 'Slide, don’t lift everything', paragraphs: ['G and Em share a similar shape. Your fingers move as a group, each one fret further up the neck for Em. Practise the shape slowly before speed.'] },
        { kind: 'switch', pair: ['G', 'Em'], goal: 4 },
      ] },
      { id: 'switch-f-g', title: 'F ↔ G', minutes: 6, steps: [
        { kind: 'read', title: 'A bigger move', paragraphs: ['Every finger moves for this change. Try putting your fingers down in the same order every time; that builds muscle memory fastest.'] },
        { kind: 'switch', pair: ['F', 'G'], goal: 4 },
      ] },
      { id: 'switch-c-g', title: 'C ↔ G', minutes: 6, steps: [
        { kind: 'read', title: 'Used everywhere', paragraphs: ['Your ring finger moves from the A string, 3rd fret (C) to the E string, 3rd fret (G). Let it lead, and the other two follow.'] },
        { kind: 'switch', pair: ['C', 'G'], goal: 4 },
      ] },
    ],
  },
  {
    id: 'strumming', number: 5, title: 'Strumming', summary: 'Steady rhythm first, then patterns.',
    lessons: [
      { id: 'strum-downs', title: 'Steady downstrokes', minutes: 5, steps: [
        { kind: 'read', title: 'Rhythm beats speed', paragraphs: ['Strum down once on every click. Hold any chord, or just strum the open strings. The goal is evenness, not volume.'] },
        { kind: 'strum', pattern: 'downs' },
      ] },
      { id: 'strum-eighths', title: 'Down and up', minutes: 5, steps: [
        { kind: 'read', title: 'Keep your hand moving', paragraphs: ['Down on each click, up halfway between. Your hand swings like a pendulum and never stops.', 'The app checks your timing. It can’t reliably tell a down-strum from an up-strum by sound, so the arrows are your guide for direction.'] },
        { kind: 'strum', pattern: 'eighths' },
      ] },
      { id: 'strum-island', title: 'The island strum', minutes: 8, steps: [
        { kind: 'read', title: 'The classic pattern', paragraphs: ['D - D U - U D U. On the gaps, keep moving but miss the strings. Start slow: 60 BPM is perfectly fine.'] },
        { kind: 'strum', pattern: 'island' },
      ] },
    ],
  },
  {
    id: 'first-song', number: 6, title: 'Your first song', summary: 'Put it all together.',
    lessons: [
      { id: 'first-song', title: 'Play a whole song', minutes: 10, steps: [
        { kind: 'read', title: 'You’re ready', paragraphs: ['With C, F and G7 you can already play several well-known songs. Start with Twinkle Twinkle Little Star: it uses gentle, slow changes.'] },
        { kind: 'link', title: 'Open the song', body: 'Strum once per chord at first, then try four downs per chord.', to: '/songs/twinkle', label: 'Open Twinkle Twinkle' },
      ] },
    ],
  },
];

export const ALL_LESSONS: readonly (Lesson & { module: Module })[] = MODULES.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));

export function getLesson(id: string) {
  return ALL_LESSONS.find((l) => l.id === id);
}

export function nextLesson(done: Record<string, number>) {
  return ALL_LESSONS.find((l) => !done[l.id]) ?? null;
}
