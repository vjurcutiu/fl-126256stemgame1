import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { warehouseLayout, cargoParts } from '../../src/scene/layout';

async function number(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing lighting signal: ' + name);
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error('Invalid lighting signal: ' + name);
  return n;
}

async function expectRig(canvas: Locator, profile: 'desktop' | 'touch') {
  await expect(canvas).toHaveAttribute('data-lighting-version', 'g04');
  await expect(canvas).toHaveAttribute('data-lighting-profile', profile);
  await expect(canvas).toHaveAttribute('data-lighting-shadow-enabled', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-auto-update', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-lights', '1');
  await expect(canvas).toHaveAttribute('data-lighting-fixture-lights', profile === 'desktop' ? '4' : '2');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-size', profile === 'desktop' ? '2048x2048' : '1024x1024');
  await expect(canvas).toHaveAttribute('data-lighting-architecture-casters', '0');
  await expect(canvas).toHaveAttribute('data-lighting-cargo-casters', String(warehouseLayout.cargo.reduce((sum, cargo) => sum + cargoParts(cargo).length, 0)));
  await expect(canvas).toHaveAttribute('data-lighting-static-casters', String(warehouseLayout.staticBoxes.length - 1));
  await expect(canvas).toHaveAttribute('data-lighting-static-receivers', String(warehouseLayout.staticBoxes.length));
  await expect.poll(() => number(canvas, 'lighting-vehicle-casters')).toBeGreaterThan(0);
  await expect.poll(() => number(canvas, 'lighting-carriage-casters')).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
}

async function openGame(page: Page) {
  await page.goto('/#/play');
  const root = page.getByTestId('warehouse');
  await expect(root).toHaveAttribute('data-scene-ready', 'true');
  const canvas = root.locator('canvas');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expectRig(canvas, 'desktop');
  return canvas;
}

test('G04-T03 real shadow map, moving forklift and carriage, camera continuity', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const canvas = await openGame(page);
  const original = await canvas.elementHandle();
  const mapId = await canvas.getAttribute('data-lighting-shadow-map-id');
  expect(mapId).not.toBe('pending');
  const build = await canvas.getAttribute('data-visual-build');
  const epoch = await canvas.getAttribute('data-reset-epoch');
  await testInfo.attach('G04-initial-overview', { body: await canvas.screenshot(), contentType: 'image/png' });

  // Move away from the pallet and raise the actual carriage, not test-only meshes.
  await page.keyboard.down('s');
  try {
    await expect.poll(() => number(canvas, 'forklift-x')).toBeLessThan(-2.2);
  } finally { await page.keyboard.up('s'); }
  await expect.poll(async () => Math.abs(await number(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  await page.keyboard.down('z');
  try { await expect.poll(() => number(canvas, 'fork-height')).toBeGreaterThan(0.7); }
  finally { await page.keyboard.up('z'); }
  await expectRig(canvas, 'desktop');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', mapId!);
  await testInfo.attach('G04-moved-raised', { body: await canvas.screenshot(), contentType: 'image/png' });

  for (const mode of ['third-person', 'first-person', 'isometric']) {
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', mode);
    await expectRig(canvas, 'desktop');
    await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', mapId!);
    await testInfo.attach('G04-' + mode, { body: await canvas.screenshot(), contentType: 'image/png' });
  }
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  expect(await canvas.evaluate((element, old) => element === old, original!)).toBe(true);
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expectRig(canvas, 'desktop');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', mapId!);
  await original?.dispose();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('G04-T04 device profile changes resize the actual shadow target without remounting', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const canvas = await openGame(page);
  const original = await canvas.elementHandle();
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expectRig(canvas, 'desktop');
  const initialTextures = await number(canvas, 'art-resident-textures');
  let mapId = await canvas.getAttribute('data-lighting-shadow-map-id');
  const epoch = await canvas.getAttribute('data-reset-epoch');
  for (let i = 0; i < 2; i++) {
    await page.setViewportSize({ width: 640, height: 800 });
    await expect(page.getByTestId('warehouse')).toHaveClass(/is-touch/);
    await expectRig(canvas, 'touch');
    const touchMap = await canvas.getAttribute('data-lighting-shadow-map-id');
    expect(touchMap).not.toBe(mapId);
    await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
    await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
    await testInfo.attach('G04-touch-size-' + i, { body: await page.screenshot(), contentType: 'image/png' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId('warehouse')).not.toHaveClass(/is-touch/);
    await expectRig(canvas, 'desktop');
    mapId = await canvas.getAttribute('data-lighting-shadow-map-id');
    expect(mapId).not.toBe(touchMap);
  }
  await expect.poll(() => number(canvas, 'art-resident-textures')).toBeLessThanOrEqual(initialTextures + 2);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  expect(await canvas.evaluate((element, old) => element === old, original!)).toBe(true);
  await original?.dispose();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('G04-T05 expanded Blender build receives the same shadow registration', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const slots = { wheels: 'wheels-clockwork', forks: 'forks-circuit', cabin: 'cabin-owl', body: 'body-kiln', rear: 'rear-signal' };
  const expected = Object.values(slots).join('|');
  await page.addInitScript((build) => {
    localStorage.setItem('stem-warehouse:forklift-build:v1', JSON.stringify(build));
  }, { version: 1, slots });
  const canvas = await openGame(page);
  await expect(canvas).toHaveAttribute('data-visual-build', expected);
  await expectRig(canvas, 'desktop');
  await testInfo.attach('G04-Blender-build-overview', { body: await canvas.screenshot(), contentType: 'image/png' });
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expectRig(canvas, 'desktop');
  await testInfo.attach('G04-Blender-build-chase', { body: await canvas.screenshot(), contentType: 'image/png' });
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  await expectRig(canvas, 'desktop');
  await expect(canvas).toHaveAttribute('data-camera-hidden-parts', '2');
  await expect(canvas).toHaveAttribute('data-visual-build', expected);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
