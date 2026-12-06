import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function openScene(page: Page) {
  const response = await page.goto('/#/play');
  expect(response?.ok()).toBe(true);
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  return warehouse.locator('canvas');
}

async function expectAngle(canvas: Locator, angle: number) {
  await expect(canvas).toHaveAttribute('data-camera-moving', 'false');
  await expect(canvas).toHaveAttribute('data-camera-angle', String(angle));
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
}

test('D02-T02 keyboard rotation, reversal, and rapid input', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const canvas = await openScene(page);
  await expectAngle(canvas, 0);

  await page.keyboard.press('e');
  await expectAngle(canvas, 1);
  await page.keyboard.press('q');
  await expectAngle(canvas, 0);
  await page.keyboard.press('q');
  await expectAngle(canvas, 3);

  // A double press should turn 180 degrees continuously. Five presses in
  // the same browser task should produce exactly the same bounded rotation.
  // Deliver the burst atomically to eliminate machine-dependent input gaps.
  for (const [code, count, angle] of [['KeyE', 2, 1], ['KeyQ', 5, 3]] as const) {
    await page.evaluate(({ keyCode, count }) => {
      for (let i = 0; i < count; i++) {
        const init = { code: keyCode, key: keyCode.slice(-1).toLowerCase(), bubbles: true, cancelable: true };
        window.dispatchEvent(new KeyboardEvent('keydown', init));
        window.dispatchEvent(new KeyboardEvent('keyup', init));
      }
    }, { keyCode: code, count });
    await expectAngle(canvas, angle);
    // Keep observing the running scene after the burst. A queued rotation
    // must not start after the initial transition has settled.
    const steps = Number(await canvas.getAttribute('data-physics-steps'));
    await expect.poll(async () => Number(await canvas.getAttribute('data-physics-steps')))
      .toBeGreaterThanOrEqual(steps + 90);
    await expectAngle(canvas, angle);
  }

  await page.keyboard.press('e');
  await page.keyboard.press('q');
  await expectAngle(canvas, 3);

  await page.keyboard.down('e');
  await page.keyboard.down('e'); // Auto-repeat is deliberately ignored.
  await page.keyboard.up('e');
  await expectAngle(canvas, 0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('D02-T03 four rendered views and desktop resize', async ({ page }, testInfo) => {
  const canvas = await openScene(page);
  await expectAngle(canvas, 0);
  const images: Buffer[] = [];

  for (let angle = 0; angle < 4; angle++) {
    if (angle > 0) await page.keyboard.press('e');
    await expectAngle(canvas, angle);
    const image = await canvas.screenshot();
    for (const previous of images) expect(image.equals(previous)).toBe(false);
    images.push(image);
    await testInfo.attach('warehouse-angle-' + angle, { body: image, contentType: 'image/png' });
  }

  await page.keyboard.press('e');
  await expectAngle(canvas, 0);
  await page.setViewportSize({ width: 900, height: 600 });
  await expect.poll(async () => (await canvas.boundingBox())?.width).toBe(900);
  await expectAngle(canvas, 0);
  await page.keyboard.press('e');
  await expectAngle(canvas, 1);
  await testInfo.attach('warehouse-resized-angle-1', {
    body: await canvas.screenshot(),
    contentType: 'image/png',
  });
});
