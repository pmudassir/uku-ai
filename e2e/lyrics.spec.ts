import { expect, test } from '@playwright/test';

test('pasted lyrics are saved on the device and survive a reload', async ({ page }) => {
  await page.goto('/songs/kesariya');
  await page.getByRole('button', { name: 'Add lyrics' }).click();
  await page.getByRole('textbox', { name: 'Your lyrics' }).fill('C        G\nmy test line');
  await page.getByRole('button', { name: 'Save lyrics' }).click();
  await expect(page.locator('.lyrics-view')).toHaveText('C        G\nmy test line');

  await page.reload();
  await expect(page.locator('.lyrics-view')).toHaveText('C        G\nmy test line');
  await page.goto('/songs/perfect');
  await expect(page.getByRole('button', { name: 'Add lyrics' })).toBeVisible();

  await page.goto('/songs/kesariya');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Add lyrics' })).toBeVisible();
});

test('public-domain songs show their own lyrics, no paste box', async ({ page }) => {
  await page.goto('/songs/twinkle');
  await expect(page.getByText('Twinkle, twinkle,').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add lyrics' })).toHaveCount(0);
});
