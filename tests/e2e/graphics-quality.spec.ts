import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { graphicsBudget, GRAPHICS_STORAGE_KEY } from '../../src/scene/graphicsQuality';
import type { GraphicsQuality, GraphicsPreference } from '../../src/scene/graphicsQuality';

async function number(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing graphics signal: ' + name);
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error('Invalid graphics signal: ' + name);
  return n;
}

async function expectQuality(canvas: Locator, quality: GraphicsQuality, preference: GraphicsPreference) {
  const budget = graphicsBudget(quality);
  const shadows = budget.shadowMapSize > 0;
  await expect(canvas).toHaveAttribute('data-graphics-version', 'g07');
  await expect(canvas).toHaveAttribute('data-graphics-preference', preference);
  await expect(canvas).toHaveAttribute('data-graphics-quality', quality);
  await expect(canvas).toHaveAttribute('data-lighting-profile', budget.lightingProfile);
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-enabled', String(shadows));
  await expect(canvas).toHaveAttribute('data-lighting-shadow-lights', shadows ? '1' : '0');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-auto-update', String(shadows));
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-size', shadows ? budget.shadowMapSize + 'x' + budget.shadowMapSize : 'disabled');
  await expect(canvas).toHaveAttribute('data-lighting-fixture-lights', String(budget.fixtureLights));
  await expect(canvas).toHaveAttribute('data-lighting-headlights', String(budget.headlights));
  await expect(canvas).toHaveAttribute('data-lighting-headlight-shadows', '0');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-intensity', String(budget.reflectionIntensity));
  await expect(canvas).toHaveAttribute('data-lighting-tone-mapping', 'aces');
  await expect(canvas).toHaveAttribute('data-lighting-contact-planes', '6');
  if (quality === 'low') {
    await expect(canvas).toHaveAttribute('data-lighting-reflection-status', 'disabled');
    await expect(canvas).toHaveAttribute('data-lighting-reflection-id', 'none');
    await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', 'none');
    await expect(canvas).toHaveAttribute('data-lighting-reflection-ready', 'false');
    await expect.poll(() => number(canvas, 'graphics-dpr')).toBeCloseTo(0.85, 3);
  } else {
    await expect(canvas).toHaveAttribute('data-lighting-reflection-status', /^(ready|fallback)$/);
    await expect.poll(() => number(canvas, 'graphics-dpr')).toBeLessThanOrEqual(budget.dprCap + 0.001);
  }
  await expect.poll(() => canvas.evaluate((element) => {
    const surface = element as HTMLCanvasElement;
    const dpr = Number(surface.dataset.graphicsDpr);
    return Math.abs(surface.width - surface.clientWidth * dpr) <= 2 &&
      Math.abs(surface.height - surface.clientHeight * dpr) <= 2;
  })).toBe(true);
}

async function openGame(page: Page) {
  await page.goto('/#/play');
  await expect(page.getByTestId('warehouse')).toHaveAttribute('data-scene-ready', 'true');
  const canvas = page.getByTestId('warehouse').locator('canvas');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  return canvas;
}

test('G07-T03 live quality selection changes actual GPU resources without remounting', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const canvas = await openGame(page);
  const selector = page.getByRole('combobox', { name: 'Graphics quality' });
  await expect(selector).toHaveValue('auto');
  await expectQuality(canvas, 'high', 'auto');
  const original = await canvas.elementHandle();
  const build = await canvas.getAttribute('data-visual-build');
  const epoch = await canvas.getAttribute('data-reset-epoch');
  const initialShadow = await canvas.getAttribute('data-lighting-shadow-map-id');
  const initialReflection = await canvas.getAttribute('data-lighting-reflection-id');
  const contact = await canvas.getAttribute('data-lighting-contact-texture-id');
  const baselineTextures = await number(canvas, 'art-resident-textures');
  const samples: Record<string, unknown>[] = [];
  async function capture(quality: GraphicsQuality) {
    await expect.poll(() => number(canvas, 'graphics-frame-samples')).toBeGreaterThanOrEqual(8);
    const median = await number(canvas, 'graphics-median-ms');
    const p95 = await number(canvas, 'graphics-p95-ms');
    expect(median).toBeGreaterThan(0);
    expect(p95).toBeGreaterThanOrEqual(median);
    samples.push({
      quality, medianMs: median, p95Ms: p95, samples: await number(canvas, 'graphics-frame-samples'),
      dpr: await number(canvas, 'graphics-dpr'), width: await number(canvas, 'graphics-render-width'),
      height: await number(canvas, 'graphics-render-height'), drawCalls: await number(canvas, 'graphics-draw-calls'),
      triangles: await number(canvas, 'graphics-triangles'), textures: await number(canvas, 'graphics-textures'),
      geometries: await number(canvas, 'graphics-geometries'),
    });
    await testInfo.attach('G07-' + quality, { body: await canvas.screenshot(), contentType: 'image/png' });
  }
  await capture('high');
  const highWidth = await number(canvas, 'graphics-render-width');
  await selector.selectOption('medium');
  await expectQuality(canvas, 'medium', 'medium');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-id', initialReflection!);
  expect(await canvas.getAttribute('data-lighting-shadow-map-id')).not.toBe(initialShadow);
  await capture('medium');
  await selector.selectOption('low');
  await expectQuality(canvas, 'low', 'low');
  await expect.poll(() => number(canvas, 'graphics-render-width')).toBeLessThan(highWidth);
  await capture('low');

  // Native selection does not consume movement keys while driving.
  await selector.blur();
  await page.keyboard.down('Shift');
  await page.keyboard.down('s');
  try {
    await expect.poll(() => number(canvas, 'forklift-x')).toBeLessThan(-1.65);
    await selector.selectOption('high');
    await expectQuality(canvas, 'high', 'high');
    await expect(canvas).toHaveAttribute('data-drive-throttle', '-1');
  } finally { await page.keyboard.up('s'); await page.keyboard.up('Shift'); }
  await selector.blur();
  await expect.poll(async () => Math.abs(await number(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  for (const mode of ['third-person', 'first-person', 'isometric']) {
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', mode);
    await expectQuality(canvas, 'high', 'high');
  }
  for (let i = 0; i < 2; i++) {
    await selector.selectOption('low');
    await expectQuality(canvas, 'low', 'low');
    await selector.selectOption('high');
    await expectQuality(canvas, 'high', 'high');
  }
  expect(await canvas.getAttribute('data-lighting-shadow-map-id')).not.toBe(initialShadow);
  if (initialReflection !== 'none') expect(await canvas.getAttribute('data-lighting-reflection-id')).not.toBe(initialReflection);
  await expect(canvas).toHaveAttribute('data-lighting-contact-texture-id', contact!);
  await expect.poll(() => number(canvas, 'art-resident-textures')).toBeLessThanOrEqual(baselineTextures + 3);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  expect(await canvas.evaluate((element, old) => element === old, original!)).toBe(true);
  await original?.dispose();
  await testInfo.attach('G07-render-cadence', { body: JSON.stringify(samples, null, 2), contentType: 'application/json' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('G07-T04 preference persists through reload and workshop, Auto adapts to viewport', async ({ page }) => {
  test.setTimeout(120_000);
  let canvas = await openGame(page);
  let selector = page.getByRole('combobox', { name: 'Graphics quality' });
  await selector.selectOption('low');
  await expectQuality(canvas, 'low', 'low');
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), GRAPHICS_STORAGE_KEY)).toBe('low');
  await page.reload();
  await expect(page.getByTestId('warehouse')).toHaveAttribute('data-scene-ready', 'true');
  canvas = page.getByTestId('warehouse').locator('canvas');
  selector = page.getByRole('combobox', { name: 'Graphics quality' });
  await expect(selector).toHaveValue('low');
  await expectQuality(canvas, 'low', 'low');
  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  await page.getByTestId('workshop').getByRole('link', { name: 'Play in the warehouse' }).click();
  await expect(page.getByTestId('warehouse')).toHaveAttribute('data-scene-ready', 'true');
  await expect(selector).toHaveValue('low');
  await expectQuality(canvas, 'low', 'low');
  await page.setViewportSize({ width: 640, height: 800 });
  await expect(page.getByTestId('warehouse')).toHaveClass(/is-touch/);
  await expectQuality(canvas, 'low', 'low');
  await selector.selectOption('auto');
  await expectQuality(canvas, 'medium', 'auto');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expectQuality(canvas, 'high', 'auto');
  await expect(selector).toHaveValue('auto');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
