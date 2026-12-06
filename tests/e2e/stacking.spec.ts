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
  return { canvas, errors };
}

async function values(canvas: Locator, keys: string[]) {
  // Read a coherent rendered snapshot, not multiple different frames.
  return canvas.evaluate((element, names) => names.map((name) => {
    const raw = element.getAttribute('data-' + name);
    if (raw === null) throw new Error('Missing measurement: ' + name);
    const result = Number(raw);
    if (!Number.isFinite(result)) throw new Error('Invalid measurement: ' + name);
    return result;
  }), keys);
}

async function value(canvas: Locator, name: string) {
  return (await values(canvas, [name]))[0];
}

test('D06-T05 R resets while driving, lifting and rotating', async ({ page }) => {
  const { canvas, errors } = await openScene(page);
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await page.keyboard.down('w');
  await page.keyboard.down('z');
  await expect.poll(() => value(canvas, 'forklift-x')).toBeGreaterThan(-1.22);
  await expect.poll(() => value(canvas, 'lift-target')).toBeGreaterThan(0.15);
  await page.keyboard.press('e');
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-reset-reason', 'manual');
  await expect(canvas).toHaveAttribute('data-camera-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-camera-angle', '0');
  await expect(canvas).toHaveAttribute('data-camera-moving', 'false');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-drive-steer', '0');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-x') + 1.4)).toBeLessThan(0.03);
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-z') - 0.8)).toBeLessThan(0.03);
  await expect.poll(async () => Math.abs(await value(canvas, 'fork-height'))).toBeLessThan(0.04);
  expect(await value(canvas, 'lift-target')).toBe(0);
  expect(Math.abs(await value(canvas, 'pallet-x') - 0.85)).toBeLessThan(0.04);
  expect(Math.abs(await value(canvas, 'base-pallet-x') - 3.45)).toBeLessThan(0.04);
  // Still-held keys must not restart movement due to OS auto-repeat.
  await page.keyboard.down('w');
  await page.keyboard.down('z');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await page.keyboard.up('w');
  await page.keyboard.up('z');
  await page.keyboard.down('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
  await page.keyboard.up('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  expect(errors).toEqual([]);
});

test('D06-T01 keyboard-driven physical stacking and withdrawal', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const { canvas, errors } = await openScene(page);
  await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.05);
  await page.keyboard.down('w');
  await expect.poll(() => value(canvas, 'forklift-x'), { intervals: [20, 40, 50] }).toBeGreaterThan(-0.88);
  await page.keyboard.down('Space');
  await page.keyboard.up('w');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);

  await page.keyboard.down('z');
  await expect.poll(() => value(canvas, 'lift-target')).toBeGreaterThanOrEqual(1.249);
  await page.keyboard.up('z');
  await expect.poll(() => value(canvas, 'pallet-y')).toBeGreaterThan(1.39);
  await page.keyboard.up('Space');

  await page.keyboard.down('w');
  await expect.poll(async () => {
    const [x, target, speed] = await values(canvas, ['pallet-x', 'base-pallet-x', 'forklift-speed']);
    return x + Math.max(0, speed) ** 2 / 16 + 0.06 - target;
  }, { intervals: [20, 35, 40] }).toBeGreaterThanOrEqual(0);
  await page.keyboard.down('Space');
  await page.keyboard.up('w');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  const [x, base] = await values(canvas, ['pallet-x', 'base-pallet-x']);
  expect(Math.abs(x - base)).toBeLessThan(0.23);

  await page.keyboard.down('x');
  await expect.poll(() => value(canvas, 'lift-target'), { intervals: [20, 30, 40] }).toBeLessThan(0.84);
  await page.keyboard.up('x');
  await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 1.29)).toBeLessThan(0.09);
  const placed = await value(canvas, 'pallet-x');
  const oldX = await value(canvas, 'forklift-x');
  await page.keyboard.up('Space');
  await page.keyboard.down('s');
  await expect.poll(() => value(canvas, 'forklift-x')).toBeLessThan(oldX - 0.85);
  await page.keyboard.up('s');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  expect(Math.abs(await value(canvas, 'pallet-y') - 1.29)).toBeLessThan(0.09);
  expect(Math.abs(await value(canvas, 'pallet-x') - placed)).toBeLessThan(0.15);
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await testInfo.attach('D06-two-pallet-stack', { body: await canvas.screenshot(), contentType: 'image/png' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
