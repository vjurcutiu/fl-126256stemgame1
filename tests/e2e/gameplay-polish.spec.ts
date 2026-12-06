import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function read(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing polish signal: ' + name);
  return Number(raw);
}
async function ready(page: Page) {
  await page.goto('/#/play');
  const root = page.getByTestId('warehouse');
  await expect(root).toHaveAttribute('data-scene-ready', 'true');
  const canvas = root.locator('canvas');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  return canvas;
}

test('P01-T06 Sims walls, persistent desktop guide outside canvas in all camera modes, and reversible perspective transparency', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const canvas = await ready(page);
  const guide = page.getByTestId('keyboard-controls');
  const original = await canvas.elementHandle();
  const build = await canvas.getAttribute('data-visual-build');
  const epoch = await canvas.getAttribute('data-reset-epoch');
  await expect(guide).toBeVisible();
  const originalGuide = await guide.elementHandle();
  async function expectGuideBelowViewport() {
    await expect(guide).toHaveCount(1);
    await expect(guide).toBeVisible();
    await expect(guide).toContainText('Raise / lower forks');
    await expect(guide).toContainText('Rotate isometric view');
    await expect.poll(async () => {
      const stage = await canvas.boundingBox(), help = await guide.boundingBox();
      if (!stage || !help) return false;
      const viewport = page.viewportSize()!;
      return help.y >= stage.y + stage.height - 1 &&
        help.y + help.height <= viewport.height + 1 &&
        stage.width > 100 && stage.height > 100;
    }).toBe(true);
    expect(await guide.evaluate((element, old) => element === old, originalGuide!)).toBe(true);
  }
  await expectGuideBelowViewport();
  const walls = ['wall-x--1|wall-z--1', 'wall-x--1|wall-z-1', 'wall-x-1|wall-z-1', 'wall-x-1|wall-z--1'];
  for (let i = 0; i < 4; i++) {
    if (i) await page.keyboard.press('e');
    await expect(canvas).toHaveAttribute('data-camera-angle', String(i));
    await expect(canvas).toHaveAttribute('data-camera-moving', 'false');
    await expect(canvas).toHaveAttribute('data-art-raised-walls', walls[i]);
    await expect(canvas).toHaveAttribute('data-art-overhead', 'hidden');
    await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
    await expect(canvas).toHaveAttribute('data-camera-ghost-meshes', '0');
    await testInfo.attach('P01-walls-' + i, { body: await canvas.screenshot(), contentType: 'image/png' });
  }
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
  await expectGuideBelowViewport();
  await expect(canvas).toHaveAttribute('data-art-raised-walls', 'wall-x--1|wall-x-1|wall-z--1|wall-z-1');
  await expect.poll(() => read(canvas, 'camera-ghost-meshes')).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('data-camera-ghost-opacity', '0.19');
  await expect(canvas).toHaveAttribute('data-camera-ghost-cargo', '0');
  await testInfo.attach('P01-chase-ghost', { body: await canvas.screenshot(), contentType: 'image/png' });

  // Move the real truck into its initial pickup lane if needed; the
  // nearby pallet becomes translucent only in the driver view.
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'first-person');
  await expectGuideBelowViewport();
  await expect(canvas).toHaveAttribute('data-camera-hidden-parts', '2');
  await expect.poll(() => read(canvas, 'camera-ghost-cargo')).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('data-camera-ghost-opacity', '0.25');
  await testInfo.attach('P01-driver-ghost-load', { body: await canvas.screenshot(), contentType: 'image/png' });
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expect(canvas).toHaveAttribute('data-camera-ghost-meshes', '0');
  await expect(canvas).toHaveAttribute('data-camera-ghost-opacity', '1');
  await expect(canvas).toHaveAttribute('data-art-raised-walls', walls[3]);
  await expectGuideBelowViewport();
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  expect(await canvas.evaluate((element, old) => element === old, original!)).toBe(true);
  await original?.dispose();
  await originalGuide?.dispose();
  expect(errors).toEqual([]);
});

test('P01-T07 rear steering animation at rest and desktop level reset', async ({ page }) => {
  test.setTimeout(90_000);
  const canvas = await ready(page);
  const build = await canvas.getAttribute('data-visual-build');
  await expect(canvas).toHaveAttribute('data-visual-steer-wheel-count', '2');
  await page.keyboard.down('ArrowLeft');
  try {
    await expect.poll(() => read(canvas, 'visual-rear-steer')).toBeLessThan(-0.45);
    await expect(canvas).toHaveAttribute('data-visual-front-steer', '0.00000');
    await expect.poll(async () => Math.abs(await read(canvas, 'forklift-speed'))).toBeLessThan(0.04);
  } finally { await page.keyboard.up('ArrowLeft'); }
  await expect.poll(async () => Math.abs(await read(canvas, 'visual-rear-steer'))).toBeLessThan(0.01);
  await page.keyboard.down('d');
  try { await expect.poll(() => read(canvas, 'visual-rear-steer')).toBeGreaterThan(0.45); }
  finally { await page.keyboard.up('d'); }
  await expect.poll(async () => Math.abs(await read(canvas, 'visual-rear-steer'))).toBeLessThan(0.01);
  await page.keyboard.down('s');
  try { await expect.poll(() => read(canvas, 'forklift-x')).toBeLessThan(-2); }
  finally { await page.keyboard.up('s'); }
  await page.keyboard.down('z');
  try { await expect.poll(() => read(canvas, 'fork-height')).toBeGreaterThan(0.3); }
  finally { await page.keyboard.up('z'); }
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await page.getByRole('combobox', { name: 'Graphics quality' }).selectOption('medium');
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'medium');
  await page.getByRole('button', { name: 'Reset level' }).click();
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-reset-reason', 'manual');
  await expect.poll(async () => Math.abs(await read(canvas, 'forklift-x') + 1.4)).toBeLessThan(0.03);
  await expect.poll(() => read(canvas, 'fork-height')).toBeLessThan(0.035);
  await expect(canvas).toHaveAttribute('data-camera-angle', '0');
  await expect(canvas).toHaveAttribute('data-art-raised-walls', 'wall-x--1|wall-z--1');
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  await expect(canvas).toHaveAttribute('data-graphics-quality', 'medium');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expect(canvas).toHaveAttribute('data-visual-rear-steer', '0.00000');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
