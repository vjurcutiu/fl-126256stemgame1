import { describe, expect, it } from 'vitest';
import { PhysicsRuntime } from '../../src/physics/runtime';
import { warehouseLayout } from '../../src/scene/layout';
import { forkliftConfig, forkliftParts, forkliftWheels } from '../../src/vehicle/config';
import { DEFAULT_BUILD, FORKLIFT_SLOTS, assetCatalog, resolveAsset, selectAsset } from '../../src/vehicle/assets/catalog';

async function physicalProbe() {
  const runtime = await PhysicsRuntime.create(warehouseLayout);
  try {
    const vehicle = runtime.vehicle!;
    const counts = runtime.counts();
    const masses = [vehicle.body.mass(), vehicle.carriage.mass()];
    runtime.setDriveInput({ throttle: 1, steer: 0, brake: false, precision: true });
    runtime.step(36);
    runtime.setDriveInput({ throttle: 0, steer: 0, brake: true });
    runtime.step(60);
    runtime.setLiftInput(1);
    runtime.step(36);
    runtime.setLiftInput(0);
    runtime.step(60);
    const p = vehicle.body.translation();
    const q = vehicle.body.rotation();
    return { counts, masses, pose: [p.x, p.y, p.z, q.x, q.y, q.z, q.w],
      height: vehicle.liftHeight, target: vehicle.liftTarget, wheel: vehicle.wheelAngle };
  } finally { runtime.dispose(); }
}

describe('C04-T05 visual customization does not alter physical configuration', () => {
  it('resolves every selection without changing mounts, masses or fixed-step behavior', async () => {
    const configuration = JSON.stringify({ forkliftConfig, forkliftParts, forkliftWheels, warehouseLayout });
    const baseline = await physicalProbe();
    let builds = [DEFAULT_BUILD];
    for (const slot of FORKLIFT_SLOTS) {
      builds = builds.flatMap((build) => assetCatalog[slot].map((asset) => selectAsset(build, slot, asset.id)));
    }
    expect(builds).toHaveLength(7776);
    // Materialize the same descriptor functions the renderer consumes.
    for (const build of builds) for (const slot of FORKLIFT_SLOTS) {
      const asset = resolveAsset(slot, build.slots[slot]);
      expect(asset.geometry(1).length).toBeGreaterThan(0);
      if (slot === 'wheels' || slot === 'forks') expect(asset.geometry(-1).length).toBeGreaterThan(0);
    }
    expect(JSON.stringify({ forkliftConfig, forkliftParts, forkliftWheels, warehouseLayout })).toBe(configuration);
    const after = await physicalProbe();
    expect(after.counts).toEqual(baseline.counts);
    expect(after.masses).toEqual(baseline.masses);
    after.pose.forEach((v, i) => expect(v).toBeCloseTo(baseline.pose[i], 5));
    expect(after.height).toBeCloseTo(baseline.height, 5);
    expect(after.target).toBeCloseTo(baseline.target, 5);
    expect(after.wheel).toBeCloseTo(baseline.wheel, 5);
  });
});
