import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function openScene(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto('/#/play');
  expect(response?.ok()).toBe(true);
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  const canvas = warehouse.locator('canvas');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  return { canvas, errors };
}

async function value(canvas: Locator, attribute: string): Promise<number> {
  const raw = await canvas.getAttribute('data-' + attribute);
  if (raw === null) throw new Error('Missing physics measurement: ' + attribute);
  return Number(raw);
}

test('D05-T01 lift controls, hold, camera and focus-loss cleanup', async ({ page }) => {
  const { canvas, errors } = await openScene(page);
  await page.keyboard.down('z');
  await expect(canvas).toHaveAttribute('data-lift-input', '1');
  await expect.poll(() => value(canvas, 'fork-height')).toBeGreaterThan(0.45);
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await expect(canvas).toHaveAttribute('data-lift-input', '1');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await page.keyboard.up('z');
  const heldTarget = await value(canvas, 'lift-target');
  await expect.poll(async () => Math.abs(await value(canvas, 'fork-height') - heldTarget)).toBeLessThan(0.08);
  expect(await value(canvas, 'lift-target')).toBe(heldTarget);

  await page.keyboard.down('x');
  await expect(canvas).toHaveAttribute('data-lift-input', '-1');
  await expect.poll(() => value(canvas, 'fork-height')).toBeLessThan(0.045);
  await page.keyboard.up('x');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('D05-T02 / D05-T04 keyboard pickup, transport, placement and withdrawal', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const { canvas, errors } = await openScene(page);
  await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.045);
  // Start aligned; inch forward from the initial spawn and brake.
  await page.keyboard.down('w');
  await expect.poll(() => value(canvas, 'forklift-x'), { intervals: [20, 40, 50] }).toBeGreaterThan(-0.88);
  await page.keyboard.down('Space');
  await page.keyboard.up('w');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.10);
  const relativeX = await value(canvas, 'pallet-x') - await value(canvas, 'forklift-x');
  expect(relativeX).toBeGreaterThan(0.95);
  expect(relativeX).toBeLessThan(1.56);

  await page.keyboard.down('z');
  await expect.poll(() => value(canvas, 'pallet-y')).toBeGreaterThan(0.88);
  await page.keyboard.up('z');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await page.keyboard.up('Space');

  const start = await value(canvas, 'pallet-x');
  await page.keyboard.down('w');
  await expect.poll(() => value(canvas, 'pallet-x')).toBeGreaterThan(start + 0.35);
  await page.keyboard.down('Space');
  await page.keyboard.up('w');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.10);
  expect(await value(canvas, 'pallet-y')).toBeGreaterThan(0.78);
  await testInfo.attach('D05-carried-pallet', { body: await canvas.screenshot(), contentType: 'image/png' });

  await page.keyboard.down('x');
  await expect.poll(() => value(canvas, 'fork-height')).toBeLessThan(0.04);
  await page.keyboard.up('x');
  await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.05);
  const placed = await value(canvas, 'pallet-x');
  const vehicleX = await value(canvas, 'forklift-x');
  await page.keyboard.up('Space');
  await page.keyboard.down('s');
  await expect.poll(() => value(canvas, 'forklift-x')).toBeLessThan(vehicleX - 0.75);
  await page.keyboard.up('s');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  expect(Math.abs(await value(canvas, 'pallet-x') - placed)).toBeLessThan(0.16);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
