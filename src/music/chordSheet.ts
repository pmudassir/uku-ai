/** A lyric line split into segments, each starting at a chord change: "[C]Twinkle [F]little" */
export interface SheetSegment {
  chord: string | null;
  text: string;
}

const CHORD = /\[([^\]\s]{1,8})\]/g;

/** Parse ChordPro-style inline chords. Unknown text is kept verbatim; nothing is invented. */
export function parseSheetLine(line: string): SheetSegment[] {
  const segs: SheetSegment[] = [];
  let last = 0;
  let chord: string | null = null;
  for (const m of line.matchAll(CHORD)) {
    if (m.index! > last || chord !== null) segs.push({ chord, text: line.slice(last, m.index) });
    chord = m[1]!;
    last = m.index! + m[0].length;
  }
  segs.push({ chord, text: line.slice(last) });
  return segs.filter((s) => s.chord !== null || s.text !== '');
}

/** Distinct chords in order of first appearance. */
export function chordsInSheet(lines: readonly string[]): string[] {
  return [...new Set(lines.flatMap((l) => [...l.matchAll(CHORD)].map((m) => m[1]!)))];
}
