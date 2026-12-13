import { expect, test } from '@playwright/test';
import { fakeMic } from './mic';

test.use(fakeMic('chord-g.wav'));

test('chord practice recognises a strummed G and records it', async ({ page }) => {
  await page.goto('/practice/chords/G');
  await page.getByRole('button', { name: 'Start listening' }).click();
  await expect(page.getByText('Excellent! That’s a clean G major.')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'Progress' }).first().click();
  await expect(page.getByText(/\d+\/\d+ clean strums/)).toBeVisible();
});

test('asking for Em while G is played gives honest feedback, never "correct"', async ({ page }) => {
  await page.goto('/practice/chords/Em');
  await page.getByRole('button', { name: 'Start listening' }).click();
  await expect(page.getByText('Not quite. That sounded like G.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/clean E minor/)).toHaveCount(0);
});
