import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const classicSignature = 'wheels-classic|forks-classic|cabin-classic|body-classic|rear-classic';

async function workshopReady(page: Page, signature = classicSignature) {
  const workshop = page.getByTestId('workshop');
  await expect(workshop).toBeVisible();
  await expect(workshop).toHaveAttribute('data-preview-ready', 'true');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByTestId('warehouse')).toHaveCount(0);
  const canvas = workshop.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(canvas).not.toHaveAttribute('data-physics-ready', 'true');
  await expect(canvas).toHaveAttribute('data-visual-build', signature);
  return workshop;
}

async function warehouseReady(page: Page, signature = classicSignature) {
  const warehouse = page.getByTestId('warehouse');
  await expect(warehouse).toHaveAttribute('data-scene-ready', 'true');
  await expect(page.getByTestId('workshop')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(1);
  const canvas = warehouse.locator('canvas');
  await expect(canvas).toHaveAttribute('data-physics-ready', 'true');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '0');
  await expect(canvas).toHaveAttribute('data-visual-build', signature);
  return canvas;
}

test('C01-T01 workshop preview, categories and navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#/workshop');
  const workshop = await workshopReady(page);
  await expect(workshop.getByRole('tab')).toHaveCount(5);
  for (const [label, selected] of [
    ['Wheels', 'Workhorse'], ['Forks', 'Steel Twins'], ['Cabin', 'Workshop Cage'],
    ['Body', 'Yard Worker'], ['Rear', 'Counterweight'],
  ]) {
    const tab = workshop.getByRole('tab', { name: label, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const panel = workshop.getByRole('tabpanel');
    await expect(panel.getByText(selected, { exact: true })).toBeVisible();
    await expect(panel.getByText('FITTED', { exact: true })).toHaveCount(1);
    await expect(panel.getByText('FIT', { exact: true })).toHaveCount(2);
    const fitted = panel.getByRole('button', { name: new RegExp(selected) });
    await expect(fitted).toBeEnabled();
    await expect(fitted).toHaveAttribute('aria-pressed', 'true');
    await fitted.click();
    await expect(panel.locator('button:disabled')).toHaveCount(0);
    await expect(panel.locator('[data-asset-thumbnail]')).toHaveCount(3);
  }
  const canvas = workshop.locator('canvas');
  await workshop.getByRole('button', { name: 'Rotate preview right' }).click();
  await expect(canvas).toHaveAttribute('data-preview-moving', 'false');
  await expect(canvas).toHaveAttribute('data-preview-yaw', '0.78540');
  await workshop.getByRole('button', { name: 'Reset view' }).click();
  await expect(canvas).toHaveAttribute('data-preview-yaw', '0.00000');
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  await warehouseReady(page);
  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  await workshopReady(page);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('C01-T02 scene lifecycle, history and input cleanup', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#/play');
  let canvas = await warehouseReady(page);
  await page.keyboard.down('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  await workshopReady(page);
  await page.keyboard.up('w');
  // Real gameplay handlers must no longer intercept key events in the workshop.
  const intercepted = await page.evaluate(() => ['KeyW', 'KeyQ', 'KeyR', 'KeyZ', 'Space'].map((code) => {
    const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }));
  expect(intercepted).toEqual([false, false, false, false, false]);
  await page.goBack();
  canvas = await warehouseReady(page);
  await expect(canvas).toHaveAttribute('data-camera-angle', '0');
  await page.goForward();
  await workshopReady(page);
  await page.reload();
  await workshopReady(page);
  await page.getByRole('link', { name: 'Play in the warehouse' }).click();
  canvas = await warehouseReady(page);
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-forklift-x')) + 1.4)).toBeLessThan(0.03);
  await page.keyboard.down('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '1');
  await page.keyboard.up('w');
  await expect(canvas).toHaveAttribute('data-drive-throttle', '0');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('C01-T03 desktop layout and keyboard category controls', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.goto('/#/workshop');
  const workshop = await workshopReady(page);
  const wheels = workshop.getByRole('tab', { name: 'Wheels', exact: true });
  await wheels.focus();
  await page.keyboard.press('ArrowRight');
  const forks = workshop.getByRole('tab', { name: 'Forks', exact: true });
  await expect(forks).toBeFocused();
  await expect(forks).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(workshop.getByRole('tab', { name: 'Rear', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(wheels).toBeFocused();
  await expect(wheels).toHaveAttribute('aria-selected', 'true');

  for (const [width, height] of [[900, 600], [1280, 800], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await expect(workshop.getByRole('link', { name: 'Play in the warehouse' })).toBeVisible();
    const dimensions = await workshop.evaluate((element) => ({ width: element.clientWidth, content: element.scrollWidth }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.width + 1);
    await testInfo.attach('workshop-' + width + 'x' + height, {
      body: await page.screenshot(), contentType: 'image/png',
    });
  }
});

test('C02-T03 shared default assembly follows gameplay reset, wheel and fork motion', async ({ page }) => {
  await page.goto('/#/workshop');
  const workshop = await workshopReady(page);
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  const canvas = await warehouseReady(page);
  await page.keyboard.down('w');
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-forklift-wheel-angle')))).toBeGreaterThan(0.05);
  await page.keyboard.up('w');
  await page.keyboard.down('z');
  await expect.poll(async () => Number(await canvas.getAttribute('data-fork-height'))).toBeGreaterThan(0.15);
  await page.keyboard.up('z');
  await expect(canvas).toHaveAttribute('data-visual-build', classicSignature);
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-visual-build', classicSignature);
  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  await workshopReady(page);
});

test('C03-T03 all fifteen part options visibly change the mounted build', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#/workshop');
  const workshop = await workshopReady(page);
  const canvas = workshop.locator('canvas');
  const choices = [
    { label: 'Wheels', ids: ['wheels-classic', 'wheels-monster', 'wheels-neon'] },
    { label: 'Forks', ids: ['forks-classic', 'forks-claw', 'forks-brick'] },
    { label: 'Cabin', ids: ['cabin-classic', 'cabin-bubble', 'cabin-robot'] },
    { label: 'Body', ids: ['body-classic', 'body-brick', 'body-space'] },
    { label: 'Rear', ids: ['rear-classic', 'rear-battery', 'rear-booster'] },
  ];
  const selected = classicSignature.split('|');
  for (let slot = 0; slot < choices.length; slot++) {
    const choice = choices[slot];
    await workshop.getByRole('tab', { name: choice.label, exact: true }).click();
    // Rotate to show rear-facing details when reviewing rear modules.
    if (choice.label === 'Rear') {
      for (let i = 0; i < 4; i++) await workshop.getByRole('button', { name: 'Rotate preview right' }).click();
      await expect(canvas).toHaveAttribute('data-preview-yaw', '3.14159');
      await expect(canvas).toHaveAttribute('data-preview-moving', 'false');
    }
    const panel = workshop.getByRole('tabpanel');
    await expect(panel.locator('button')).toHaveCount(3);
    const images: Buffer[] = [];
    for (const id of choice.ids) {
      const button = panel.locator('[data-asset-id="' + id + '"]');
      await expect(button).toBeEnabled();
      await button.click();
      selected[slot] = id;
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(panel.locator('button[aria-pressed="true"]')).toHaveCount(1);
      await expect(canvas).toHaveAttribute('data-visual-build', selected.join('|'));
      await expect(page.locator('canvas')).toHaveCount(1);
      // Wait until the updated Three scene has rendered.
      await page.evaluate(() => new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const image = await canvas.screenshot();
      for (const previous of images) expect(image.equals(previous), 'asset should render differently: ' + id).toBe(false);
      images.push(image);
      await testInfo.attach(id, { body: image, contentType: 'image/png' });
    }
  }
  // Current selected build must reach the actual warehouse assembly.
  const signature = selected.join('|');
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  await warehouseReady(page, signature);
  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  await workshopReady(page, signature);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

const storageKey = 'stem-warehouse:forklift-build:v1';
const mixedChoices = [
  ['Wheels', 'wheels-neon'], ['Forks', 'forks-claw'], ['Cabin', 'cabin-robot'],
  ['Body', 'body-space'], ['Rear', 'rear-battery'],
] as const;
const mixedSignature = mixedChoices.map((choice) => choice[1]).join('|');

async function chooseMixed(page: Page) {
  const workshop = page.getByTestId('workshop');
  const canvas = workshop.locator('canvas');
  for (const [label, id] of mixedChoices) {
    await workshop.getByRole('tab', { name: label, exact: true }).click();
    await workshop.locator('[data-asset-id="' + id + '"]').click();
  }
  await expect(canvas).toHaveAttribute('data-visual-build', mixedSignature);
}

async function expectStored(page: Page, signature: string) {
  await expect.poll(() => page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return '';
    const data = JSON.parse(raw);
    if (data.version !== 1) return '';
    return ['wheels', 'forks', 'cabin', 'body', 'rear'].map((slot) => data.slots[slot]).join('|');
  }, storageKey)).toBe(signature);
}

test('C04-T02 / C04-T04 root workshop, persistence, reset, direct entry and round trip', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  let workshop = await workshopReady(page);
  await expect(workshop.getByTestId('build-save-status')).toHaveText('Saved on this device');
  await chooseMixed(page);
  await expectStored(page, mixedSignature);

  await page.reload();
  workshop = await workshopReady(page, mixedSignature);
  await workshop.getByRole('tab', { name: 'Rear', exact: true }).click();
  await expect(workshop.locator('[data-asset-id="rear-battery"]')).toHaveAttribute('aria-pressed', 'true');
  await workshop.getByRole('button', { name: 'Reset build', exact: true }).click();
  await workshopReady(page);
  await expectStored(page, classicSignature);
  await page.reload();
  workshop = await workshopReady(page);

  await chooseMixed(page);
  await expectStored(page, mixedSignature);
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  let canvas = await warehouseReady(page, mixedSignature);
  await page.keyboard.down('w');
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-forklift-wheel-angle')))).toBeGreaterThan(0.05);
  await page.keyboard.up('w');
  await expect(canvas).toHaveAttribute('data-visual-wheel-count', '4');
  await expect(canvas).toHaveAttribute('data-visual-wheel-angle-error', '0.0000000');
  await page.keyboard.press('r');
  await expect(canvas).toHaveAttribute('data-reset-epoch', '1');
  await expect(canvas).toHaveAttribute('data-visual-build', mixedSignature);
  await expectStored(page, mixedSignature);

  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  workshop = await workshopReady(page, mixedSignature);
  await workshop.getByRole('tab', { name: 'Rear', exact: true }).click();
  await workshop.locator('[data-asset-id="rear-booster"]').click();
  const updated = mixedSignature.replace('rear-battery', 'rear-booster');
  await workshopReady(page, updated);
  await expectStored(page, updated);
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  canvas = await warehouseReady(page, updated);
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-forklift-x')) + 1.4)).toBeLessThan(0.03);
  await expect(canvas).toHaveAttribute('data-lift-input', '0');
  await page.goBack();
  await workshopReady(page, updated);
  await page.goForward();
  await warehouseReady(page, updated);
  await page.goto('/#/play');
  await page.reload();
  await warehouseReady(page, updated);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('C04-T01 corrupt stored build is repaired without discarding valid slots', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, slots: {
      wheels: 'wheels-neon', forks: 'wheels-neon', body: 'body-space', rear: 'unknown',
    } }));
  }, storageKey);
  await page.goto('/');
  const repaired = 'wheels-neon|forks-classic|cabin-classic|body-space|rear-classic';
  await workshopReady(page, repaired);
  await expectStored(page, repaired);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('C04-T02 storage disabled still permits selection and gameplay', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('Storage unavailable', 'SecurityError'); },
    });
  });
  await page.goto('/');
  const workshop = await workshopReady(page);
  await expect(workshop.getByTestId('build-save-status')).toHaveText('Session only · local storage unavailable');
  await workshop.locator('[data-asset-id="wheels-monster"]').click();
  const signature = classicSignature.replace('wheels-classic', 'wheels-monster');
  await workshopReady(page, signature);
  await workshop.getByRole('link', { name: 'Play in the warehouse' }).click();
  await warehouseReady(page, signature);
  await page.getByRole('link', { name: 'Workshop', exact: true }).click();
  await workshopReady(page, signature);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
