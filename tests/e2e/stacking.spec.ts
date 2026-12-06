import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const classicSignature = 'wheels-classic|forks-classic|cabin-classic|body-classic|rear-classic';

async function openScene(page: Page, custom = false) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto(custom ? '/#/workshop' : '/#/play');
  expect(response?.ok()).toBe(true);
  let signature = classicSignature;
  if (custom) {
    const workshop = page.getByTestId('workshop');
    await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
    const choices = [
      ['Wheels', 'wheels-icebreaker'], ['Forks', 'forks-truss'], ['Cabin', 'cabin-bubble'],
      ['Body', 'body-switchback'], ['Rear', 'rear-spool'],
    ];
    for (const [label, id] of choices) {
      await workshop.getByRole('tab', { name: label, exact: true }).click();
      await workshop.locator('[data-asset-id="' + id + '"]').click();
    }
    signature = choices.map((choice) => choice[1]).join('|');
    await expect(workshop.locator('canvas')).toHaveAttribute('data-visual-build', signature);
    await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  }
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  const canvas = warehouse.locator('canvas');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  await expect(canvas).toHaveAttribute('data-visual-build', signature);
  return { canvas, errors, signature };
}

async function values(canvas: Locator, keys: string[]) {
  // Read a coherent rendered snapshot, not multiple different frames.
  return canvas.evaluate((element, names) => names.map((name) => {
    const raw = element.getAttribute('data-' + name);
    if (raw === null) throw new Error('Missing measurement: ' + name);
    const result = Number(raw);
    if (!Number.isFinite(result)) throw new Error('Invalid measurement: ' + name);
    return result;
  }), keys);
}

async function value(canvas: Locator, name: string) {
  return (await values(canvas, [name]))[0];
}

test('D06-T05 R resets while driving, lifting and rotating', async ({ page }) => {
  const { canvas, errors } = await openScene(page);
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-camera-angle', '1');
  await page.keyboard.down('w');
  await page.keyboard.down('z');
  await expect.poll(() => value(canvas, 'forklift-x')).toBeGreaterThan(-1.22);
  await expect.poll(() => value(canvas, 'lift-target')).toBeGreaterThan(0.15);
  await page.keyboard.press('e');
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-reset-reason', 'manual');
  await expect(canvas).toHaveAttribute('data-camera-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-camera-angle', '0');
  await expect(canvas).toHaveAttribute('data-camera-moving', 'false');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-drive-steer', '0');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-x') + 1.4)).toBeLessThan(0.03);
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-z') - 0.8)).toBeLessThan(0.03);
  await expect.poll(async () => Math.abs(await value(canvas, 'fork-height'))).toBeLessThan(0.04);
  expect(await value(canvas, 'lift-target')).toBe(0);
  expect(Math.abs(await value(canvas, 'pallet-x') - 0.85)).toBeLessThan(0.04);
  expect(Math.abs(await value(canvas, 'base-pallet-x') - 3.45)).toBeLessThan(0.04);
  // Still-held keys must not restart movement due to OS auto-repeat.
  await page.keyboard.down('w');
  await page.keyboard.down('z');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await page.keyboard.up('w');
  await page.keyboard.up('z');
  await page.keyboard.down('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
  await page.keyboard.up('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  expect(errors).toEqual([]);
});

// Position via actual keyboard inputs at low speed. Bounded correction
// passes emulate a player inching into place; no simulation state is set.
async function alignX(
  page: Page, canvas: Locator, gap: () => Promise<number>, tolerance: number,
) {
  await page.keyboard.down('Space');
  await page.keyboard.down('Shift');
  await expect(canvas).toHaveAttribute('data-drive-precision', 'true');
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const remaining = await gap();
      if (Math.abs(remaining) < tolerance) return;
      const direction = remaining > 0 ? 1 : -1;
      const key = direction === 1 ? 'w' : 's';
      await page.keyboard.down(key);
      await page.keyboard.up('Space');
      try {
        await expect(canvas).toHaveAttribute('data-drive-throttle', String(direction));
        await expect(canvas).toHaveAttribute('data-drive-brake', 'false');
        await expect.poll(async () => direction * await gap(), {
          intervals: [20, 30, 40], timeout: 18_000,
        }).toBeLessThan(0.055);
      } finally {
        await page.keyboard.down('Space');
        await page.keyboard.up(key);
      }
      await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
      await expect(canvas).toHaveAttribute('data-drive-brake', 'true');
      await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.10);
      await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
    }
    expect(Math.abs(await gap()), 'precision alignment after four bounded corrections').toBeLessThan(tolerance);
  } finally {
    await page.keyboard.up('Shift');
  }
}

for (const custom of [false, true]) {
test(custom ? 'C04-T03 customized forklift full physical stacking and reset' : 'D06-T01 keyboard-driven physical stacking, over-lowering and withdrawal', async ({ page }, testInfo) => {
  test.setTimeout(custom ? 180_000 : 120_000);
  const { canvas, errors, signature } = await openScene(page, custom);
  if (custom) {
    await page.keyboard.press('e');
    await expect(canvas).toHaveAttribute('data-camera-angle', '1');
    await page.keyboard.press('q');
    await expect(canvas).toHaveAttribute('data-camera-angle', '0');
  }
  await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 0.43)).toBeLessThan(0.05);
  await alignX(page, canvas, async () => {
    const [pallet, truck] = await values(canvas, ['pallet-x', 'forklift-x']);
    return pallet - truck - 1.28;
  }, 0.10);
  const [approachedPallet, approachedTruck] = await values(canvas, ['pallet-x', 'forklift-x']);
  expect(approachedPallet - approachedTruck).toBeGreaterThan(0.95);
  expect(approachedPallet - approachedTruck).toBeLessThan(1.56);
  await expect(canvas).toHaveAttribute('data-visual-wheel-count', '4');
  await expect(canvas).toHaveAttribute('data-visual-wheel-angle-error', '0.0000000');

  await page.keyboard.down('z');
  await expect.poll(() => value(canvas, 'lift-target')).toBeGreaterThanOrEqual(1.249);
  await page.keyboard.up('z');
  await expect.poll(() => value(canvas, 'pallet-y')).toBeGreaterThan(1.39);
  await alignX(page, canvas, async () => {
    const [load, base] = await values(canvas, ['pallet-x', 'base-pallet-x']);
    return base - load;
  }, 0.12);
  const [x, base, z, baseZ, raisedY] = await values(canvas, [
    'pallet-x', 'base-pallet-x', 'pallet-z', 'base-pallet-z', 'pallet-y',
  ]);
  expect(Math.abs(x - base)).toBeLessThan(0.23);
  expect(Math.abs(z - baseZ)).toBeLessThan(0.15);
  expect(raisedY).toBeGreaterThan(1.37);

  // The supported pallet underside is at 0.86 m. Lower slowly to keep the
  // tines within the open channels and above the supporting crate.
  await page.keyboard.down('Shift');
  await page.keyboard.down('x');
  await expect.poll(() => value(canvas, 'lift-target'), { intervals: [20, 30, 40] }).toBeLessThanOrEqual(0.84);
  await page.keyboard.up('x');
  await page.keyboard.up('Shift');
  await expect.poll(() => value(canvas, 'fork-height')).toBeLessThan(0.88);
  expect(await value(canvas, 'fork-height')).toBeGreaterThan(0.78);
  await expect.poll(async () => Math.abs(await value(canvas, 'pallet-y') - 1.29)).toBeLessThan(0.09);

  // Deliberately keep lowering for three simulated seconds after placement.
  // This catches pressure-induced pinning that a precisely timed X release
  // would miss. Use the existing fixed-step counter, not wall-clock sleep.
  const [supportedX, supportedBaseX] = await values(canvas, ['pallet-x', 'base-pallet-x']);
  await page.keyboard.down('x');
  await expect(canvas).toHaveAttribute('data-lift-input', '-1');
  const startLowering = await value(canvas, 'physics-steps');
  await expect.poll(() => value(canvas, 'physics-steps'), { timeout: 20_000 })
    .toBeGreaterThanOrEqual(startLowering + 180);
  await expect(canvas).toHaveAttribute('data-lift-pressure-relieved', 'true');
  await page.keyboard.up('x');
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await expect.poll(async () => {
    const [target, height] = await values(canvas, ['lift-target', 'fork-height']);
    return Math.abs(target - height);
  }).toBeLessThan(0.025);
  expect(await value(canvas, 'lift-target')).toBeGreaterThan(0.73);
  expect(Math.abs(await value(canvas, 'pallet-y') - 1.29)).toBeLessThan(0.09);
  expect(Math.abs(await value(canvas, 'pallet-x') - supportedX)).toBeLessThan(0.12);
  expect(Math.abs(await value(canvas, 'base-pallet-x') - supportedBaseX)).toBeLessThan(0.12);

  // Back straight out without pressing Z or using an artificial detach.
  const placed = await value(canvas, 'pallet-x');
  const oldX = await value(canvas, 'forklift-x');
  await page.keyboard.down('Shift');
  await page.keyboard.down('s');
  await page.keyboard.up('Space');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '-1');
  await expect(canvas).toHaveAttribute('data-drive-brake', 'false');
  await expect.poll(async () => {
    const [palletX, forkliftX] = await values(canvas, ['pallet-x', 'forklift-x']);
    // Preserve the prior 0.85 m movement requirement and require complete
    // tine clearance (1.56 m reach + 0.49 m pallet half-width + margin).
    return Math.min(oldX - forkliftX - 0.85, palletX - forkliftX - 2.10);
  }, { intervals: [20, 35, 40], timeout: 18_000 }).toBeGreaterThan(0);
  await page.keyboard.down('Space');
  await page.keyboard.up('s');
  await page.keyboard.up('Shift');
  await expect.poll(async () => Math.abs(await value(canvas, 'forklift-speed'))).toBeLessThan(0.12);
  expect(Math.abs(await value(canvas, 'pallet-y') - 1.29)).toBeLessThan(0.09);
  expect(Math.abs(await value(canvas, 'pallet-x') - placed)).toBeLessThan(0.15);
  const [finalLoadX, finalTruckX, finalBaseX] = await values(canvas, ['pallet-x', 'forklift-x', 'base-pallet-x']);
  expect(finalLoadX - finalTruckX).toBeGreaterThan(2.10);
  expect(Math.abs(finalLoadX - finalBaseX)).toBeLessThan(0.23);
  await page.keyboard.up('Space');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await expect(canvas).toHaveAttribute('data-visual-build', signature);
  await testInfo.attach(custom ? 'C04-customized-stack' : 'D06-two-pallet-stack', { body: await canvas.screenshot(), contentType: 'image/png' });
  if (custom) {
    await page.keyboard.press('r');
    await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
    await expect(canvas).toHaveAttribute('data-visual-build', signature);
    await expect.poll(async () => Math.abs(await value(canvas, 'forklift-x') + 1.4)).toBeLessThan(0.03);
    await expect.poll(async () => Math.abs(await value(canvas, 'fork-height'))).toBeLessThan(0.04);
    await page.getByRole('link', { name: 'Workshop', exact: true }).click();
    const workshop = page.getByTestId('workshop');
    await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
    await expect(workshop.locator('canvas')).toHaveAttribute('data-visual-build', signature);
  }
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});
}
