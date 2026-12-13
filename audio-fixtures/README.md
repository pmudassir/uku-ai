# Real ukulele recordings for `pnpm eval:audio`

The automated tests use synthesized strings. Real instruments, rooms and microphones differ, so the
recognition thresholds must be checked against real recordings before trusting them. Drop clips here
and run:

```bash
pnpm eval:audio               # standard tuning
pnpm eval:audio --tuning lowG
```

## What to record

Mono or stereo WAV, any sample rate, about 10–20 seconds each. Phone voice-memo apps usually export
`.m4a`; convert with `ffmpeg -i in.m4a out.wav`. Name each file `<label>__<anything>.wav`:

| Label | What to play | Example |
| --- | --- | --- |
| `chord-<ID>` | Strum that chord every ~2 s, letting it ring | `chord-G__phone-30cm.wav` |
| `string-<NOTE>` | Pluck one open string every ~2 s | `string-E4__in-tune.wav`, `string-G3__lowG.wav` |
| `noise` | No playing: room sound, TV, talking | `noise__kitchen.wav` |

Chord IDs: `C Am F G Em D Dm A G7 C7`.

Cover the cases from the product brief: correct and *incorrect* G (one string muted), Em, a G→Em
switch, flat and sharp strings, background noise, near and far from the mic (30 cm and 1.5 m),
soft and loud playing, and low-G tuning.

## What good looks like

- **False "correct" must stay at 0.** That is the honesty guarantee: we'd rather say "try again".
- Hit rate on clean chords should be high (aim for 85%+). Misses should be `uncertain`, not
  `different`.
- If real clips regularly come back `uncertain`, adjust `THRESHOLDS` in
  `src/music/chordRecognizer.ts`, then re-run both this script and `pnpm test`.
