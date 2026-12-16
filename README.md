# UkuCoach

A beginner ukulele tutor that **listens to you play**. It tunes your strings, checks your chords,
times your chord changes and strumming, and walks you from "what is a ukulele?" to your first song.

Phase 1 MVP: a web app (installable PWA) built with Vite, React and TypeScript. Audio is analysed on
the device in real time and never recorded or uploaded.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:5173 (mic works on localhost)
pnpm dev:phone    # HTTPS on your LAN, to try it on a phone with a real ukulele
```

The global `npm` on this machine is broken under Node 26, so use `pnpm`.

## Test it

```bash
pnpm test            # unit + pipeline tests on synthesized ukulele audio (Vitest)
pnpm fixtures:synth  # generate WAVs for the e2e fake microphone
pnpm e2e             # Playwright: real getUserMedia → AudioWorklet → UI, fed from a WAV
pnpm eval:audio      # accuracy report on YOUR recordings in audio-fixtures/ (see its README)
```

## How it works

```
mic ─ getUserMedia (echo cancel / noise suppression / AGC off)
    └ AudioWorklet: 512-sample hops, stamped with the audio-clock frame
        └ Analyzer (pure TS, same code in tests): level + adaptive noise gate,
            spectral-flux onsets, YIN pitch, semitone spectrum → chroma
            └ practice engines (pure state machines): tuner, chord listener,
                switching (free + timed), strum session
                └ React, at most ~15 updates/s; tuner needle, playhead and level meter go straight to the DOM
```

| Folder | What lives there |
| --- | --- |
| `src/dsp` | Signal processing: pitch, onsets, chroma, noise floor, WAV I/O, Karplus-Strong synth |
| `src/music` | Tunings, the 10 chord shapes, chord recognition, strum patterns, chord-sheet parsing |
| `src/practice` | Pure engines that turn analysis frames into feedback |
| `src/audio` | Browser-only: mic engine, worklet, metronome, playback, React hooks |
| `src/panels`, `src/screens`, `src/components` | UI |
| `src/content` | Lessons and songs |
| `src/progress` | Validated `localStorage` store and derived stats |

### Honesty rules built into the engine

- A chord is called **correct** only when it matches the expected voicing *and* clearly beats every
  other chord. Near-ties come back as "I’m having trouble hearing that, try again".
- Missing notes are reported as **notes and the string they come from**. We never guess which finger
  is wrong.
- Strumming is judged on **timing only**. A normal microphone can’t reliably tell a down-strum from an
  up-strum.
- Practice time counts only while the mic is listening. Progress labels separate measured counts from
  estimated "mastered" status.

## Known limits

- Recognition thresholds were tuned on synthesized strums (95–100% hit rate, 0 false "correct" across
  1,800 wrong-chord checks). **They have not yet been validated on real ukuleles.** Record clips and
  run `pnpm eval:audio`.
- Songs: two public-domain songs with lyrics, plus nine popular songs as chord charts. Copyrighted lyrics
  aren't shipped; learners can paste their own, which stay in that browser's localStorage. Charts are
  arranged from published progressions in uke-friendly shapes; live play-along and transpose are still to come.
- No AI assistant, accounts or camera finger-checking yet (Phases 3–4).
