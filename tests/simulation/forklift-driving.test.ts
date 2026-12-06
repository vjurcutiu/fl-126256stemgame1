import { afterEach, describe, expect, it } from 'vitest';
import { PhysicsRuntime } from '../../src/physics/runtime';
import { warehouseLayout } from '../../src/scene/layout';
import type { CargoSpec, WarehouseLayout } from '../../src/scene/layout';
import type { Vec3 } from '../../src/scene/config';
import { neutralDrive } from '../../src/vehicle/drive';
import { forkliftConfig, forkliftParts, forkliftWheels } from '../../src/vehicle/config';
import type { DriveInput } from '../../src/vehicle/drive';

const instances: PhysicsRuntime[] = [];
const forward: DriveInput = { throttle: 1, steer: 0, brake: false };
const reverse: DriveInput = { throttle: -1, steer: 0, brake: false };

async function create(position: Vec3 = [-2.5, 0, 0], cargo: CargoSpec[] = []) {
  const layout: WarehouseLayout = { ...warehouseLayout, forklift: { position }, cargo };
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

function checkUpright(runtime: PhysicsRuntime) {
  const { body } = runtime.vehicle!;
  const p = body.translation();
  const q = body.rotation();
  const v = body.linvel();
  expect([p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z].every(Number.isFinite)).toBe(true);
  expect(Math.abs(p.y)).toBeLessThan(0.01);
  expect(Math.abs(q.x)).toBeLessThan(0.01);
  expect(Math.abs(q.z)).toBeLessThan(0.01);
}

describe('D04-T01 physical driving and steering', () => {
  it('drives forward, stops under braking, and reverses with real body and wheel motion', async () => {
    const runtime = await create();
    const vehicle = runtime.vehicle!;
    const start = vehicle.body.translation().x;
    drive(runtime, forward, 48);
    expect(vehicle.body.translation().x).toBeGreaterThan(start + 0.55);
    expect(vehicle.speed).toBeGreaterThan(0.5);
    expect(Math.abs(vehicle.wheelAngle)).toBeGreaterThan(0.05);
    expect(vehicle.body.mass()).toBeCloseTo(180, 3);

    drive(runtime, { ...forward, brake: true }, 60);
    expect(Math.abs(vehicle.speed)).toBeLessThan(0.12);
    const stopped = vehicle.body.translation().x;
    drive(runtime, reverse, 60);
    expect(vehicle.body.translation().x).toBeLessThan(stopped - 0.35);
    expect(vehicle.speed).toBeLessThan(-0.2);

    drive(runtime, neutralDrive(), 90);
    expect(Math.abs(vehicle.speed)).toBeLessThan(0.12);
    checkUpright(runtime);
  });

  it.each([1, -1] as const)('turns under combined throttle and steering (%i)', async (steer) => {
    const runtime = await create([-1, 0, 0]);
    drive(runtime, { ...forward, steer }, 65);
    const vehicle = runtime.vehicle!;
    expect(vehicle.yaw * steer).toBeGreaterThan(0.25);
    expect(vehicle.body.translation().z * steer).toBeLessThan(-0.15);
    checkUpright(runtime);
  });
});

describe('D04-T02 vehicle collision response', () => {
  it('stops at the perimeter instead of driving through it', async () => {
    const runtime = await create([2.5, 0, 0]);
    const vehicle = runtime.vehicle!;
    runtime.setDriveInput(forward);
    let farthest = vehicle.body.translation().x;
    for (let i = 0; i < 300; i++) {
      runtime.step();
      farthest = Math.max(farthest, vehicle.body.translation().x);
    }
    // Inner wall x=5.7; the furthest fork extends to local x=1.56.
    expect(farthest).toBeGreaterThan(3.0);
    expect(farthest).toBeLessThan(4.35);
    expect(Math.abs(vehicle.body.translation().z)).toBeLessThan(0.25);
    checkUpright(runtime);
  });

  it('pushes a dynamic cargo crate through physical contact', async () => {
    const cargo: CargoSpec = {
      id: 'push-probe', position: [1.1, 0.35, 0], size: [0.7, 0.7, 0.7],
      color: '#d8a465', mass: 18, friction: 0.4, restitution: 0,
    };
    const runtime = await create([-2, 0, 0], [cargo]);
    runtime.step(60);
    const crate = runtime.cargoBody(cargo.id);
    const startX = crate.translation().x;
    drive(runtime, forward, 110);
    expect(crate.translation().x).toBeGreaterThan(startX + 0.25);
    expect(crate.translation().y).toBeGreaterThan(0.15);
    checkUpright(runtime);
  });

  it('collides with a shelf post instead of passing through it', async () => {
    const runtime = await create([-1.3, 0, -3.52]);
    // Face -X along an aisle containing the rightmost shelf post at x=-2.7.
    runtime.vehicle!.body.setRotation({ x: 0, y: 1, z: 0, w: 0 }, true);
    // The test starts with clearance: move to x=-0.5 before applying drive input.
    runtime.vehicle!.body.setTranslation({ x: -0.5, y: 0, z: -3.52 }, true);
    drive(runtime, forward, 180);
    const p = runtime.vehicle!.body.translation();
    expect(p.x).toBeGreaterThan(-2.95);
    checkUpright(runtime);
  });
});

describe('D04 lifecycle', () => {
  it('clears held motor state, wheel phase and physical motion on reset', async () => {
    const runtime = await create();
    const count = runtime.counts();
    expect(count.bodies).toBe(1);
    expect(count.colliders).toBe(warehouseLayout.staticBoxes.length + forkliftParts.length + forkliftWheels.length);
    drive(runtime, forward, 60);
    runtime.reset();
    expect(runtime.counts()).toEqual(count);
    const vehicle = runtime.vehicle!;
    expect(vehicle.wheelAngle).toBe(0);
    expect(vehicle.speed).toBeCloseTo(0);
    runtime.step(120);
    expect(vehicle.body.translation().x).toBeCloseTo(-2.5, 3);
    expect(vehicle.body.translation().z).toBeCloseTo(0, 3);
    expect(vehicle.wheelAngle).toBeCloseTo(0, 3);
    checkUpright(runtime);
  });

  it('uses the same physical drive commands across ordinary render cadences', async () => {
    const positions: number[][] = [];
    for (const fps of [30, 60, 120]) {
      const runtime = await create();
      runtime.setDriveInput(forward);
      for (let frame = 0; frame < fps; frame++) runtime.advanceFrame(1 / fps);
      expect(runtime.steps).toBe(60);
      const p = runtime.vehicle!.body.translation();
      positions.push([p.x, p.y, p.z, runtime.vehicle!.wheelAngle]);
    }
    for (const position of positions.slice(1)) {
      position.forEach((value, i) => expect(Math.abs(value - positions[0][i])).toBeLessThan(0.005));
    }
  });
});
