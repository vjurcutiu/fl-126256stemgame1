import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { warehouseLayout, cargoParts } from '../../src/scene/layout';
import { wallArchitecture, overheadArchitecture } from '../../src/scene/warehouseArt';

async function number(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing art signal: ' + name);
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error('Nonfinite art signal: ' + name);
  return n;
}

async function ready(page: Page) {
  await page.goto('/#/play');
  const root = page.getByTestId('warehouse');
  await expect(root).toHaveAttribute('data-scene-ready', 'true');
  const canvas = root.locator('canvas');
  await expect(canvas).toHaveAttribute('data-warehouse-art', 'g03');
  await expect(canvas).toHaveAttribute('data-art-static-boxes', String(warehouseLayout.staticBoxes.length));
  await expect(canvas).toHaveAttribute('data-art-cargo-parts', String(warehouseLayout.cargo.reduce((sum, cargo) => sum + cargoParts(cargo).length, 0)));
  await expect(canvas).toHaveAttribute('data-art-texture-count', '8');
  await expect(canvas).toHaveAttribute('data-art-wall-instances', String(wallArchitecture.length));
  await expect(canvas).toHaveAttribute('data-art-overhead-instances', String(overheadArchitecture.length));
  await expect(page.locator('canvas')).toHaveCount(1);
  return canvas;
}

test('G03-T03 rendered warehouse cutaways, textured surfaces and stable resources', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const canvas = await ready(page);
  const original = await canvas.elementHandle();
  const build = await canvas.getAttribute('data-visual-build');
  const epoch = await canvas.getAttribute('data-reset-epoch');
  await expect(canvas).toHaveAttribute('data-art-architecture', 'cutaway');
  await expect(canvas).toHaveAttribute('data-art-overhead', 'hidden');
  const samples: Record<string, unknown>[] = [];
  async function capture(label: string) {
    await expect.poll(() => number(canvas, 'art-draw-calls')).toBeGreaterThan(0);
    const row = {
      label, calls: await number(canvas, 'art-draw-calls'),
      triangles: await number(canvas, 'art-triangles'), textures: await number(canvas, 'art-resident-textures'),
    };
    samples.push(row);
    expect(row.triangles).toBeGreaterThan(0);
    // Eight procedural maps; leave existing vehicle asset resources alone.
    expect(await number(canvas, 'art-texture-count')).toBe(8);
    await testInfo.attach(label, { body: await canvas.screenshot(), contentType: 'image/png' });
    return row;
  }
  for (let angle = 0; angle < 4; angle++) {
    if (angle > 0) await page.keyboard.press('e');
    await expect(canvas).toHaveAttribute('data-camera-angle', String(angle));
    await expect(canvas).toHaveAttribute('data-camera-moving', 'false');
    await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
    await expect(canvas).toHaveAttribute('data-art-architecture', 'cutaway');
    await capture('G03-overview-' + angle);
  }
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expect(canvas).toHaveAttribute('data-art-architecture', 'interior');
  await expect(canvas).toHaveAttribute('data-art-overhead', 'visible');
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  const chase = await capture('G03-chase');
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  await expect(canvas).toHaveAttribute('data-art-overhead', 'visible');
  await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
  await capture('G03-driver');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
    await expect(canvas).toHaveAttribute('data-art-overhead', 'hidden');
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
    await expect(canvas).toHaveAttribute('data-art-overhead', 'visible');
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  }
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  await expect.poll(() => number(canvas, 'art-resident-textures')).toBeLessThanOrEqual(chase.textures + 2);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  expect(await canvas.evaluate((element, old) => element === old, original!)).toBe(true);
  await original?.dispose();
  await testInfo.attach('G03-render-samples', { body: JSON.stringify(samples, null, 2), contentType: 'application/json' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('G03-T04 textured pallet stays on real lift/placement support surfaces', async ({ page }) => {
  test.setTimeout(90_000);
  const canvas = await ready(page);
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  const shadowMap = await canvas.getAttribute('data-lighting-shadow-map-id');
  await expect.poll(async () => Math.abs(await number(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.045);
  await page.keyboard.down('Shift');
  try {
    await page.keyboard.down('w');
    try {
      await expect.poll(() => number(canvas, 'forklift-x'), { intervals: [20, 35, 40] }).toBeGreaterThan(-0.49);
    } finally { await page.keyboard.up('w'); }
    await page.keyboard.down('Space');
    try { await expect.poll(async () => Math.abs(await number(canvas, 'forklift-speed'))).toBeLessThan(0.10); }
    finally { await page.keyboard.up('Space'); }
    const gap = await number(canvas, 'pallet-x') - await number(canvas, 'forklift-x');
    expect(gap).toBeGreaterThan(0.95);
    expect(gap).toBeLessThan(1.56);
    await page.keyboard.down('z');
    try { await expect.poll(() => number(canvas, 'pallet-y'), { timeout: 20_000 }).toBeGreaterThan(0.88); }
    finally { await page.keyboard.up('z'); }
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
    await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
    await page.keyboard.down('x');
    try { await expect.poll(() => number(canvas, 'fork-height'), { timeout: 20_000 }).toBeLessThan(0.04); }
    finally { await page.keyboard.up('x'); }
  } finally { await page.keyboard.up('Shift'); }
  await expect.poll(async () => Math.abs(await number(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.05);
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', shadowMap!);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
