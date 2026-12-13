import { expect, test } from '@playwright/test';

test('leaving during the permission prompt does not leave the mic on', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { resolveMic: () => void; micStopped: boolean };
    w.micStopped = false;
    navigator.mediaDevices.getUserMedia = () =>
      new Promise((resolve) => {
        w.resolveMic = () => {
          const stream = new AudioContext().createMediaStreamDestination().stream;
          const track = stream.getAudioTracks()[0]!;
          const stop = track.stop.bind(track);
          track.stop = () => {
            w.micStopped = true;
            stop();
          };
          resolve(stream);
        };
      });
  });
  await page.goto('/practice/tuner');
  await page.getByRole('button', { name: 'Start listening' }).click();
  await page.getByRole('link', { name: 'Home' }).first().click();
  await page.waitForTimeout(2000); // engine's idle stop fires after 1.5 s
  await page.evaluate(() => (window as unknown as { resolveMic: () => void }).resolveMic()); // user clicks "Allow" late
  await expect.poll(() => page.evaluate(() => (window as unknown as { micStopped: boolean }).micStopped)).toBe(true);
});
