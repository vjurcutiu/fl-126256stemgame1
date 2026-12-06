import { Box3, BoxGeometry, CylinderGeometry, Group, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/scene/config';
import { chassisParts, forkliftConfig, forkliftWheels, liftParts } from '../../src/vehicle/config';
import { bodyMount, cabinMount, chassisMount, forkMounts, mastMount, rearMount, REAR_SEAM_X, wheelEnvelope, wheelMounts } from '../../src/vehicle/assets/mounts';
import { DEFAULT_BUILD, FORKLIFT_SLOTS, buildSignature, resolveAsset } from '../../src/vehicle/assets/catalog';
import type { ForkliftSlot } from '../../src/vehicle/assets/catalog';
import type { VisualMesh } from '../../src/vehicle/assets/geometry';
import { mountedBuildSignature } from '../../src/vehicle/assets/mountedBuild';
import { cargoParts, palletizedCrate, PALLET_DECK_UNDERSIDE } from '../../src/scene/layout';

// The same actual primitive parameters consumed by the R3F mesh adapter,
// evaluated with Three transforms and bounds without a WebGL context.
function bounds(meshes: readonly VisualMesh[], mount: Vec3 = [0, 0, 0]): Box3 {
  const result = new Box3();
  for (const part of meshes) {
    const geometry = part.shape === 'box'
      ? new BoxGeometry(...part.size)
      : new CylinderGeometry(part.radius, part.radius, part.height, part.segments);
    try {
      const mesh = new Mesh(geometry);
      mesh.position.set(...part.position).add(new Vector3(...mount));
      if (part.rotation) mesh.rotation.set(...part.rotation);
      mesh.updateMatrixWorld(true);
      result.union(new Box3().setFromObject(mesh, true));
    } finally {
      geometry.dispose();
    }
  }
  return result;
}

function assertBox(box: Box3, center: Vec3, size: Vec3) {
  const actualCenter = box.getCenter(new Vector3()).toArray();
  const actualSize = box.getSize(new Vector3()).toArray();
  for (let i = 0; i < 3; i++) {
    expect(actualCenter[i]).toBeCloseTo(center[i], 6);
    expect(actualSize[i]).toBeCloseTo(size[i], 6);
  }
}

function classic(slot: ForkliftSlot, side: -1 | 1 = 1) {
  return resolveAsset(slot, DEFAULT_BUILD.slots[slot]).geometry(side);
}

describe('C02-T02 physical mount and classic geometry contract', () => {
  it('partitions the chassis into body and rear with no gap or overlap', () => {
    const body = bounds(classic('body'), bodyMount.position);
    const rear = bounds(classic('rear'), rearMount.position);
    expect(body.min.x).toBeCloseTo(REAR_SEAM_X, 6);
    expect(rear.max.x).toBeCloseTo(REAR_SEAM_X, 6);
    assertBox(body.clone().union(rear), chassisMount.position, chassisMount.size);
    assertBox(bounds(classic('cabin'), cabinMount.position), cabinMount.position, cabinMount.size);
    expect(chassisParts).toContain(mastMount);
    expect(chassisParts).toHaveLength(3);
  });

  it('preserves four wheel centers, exact tire radius, width and original hub clearance', () => {
    expect(wheelMounts).toEqual(forkliftWheels);
    expect(wheelMounts).toHaveLength(4);
    expect(wheelEnvelope.radius).toBe(forkliftConfig.wheelRadius);
    expect(wheelEnvelope.width).toBe(forkliftConfig.wheelWidth);
    for (const wheel of wheelMounts) {
      const meshes = classic('wheels', wheel.side);
      const tire = meshes.find((mesh) => mesh.id === 'tire')!;
      assertBox(bounds([tire], wheel.position), wheel.position, [
        2 * wheelEnvelope.radius, 2 * wheelEnvelope.radius, wheelEnvelope.width,
      ]);
      const assembled = bounds(meshes, wheel.position);
      expect(assembled.min.y).toBeCloseTo(0, 6);
      const outward = wheel.side === 1 ? assembled.max.z - wheel.position[2] : wheel.position[2] - assembled.min.z;
      expect(outward).toBeLessThanOrEqual(wheelEnvelope.width / 2 + wheelEnvelope.hubExtension + 1e-6);
    }
  });

  it('preserves both fork working surfaces and clear pallet channels', () => {
    expect(forkMounts).toEqual(liftParts);
    expect(forkMounts).toHaveLength(2);
    const pallet = palletizedCrate('contract', 0, 0);
    const runners = cargoParts(pallet).filter((part) => part.id.startsWith('runner-'));
    for (const fork of forkMounts) {
      const box = bounds(classic('forks'), fork.position);
      assertBox(box, fork.position, fork.size);
      expect(box.max.x).toBeCloseTo(1.56, 6);
      expect(box.min.y).toBeGreaterThan(0);
      expect(box.max.y).toBeLessThan(PALLET_DECK_UNDERSIDE);
      for (const runner of runners) {
        const min = runner.position[2] - runner.size[2] / 2;
        const max = runner.position[2] + runner.size[2] / 2;
        expect(box.max.z < min || box.min.z > max).toBe(true);
      }
    }
  });

  it('requires all mounted visual groups and consistent repeated wheel/tine IDs', () => {
    const chassis = new Group();
    const carriage = new Group();
    for (const slot of FORKLIFT_SLOTS) {
      const count = slot === 'wheels' ? 4 : slot === 'forks' ? 2 : 1;
      const root = slot === 'forks' ? carriage : chassis;
      for (let i = 0; i < count; i++) {
        const group = new Group();
        group.userData = { forkliftSlot: slot, assetId: DEFAULT_BUILD.slots[slot] };
        root.add(group);
      }
    }
    expect(mountedBuildSignature(chassis, carriage)).toBe(buildSignature(DEFAULT_BUILD));
    expect(mountedBuildSignature(chassis)).toBeNull();
    carriage.children[0].userData.assetId = 'body-classic';
    expect(mountedBuildSignature(chassis, carriage)).toBeNull();
  });
});
