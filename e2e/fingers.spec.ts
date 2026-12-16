import { expect, test } from '@playwright/test';

test('chord diagrams colour each finger and explain the colours', async ({ page }) => {
  await page.goto('/practice/chords/G');
  const legend = page.getByRole('list', { name: 'Which finger each colour means' });
  await expect(legend).toContainText('Index');
  await expect(legend).toContainText('Middle');
  await expect(legend).toContainText('Ring');
  await expect(legend).not.toContainText('Pinky');

  // G uses three fingers, so its three dots get three different colours.
  const fills = await page.locator('svg[role="img"] circle[r="12"]').evaluateAll((els) => els.map((e) => getComputedStyle(e).fill));
  expect(fills).toHaveLength(3);
  expect(new Set(fills).size).toBe(3);
});
