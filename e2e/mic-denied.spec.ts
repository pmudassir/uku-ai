import { expect, test } from '@playwright/test';

// Headless Chromium can't click "Block" on a permission prompt, so reproduce exactly what browsers
// throw on denial (and when another app holds the mic) and check the UI guidance.
for (const [name, heading] of [
  ['NotAllowedError', 'Microphone is blocked'],
  ['NotReadableError', 'Your microphone is busy'],
  ['NotFoundError', 'No microphone found'],
] as const) {
  test(`explains ${name} kindly`, async ({ page }) => {
    await page.addInitScript((errName) => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', errName));
    }, name);
    await page.goto('/practice/tuner');
    await page.getByRole('button', { name: 'Start listening' }).click();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
}
