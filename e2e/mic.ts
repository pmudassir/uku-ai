import { join } from 'node:path';

/** Chromium flags that replace the microphone with a looping WAV file. */
export const fakeMic = (fixture: string) => ({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${join(import.meta.dirname, 'fixtures', fixture)}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
});
