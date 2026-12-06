import { expect, test } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';
import { STICK_TRAVEL_FRACTION } from '../../src/touch/joystickMath';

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

async function moveStick(cdp: CDPSession, stick: Locator, x: number, y: number, ...others: Locator[]) {
  const box = await stick.boundingBox();
  if (!box) throw new Error('Thumbstick has no layout');
  const radius = Math.min(box.width, box.height) * STICK_TRAVEL_FRACTION;
  const points = [{ x: box.x + box.width / 2 + x * radius, y: box.y + box.height / 2 + y * radius, id: 1 }];
  for (let i = 0; i < others.length; i++) {
    const other = await others[i].boundingBox();
    if (!other) throw new Error('Control has no layout');
    points.push({ x: other.x + other.width / 2, y: other.y + other.height / 2, id: i + 2 });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points });
}

async function startStick(cdp: CDPSession, stick: Locator, x: number, y: number, ...others: Locator[]) {
  await startTouch(cdp, stick, ...others);
  await moveStick(cdp, stick, x, y, ...others);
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
  await expect(page.getByTestId('keyboard-controls')).toHaveCount(0);
  const buttons = page.getByTestId('warehouse').getByRole('button');
  expect(await buttons.count()).toBe(8);
  const stick = page.getByTestId('movement-thumbstick');
  const stickBounds = await stick.boundingBox();
  expect(stickBounds).not.toBeNull();
  expect(stickBounds!.width).toBeGreaterThanOrEqual(92);
  expect(stickBounds!.height).toBeGreaterThanOrEqual(92);
  const quality = page.getByRole('combobox', { name: 'Graphics quality' });
  await expect(quality).toBeVisible();
  for (const button of [...await buttons.all(), stick, quality]) {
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
  const stick = page.getByTestId('movement-thumbstick');
  const raise = page.getByRole('button', { name: 'Raise forks (hold)', exact: true });
  const precision = page.getByRole('button', { name: 'Precision mode', exact: true });
  try {
    await precision.tap();
    await expect(canvas).toHaveAttribute('data-drive-precision', 'true');
    await startStick(cdp, stick, -0.85, -0.85, raise);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeGreaterThan(0.6);
    await expect.poll(() => value(canvas, 'drive-steer')).toBeGreaterThan(0.6);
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

    await startStick(cdp, stick, 0, -1.15, raise);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeGreaterThan(0.98);
    await endTouch(cdp, true);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(canvas).toHaveAttribute('data-lift-input', '0');

    await startStick(cdp, stick, 0, -1.15);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeGreaterThan(0.98);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(precision).toHaveAttribute('aria-pressed', 'false');
    await endTouch(cdp);

    await startStick(cdp, stick, 0, -1.15);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeGreaterThan(0.98);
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
    await startStick(cdp, stick, 0, -1.15);
    await expect(stick).toHaveAttribute('data-stick-held', 'true');
    await endTouch(cdp);
    await expect(stick).toHaveAttribute('data-stick-held', 'false');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
    await page.keyboard.up('w');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');

    // Reset must clear a held touch even before that finger is lifted.
    await startStick(cdp, stick, 0, -1.15, raise);
    await expect(canvas).toHaveAttribute('data-lift-input', '1');
    await page.getByRole('button', { name: 'Reset level' }).evaluate((element) => (element as HTMLButtonElement).click());
    await expect(canvas).toHaveAttribute('data-reset-epoch', '2');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(canvas).toHaveAttribute('data-lift-input', '0');
    await endTouch(cdp);
    await startStick(cdp, stick, 0, -1.15);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeGreaterThan(0.98);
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
  const stick = page.getByTestId('movement-thumbstick');
  const brake = page.getByRole('button', { name: 'Brake (hold)', exact: true });
  const raise = page.getByRole('button', { name: 'Raise forks (hold)', exact: true });
  const lower = page.getByRole('button', { name: 'Lower forks (hold)', exact: true });
  async function holdUntil(button: Locator, condition: () => Promise<void>) {
    await startTouch(cdp, button);
    try { await condition(); } finally { await endTouch(cdp); }
  }
  async function driveUntil(direction: -1 | 1, condition: () => Promise<void>) {
    await startStick(cdp, stick, 0, -direction * 1.15);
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
    await driveUntil(1, async () => {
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
    await driveUntil(1, async () => {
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
    await driveUntil(-1, async () => {
      await expect.poll(() => value(canvas, 'forklift-x')).toBeLessThan(vehicleX - 0.75);
    });
    await stop();
    expect(Math.abs(await value(canvas, 'pallet-x') - placed)).toBeLessThan(0.16);
    await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  } finally { await cdp.detach(); }
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('M05-T04 progressive touch speed, live drag, dead zone and recenter', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/#/play');
  const canvas = await gameReady(page);
  const cdp = await page.context().newCDPSession(page);
  const stick = page.getByTestId('movement-thumbstick');
  try {
    await page.getByRole('button', { name: 'Precision mode', exact: true }).tap();
    await startStick(cdp, stick, 0, 0.05);
    await expect(stick).toHaveAttribute('data-stick-held', 'true');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    // Keep the same touch captured and move from center to half reverse.
    await moveStick(cdp, stick, 0, 0.5);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeLessThan(-0.20);
    const partial = await value(canvas, 'drive-throttle');
    expect(partial).toBeGreaterThan(-0.38);
    await expect.poll(() => value(canvas, 'forklift-speed')).toBeLessThan(-0.10);
    expect(await value(canvas, 'forklift-speed')).toBeGreaterThan(-0.30);

    await moveStick(cdp, stick, 0, 1.2);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeLessThan(-0.98);
    await expect.poll(() => value(canvas, 'forklift-speed')).toBeLessThan(-0.43);
    expect(await value(canvas, 'forklift-speed')).toBeGreaterThan(-0.68);
    await moveStick(cdp, stick, 0, 0);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(stick).toHaveAttribute('data-stick-held', 'true');
    await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
    await moveStick(cdp, stick, 0.8, -0.8);
    await expect.poll(() => value(canvas, 'drive-throttle')).toBeGreaterThan(0.60);
    await expect.poll(() => value(canvas, 'drive-steer')).toBeLessThan(-0.60);
    await endTouch(cdp);
    await expect(stick).toHaveAttribute('data-stick-held', 'false');
    await expect(stick).toHaveAttribute('data-stick-x', '0.00000');
    await expect(stick).toHaveAttribute('data-stick-y', '0.00000');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
    await expect(canvas).toHaveAttribute('data-drive-steer', '0');
  } finally { await cdp.detach(); }
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('G01-T05 mobile camera mode switching keeps touch controls and the current world', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/#/play');
  const canvas = await gameReady(page);
  await expect(canvas).toHaveAttribute('data-warehouse-art', 'g03');
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-profile', 'touch');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-size', '1024x1024');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-lights', '1');
  await expect(canvas).toHaveAttribute('data-lighting-fixture-lights', '2');
  await expect(canvas).toHaveAttribute('data-advanced-lighting-version', 'g05');
  await expect(canvas).toHaveAttribute('data-lighting-headlights', '2');
  await expect(canvas).toHaveAttribute('data-lighting-headlight-shadows', '0');
  await expect(canvas).toHaveAttribute('data-lighting-tone-mapping', 'aces');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-status', /^(ready|fallback)$/);
  const reflectionId = await canvas.getAttribute('data-lighting-reflection-id');
  const contactId = await canvas.getAttribute('data-lighting-contact-texture-id');
  const shadowMap = await canvas.getAttribute('data-lighting-shadow-map-id');
  await expect(canvas).toHaveAttribute('data-art-architecture', 'cutaway');
  await expect(canvas).toHaveAttribute('data-art-texture-count', '8');
  const changeView = page.getByRole('button', { name: 'Switch camera view' });
  const left = page.getByRole('button', { name: 'Rotate camera left' });
  const right = page.getByRole('button', { name: 'Rotate camera right' });
  const epoch = await canvas.getAttribute('data-reset-epoch');
  const build = await canvas.getAttribute('data-visual-build');
  await changeView.tap();
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expect(canvas).toHaveAttribute('data-art-architecture', 'interior');
  await expect(canvas).toHaveAttribute('data-art-overhead', 'visible');
  await expect(canvas).toHaveAttribute('data-camera-projection', 'perspective');
  await expect(left).toBeDisabled();
  await expect(right).toBeDisabled();
  await changeView.tap();
  await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  await expect(canvas).toHaveAttribute('data-camera-hidden-parts', '2');
  await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  await expect.poll(() => canvas.evaluate((element) => {
    const [width, height] = (element.getAttribute('data-camera-viewport') ?? '').split('x').map(Number);
    return Math.abs(width - element.clientWidth) <= 1 && Math.abs(height - element.clientHeight) <= 1;
  })).toBe(true);
  await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', shadowMap!);
  await expect(canvas).toHaveAttribute('data-lighting-reflection-id', reflectionId!);
  await expect(canvas).toHaveAttribute('data-lighting-contact-texture-id', contactId!);
  await testInfo.attach('G01-phone-driver', { body: await page.screenshot(), contentType: 'image/png' });
  await expect(page.getByTestId('movement-thumbstick')).toBeVisible();
  await changeView.tap();
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expect(canvas).toHaveAttribute('data-art-architecture', 'cutaway');
  await expect(canvas).toHaveAttribute('data-art-overhead', 'hidden');
  await expect(canvas).toHaveAttribute('data-camera-hidden-parts', '0');
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  await expect(left).toBeEnabled();
  await expect(right).toBeEnabled();
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', shadowMap!);
  await assertLayout(page, canvas);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('G07-T05 mobile quality presets preserve touch HUD, orientation and camera state', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/#/play');
  const canvas = await gameReady(page);
  const quality = page.getByRole('combobox', { name: 'Graphics quality' });
  await expect(quality).toHaveValue('auto');
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'medium');
  await quality.selectOption('low');
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'low');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-size', 'disabled');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-status', 'disabled');
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await assertLayout(page, canvas);
    await expect(canvas).toHaveAttribute('data-graphics-quality', 'low');
    await testInfo.attach('G07-low-' + viewport.width + 'x' + viewport.height, { body: await page.screenshot(), contentType: 'image/png' });
  }
  const epoch = await canvas.getAttribute('data-reset-epoch');
  const build = await canvas.getAttribute('data-visual-build');
  await page.getByRole('button', { name: 'Switch camera view' }).tap();
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await quality.selectOption('high');
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'high');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-size', '2048x2048');
  await expect(canvas).toHaveAttribute('data-lighting-headlights', '2');
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  await expect(page.getByTestId('movement-thumbstick')).toBeVisible();
  await quality.selectOption('auto');
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'medium');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-size', '1024x1024');
  await page.getByRole('button', { name: 'Switch camera view' }).tap();
  await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
  await page.getByRole('button', { name: 'Switch camera view' }).tap();
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await assertLayout(page, canvas);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
