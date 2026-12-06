import { describe, expect, it } from 'vitest';
import { Box3, Group, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../src/scene/config';
import {
  CAMERA_CLEARANCE, cameraBox, cameraEyeClear, constrainCameraBoom,
  segmentEntry, solveChaseCamera, transformedCameraBox,
} from '../../src/scene/cameraObstacles';
import { cameraObstacles, cameraRoom, staticCameraBoxes } from '../../src/scene/warehouseCameraObstacles';
import { cargoParts, warehouseLayout } from '../../src/scene/layout';
import { chaseAlpha, perspectiveRig } from '../../src/scene/cameraViews';

const anchor: Vec3 = [0, 2, 0];
const desired: Vec3 = [-3.5, 2.45, 0];

describe('G02-T01 camera-only obstruction geometry', () => {
  it('derives room limits and static obstacles from the live physical layout', () => {
    expect(cameraRoom.minX).toBeCloseTo(-5.7);
    expect(cameraRoom.maxX).toBeCloseTo(5.7);
    expect(cameraRoom.minZ).toBeCloseTo(-4.7);
    expect(cameraRoom.maxZ).toBeCloseTo(4.7);
    expect(staticCameraBoxes.map((box) => box.id)).toEqual(
      warehouseLayout.staticBoxes.filter((box) => box.id !== 'floor').map((box) => box.id),
    );
  });

  it('handles parallel misses, entry, start inside and boxes behind the segment', () => {
    const block = cameraBox('crate', [-2, 2, 0], [1, 1, 1]);
    expect(segmentEntry(anchor, [-4, 2, 0], block)).toBeCloseTo(0.33, 9);
    expect(segmentEntry([0, 3, 0], [-4, 3, 0], block)).toBeNull();
    expect(segmentEntry([-2, 2, 0], [-4, 2, 0], block)).toBe(0);
    expect(segmentEntry(anchor, [4, 2, 0], block)).toBeNull();
    expect(segmentEntry(anchor, anchor, block)).toBeNull();
  });

  it('matches Three transformed box bounds for moving and tipped cargo parts', () => {
    const size: Vec3 = [0.98, 0.2, 0.1];
    const local: Vec3 = [0, -0.33, 0.44];
    const position: Vec3 = [-2.4, 1.7, 0.9];
    const axis = new Vector3(1, 2, 3).normalize();
    for (const angle of [0, 0.1, Math.PI / 4, Math.PI / 2, Math.PI]) {
      const q = new Quaternion().setFromAxisAngle(axis, angle);
      const points: Vector3[] = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
        points.push(new Vector3(local[0] + x * size[0] / 2, local[1] + y * size[1] / 2,
          local[2] + z * size[2] / 2).applyQuaternion(q).add(new Vector3(...position)));
      }
      const expected = new Box3().setFromPoints(points);
      const actual = transformedCameraBox('runner', local, size, position, q);
      actual.min.forEach((value, i) => expect(value).toBeCloseTo(expected.min.getComponent(i), 9));
      actual.max.forEach((value, i) => expect(value).toBeCloseTo(expected.max.getComponent(i), 9));
    }
  });

  it('uses the live cargo group poses, including compound parts and lift/stack height', () => {
    const pallet = warehouseLayout.cargo.find((cargo) => cargo.id === 'pallet-orange')!;
    const root = new Group();
    root.position.set(...pallet.position);
    const roots = new Map([[pallet.id, root]]);
    const before = cameraObstacles(roots).filter((box) => box.id.startsWith(pallet.id + ':'));
    expect(before).toHaveLength(cargoParts(pallet).length);
    root.position.add(new Vector3(-2, 1.25, 0.5));
    const after = cameraObstacles(roots).filter((box) => box.id.startsWith(pallet.id + ':'));
    for (let i = 0; i < before.length; i++) {
      expect(after[i].min[0] - before[i].min[0]).toBeCloseTo(-2, 9);
      expect(after[i].max[1] - before[i].max[1]).toBeCloseTo(1.25, 9);
      expect(after[i].min[2] - before[i].min[2]).toBeCloseTo(0.5, 9);
    }
    root.rotation.z = Math.PI / 4;
    const turned = cameraObstacles(roots).filter((box) => box.id.startsWith(pallet.id + ':'));
    expect(turned).not.toEqual(after);
    expect(cameraObstacles(new Map())).toEqual(staticCameraBoxes);
  });
});

describe('G02-T02 bounded retraction, recovery and rapid heading changes', () => {
  it('preserves the unblocked eye and retracts inside all four perimeter planes', () => {
    expect(constrainCameraBoom(anchor, desired, cameraRoom, []).eye).toEqual(desired);
    for (const [origin, yaw] of [
      [[-4.8, 0, 0], 0], [[4.8, 0, 0], Math.PI],
      [[0, 0, -3.8], -Math.PI / 2], [[0, 0, 3.8], Math.PI / 2],
    ] as [Vec3, number][]) {
      const rig = perspectiveRig(origin, yaw, 'third-person');
      const solved = solveChaseCamera(rig.anchor, rig.eye, null, 1, cameraRoom, staticCameraBoxes);
      expect(solved.desiredFraction).toBeLessThan(1);
      expect(solved.obstruction).toBe('room-boundary');
      expect(solved.clear).toBe(true);
      expect(cameraEyeClear(solved.eye, cameraRoom, staticCameraBoxes)).toBe(true);
    }
  });

  it('pulls in immediately when a moving load blocks the previous camera and eases back out', () => {
    const crate = cameraBox('moving-stack', [-2, 2, 0], [1, 2, 1]);
    const blocked = solveChaseCamera(anchor, desired, desired, 0.1, cameraRoom, [crate]);
    expect(blocked.obstruction).toBe('moving-stack');
    expect(blocked.clear).toBe(true);
    expect(blocked.eye[0]).toBeGreaterThan(-1.5);
    expect(blocked.desiredFraction).toBeLessThan(1);
    let next = solveChaseCamera(anchor, desired, blocked.eye, chaseAlpha(1 / 60), cameraRoom, []);
    expect(next.eye[0]).toBeLessThan(blocked.eye[0]);
    expect(next.eye[0]).toBeGreaterThan(desired[0]);
    expect(next.recovering).toBe(true);
    for (let i = 0; i < 120; i++) {
      next = solveChaseCamera(anchor, desired, next.eye, chaseAlpha(1 / 60), cameraRoom, []);
      expect(next.clear).toBe(true);
    }
    expect(next.eye[0]).toBeCloseTo(desired[0], 6);
    expect(next.recovering).toBe(false);
  });

  it('lifts a blocked anchor above stacked cargo before constraining the boom', () => {
    const stack = [
      cameraBox('stack-bottom', [0, 1.9, 0], [0.9, 1.6, 0.9]),
      cameraBox('stack-top', [0, 3.1, 0], [0.9, 1, 0.9]),
    ];
    const result = solveChaseCamera(anchor, desired, desired, 0.2, cameraRoom, stack);
    expect(result.anchorRaised).toBe(true);
    expect(result.anchor[1]).toBeGreaterThan(stack[1].max[1] + CAMERA_CLEARANCE);
    expect(result.eye[1]).toBeGreaterThanOrEqual(result.anchor[1]);
    expect(result.clear).toBe(true);
  });

  it('rechecks the interpolated boom on rapid turns and when cargo moves across its path', () => {
    let previous: Vec3 | null = null;
    const boxes = [...staticCameraBoxes];
    for (let i = 0; i < 180; i++) {
      const rig = perspectiveRig([-3.8 + 0.3 * Math.sin(i / 10), 0, -1.5], i * 0.17, 'third-person');
      const moving = cameraBox('moving-pallet', [-3.5 + Math.sin(i / 9), 2.2, -2.6], [0.95, 1.5, 0.95]);
      const obstacles = [...boxes, moving];
      const result = solveChaseCamera(rig.anchor, rig.eye, previous, chaseAlpha(1 / 60), cameraRoom, obstacles);
      expect(result.clear).toBe(true);
      expect(cameraEyeClear(result.eye, cameraRoom, obstacles)).toBe(true);
      expect(result.eye[1]).toBeGreaterThanOrEqual(result.anchor[1] - 1e-9);
      previous = result.eye;
    }
  });
});
