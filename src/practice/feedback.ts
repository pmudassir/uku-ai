import { pcName, pitchClass } from '../dsp/notes';
import { getChord, soundingNotes } from '../music/chords';
import { TUNINGS, type TuningId } from '../music/tuning';
import type { StrumOutcome } from './chordListener';

export interface Feedback {
  tone: 'neutral' | 'good' | 'try';
  headline: string;
  hint: string;
  /** Strings to highlight: notes we couldn't hear, or strings that are out of tune. */
  strings: number[];
  /** Suggest the tuner: a string is far enough off that tuning is the first thing to fix. */
  tuneFirst?: boolean;
}

/** Beyond this, an out-of-tune string is the likeliest reason a chord sounds wrong. */
const TUNE_FIRST_CENTS = 30;

const list = (xs: readonly string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** Plain, encouraging words for one judged strum. We describe sound, never guess which finger is wrong. */
export function chordFeedback(outcome: StrumOutcome | null, tuning: TuningId): Feedback {
  if (!outcome) return { tone: 'neutral', headline: 'Place your fingers and strum all four strings', hint: 'Let the chord ring. I’ll tell you what I hear.', strings: [] };
  if (outcome.kind === 'quiet') {
    return { tone: 'try', headline: 'That was very quiet', hint: 'Strum a little firmer, or move closer to the microphone.', strings: [] };
  }
  const { rec } = outcome;
  const chord = getChord(rec.expected)!;
  const offKey = rec.strings
    .filter((s) => s.state === 'flat' || s.state === 'sharp')
    .sort((a, b) => Math.abs(b.cents!) - Math.abs(a.cents!));
  const worst = offKey[0];
  const describe = (s: NonNullable<typeof worst>) => `${Math.abs(s.cents!)}¢ ${s.state}`;
  // Two strings playing the same note can't be told apart by sound, so name both honestly.
  const who = (s: NonNullable<typeof worst>) => (s.sharedWith.length ? `${[s.name, ...s.sharedWith].join(' or ')} string` : `${s.name} string`);
  const tuneHint = (s: NonNullable<typeof worst>) =>
    s.fretted
      ? `That note is fretted. Check the open ${s.name} string in the tuner. If it’s in tune, press a little more gently, right behind the fret.`
      : `Tune your ${s.name} string with the tuner and the chord will ring true.`;

  if (worst && rec.verdict !== 'correct' && Math.abs(worst.cents!) >= TUNE_FIRST_CENTS) {
    return {
      tone: 'try',
      headline: `Your ${who(worst)} sounds ${describe(worst)}`,
      hint: `${worst.sharedWith.length ? `Both play ${worst.note} in this chord, so check each one in the tuner. ` : ''}Out-of-tune strings make even perfect finger placement sound wrong. Tune up first, then try the chord again.`,
      strings: offKey.map((s) => s.string),
      tuneFirst: true,
    };
  }
  // A note of the chord is missing or barely audible: say which, and where it comes from. This is
  // the most useful thing to hear even when the result "sounded like" another chord (e.g. Am
  // without its A is just C + E).
  const quiet = rec.missing.length ? rec.missing : rec.weak;
  const playedOtherChord = rec.verdict === 'different' && rec.bestComplete;
  if (rec.verdict !== 'correct' && quiet.length && !playedOtherChord) {
    const notes = soundingNotes(chord, tuning);
    const strings = notes.flatMap((m, i) => (m !== null && quiet.includes(pcName(pitchClass(m))) ? [i] : []));
    const where = strings.map((i) => `${TUNINGS[tuning].strings[i]!.name} string (${chord.frets[i] ? `fret ${chord.frets[i]}` : 'open'})`);
    const heardAs = rec.verdict === 'different' ? `Right now it sounds like ${rec.best.name}. ` : '';
    return {
      tone: 'try',
      headline: rec.missing.length ? `Almost! I can’t hear the ${list(quiet)} note.` : `Almost! The ${list(quiet)} note is too quiet.`,
      hint: `${heardAs}It comes from your ${list(where)}. Make sure your strum reaches all four strings and nothing is resting on them, then pluck each one on its own: it should ring clearly, not thud.`,
      strings,
    };
  }
  switch (rec.verdict) {
    case 'correct':
      if (worst) {
        return {
          tone: 'try',
          headline: `Right chord shape! Your ${who(worst)} is ${describe(worst)}.`,
          hint: worst.sharedWith.length ? `Both play ${worst.note} here, so check each open string in the tuner.` : tuneHint(worst),
          strings: offKey.map((s) => s.string),
          tuneFirst: !worst.fretted,
        };
      }
      return { tone: 'good', headline: `Excellent! That’s a clean ${chord.name}.`, hint: 'Strum it again to build the habit, or move on when you’re ready.', strings: [] };
    case 'different':
      return { tone: 'try', headline: `Not quite. That sounded like ${rec.best.name}.`, hint: `Check the diagram for ${chord.id} and try again. Place one finger at a time.`, strings: [] };
    case 'partial': {
      if (rec.missing.length) {
        const notes = soundingNotes(chord, tuning);
        const strings = notes.flatMap((m, i) => (m !== null && rec.missing.includes(pcName(pitchClass(m))) ? [i] : []));
        const names = strings.map((i) => TUNINGS[tuning].strings[i]!.name);
        return {
          tone: 'try',
          headline: `Almost! I can’t hear the ${list(rec.missing)} note.`,
          hint: `That note comes from your ${list(names)} string. Pluck it on its own: it should ring clearly, not buzz or thud.`,
          strings,
        };
      }
      return { tone: 'try', headline: `Close! I’m also hearing ${list(rec.extra)}.`, hint: 'A string may be ringing the wrong note. Check each finger is on the right fret.', strings: [] };
    }
    case 'uncertain':
      return { tone: 'neutral', headline: 'I’m having trouble hearing that clearly', hint: 'Strum all four strings again and let them ring. Moving closer to the mic helps.', strings: [] };
  }
}
