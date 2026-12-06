import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function number(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing advanced lighting signal: ' + name);
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error('Invalid advanced lighting signal: ' + name);
  return n;
}

async function expectAdvanced(canvas: Locator, profile: 'desktop' | 'touch') {
  await expect(canvas).toHaveAttribute('data-advanced-lighting-version', 'g05');
  await expect(canvas).toHaveAttribute('data-lighting-tone-mapping', 'aces');
  await expect(canvas).toHaveAttribute('data-lighting-exposure', '0.94');
  await expect(canvas).toHaveAttribute('data-lighting-headlights', '2');
  await expect(canvas).toHaveAttribute('data-lighting-headlight-shadows', '0');
  await expect.poll(() => number(canvas, 'lighting-headlight-position-error')).toBeLessThan(0.0001);
  await expect.poll(() => number(canvas, 'lighting-headlight-forward-dot')).toBeGreaterThan(0.98);
  await expect(canvas).toHaveAttribute('data-lighting-contact-planes', '6');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-intensity', profile === 'desktop' ? '0.42' : '0.3');
  await expect(canvas).toHaveAttribute('data-lighting-ready', 'true');
  await expect(canvas).toHaveAttribute('data-lighting-shadow-lights', '1');
  // Reflection fallback is supported on hardware without half-float render
  // targets. Where a real PMREM target exists, require actual allocation.
  await expect(canvas).toHaveAttribute('data-lighting-reflection-status', /^(ready|fallback)$/);
  const status = await canvas.getAttribute('data-lighting-reflection-status');
  if (status === 'ready') {
    await expect(canvas).toHaveAttribute('data-lighting-reflection-ready', 'true');
    await expect(canvas).toHaveAttribute('data-lighting-reflection-size', /^\d+x\d+$/);
    expect(await canvas.getAttribute('data-lighting-reflection-id')).not.toBe('none');
  } else {
    await expect(canvas).toHaveAttribute('data-lighting-reflection-ready', 'false');
    await expect(canvas).toHaveAttribute('data-lighting-reflection-id', 'none');
  }
}

async function openGame(page: Page) {
  await page.goto('/#/play');
  const root = page.getByTestId('warehouse');
  await expect(root).toHaveAttribute('data-scene-ready', 'true');
  const canvas = root.locator('canvas');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expectAdvanced(canvas, 'desktop');
  return canvas;
}

test('G05-T04 headlights track real motion and turning, reflections persist across cameras and quality profiles', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const canvas = await openGame(page);
  const original = await canvas.elementHandle();
  const reflection = await canvas.getAttribute('data-lighting-reflection-id');
  const contact = await canvas.getAttribute('data-lighting-contact-texture-id');
  const initialShadow = await canvas.getAttribute('data-lighting-shadow-map-id');
  const epoch = await canvas.getAttribute('data-reset-epoch');
  const build = await canvas.getAttribute('data-visual-build');
  const initialX = await number(canvas, 'headlight-x');
  await page.keyboard.down('s');
  await page.keyboard.down('a');
  try {
    await expect.poll(async () => Math.abs(await number(canvas, 'forklift-yaw'))).toBeGreaterThan(0.25);
  } finally {
    await page.keyboard.up('a');
    await page.keyboard.up('s');
  }
  await expect.poll(async () => Math.abs(await number(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  await expectAdvanced(canvas, 'desktop');
  expect(Math.abs(await number(canvas, 'headlight-x') - initialX)).toBeGreaterThan(0.1);
  for (const mode of ['third-person', 'first-person', 'isometric']) {
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', mode);
    await expectAdvanced(canvas, 'desktop');
    await expect(canvas).toHaveAttribute('data-lighting-reflection-id', reflection!);
    await expect(canvas).toHaveAttribute('data-lighting-contact-texture-id', contact!);
    await expect(canvas).toHaveAttribute('data-lighting-shadow-map-id', initialShadow!);
    await testInfo.attach('G05-' + mode, { body: await canvas.screenshot(), contentType: 'image/png' });
  }
  await page.setViewportSize({ width: 640, height: 800 });
  await expect(page.getByTestId('warehouse')).toHaveClass(/is-touch/);
  await expectAdvanced(canvas, 'touch');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-id', reflection!);
  await expect(canvas).toHaveAttribute('data-lighting-contact-texture-id', contact!);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expectAdvanced(canvas, 'desktop');
  await expect(canvas).toHaveAttribute('data-lighting-reflection-id', reflection!);
  await expect(canvas).toHaveAttribute('data-lighting-contact-texture-id', contact!);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await expect(canvas).toHaveAttribute('data-visual-build', build!);
  expect(await canvas.evaluate((element, old) => element === old, original!)).toBe(true);
  await original?.dispose();
  await testInfo.attach('G05-reflection-evidence', { body: JSON.stringify({
    status: await canvas.getAttribute('data-lighting-reflection-status'),
    target: await canvas.getAttribute('data-lighting-reflection-size'),
    drawCalls: await number(canvas, 'art-draw-calls'),
    triangles: await number(canvas, 'art-triangles'),
    residentTextures: await number(canvas, 'art-resident-textures'),
  }), contentType: 'application/json' });
  expect(errors).toEqual([]);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('G05-T05 dynamic contact shading fades on an actual lifted pallet and restores on placement', async ({ page }) => {
  test.setTimeout(120_000);
  const canvas = await openGame(page);
  await expect.poll(async () => Math.abs(await number(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.045);
  await expect.poll(() => number(canvas, 'lighting-pallet-contact-opacity')).toBeGreaterThan(0.24);
  const initial = await number(canvas, 'lighting-pallet-contact-opacity');
  await page.keyboard.down('Shift');
  try {
    await page.keyboard.down('w');
    try {
      await expect.poll(() => number(canvas, 'forklift-x'), { intervals: [20, 35, 40] }).toBeGreaterThan(-0.49);
    } finally { await page.keyboard.up('w'); }
    await page.keyboard.down('Space');
    try { await expect.poll(async () => Math.abs(await number(canvas, 'forklift-speed'))).toBeLessThan(0.1); }
    finally { await page.keyboard.up('Space'); }
    const gap = await number(canvas, 'pallet-x') - await number(canvas, 'forklift-x');
    expect(gap).toBeGreaterThan(0.95);
    expect(gap).toBeLessThan(1.56);
    await page.keyboard.down('z');
    try { await expect.poll(() => number(canvas, 'pallet-y'), { timeout: 20_000 }).toBeGreaterThan(1.13); }
    finally { await page.keyboard.up('z'); }
    await expect.poll(() => number(canvas, 'lighting-pallet-contact-opacity')).toBeLessThan(0.001);
    await page.keyboard.press('v');
    await expect(canvas).toHaveAttribute('data-camera-mode', 'third-person');
    await expectAdvanced(canvas, 'desktop');
    await page.keyboard.down('x');
    try { await expect.poll(() => number(canvas, 'fork-height'), { timeout: 20_000 }).toBeLessThan(0.04); }
    finally { await page.keyboard.up('x'); }
  } finally { await page.keyboard.up('Shift'); }
  await expect.poll(async () => Math.abs(await number(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.05);
  await expect.poll(() => number(canvas, 'lighting-pallet-contact-opacity')).toBeGreaterThan(initial - 0.06);
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
