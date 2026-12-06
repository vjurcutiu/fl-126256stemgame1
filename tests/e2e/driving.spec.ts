import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function openScene(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  const canvas = warehouse.locator('canvas');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  return { canvas, errors };
}

async function value(canvas: Locator, attribute: string): Promise<number> {
  const raw = await canvas.getAttribute('data-' + attribute);
  if (raw === null) throw new Error('Missing vehicle measurement: ' + attribute);
  return Number(raw);
}

test('D04-T03 forward, brake, reverse and key release', async ({ page }) => {
  const { canvas, errors } = await openScene(page);
  const start = await value(canvas, 'forklift-x');
  await page.keyboard.down('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
  await expect.poll(() => value(canvas, 'forklift-x')).toBeGreaterThan(start + 0.45);
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-wheel-angle'))).toBeGreaterThan(0.05);

  await page.keyboard.down('Space');
  await expect(canvas).toHaveAttribute('data-drive-brake', 'true');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  await page.keyboard.up('w');
  await page.keyboard.up('Space');

  const stopped = await value(canvas, 'forklift-x');
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => value(canvas, 'forklift-x')).toBeLessThan(stopped - 0.35);
  await page.keyboard.up('ArrowDown');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('D04-T03 simultaneous steering, camera change and focus-loss cleanup', async ({ page }, testInfo) => {
  const { canvas, errors } = await openScene(page);
  await page.keyboard.down('w');
  await page.keyboard.down('a');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
  await expect(canvas).toHaveAttribute('data-drive-steer', '1');
  await expect.poll(() => value(canvas, 'forklift-yaw')).toBeGreaterThan(0.20);
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');

  // Exercise the same listener used on actual window focus loss.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-drive-steer', '0');
  await page.keyboard.up('w');
  await page.keyboard.up('a');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);

  await testInfo.attach('D04-driving-angle-1', { body: await canvas.screenshot(), contentType: 'image/png' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
