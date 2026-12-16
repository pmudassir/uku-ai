import { expect, test } from '@playwright/test';

test('pasted lyrics are saved on the device and survive a reload', async ({ page }) => {
  await page.goto('/songs/tum-hi-ho');
  await page.getByRole('button', { name: 'Add lyrics' }).click();
  await page.getByRole('textbox', { name: 'Your lyrics' }).fill('C        G\nmy test line');
  await page.getByRole('button', { name: 'Save lyrics' }).click();
  await expect(page.locator('.lyrics-view')).toHaveText('C        G\nmy test line');

  await page.reload();
  await expect(page.locator('.lyrics-view')).toHaveText('C        G\nmy test line');

  await page.goto('/songs/tum-hi-ho');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Add lyrics' })).toBeVisible();
});

test('songs with built-in lyrics show them, with no paste box', async ({ page }) => {
  for (const [path, words] of [['/songs/twinkle', 'Twinkle, twinkle,'], ['/songs/perfect', 'I found a love']] as const) {
    await page.goto(path);
    await expect(page.getByText(words).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add lyrics' })).toHaveCount(0);
  }
});
