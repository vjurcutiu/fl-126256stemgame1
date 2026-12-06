import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const classic = 'wheels-classic|forks-classic|cabin-classic|body-classic|rear-classic';
const monster = 'wheels-monster|forks-brick|cabin-bubble|body-brick|rear-booster';
const robot = 'wheels-neon|forks-claw|cabin-robot|body-space|rear-battery';

async function openWorkshop(page: Page) {
  await page.goto('/');
  const workshop = page.getByTestId('workshop');
  const canvas = workshop.locator('canvas');
  await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
  await expect(canvas).toHaveAttribute('data-visual-build', classic);
  await expect(canvas).toHaveAttribute('data-preview-framed', 'true');
  await expect(page.locator('canvas')).toHaveCount(1);
  return { workshop, canvas };
}

async function settled(canvas: Locator) {
  await expect(canvas).toHaveAttribute('data-preview-moving', 'false');
  await expect(canvas).toHaveAttribute('data-preview-lift-moving', 'false');
  await expect(canvas).toHaveAttribute('data-preview-framed', 'true');
}

async function metric(canvas: Locator, attribute: string) {
  const raw = await canvas.getAttribute('data-preview-' + attribute);
  if (raw === null || raw.trim() === '') throw new Error('Missing preview metric: ' + attribute);
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error('Non-finite preview metric: ' + attribute);
  return value;
}

test('C05-T01 studio framing, presets, drag and visual fork motion', async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { workshop, canvas } = await openWorkshop(page);
  for (const [label, signature, width, height] of [
    ['Classic', classic, 900, 600],
    ['Monster', monster, 1280, 800],
    ['Robot', robot, 1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    const button = workshop.getByRole('button', { name: label + ' preset', exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas).toHaveAttribute('data-visual-build', signature);
    // Verify that the updated camera is fitted to the actual new canvas.
    await expect.poll(() => canvas.evaluate((element) => {
      const [w, h] = (element.getAttribute('data-preview-viewport') ?? '').split('x').map(Number);
      return Math.abs(w - element.clientWidth) <= 1 && Math.abs(h - element.clientHeight) <= 1;
    })).toBe(true);
    await settled(canvas);
    const dimensions = await workshop.evaluate((element) => ({ width: element.clientWidth, content: element.scrollWidth }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.width + 1);
    await expect(workshop.getByRole('link', { name: 'Play in the warehouse' })).toBeVisible();
    await testInfo.attach('C05-' + label + '-' + width + 'x' + height, {
      body: await page.screenshot(), contentType: 'image/png',
    });
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await canvas.scrollIntoViewIfNeeded();
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  const x = bounds!.x + bounds!.width * 0.45;
  const y = bounds!.y + bounds!.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y, { steps: 8 });
  await page.mouse.up();
  await settled(canvas);
  expect(await metric(canvas, 'yaw')).toBeGreaterThan(0.4);
  await workshop.getByRole('button', { name: 'Raise forks', exact: true }).click();
  await settled(canvas);
  await expect(canvas).toHaveAttribute('data-preview-lift-height', '0.65000');
  await expect(canvas).toHaveAttribute('data-visual-build', robot);
  await testInfo.attach('C05-robot-raised', { body: await canvas.screenshot(), contentType: 'image/png' });
  await workshop.getByRole('button', { name: 'Reset view', exact: true }).click();
  await settled(canvas);
  await expect(canvas).toHaveAttribute('data-preview-yaw', '0.00000');
  await expect(canvas).toHaveAttribute('data-preview-lift-height', '0.00000');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('C05-T02 keyboard controls, persisted preset and reduced motion', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { workshop, canvas } = await openWorkshop(page);
  await expect(canvas).toHaveAttribute('data-preview-reduced-motion', 'true');
  const preset = workshop.getByRole('button', { name: 'Robot preset', exact: true });
  await preset.focus();
  await page.keyboard.press('Enter');
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-visual-build', robot);
  await expect(workshop.getByRole('region', { name: 'Live forklift preview' }).getByText('Robot build', { exact: true })).toBeVisible();
  const wheels = workshop.getByRole('tab', { name: 'Wheels', exact: true });
  await wheels.focus();
  await page.keyboard.press('ArrowRight');
  const forks = workshop.getByRole('tab', { name: 'Forks', exact: true });
  await expect(forks).toBeFocused();
  await expect(forks).toHaveAttribute('aria-selected', 'true');
  const option = workshop.locator('[data-asset-id="forks-brick"]');
  await option.focus();
  await expect(option).toBeFocused();
  await page.keyboard.press('Space');
  await expect(option).toHaveAttribute('aria-pressed', 'true');
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  const custom = robot.replace('forks-claw', 'forks-brick');
  await expect(canvas).toHaveAttribute('data-visual-build', custom);
  await expect(workshop.getByText('Your custom build', { exact: true })).toBeVisible();
  expect(await option.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe('0s');

  const rotate = workshop.getByRole('button', { name: 'Rotate preview right' });
  await rotate.focus();
  await page.keyboard.press('Enter');
  await expect(canvas).toHaveAttribute('data-preview-yaw', '0.78540');
  await expect(canvas).toHaveAttribute('data-preview-moving', 'false');
  const raise = workshop.getByRole('button', { name: 'Raise forks', exact: true });
  await raise.focus();
  await page.keyboard.press('Enter');
  await expect(canvas).toHaveAttribute('data-preview-lift-height', '0.65000');
  await expect(canvas).toHaveAttribute('data-preview-lift-moving', 'false');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('stem-warehouse:forklift-build:v1') ?? '{}').slots?.forks)).toBe('forks-brick');

  // Preference changes must invalidate an idle demand-rendered scene.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toHaveAttribute('data-preview-reduced-motion', 'false');
  const reset = workshop.getByRole('button', { name: 'Reset build', exact: true });
  await reset.focus();
  await page.keyboard.press('Enter');
  await expect(canvas).toHaveAttribute('data-visual-build', classic);
  const play = workshop.getByRole('link', { name: 'Play in the warehouse' });
  await play.focus();
  await page.keyboard.press('Enter');
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  await expect(warehouse.locator('canvas')).toHaveAttribute('data-visual-build', classic);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('C05-T02 unavailable WebGL preserves assembly and saving', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        if (/^(webgl2?|experimental-webgl)$/.test(type)) return null;
        return Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto('/');
  const workshop = page.getByTestId('workshop');
  await expect(workshop.getByRole('alert')).toContainText('Preview unavailable');
  await expect(workshop).toHaveAttribute('data-preview-ready', 'false');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(workshop.getByRole('button', { name: 'Rotate preview left' })).toBeDisabled();
  await expect(workshop.getByRole('button', { name: 'Raise forks' })).toBeDisabled();
  const preset = workshop.getByRole('button', { name: 'Monster preset' });
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('stem-warehouse:forklift-build:v1') ?? '{}').slots?.rear)).toBe('rear-booster');
  await expect(workshop.getByTestId('build-save-status')).toHaveText('Saved on this device');
  await expect(workshop.getByRole('link', { name: 'Play in the warehouse' })).toHaveAttribute('href', '#/play');
});

test('C05-T03 demand rendering idles and repeated swaps stay within resource budgets', async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const { workshop, canvas } = await openWorkshop(page);
  async function observeIdle() {
    await settled(canvas);
    // These are deliberate observation windows, not guesses about when
    // the animation finishes. The previous assertion requires settlement.
    await page.waitForTimeout(500);
    const frames = await metric(canvas, 'frames');
    await page.waitForTimeout(500);
    expect(await metric(canvas, 'frames')).toBeLessThanOrEqual(frames + 1);
  }
  async function rotateAndRecord() {
    const before = await metric(canvas, 'frames');
    await workshop.getByRole('button', { name: 'Rotate preview right' }).click();
    await expect.poll(() => metric(canvas, 'frames')).toBeGreaterThan(before + 1);
    await settled(canvas);
    await observeIdle();
    const samples = JSON.parse(await canvas.getAttribute('data-preview-frame-samples') ?? '[]') as number[];
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every((value) => Number.isFinite(value) && value > 0)).toBe(true);
    const sorted = [...samples].sort((a, b) => a - b);
    return {
      samples,
      medianMs: sorted[Math.floor((sorted.length - 1) * 0.5)],
      p95Ms: sorted[Math.floor((sorted.length - 1) * 0.95)],
      drawCalls: await metric(canvas, 'draw-calls'),
      triangles: await metric(canvas, 'triangles'),
      geometries: await metric(canvas, 'geometries'),
      textures: await metric(canvas, 'textures'),
    };
  }
  await observeIdle();
  const baseline = await rotateAndRecord();
  const measurements = [{ build: 'classic-initial', ...baseline }];
  function expectBudget(measured: typeof baseline) {
    expect(measured.drawCalls).toBeGreaterThan(0);
    expect(measured.drawCalls).toBeLessThanOrEqual(320);
    expect(measured.triangles).toBeGreaterThan(0);
    expect(measured.triangles).toBeLessThanOrEqual(200_000);
    expect(measured.geometries).toBeLessThanOrEqual(180);
    expect(measured.textures).toBeLessThanOrEqual(8);
  }

  for (let cycle = 0; cycle < 3; cycle++) {
    for (const [label, signature] of [['Monster', monster], ['Robot', robot], ['Classic', classic]]) {
      await workshop.getByRole('button', { name: label + ' preset', exact: true }).click();
      await expect(canvas).toHaveAttribute('data-visual-build', signature);
      await settled(canvas);
      // Give R3F its scheduled idle-disposal opportunity, then trigger
      // a fresh actual render to read updated Three resource counters.
      await page.waitForTimeout(400);
      expect(await page.locator('canvas').count()).toBe(1);
      const measured = await rotateAndRecord();
      measurements.push({ build: label + '-' + cycle, ...measured });
      expectBudget(measured);
    }
  }

  const choices = [
    ['Wheels', 'wheels-icebreaker'], ['Forks', 'forks-truss'], ['Cabin', 'cabin-bubble'],
    ['Body', 'body-space'], ['Rear', 'rear-spool'],
  ];
  for (const [label, id] of choices) {
    await workshop.getByRole('tab', { name: label, exact: true }).click();
    await workshop.locator('[data-asset-id="' + id + '"]').click();
  }
  await expect(canvas).toHaveAttribute('data-visual-build', choices.map(([, id]) => id).join('|'));
  const detailed = await rotateAndRecord();
  expectBudget(detailed);
  measurements.push({ build: 'maximum-triangles', ...detailed });

  await workshop.getByRole('button', { name: 'Classic preset', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-visual-build', classic);
  const last = await rotateAndRecord();
  expectBudget(last);
  measurements.push({ build: 'classic-after-baked-parts', ...last });
  expect(last.geometries).toBeLessThanOrEqual(baseline.geometries + 20);
  expect(last.textures).toBeLessThanOrEqual(baseline.textures + 2);
  // Report actual browser cadence without a hardware-dependent CI FPS gate.
  await testInfo.attach('C05-preview-performance', {
    body: Buffer.from(JSON.stringify({ userAgent: await page.evaluate(() => navigator.userAgent), viewport: page.viewportSize(), measurements }, null, 2)),
    contentType: 'application/json',
  });
  await expect(page.getByRole('alert')).toHaveCount(0);
});
