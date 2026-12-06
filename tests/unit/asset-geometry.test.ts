import { Box3, Matrix4, Quaternion, Euler, Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/scene/config';
import { chassisParts, forkliftConfig, forkliftWheels, liftParts } from '../../src/vehicle/config';
import { bodyMount, cabinMount, chassisMount, forkMounts, mastMount, rearMount, REAR_SEAM_X, wheelEnvelope, wheelMounts } from '../../src/vehicle/assets/mounts';
import { assetCatalog, DEFAULT_BUILD, FORKLIFT_SLOTS, buildSignature, resolveAsset } from '../../src/vehicle/assets/catalog';
import type { ForkliftSlot } from '../../src/vehicle/assets/catalog';
import type { VisualMesh } from '../../src/vehicle/assets/geometry';
import { createMeshGeometry, meshScale } from '../../src/vehicle/assets/meshGeometry';
import { mountedBuildSignature } from '../../src/vehicle/assets/mountedBuild';
import { cargoParts, palletizedCrate, PALLET_DECK_UNDERSIDE } from '../../src/scene/layout';

// The same actual primitive parameters consumed by the R3F mesh adapter,
// evaluated with Three transforms and bounds without a WebGL context.
function vertices(part: VisualMesh, mount: Vec3 = [0, 0, 0]): Vector3[] {
  const geometry = createMeshGeometry(part);
  try {
    const matrix = new Matrix4().compose(
      new Vector3(...part.position).add(new Vector3(...mount)),
      new Quaternion().setFromEuler(new Euler(...(part.rotation ?? [0, 0, 0]))),
      new Vector3(...meshScale(part)),
    );
    const position = geometry.getAttribute('position');
    return Array.from({ length: position.count }, (_, i) =>
      new Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix));
  } finally { geometry.dispose(); }
}

function dimensions(mesh: VisualMesh): readonly number[] {
  switch (mesh.shape) {
    case 'cylinder': return [mesh.radius, mesh.height, mesh.segments];
    case 'lathe': return [mesh.segments, ...mesh.profile.map(([radius]) => radius)];
    case 'rounded-box': return [...mesh.size, mesh.radius];
    case 'mesh': return [mesh.positions.length, mesh.normals.length, mesh.indices.length];
    default: return mesh.size;
  }
}

function bounds(meshes: readonly VisualMesh[], mount: Vec3 = [0, 0, 0]): Box3 {
  return new Box3().setFromPoints(meshes.flatMap((part) => vertices(part, mount)));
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

describe('C03-T02 every authored asset fits the shared mounts', () => {
  const tolerance = 0.000002;
  const envelopes = {
    forks: forkMounts[0].size,
    cabin: cabinMount.size,
    body: bodyMount.size,
    rear: rearMount.size,
  };
  it('has distinct geometry, valid primitive dimensions and bounded mesh complexity', () => {
    let maxBuildMeshes = 3; // common mast: body and two guide rails
    for (const slot of FORKLIFT_SLOTS) {
      const signatures = new Set<string>();
      let maxSlotMeshes = 0;
      for (const asset of assetCatalog[slot]) {
        const meshes = asset.geometry(1);
        expect(meshes.length).toBeGreaterThan(0);
        expect(meshes.length).toBeLessThanOrEqual(24);
        expect(new Set(meshes.map((mesh) => mesh.id)).size).toBe(meshes.length);
        signatures.add(JSON.stringify(meshes.map((mesh) => ({
          shape: mesh.shape, position: mesh.position, rotation: mesh.rotation,
          dimensions: dimensions(mesh), profile: mesh.shape === 'lathe' ? mesh.profile : undefined,
          positions: mesh.shape === 'mesh' ? mesh.positions : undefined,
        }))));
        maxSlotMeshes = Math.max(maxSlotMeshes, meshes.length);
        let triangles = 0;
        for (const mesh of meshes) {
          expect(mesh.position.every(Number.isFinite)).toBe(true);
          expect(/^#[0-9a-f]{6}$/i.test(mesh.color)).toBe(true);
          if (mesh.shape === 'lathe') {
            expect(mesh.segments).toBeGreaterThanOrEqual(3);
            expect(mesh.profile.length).toBeGreaterThanOrEqual(2);
            expect(mesh.profile.every(([radius, axial]) => Number.isFinite(radius) && radius >= 0 && Number.isFinite(axial))).toBe(true);
          } else {
            expect(dimensions(mesh).every((v) => Number.isFinite(v) && v > 0)).toBe(true);
          }
          if (mesh.shape === 'mesh') {
            expect(mesh.positions.length % 3).toBe(0);
            expect(mesh.normals.length).toBe(mesh.positions.length);
            expect(mesh.indices.length % 3).toBe(0);
            expect(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite)).toBe(true);
            expect(mesh.indices.every((index) =>
              Number.isInteger(index) && index >= 0 && index < mesh.positions.length / 3)).toBe(true);
          }
          const geometry = createMeshGeometry(mesh);
          triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
          geometry.dispose();
        }
        expect(triangles).toBeLessThanOrEqual(5000);
      }
      expect(signatures.size).toBe(assetCatalog[slot].length);
      maxBuildMeshes += maxSlotMeshes * (slot === 'wheels' ? 4 : slot === 'forks' ? 2 : 1);
    }
    expect(maxBuildMeshes).toBeLessThanOrEqual(140);
  });

  it('keeps every wheel vertex within rolling radius and the original hub allowance', () => {
    for (const asset of assetCatalog.wheels) {
      for (const side of [-1, 1] as const) {
        const meshes = asset.geometry(side);
        const tire = meshes.find((mesh) => mesh.id === 'tire')!;
        assertBox(bounds([tire]), [0, 0, 0], [2 * wheelEnvelope.radius, 2 * wheelEnvelope.radius, wheelEnvelope.width]);
        for (const mesh of meshes) {
          const points = vertices(mesh);
          const label = asset.id + '/' + mesh.id;
          const axial = points.map((point) => point.z * side);
          expect(Math.max(...points.map((point) => Math.hypot(point.x, point.y))), label)
            .toBeLessThanOrEqual(wheelEnvelope.radius + tolerance);
          expect(Math.max(...axial), label).toBeLessThanOrEqual(wheelEnvelope.width / 2 + wheelEnvelope.hubExtension + tolerance);
          expect(Math.min(...axial), label).toBeGreaterThanOrEqual(-wheelEnvelope.width / 2 - tolerance);
        }
      }
    }
  });

  it('keeps all cabin, body, rear and fork vertices inside their original envelopes', () => {
    for (const slot of ['forks', 'cabin', 'body', 'rear'] as const) {
      const size = envelopes[slot];
      for (const asset of assetCatalog[slot]) {
        for (const side of (slot === 'forks' ? [-1, 1] : [1]) as (-1 | 1)[]) {
          const meshes = asset.geometry(side);
          const envelope = bounds(meshes);
          envelope.min.toArray().forEach((value, i) =>
            expect(value, asset.id).toBeGreaterThanOrEqual(-size[i] / 2 - tolerance));
          envelope.max.toArray().forEach((value, i) =>
            expect(value, asset.id).toBeLessThanOrEqual(size[i] / 2 + tolerance));
          if (slot === 'forks') {
            assertBox(envelope, [0, 0, 0], size);
            // Full-length flat surfaces are explicit geometry, not an
            // aggregate bounding box around separated decorations.
            const top = meshes.find((mesh) => mesh.id === 'tine-top')!;
            const bottom = meshes.find((mesh) => mesh.id === 'tine-bottom')!;
            for (const surface of [top, bottom]) {
              expect(surface.shape).toBe('box');
              if (surface.shape !== 'box') throw new Error('Missing contact slab');
              expect(surface.size[0]).toBe(size[0]);
              expect(surface.size[2]).toBe(size[2]);
            }
            expect(bounds([top]).max.y).toBeCloseTo(size[1] / 2, 6);
            expect(bounds([bottom]).min.y).toBeCloseTo(-size[1] / 2, 6);
          }
        }
      }
    }
    const bodyBounds = assetCatalog.body.map((body) => bounds(body.geometry(1), bodyMount.position));
    const endBounds = assetCatalog.rear.map((rear) => bounds(rear.geometry(1), rearMount.position));
    for (const mainBounds of bodyBounds) for (const rearBounds of endBounds) {
      expect(mainBounds.min.x).toBeCloseTo(REAR_SEAM_X, 6);
      expect(rearBounds.max.x).toBeCloseTo(REAR_SEAM_X, 6);
      assertBox(mainBounds.clone().union(rearBounds), chassisMount.position, chassisMount.size);
    }
  });

  it('joins every body and rear with identical cross-sections and room for the tires', () => {
    const seam = (meshes: readonly VisualMesh[], mount: Vec3) => new Set(
      meshes.flatMap((mesh) => vertices(mesh, mount))
        .filter((point) => Math.abs(point.x - REAR_SEAM_X) <= tolerance)
        .map((point) => [point.y, point.z].map((value) => Math.round(value / tolerance)).join(',')),
    );
    const reference = seam(classic('body'), bodyMount.position);
    expect(reference.size).toBeGreaterThan(0);
    for (const [assets, mount] of [[assetCatalog.body, bodyMount], [assetCatalog.rear, rearMount]] as const) {
      for (const asset of assets) {
        expect(seam(asset.geometry(1), mount.position)).toEqual(reference);
        for (const mesh of asset.geometry(1)) {
          for (const point of vertices(mesh, mount.position)) {
            for (const wheel of wheelMounts) {
              const halfWidth = wheelEnvelope.width / 2;
              if (Math.abs(point.z - wheel.position[2]) > halfWidth + tolerance) continue;
              const distance = Math.hypot(point.x - wheel.position[0], point.y - wheel.position[1]);
              expect(distance, asset.id + '/' + mesh.id).toBeGreaterThanOrEqual(wheelEnvelope.radius - tolerance);
            }
          }
        }
      }
    }
  });
});
