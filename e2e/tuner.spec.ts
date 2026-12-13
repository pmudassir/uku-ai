import { expect, test } from '@playwright/test';
import { fakeMic } from './mic';

test.use(fakeMic('tuner-g4.wav'));

test('tuner hears an in-tune G string through the real mic pipeline', async ({ page }) => {
  await page.goto('/practice/tuner');
  await page.getByRole('button', { name: 'Start listening' }).click();
  await expect(page.getByText('Perfect! Your G string is in tune.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /G\s*In tune ✓/ })).toBeVisible();
});
