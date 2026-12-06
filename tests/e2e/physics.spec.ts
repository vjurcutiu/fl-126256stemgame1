import { expect, test } from '@playwright/test';

test('D03-T01 / D03-T05 physics initializes and rendered cargo settles', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto('/#/play');
  expect(response?.ok()).toBe(true);
  const warehouse = page.getByTestId('warehouse');
  const canvas = warehouse.locator('canvas');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  await expect.poll(async () => Number(await canvas.getAttribute('data-physics-steps')), {
    timeout: 25_000,
  }).toBeGreaterThanOrEqual(90);

  // Values come from the rendered mesh, not from hardcoded spawn coordinates.
  await expect.poll(async () => {
    const y = Number(await canvas.getAttribute('data-cargo-blue-y'));
    return Math.abs(y - 0.325);
  }, { timeout: 15_000 }).toBeLessThan(0.04);
  const before = Number(await canvas.getAttribute('data-physics-steps'));
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await expect.poll(async () => Number(await canvas.getAttribute('data-physics-steps')))
    .toBeGreaterThan(before);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
