import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

async function read(canvas: Locator, name: string) {
  const raw = await canvas.getAttribute('data-' + name);
  if (raw === null) throw new Error('Missing camera/gameplay signal: ' + name);
  const number = Number(raw);
  if (!Number.isFinite(number)) throw new Error('Invalid camera/gameplay signal: ' + name);
  return number;
}

async function openGame(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#/play');
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  const canvas = warehouse.locator('canvas');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  await expect(canvas).toHaveAttribute('data-camera-mode', 'isometric');
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  return { canvas, errors };
}

async function expectMode(canvas: Locator, mode: string) {
  await expect(canvas).toHaveAttribute('data-camera-mode', mode);
  await expect(canvas).toHaveAttribute('data-camera-projection', mode === 'isometric' ? 'orthographic' : 'perspective');
  await expect(canvas).toHaveAttribute('data-camera-hidden-parts', mode === 'first-person' ? '2' : '0');
}

test('G01-T03 desktop camera cycling preserves scene, controls, cargo and build', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const { canvas, errors } = await openGame(page);
  const signature = await canvas.getAttribute('data-visual-build');
  expect(signature).not.toBeNull();
  const originalCanvas = await canvas.elementHandle();
  const epoch = await canvas.getAttribute('data-reset-epoch');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await expect(canvas).toHaveAttribute('data-camera-moving', 'false');
  await page.keyboard.down('z');
  await expect.poll(() => read(canvas, 'fork-height')).toBeGreaterThan(0.15);
  await page.keyboard.up('z');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  const lift = await read(canvas, 'lift-target');
  const pallet = await read(canvas, 'pallet-x');
  await page.keyboard.down('Shift');
  await page.keyboard.down('s');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '-1');
  let steps = await read(canvas, 'physics-steps');
  try {
    await page.keyboard.press('v');
    await expectMode(canvas, 'third-person');
    await expect.poll(() => read(canvas, 'physics-steps')).toBeGreaterThan(steps);
    expect(await read(canvas, 'camera-x')).toBeLessThan(await read(canvas, 'forklift-x') - 2);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '-1');
    steps = await read(canvas, 'physics-steps');
    await page.keyboard.press('v');
    await expectMode(canvas, 'first-person');
    await expect.poll(() => read(canvas, 'physics-steps')).toBeGreaterThan(steps);
    await expect(canvas).toHaveAttribute('data-drive-throttle', '-1');
    const pose = await canvas.evaluate((element) => ['camera-x', 'camera-y', 'forklift-x', 'camera-target-x'].map(
      (name) => Number(element.getAttribute('data-' + name)),
    ));
    expect(pose[0] - pose[2]).toBeCloseTo(0.12, 2);
    expect(pose[1]).toBeCloseTo(1.32, 2);
    expect(pose[3] - pose[2]).toBeCloseTo(3, 2);
  } finally {
    await page.keyboard.up('s');
    await page.keyboard.up('Shift');
  }
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  expect(await read(canvas, 'lift-target')).toBeCloseTo(lift, 5);
  expect(Math.abs(await read(canvas, 'pallet-x') - pallet)).toBeLessThan(0.12);
  await expect(canvas).toHaveAttribute('data-visual-build', signature!);
  await testInfo.attach('G01-driver', { body: await canvas.screenshot(), contentType: 'image/png' });

  // Q/E only operate the original overview; there is no hidden extra turn.
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Switch camera view' }).click();
  await expectMode(canvas, 'isometric');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(await canvas.evaluate((element, original) => element === original, originalCanvas!)).toBe(true);
  await originalCanvas?.dispose();
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await testInfo.attach('G01-overview', { body: await canvas.screenshot(), contentType: 'image/png' });

  // Reset the physical scene and snap the selected chase camera, without
  // changing the selected appearance or introducing a second physics world.
  await page.keyboard.press('v');
  await expectMode(canvas, 'third-person');
  await testInfo.attach('G01-chase', { body: await canvas.screenshot(), contentType: 'image/png' });
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-camera-reset-epoch', '1');
  await expectMode(canvas, 'third-person');
  await expect.poll(async () => Math.abs(await read(canvas, 'forklift-x') + 1.4)).toBeLessThan(0.03);
  await expect.poll(async () => Math.abs(await read(canvas, 'camera-x') - await read(canvas, 'forklift-x') + 3.65)).toBeLessThan(0.05);
  await expect(canvas).toHaveAttribute('data-visual-build', signature!);
  await page.keyboard.press('v');
  await expectMode(canvas, 'first-person');
  await page.keyboard.press('v');
  await expectMode(canvas, 'isometric');
  await expect(canvas).toHaveAttribute('data-camera-angle', '0');
  await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('G01-T04 / G02-T03 actual cabin builds support driver cutaway, lift extremes and return', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const workshop = page.getByTestId('workshop');
  for (const name of ['Classic', 'Monster', 'Robot']) {
    await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
    await workshop.getByRole('button', { name: name + ' preset', exact: true }).click();
    const preview = workshop.locator('canvas');
    const expected = name === 'Classic'
      ? 'wheels-classic|forks-classic|cabin-classic|body-classic|rear-classic'
      : name === 'Monster'
        ? 'wheels-monster|forks-brick|cabin-bubble|body-brick|rear-booster'
        : 'wheels-neon|forks-claw|cabin-robot|body-space|rear-battery';
    await expect(preview).toHaveAttribute('data-visual-build', expected);
    await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
    const warehouse = page.getByTestId('warehouse');
    const canvas = warehouse.locator('canvas');
    await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
    await expect(canvas).toHaveAttribute('data-visual-build', expected);
    await page.keyboard.press('v');
    await expectMode(canvas, 'third-person');
    await page.keyboard.press('v');
    await expectMode(canvas, 'first-person');
    await expect(canvas).toHaveAttribute('data-visual-build', expected);
    await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
    await testInfo.attach('G01-driver-' + name, { body: await canvas.screenshot(), contentType: 'image/png' });
    // Retain every cabin variant check and exercise the real lift extremes.
    await page.keyboard.down('z');
    try {
      await expect.poll(() => read(canvas, 'lift-target')).toBeGreaterThanOrEqual(1.249);
      await expect.poll(() => read(canvas, 'fork-height')).toBeGreaterThan(1.20);
    } finally { await page.keyboard.up('z'); }
    await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
    await testInfo.attach('G02-raised-driver-' + name, { body: await canvas.screenshot(), contentType: 'image/png' });
    await page.keyboard.down('x');
    try {
      await expect.poll(() => read(canvas, 'fork-height')).toBeLessThan(0.045);
    } finally { await page.keyboard.up('x'); }
    await expect(canvas).toHaveAttribute('data-driver-fork-tips-framed', 'true');
    await page.keyboard.press('v');
    await expectMode(canvas, 'isometric');
    await expect(canvas).toHaveAttribute('data-camera-framed', 'true');
    await page.getByRole('link', { name: 'Workshop', exact: true }).click();
    await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
    await expect(preview).toHaveAttribute('data-visual-build', expected);
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.getByRole('alert')).toHaveCount(0);
  }
});

test('G02-T04 chase retracts at the physical perimeter and recovers without reset', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const { canvas, errors } = await openGame(page);
  await page.keyboard.press('v');
  await expectMode(canvas, 'third-person');
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  await expect.poll(() => read(canvas, 'camera-boom-fraction')).toBeCloseTo(1, 4);
  const epoch = await canvas.getAttribute('data-reset-epoch');
  // Reverse in the clear spawn lane, toward the real west wall.
  await page.keyboard.down('s');
  try {
    await expect.poll(() => read(canvas, 'forklift-x')).toBeLessThan(-3.9);
  } finally { await page.keyboard.up('s'); }
  await expect.poll(async () => Math.abs(await read(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  await expect(canvas).toHaveAttribute('data-camera-obstruction', 'room-boundary');
  expect(await read(canvas, 'camera-boom-fraction')).toBeLessThan(0.6);
  expect(await read(canvas, 'camera-x')).toBeGreaterThanOrEqual(-5.52 - 0.00001);
  await testInfo.attach('G02-wall-retraction', { body: await canvas.screenshot(), contentType: 'image/png' });

  // Move forward out of the constrained area and let the rig recover.
  await page.keyboard.down('w');
  try {
    await expect.poll(() => read(canvas, 'forklift-x')).toBeGreaterThan(-1.8);
  } finally { await page.keyboard.up('w'); }
  await expect.poll(async () => Math.abs(await read(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  await expect(canvas).toHaveAttribute('data-camera-obstruction', 'none');
  await expect.poll(() => read(canvas, 'camera-boom-fraction')).toBeCloseTo(1, 4);
  await expect.poll(async () => Math.abs(await read(canvas, 'camera-x') - await read(canvas, 'forklift-x') + 3.65)).toBeLessThan(0.06);
  await expect(canvas).toHaveAttribute('data-reset-epoch', epoch!);
  await testInfo.attach('G02-recovered-chase', { body: await canvas.screenshot(), contentType: 'image/png' });
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-camera-clear', 'true');
  await expectMode(canvas, 'third-person');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
