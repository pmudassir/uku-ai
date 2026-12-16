import { expect, test } from '@playwright/test';

for (const [path, heading] of [
  ['/', /Ready to play/],
  ['/learn', 'Learn'],
  ['/songs', 'Songs'],
  ['/songs/twinkle', 'Twinkle Twinkle Little Star'],
  ['/songs/perfect', 'Perfect'],
  ['/songs/arz-kiya-hai', 'Arz Kiya Hai'],
  ['/practice', 'Practice'],
  ['/practice/chords', 'Chords'],
  ['/practice/strum', 'Strumming'],
  ['/practice/switch', 'Chord switching'],
  ['/progress', 'Progress'],
  ['/settings', 'Settings'],
  ['/learn/tune', 'Tune your ukulele'],
] as const) {
  test(`renders ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

