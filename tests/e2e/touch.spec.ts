import { expect, test } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

const signature = 'wheels-neon|forks-claw|cabin-robot|body-space|rear-battery';

async function gameReady(page: Page) {
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  await expect(warehouse).toHaveClass(/is-touch/);
  const canvas = warehouse.locator('canvas');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  await expect(page.locator('canvas')).toHaveCount(1);
  return canvas;
}

async function value(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing measurement: ' + name);
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error('Invalid measurement: ' + name);
  return n;
}

async function startTouch(cdp: CDPSession, ...controls: Locator[]) {
  const points = [];
  for (let i = 0; i < controls.length; i++) {
    await expect(controls[i]).toBeVisible();
    const box = await controls[i].boundingBox();
    if (!box) throw new Error('Control has no layout');
    points.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id: i + 1 });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
}

async function endTouch(cdp: CDPSession, cancel = false) {
  await cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
}

async function assertLayout(page: Page, canvas: Locator) {
  await expect.poll(() => canvas.evaluate((element) => {
    const [width, height] = (element.getAttribute('data-camera-viewport') ?? '').split('x').map(Number);
    return Math.abs(width - element.clientWidth) <= 1 && Math.abs(height - element.clientHeight) <= 1;
  })).toBe(true);
  const viewport = page.viewportSize()!;
  const stage = await canvas.boundingBox();
  expect(stage).not.toBeNull();
  expect(stage!.width).toBeGreaterThan(100);
  expect(stage!.height).toBeGreaterThan(100);
  const buttons = page.getByTestId('warehouse').getByRole('button');
  expect(await buttons.count()).toBe(15);
  for (const button of await buttons.all()) {
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(43);
    expect(box!.height).toBeGreaterThanOrEqual(43);
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.y).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
    const overlap = Math.min(box!.x + box!.width, stage!.x + stage!.width) - Math.max(box!.x, stage!.x) > 1 &&
      Math.min(box!.y + box!.height, stage!.y + stage!.height) - Math.max(box!.y, stage!.y) > 1;
    expect(overlap).toBe(false);
  }
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);
}

test('M02-T01 responsive phone/tablet workshop and gameplay, preserved build', async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.goto('/');
  const workshop = page.getByTestId('workshop');
  const preview = workshop.locator('canvas');
  await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(preview).toHaveAttribute('data-preview-framed', 'true');
    await expect.poll(() => preview.evaluate((element) => {
      const [width, height] = (element.getAttribute('data-preview-viewport') ?? '').split('x').map(Number);
      return Math.abs(width - element.clientWidth) <= 1 && Math.abs(height - element.clientHeight) <= 1;
    })).toBe(true);
    const size = await workshop.evaluate((element) => ({ width: element.clientWidth, content: element.scrollWidth }));
    expect(size.content).toBeLessThanOrEqual(size.width + 1);
    await testInfo.attach('workshop-' + width + 'x' + height, { body: await page.screenshot(), contentType: 'image/png' });
  }
  await workshop.getByRole('button', { name: 'Robot preset', exact: true }).tap();
  await expect(preview).toHaveAttribute('data-visual-build', signature);
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).tap();
  const canvas = await gameReady(page);
  await expect(canvas).toHaveAttribute('data-visual-build', signature);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await assertLayout(page, canvas);
    await testInfo.attach('game-' + width + 'x' + height, { body: await page.screenshot(), contentType: 'image/png' });
  }
  await page.getByRole('link', { name: 'Workshop', exact: true }).tap();
  await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
  await expect(preview).toHaveAttribute('data-visual-build', signature);
  await page.reload();
  await expect(preview).toHaveAttribute('data-visual-build', signature);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('M01-T03 real multi-touch holds, camera, precision and cancellation', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/#/play');
  const canvas = await gameReady(page);
  const cdp = await page.context().newCDPSession(page);
  const forwardLeft = page.getByRole('button', { name: 'Forward and steer left (hold)', exact: true });
  const forward = page.getByRole('button', { name: 'Drive forward (hold)', exact: true });
  const raise = page.getByRole('button', { name: 'Raise forks (hold)', exact: true });
  const precision = page.getByRole('button', { name: 'Precision mode', exact: true });
  try {
    await precision.tap();
    await expect(canvas).toHaveAttribute('data-drive-precision', 'true');
    await startTouch(cdp, forwardLeft, raise);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await expect(canvas).toHaveAttribute('data-drive-steer', '1');
    await expect(canvas).toHaveAttribute('data-lift-input', '1');
    await expect.poll(() => value(canvas, 'lift-target')).toBeGreaterThan(0.05);
    await expect.poll(() => value(canvas, 'forklift-wheel-angle')).not.toBe(0);
    await endTouch(cdp);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(canvas).toHaveAttribute('data-drive-steer', '0');
    await expect(canvas).toHaveAttribute('data-lift-input', '0');
    await expect(precision).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Rotate camera right' }).tap();
    await expect(canvas).toHaveAttribute('data-camera-angle', '1');
    await page.getByRole('button', { name: 'Rotate camera left' }).tap();
    await expect(canvas).toHaveAttribute('data-camera-angle', '0');

    await startTouch(cdp, forward, raise);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await endTouch(cdp, true);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(canvas).toHaveAttribute('data-lift-input', '0');

    await startTouch(cdp, forward);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(precision).toHaveAttribute('aria-pressed', 'false');
    await endTouch(cdp);

    await startTouch(cdp, forward);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await endTouch(cdp, true);
    await assertLayout(page, canvas);
    await page.getByRole('button', { name: 'Reset level' }).tap();
    await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
    await expect(canvas).toHaveAttribute('data-camera-angle', '0');
    await expect.poll(async () => Math.abs(await value(canvas, 'forklift-x') + 1.4)).toBeLessThan(0.03);
    await expect.poll(async () => Math.abs(await value(canvas, 'fork-height'))).toBeLessThan(0.04);
    // Physical keyboard remains usable on a touch-capable device.
    // Releasing the touch owner cannot release the independent keyboard owner.
    await page.keyboard.down('w');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await startTouch(cdp, forward);
    await expect(forward).toHaveAttribute('aria-pressed', 'true');
    await endTouch(cdp);
    await expect(forward).toHaveAttribute('aria-pressed', 'false');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await page.keyboard.up('w');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');

    // Reset must clear a held touch even before that finger is lifted.
    await startTouch(cdp, forward, raise);
    await expect(canvas).toHaveAttribute('data-lift-input', '1');
    await page.getByRole('button', { name: 'Reset level' }).evaluate((element) => (element as HTMLButtonElement).click());
    await expect(canvas).toHaveAttribute('data-reset-epoch', '2');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(canvas).toHaveAttribute('data-lift-input', '0');
    await endTouch(cdp);
    await startTouch(cdp, forward);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await endTouch(cdp);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  } finally { await cdp.detach(); }
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('M03-T01 touch-only physical cargo pickup, transport and release', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/#/play');
  const canvas = await gameReady(page);
  const cdp = await page.context().newCDPSession(page);
  const forward = page.getByRole('button', { name: 'Drive forward (hold)', exact: true });
  const reverse = page.getByRole('button', { name: 'Reverse (hold)', exact: true });
  const brake = page.getByRole('button', { name: 'Brake (hold)', exact: true });
  const raise = page.getByRole('button', { name: 'Raise forks (hold)', exact: true });
  const lower = page.getByRole('button', { name: 'Lower forks (hold)', exact: true });
  async function holdUntil(button: Locator, condition: () => Promise<void>) {
    await startTouch(cdp, button);
    try { await condition(); } finally { await endTouch(cdp); }
  }
  async function stop() {
    await holdUntil(brake, async () => {
      await expect(canvas).toHaveAttribute('data-drive-brake', 'true');
      await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.10);
    });
  }
  try {
    await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.045);
    await page.getByRole('button', { name: 'Precision mode', exact: true }).tap();
    await holdUntil(forward, async () => {
      await expect.poll(() => value(canvas, 'forklift-x'), { intervals: [20, 35, 40] }).toBeGreaterThan(-0.49);
    });
    await stop();
    const gap = await value(canvas, 'pallet-x') - await value(canvas, 'forklift-x');
    expect(gap).toBeGreaterThan(0.95);
    expect(gap).toBeLessThan(1.56);
    await holdUntil(raise, async () => {
      await expect.poll(() => value(canvas, 'pallet-y'), { timeout: 20_000 }).toBeGreaterThan(0.88);
    });
    const start = await value(canvas, 'pallet-x');
    await holdUntil(forward, async () => {
      await expect.poll(() => value(canvas, 'pallet-x')).toBeGreaterThan(start + 0.35);
    });
    await stop();
    expect(await value(canvas, 'pallet-y')).toBeGreaterThan(0.78);
    await testInfo.attach('touch-cargo', { body: await canvas.screenshot(), contentType: 'image/png' });
    await holdUntil(lower, async () => {
      await expect.poll(() => value(canvas, 'fork-height'), { timeout: 20_000 }).toBeLessThan(0.04);
    });
    await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.05);
    const placed = await value(canvas, 'pallet-x');
    const vehicleX = await value(canvas, 'forklift-x');
    await holdUntil(reverse, async () => {
      await expect.poll(() => value(canvas, 'forklift-x')).toBeLessThan(vehicleX - 0.75);
    });
    await stop();
    expect(Math.abs(await value(canvas, 'pallet-x') - placed)).toBeLessThan(0.16);
    await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  } finally { await cdp.detach(); }
  await expect(page.getByRole('alert')).toHaveCount(0);
});
