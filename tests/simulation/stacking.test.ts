import { afterEach, describe, expect, it } from 'vitest';
import { PhysicsRuntime, SOLVER_ITERATIONS } from '../../src/physics/runtime';
import { cargoParts, palletizedCrate, PALLET_HEIGHT, loadingPlatform, LOADING_PLATFORM_TOP, warehouseLayout } from '../../src/scene/layout';
import type { CargoSpec, WarehouseLayout } from '../../src/scene/layout';
import { forkliftConfig, liftParts } from '../../src/vehicle/config';
import type { DriveInput } from '../../src/vehicle/drive';

const instances: PhysicsRuntime[] = [];
const forward: DriveInput = { throttle: 1, steer: 0, brake: false };
const reverse: DriveInput = { throttle: -1, steer: 0, brake: false };
const brake: DriveInput = { throttle: 0, steer: 0, brake: true };
const half = PALLET_HEIGHT / 2;

async function create(layout: WarehouseLayout) {
  const runtime = await PhysicsRuntime.create(layout);
  instances.push(runtime);
  return runtime;
}

afterEach(() => {
  for (const runtime of instances.splice(0)) runtime.dispose();
});

function drive(runtime: PhysicsRuntime, input: DriveInput, steps: number) {
  runtime.setDriveInput(input);
  runtime.step(steps);
}

function fixture(cargo: CargoSpec[]): WarehouseLayout {
  return { staticBoxes: warehouseLayout.staticBoxes, cargo };
}

function plain(id: string, x: number, y: number): CargoSpec {
  return { id, position: [x, y, 0], size: [1, 1, 1], color: '#b89566',
    mass: 20, friction: 0.8, restitution: 0.02 };
}

function speed(runtime: PhysicsRuntime, id: string) {
  const body = runtime.cargoBody(id);
  const v = body.linvel();
  const w = body.angvel();
  return { linear: Math.hypot(v.x, v.y, v.z), angular: Math.hypot(w.x, w.y, w.z) };
}

function assertHealthy(runtime: PhysicsRuntime) {
  expect(runtime.recoveryReason()).toBeNull();
}

describe('D06-T01 stable stacking', () => {
  it('settles a centered pallet on another pallet without snapping', async () => {
    const runtime = await create(fixture([
      palletizedCrate('bottom', 0, 0),
      palletizedCrate('top', 0, 0, '#52a59a', PALLET_HEIGHT + 0.25),
    ]));
    expect(runtime.world.numSolverIterations).toBe(SOLVER_ITERATIONS);
    runtime.step(360);
    const bottom = runtime.cargoBody('bottom');
    const top = runtime.cargoBody('top');
    expect(bottom.translation().y).toBeCloseTo(half, 1);
    expect(Math.abs(top.translation().y - half - PALLET_HEIGHT)).toBeLessThan(0.06);
    const before = top.translation();
    for (let i = 0; i < 180; i++) {
      runtime.step();
      expect(speed(runtime, 'top').linear).toBeLessThan(0.10);
    }
    const after = top.translation();
    expect(Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)).toBeLessThan(0.03);
    expect(speed(runtime, 'top').angular).toBeLessThan(0.12);
    assertHealthy(runtime);
  });

  it.each([false, true])('actually lifts, drives, places and withdraws from a two-pallet stack (continued lowering: %s)', async (overlower) => {
    const runtime = await create({
      ...fixture([palletizedCrate('load', 1.25, 0), palletizedCrate('bottom', 3.45, 0, '#52a59a')]),
      forklift: { position: [-0.85, 0, 0] },
    });
    await placeWithForklift(runtime, 3.45, PALLET_HEIGHT, overlower);
    const bottom = runtime.cargoBody('bottom').translation();
    const top = runtime.cargoBody('load').translation();
    expect(Math.abs(top.x - bottom.x)).toBeLessThan(0.20);
    expect(Math.abs(top.z - bottom.z)).toBeLessThan(0.15);
    expect(Math.abs(bottom.y - half)).toBeLessThan(0.06);
    expect(Math.abs(top.y - bottom.y - PALLET_HEIGHT)).toBeLessThan(0.09);
    assertHealthy(runtime);
  });

  it.each([false, true])('places a pallet onto an elevated platform and releases it (continued lowering: %s)', async (overlower) => {
    // Use the identical production platform geometry, in an isolated straight lane.
    const platform = { ...loadingPlatform, position: [3.45, LOADING_PLATFORM_TOP / 2, 0] as [number, number, number] };
    const runtime = await create({
      staticBoxes: [...warehouseLayout.staticBoxes.filter((box) => box.id !== platform.id), platform],
      cargo: [palletizedCrate('load', 1.25, 0)],
      forklift: { position: [-0.85, 0, 0] },
    });
    await placeWithForklift(runtime, 3.45, LOADING_PLATFORM_TOP, overlower);
    expect(Math.abs(runtime.cargoBody('load').translation().y - half - LOADING_PLATFORM_TOP)).toBeLessThan(0.09);
    assertHealthy(runtime);
  });
});

/** Run actual inputs against Rapier, not repositioning or attaching the load.
 * Use a bounded distance-based braking loop to avoid a blind timed drive.
 */
async function placeWithForklift(runtime: PhysicsRuntime, targetX: number, supportY: number, overlower: boolean) {
  runtime.step(120);
  const vehicle = runtime.vehicle!;
  const load = runtime.cargoBody('load');
  drive(runtime, forward, 35);
  drive(runtime, brake, 60);
  expect(load.translation().x - vehicle.body.translation().x).toBeGreaterThan(0.95);
  expect(load.translation().x - vehicle.body.translation().x).toBeLessThan(1.56);

  runtime.setLiftInput(1);
  runtime.step(180);
  runtime.setLiftInput(0);
  runtime.step(60);
  expect(load.translation().y).toBeGreaterThan(half + supportY + 0.12);

  runtime.setDriveInput(forward);
  let reached = false;
  for (let i = 0; i < 240; i++) {
    runtime.step();
    const v = Math.max(0, vehicle.speed);
    const stoppingDistance = v * v / (2 * forkliftConfig.brakeDeceleration);
    if (load.translation().x >= targetX - stoppingDistance - 0.06) {
      reached = true;
      break;
    }
  }
  expect(reached).toBe(true);
  drive(runtime, brake, 90);
  expect(Math.abs(load.translation().x - targetX)).toBeLessThan(0.20);
  expect(load.translation().y).toBeGreaterThan(half + supportY + 0.08);

  // Leave the unloaded tines inside the channels but above the support surface.
  const releaseTarget = supportY - 0.025;
  runtime.setLiftInput(-1);
  for (let i = 0; i < 240 && vehicle.liftTarget > releaseTarget; i++) runtime.step();
  runtime.setLiftInput(0);
  runtime.step(120);
  expect(Math.abs(load.translation().y - half - supportY)).toBeLessThan(0.09);
  if (overlower) {
    // Reproduce the player report: keep holding X long after the load rests
    // on its support. The tines are blocked at the support's top surface.
    // Previously the servo target continued all the way to zero and
    // remained there, creating a large downward force even after keyup.
    const supported = load.translation();
    let sawRelief = false;
    runtime.setLiftInput(-1);
    for (let i = 0; i < 300; i++) {
      runtime.step();
      sawRelief ||= vehicle.liftPressureRelieved;
    }
    expect(sawRelief, 'downward motor pressure must be relieved').toBe(true);
    expect(vehicle.liftTarget).toBeGreaterThan(supportY - 0.13);
    expect(Math.abs(vehicle.liftHeight - vehicle.liftTarget)).toBeLessThan(0.025);
    expect(Math.abs(load.translation().y - half - supportY)).toBeLessThan(0.09);
    expect(Math.hypot(load.translation().x - supported.x, load.translation().z - supported.z)).toBeLessThan(0.12);
    runtime.setLiftInput(0);
    runtime.step(90);
    expect(vehicle.liftTarget).toBeGreaterThan(supportY - 0.13);
    expect(Math.abs(vehicle.liftHeight - vehicle.liftTarget)).toBeLessThan(0.025);
  }
  const placed = load.translation();
  const originalVehicleX = vehicle.body.translation().x;
  // A fixed 75-step drive can expire before the tines clear the pallet.
  // Compute clearance from actual tine reach and the pallet footprint, with
  // a margin. Drive under real input and fail if clearance is not reached.
  const tineReach = Math.max(...liftParts.map((part) => part.position[0] + part.size[0] / 2));
  const palletHalfWidth = palletizedCrate('geometry', 0, 0).size[0] / 2;
  const clearance = tineReach + palletHalfWidth + 0.05;
  runtime.setDriveInput({ ...reverse, precision: true });
  let withdrawn = false;
  for (let i = 0; i < 360; i++) {
    runtime.step();
    const relative = load.translation().x - vehicle.carriage.translation().x;
    if (relative > clearance && originalVehicleX - vehicle.body.translation().x > 0.85) {
      withdrawn = true;
      break;
    }
  }
  expect(withdrawn, 'actual fork clearance was not reached during reverse travel').toBe(true);
  drive(runtime, brake, 90);
  runtime.step(180);
  expect(Math.abs(load.translation().y - half - supportY)).toBeLessThan(0.09);
  expect(Math.abs(load.translation().x - placed.x)).toBeLessThan(0.12);
  expect(speed(runtime, 'load').linear).toBeLessThan(0.12);
  expect(load.translation().x - vehicle.body.translation().x).toBeGreaterThan(1.9);
  expect(load.translation().x - vehicle.carriage.translation().x).toBeGreaterThan(clearance);
  // Once the forks are clear, ordinary lowering must be available again.
  if (overlower) {
    runtime.setLiftInput(-1);
    runtime.step(240);
    runtime.setLiftInput(0);
    runtime.step(60);
    expect(vehicle.liftTarget).toBeLessThan(0.025);
    expect(Math.abs(vehicle.liftHeight)).toBeLessThan(0.04);
    expect(Math.abs(load.translation().y - half - supportY)).toBeLessThan(0.09);
  }
}

describe('D06-T02 collapse and D06-T03 settling', () => {
  it('allows an off-center stack to topple and settle instead of remaining suspended', async () => {
    const runtime = await create(fixture([plain('bottom', 0, 0.5), plain('top', 0.82, 1.65)]));
    runtime.step(480);
    const top = runtime.cargoBody('top');
    expect(top.translation().y).toBeLessThan(0.85);
    expect(top.translation().y).toBeGreaterThan(0.15);
    expect(Math.abs(top.translation().x)).toBeGreaterThan(0.60);
    expect(speed(runtime, 'top').linear).toBeLessThan(0.12);
    expect(speed(runtime, 'top').angular).toBeLessThan(0.15);
    assertHealthy(runtime);
  });

  it('keeps resting cargo motion bounded after repeated physical collisions', async () => {
    const runtime = await create(fixture([plain('bottom', 0, 0.5), plain('top', 0, 1.6), plain('impact', -2, 0.5)]));
    runtime.step(240);
    const impact = runtime.cargoBody('impact');
    for (let i = 0; i < 3; i++) {
      impact.applyImpulse({ x: 20, y: 0, z: 0 }, true);
      runtime.step(180);
      assertHealthy(runtime);
    }
    runtime.step(300);
    for (const id of ['bottom', 'top', 'impact']) {
      expect(speed(runtime, id).linear).toBeLessThan(0.12);
      expect(speed(runtime, id).angular).toBeLessThan(0.15);
    }
  });
});

describe('D06-T04 and D06-T05 reset stress and recovery', () => {
  it('rebuilds bodies, compound colliders and exactly one lift joint through repeated active resets', async () => {
    const runtime = await create(warehouseLayout);
    const expected = runtime.counts();
    expect(expected.bodies).toBe(warehouseLayout.cargo.length + 2);
    expect(expected.colliders).toBeGreaterThan(warehouseLayout.staticBoxes.length + warehouseLayout.cargo.reduce((sum, cargo) => sum + cargoParts(cargo).length, 0));
    for (let i = 0; i < 16; i++) {
      runtime.setLiftInput(1);
      drive(runtime, { ...forward, steer: i % 2 === 0 ? 1 : -1 }, 65);
      runtime.cargoBody('crate-blue').applyImpulse({ x: 8, y: 6, z: -4 }, true);
      runtime.step(30);
      assertHealthy(runtime);
      runtime.reset();
      expect(runtime.counts()).toEqual(expected);
      expect(runtime.world.impulseJoints.len()).toBe(1);
      expect(runtime.steps).toBe(0);
      expect(runtime.vehicle!.liftTarget).toBe(0);
      expect(runtime.vehicle!.wheelAngle).toBe(0);
      expect(runtime.vehicle!.speed).toBeCloseTo(0);
      for (const cargo of warehouseLayout.cargo) {
        const p = runtime.cargoBody(cargo.id).translation();
        expect(p.x).toBeCloseTo(cargo.position[0], 5);
        expect(p.y).toBeCloseTo(cargo.position[1], 5);
        expect(p.z).toBeCloseTo(cargo.position[2], 5);
      }
      runtime.step(120);
      expect(runtime.vehicle!.body.translation().x).toBeCloseTo(forkliftConfig.spawn[0], 2);
      expect(runtime.vehicle!.liftHeight).toBeCloseTo(0, 1);
      assertHealthy(runtime);
    }
  });

  it('detects an escaped rigid body and restores a healthy scene with reset', async () => {
    const runtime = await create(warehouseLayout);
    runtime.cargoBody('crate-blue').setTranslation({ x: 0, y: -5, z: 0 }, true);
    expect(runtime.recoveryReason()).toBe('escaped');
    runtime.reset();
    expect(runtime.recoveryReason()).toBeNull();
    expect(runtime.world.impulseJoints.len()).toBe(1);
  });
});
