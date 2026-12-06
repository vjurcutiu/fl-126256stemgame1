import { expect, test } from '@playwright/test';

test('D01-T01 / D01-T02 @smoke production gameplay scene renders at direct entry', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const response = await page.goto('/#/play');
  expect(response?.ok()).toBe(true);

  const warehouse = page.getByTestId('warehouse');
  const canvas = warehouse.locator('canvas');
  await expect(warehouse).toBeVisible();
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeVisible();
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  await expect(page.getByRole('alert')).toHaveCount(0);

  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.width).toBeGreaterThan(0);
  expect(bounds!.height).toBeGreaterThan(0);
  const dimensions = await canvas.evaluate((element) => {
    const surface = element as HTMLCanvasElement;
    return { width: surface.width, height: surface.height };
  });
  expect(dimensions.width).toBeGreaterThan(0);
  expect(dimensions.height).toBeGreaterThan(0);
  await expect(page.getByRole('button')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Reset level' })).toBeEnabled();
  await expect(page.getByTestId('keyboard-controls')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Switch camera view' })).toBeEnabled();
  await expect(page.getByRole('combobox', { name: 'Graphics quality' })).toHaveValue('auto');
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'high');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expect(page.getByRole('link', { name: 'Workshop', exact: true })).toHaveAttribute('href', '#/workshop');

  await testInfo.attach('D01-warehouse', {
    body: await canvas.screenshot(),
    contentType: 'image/png',
  });
  expect(errors).toEqual([]);
});
