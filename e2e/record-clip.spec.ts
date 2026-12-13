import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readWav } from '../src/dsp/wav';
import { fakeMic } from './mic';

test.use(fakeMic('chord-g.wav'));

test('records a 12 s troubleshooting clip of what the mic hears and downloads it as WAV', async ({ page }) => {
  await page.goto('/settings?record=chord-G#record');
  await page.getByRole('button', { name: 'Start listening' }).nth(1).click();
  const download = page.waitForEvent('download', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Record 12 seconds' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^chord-G__.+\.wav$/);
  const wav = readWav(readFileSync((await file.path())!));
  expect(wav.samples.length / wav.sampleRate).toBeGreaterThanOrEqual(12);
});
