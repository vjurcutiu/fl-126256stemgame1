import { afterEach, describe, expect, it } from 'vitest';
import { PhysicsRuntime } from '../../src/physics/runtime';
import { palletizedCrate, PALLET_HEIGHT, warehouseLayout } from '../../src/scene/layout';
import { forkliftConfig } from '../../src/vehicle/config';
import type { Axis, DriveInput } from '../../src/vehicle/drive';
import type { Vec3 } from '../../src/scene/config';

const instances: PhysicsRuntime[] = [];
const forward: DriveInput = { throttle: 1, steer: 0, brake: false };
const reverse: DriveInput = { throttle: -1, steer: 0, brake: false };
const brake: DriveInput = { throttle: 0, steer: 0, brake: true };
const restingY = PALLET_HEIGHT / 2;

async function create(spawn: Vec3 = [-0.85, 0, 0], withPallet = true) {
  const runtime = await PhysicsRuntime.create({
    ...warehouseLayout,
    forklift: { position: spawn },
    cargo: withPallet ? [palletizedCrate('load', 1.25, 0)] : [],
  });
  instances.push(runtime);
  runtime.step(120);
  return runtime;
}

afterEach(() => {
  for (const runtime of instances.splice(0)) runtime.dispose();
});

function drive(runtime: PhysicsRuntime, input: DriveInput, steps: number) {
  runtime.setDriveInput(input);
  runtime.step(steps);
}

function lift(runtime: PhysicsRuntime, axis: Axis, steps: number) {
  runtime.setLiftInput(axis);
  runtime.step(steps);
  runtime.setLiftInput(0);
  runtime.step(60);
}

/** Approach along the pallet channels, then stop before raising the forks. */
function approach(runtime: PhysicsRuntime) {
  drive(runtime, forward, 35);
  drive(runtime, brake, 60);
  const vehicle = runtime.vehicle!;
  const cargo = runtime.cargoBody('load');
  const relativeX = cargo.translation().x - vehicle.body.translation().x;
  expect(relativeX).toBeGreaterThan(0.95);
  expect(relativeX).toBeLessThan(1.56);
  expect(Math.abs(cargo.translation().z - vehicle.body.translation().z)).toBeLessThan(0.10);
  expect(Math.abs(cargo.translation().y - restingY)).toBeLessThan(0.04);
}

function assertFinite(runtime: PhysicsRuntime) {
  runtime.world.forEachRigidBody((body) => {
    const p = body.translation();
    const q = body.rotation();
    const v = body.linvel();
    const w = body.angvel();
    expect([p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, w.x, w.y, w.z]
      .every(Number.isFinite)).toBe(true);
  });
}

describe('D05-T01 real motor and travel limits', () => {
  it('raises, holds and lowers the physical carriage, without moving the chassis vertically', async () => {
    const runtime = await create([0, 0, 0], false);
    const vehicle = runtime.vehicle!;
    expect(vehicle.carriage.numColliders()).toBe(2);
    expect(vehicle.carriage.mass()).toBeCloseTo(forkliftConfig.carriageMass, 3);
    const initialTineY = [0, 1].map((index) => vehicle.carriage.collider(index).translation().y);
    lift(runtime, 1, 240);
    // Both actual colliders must move; a single working tine is not acceptable.
    for (const index of [0, 1]) {
      const travel = vehicle.carriage.collider(index).translation().y - initialTineY[index];
      expect(travel).toBeGreaterThan(forkliftConfig.liftMax - 0.08);
      expect(travel).toBeLessThan(forkliftConfig.liftMax + 0.04);
    }
    expect(Math.abs(vehicle.carriage.collider(0).translation().y -
      vehicle.carriage.collider(1).translation().y)).toBeLessThan(0.02);
    expect(vehicle.liftTarget).toBe(forkliftConfig.liftMax);
    expect(vehicle.liftHeight).toBeGreaterThan(forkliftConfig.liftMax - 0.08);
    expect(vehicle.liftHeight).toBeLessThan(forkliftConfig.liftMax + 0.04);
    const held = vehicle.liftHeight;
    runtime.step(120);
    expect(Math.abs(vehicle.liftHeight - held)).toBeLessThan(0.035);
    expect(Math.abs(vehicle.body.translation().y)).toBeLessThan(0.01);
    lift(runtime, -1, 240);
    expect(vehicle.liftTarget).toBe(0);
    expect(Math.abs(vehicle.liftHeight)).toBeLessThan(0.04);
    assertFinite(runtime);
  });
});

describe('D05-T02 physical pickup and release', () => {
  it('approaches the pallet, carries it, lowers it and withdraws without attaching cargo', async () => {
    const runtime = await create();
    const vehicle = runtime.vehicle!;
    const cargo = runtime.cargoBody('load');
    expect(cargo.mass()).toBeCloseTo(24, 3);
    approach(runtime);
    lift(runtime, 1, 72);
    expect(vehicle.liftHeight).toBeGreaterThan(0.65);
    expect(cargo.translation().y).toBeGreaterThan(restingY + 0.50);
    const before = cargo.translation().x;
    drive(runtime, forward, 38);
    drive(runtime, brake, 60);
    expect(cargo.translation().x).toBeGreaterThan(before + 0.35);
    expect(cargo.translation().y).toBeGreaterThan(restingY + 0.45);
    lift(runtime, -1, 180);
    expect(Math.abs(cargo.translation().y - restingY)).toBeLessThan(0.05);
    const placed = cargo.translation().x;
    drive(runtime, reverse, 70);
    drive(runtime, brake, 60);
    expect(Math.abs(cargo.translation().x - placed)).toBeLessThan(0.12);
    expect(placed - vehicle.body.translation().x).toBeGreaterThan(1.8);
    assertFinite(runtime);
  });

  it('does not lift a pallet that is out of reach', async () => {
    const runtime = await create([-3, 0, 1.5]);
    const cargo = runtime.cargoBody('load');
    lift(runtime, 1, 180);
    expect(Math.abs(cargo.translation().y - restingY)).toBeLessThan(0.04);
  });
});

describe('D05-T03 load behavior during driving and steering', () => {
  it('keeps carriage and load close during a moderate loaded turn and stop', async () => {
    const runtime = await create();
    approach(runtime);
    lift(runtime, 1, 56);
    const vehicle = runtime.vehicle!;
    const cargo = runtime.cargoBody('load');
    expect(cargo.translation().y).toBeGreaterThan(restingY + 0.35);
    drive(runtime, { ...forward, steer: 1 }, 28);
    drive(runtime, brake, 60);
    expect(vehicle.yaw).toBeGreaterThan(0.10);
    const p = cargo.translation();
    const v = vehicle.body.translation();
    const localX = (p.x - v.x) * Math.cos(vehicle.yaw) - (p.z - v.z) * Math.sin(vehicle.yaw);
    const localZ = (p.x - v.x) * Math.sin(vehicle.yaw) + (p.z - v.z) * Math.cos(vehicle.yaw);
    expect(localX).toBeGreaterThan(0.75);
    expect(localX).toBeLessThan(1.85);
    expect(Math.abs(localZ)).toBeLessThan(0.45);
    expect(p.y).toBeGreaterThan(restingY + 0.25);
    expect(Math.abs(vehicle.carriage.translation().x - v.x)).toBeLessThan(0.07);
    expect(Math.abs(vehicle.carriage.translation().z - v.z)).toBeLessThan(0.07);
    assertFinite(runtime);
  });
});

describe('D05-T04 repeated lift and reset', () => {
  it('repeatedly lifts and lowers without adding bodies or colliders', async () => {
    const runtime = await create();
    approach(runtime);
    const counts = runtime.counts();
    for (let cycle = 0; cycle < 4; cycle++) {
      lift(runtime, 1, 75);
      expect(runtime.cargoBody('load').translation().y).toBeGreaterThan(restingY + 0.45);
      lift(runtime, -1, 150);
      expect(Math.abs(runtime.cargoBody('load').translation().y - restingY)).toBeLessThan(0.06);
      expect(runtime.counts()).toEqual(counts);
      assertFinite(runtime);
    }
    runtime.setLiftInput(1);
    runtime.step(20);
    runtime.reset();
    expect(runtime.counts()).toEqual(counts);
    expect(runtime.vehicle!.liftTarget).toBe(0);
    runtime.step(120);
    expect(Math.abs(runtime.vehicle!.liftHeight)).toBeLessThan(0.04);
    expect(Math.abs(runtime.cargoBody('load').translation().y - restingY)).toBeLessThan(0.04);
  });
});
