import { afterEach, describe, expect, it } from 'vitest';
import { PhysicsRuntime, GRAVITY } from '../../src/physics/runtime';
import { FIXED_STEP_SECONDS } from '../../src/physics/fixedStep';
import { cargoContainmentBoxes } from '../../src/physics/cargoContainment';
import { cargoParts, warehouseLayout } from '../../src/scene/layout';
import type { CargoSpec, WarehouseLayout } from '../../src/scene/layout';
import type { Vec3 } from '../../src/scene/config';
import { forkliftConfig, forkliftParts, forkliftWheels } from '../../src/vehicle/config';

const activeRuntimes: PhysicsRuntime[] = [];
async function create(layout: WarehouseLayout = warehouseLayout) {
  const runtime = await PhysicsRuntime.create(layout);
  activeRuntimes.push(runtime);
  return runtime;
}

afterEach(() => {
  for (const runtime of activeRuntimes.splice(0)) runtime.dispose();
});

function crate(id: string, position: Vec3, overrides: Partial<CargoSpec> = {}): CargoSpec {
  return { id, position, size: [0.6, 0.6, 0.6], color: '#d8a465',
    mass: 10, friction: 0.7, restitution: 0.02, ...overrides };
}

function fixture(cargo: CargoSpec[]): WarehouseLayout {
  return { staticBoxes: warehouseLayout.staticBoxes, cargo };
}

function assertFinite(runtime: PhysicsRuntime) {
  runtime.world.forEachRigidBody((body) => {
    const p = body.translation();
    const q = body.rotation();
    const v = body.linvel();
    const w = body.angvel();
    expect([p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, w.x, w.y, w.z]
      .every(Number.isFinite)).toBe(true);
    expect(Math.hypot(q.x, q.y, q.z, q.w)).toBeCloseTo(1, 3);
  });
}

describe('D03-T01 gravity and floor contact', () => {
  it('drops the elevated blue crate and settles it on the visible floor', async () => {
    const runtime = await create();
    const body = runtime.cargoBody('crate-blue');
    const startY = body.translation().y;
    runtime.step(12);
    expect(body.translation().y).toBeLessThan(startY - 0.05);
    runtime.step(228);
    expect(Math.abs(body.translation().y - 0.325)).toBeLessThan(0.035);
    expect(Math.abs(body.linvel().y)).toBeLessThan(0.06);
    assertFinite(runtime);
  });
});

describe('D03-T02 static warehouse collisions', () => {
  const wallScenarios: { name: string; spawn: Vec3; velocity: Vec3; axis: 'x' | 'z'; limit: number }[] = [
    { name: 'east', spawn: [5.2, 0.3, 0], velocity: [3, 0, 0], axis: 'x', limit: 5.7 },
    { name: 'west', spawn: [-5.2, 0.3, 0], velocity: [-3, 0, 0], axis: 'x', limit: 5.7 },
    { name: 'south', spawn: [0, 0.3, 4.2], velocity: [0, 0, 3], axis: 'z', limit: 4.7 },
    { name: 'north', spawn: [0, 0.3, -4.2], velocity: [0, 0, -3], axis: 'z', limit: 4.7 },
  ];

  it.each(wallScenarios)('contains a moving crate at the $name perimeter', async ({ spawn, velocity, axis, limit }) => {
    const runtime = await create(fixture([crate('probe', spawn, { friction: 0.2 })]));
    runtime.step(60);
    const body = runtime.cargoBody('probe');
    body.setLinvel({ x: velocity[0], y: velocity[1], z: velocity[2] }, true);
    let farthest = Math.abs(body.translation()[axis]);
    for (let i = 0; i < 180; i++) {
      runtime.step();
      farthest = Math.max(farthest, Math.abs(body.translation()[axis]));
    }
    expect(farthest).toBeGreaterThan(Math.abs(spawn[axis === 'x' ? 0 : 2]) + 0.08);
    expect(farthest).toBeLessThanOrEqual(limit + 0.06);
    expect(body.translation().y).toBeGreaterThan(0.15);
    assertFinite(runtime);
  });

  it('lands on a shelf deck rather than passing through it', async () => {
    const runtime = await create(fixture([
      crate('shelf-probe', [-3.8, 2.4, -3.1], { size: [0.5, 0.5, 0.5] }),
    ]));
    runtime.step(240);
    const body = runtime.cargoBody('shelf-probe');
    // Highest deck top = 1.50; crate half-height = 0.25.
    expect(Math.abs(body.translation().y - 1.75)).toBeLessThan(0.04);
    expect(Math.abs(body.linvel().y)).toBeLessThan(0.07);
  });
});

describe('D03-T03 mass, gravity and friction', () => {
  it('uses the configured timestep and applies equal impulses according to mass', async () => {
    const runtime = await create(fixture([
      crate('light', [-1.5, 1.8, 0], { mass: 10 }),
      crate('heavy', [1.5, 1.8, 0], { mass: 20 }),
    ]));
    const light = runtime.cargoBody('light');
    const heavy = runtime.cargoBody('heavy');
    expect(runtime.world.timestep).toBeCloseTo(FIXED_STEP_SECONDS, 6);
    expect(runtime.world.gravity.y).toBeCloseTo(GRAVITY.y, 4);
    expect(light.mass()).toBeCloseTo(10, 4);
    expect(heavy.mass()).toBeCloseTo(20, 4);
    light.applyImpulse({ x: 10, y: 0, z: 0 }, true);
    heavy.applyImpulse({ x: 10, y: 0, z: 0 }, true);
    expect(light.linvel().x).toBeCloseTo(1, 3);
    expect(heavy.linvel().x).toBeCloseTo(0.5, 3);
    runtime.step(6);
    expect(light.linvel().y).toBeLessThan(-0.7);
    expect(light.linvel().y).toBeCloseTo(heavy.linvel().y, 4);
  });

  it('slows a high-friction crate faster than an otherwise identical low-friction crate', async () => {
    const runtime = await create(fixture([
      crate('slick', [-1.5, 0.3, 0], { friction: 0 }),
      crate('grippy', [1.5, 0.3, 0], { friction: 1 }),
    ]));
    runtime.step(120);
    const slick = runtime.cargoBody('slick');
    const grippy = runtime.cargoBody('grippy');
    for (const body of [slick, grippy]) body.setLinvel({ x: 0, y: 0, z: 3 }, true);
    runtime.step(12);
    expect(slick.linvel().z).toBeGreaterThan(grippy.linvel().z + 0.15);
    expect(grippy.linvel().z).toBeLessThan(3);
  });
});

describe('D03-T04 lifecycle and reset', () => {
  it('rebuilds the same body/collider counts and spawn state without retaining old worlds', async () => {
    const runtime = await create();
    const expected = {
      bodies: warehouseLayout.cargo.length + 2,
      colliders: warehouseLayout.staticBoxes.length + cargoContainmentBoxes(warehouseLayout).length + warehouseLayout.cargo.reduce((sum, cargo) => sum + cargoParts(cargo).length, 0) + forkliftParts.length + forkliftWheels.length,
    };
    expect(runtime.counts()).toEqual(expected);
    for (let cycle = 0; cycle < 12; cycle++) {
      runtime.step(120);
      assertFinite(runtime);
      runtime.advanceFrame(FIXED_STEP_SECONDS / 2);
      const previousWorld = runtime.world;
      runtime.reset();
      expect(runtime.world).not.toBe(previousWorld);
      expect(runtime.steps).toBe(0);
      expect(runtime.counts()).toEqual(expected);
      for (const cargo of warehouseLayout.cargo) {
        const p = runtime.cargoBody(cargo.id).translation();
        expect(p.x).toBeCloseTo(cargo.position[0], 5);
        expect(p.y).toBeCloseTo(cargo.position[1], 5);
        expect(p.z).toBeCloseTo(cargo.position[2], 5);
      }
      const vehicle = runtime.vehicle!;
      expect(vehicle.body.translation().x).toBeCloseTo(forkliftConfig.spawn[0], 5);
      expect(vehicle.body.translation().y).toBeCloseTo(forkliftConfig.spawn[1], 5);
      expect(vehicle.body.translation().z).toBeCloseTo(forkliftConfig.spawn[2], 5);
      expect(vehicle.wheelAngle).toBe(0);
      expect(vehicle.liftHeight).toBeCloseTo(0, 5);
      expect(vehicle.liftTarget).toBe(0);
      expect(runtime.advanceFrame(FIXED_STEP_SECONDS / 2)).toBe(0);
    }
    runtime.dispose();
    runtime.dispose();
    expect(() => runtime.step()).toThrow('disposed');
  });

  it('rejects duplicate cargo identities', async () => {
    const duplicate = crate('same-id', [0, 1, 0]);
    await expect(PhysicsRuntime.create(fixture([duplicate, duplicate]))).rejects.toThrow('Duplicate cargo ID');
  });
});

describe('D03-T05 render cadence independence', () => {
  it('produces the same step count and near-identical state over ordinary frame cadences', async () => {
    const results: number[][] = [];
    for (const fps of [30, 60, 120, 144]) {
      const runtime = await create();
      for (let i = 0; i < fps * 2; i++) runtime.advanceFrame(1 / fps);
      expect(runtime.steps).toBe(120);
      const body = runtime.cargoBody('crate-blue');
      const p = body.translation();
      const q = body.rotation();
      results.push([p.x, p.y, p.z, q.x, q.y, q.z, q.w]);
    }
    for (const result of results.slice(1)) {
      result.forEach((value, i) => expect(Math.abs(value - results[0][i])).toBeLessThan(0.005));
    }
  });
});

describe('P01-T05 elevated cargo remains inside the lowered visible wall footprint', () => {
  const cases: { name: string; spawn: Vec3; velocity: Vec3; axis: 'x' | 'z'; limit: number }[] = [
    { name: 'east', spawn: [4.8, 1.45, 0], velocity: [4, 0, 0], axis: 'x', limit: 5.7 },
    { name: 'west', spawn: [-4.8, 1.45, 0], velocity: [-4, 0, 0], axis: 'x', limit: 5.7 },
    { name: 'south', spawn: [0, 1.45, 3.8], velocity: [0, 0, 4], axis: 'z', limit: 4.7 },
    { name: 'north', spawn: [0, 1.45, -3.8], velocity: [0, 0, -4], axis: 'z', limit: 4.7 },
  ];

  it.each(cases)('blocks elevated cargo over the low $name wall without teleporting', async ({ spawn, velocity, axis, limit }) => {
    const runtime = await create(fixture([crate('raised-probe', spawn)]));
    const body = runtime.cargoBody('raised-probe');
    body.setLinvel({ x: velocity[0], y: velocity[1], z: velocity[2] }, true);
    for (let i = 0; i < 240; i++) {
      runtime.step();
      const p = body.translation();
      expect(Math.abs(p[axis])).toBeLessThanOrEqual(limit + 0.06);
      expect(p.y).toBeGreaterThan(-0.02);
      expect(runtime.recoveryReason()).toBeNull();
    }
    expect(body.translation().y).toBeCloseTo(0.3, 1);
  });

  it('reports an actual numerical escape before a lost box falls far below the floor', async () => {
    const runtime = await create();
    const body = runtime.cargoBody('pallet-orange');
    body.setTranslation({ x: 6.2, y: 1, z: 0.8 }, true);
    expect(runtime.recoveryReason()).toBe('escaped');
    runtime.reset();
    expect(runtime.recoveryReason()).toBeNull();
    expect(runtime.cargoBody('pallet-orange').translation().x).toBeCloseTo(0.85, 5);
  });
});
