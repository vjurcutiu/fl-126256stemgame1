import { describe, expect, it } from 'vitest';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { bodyMount, cabinMount, forkMounts } from '../../src/vehicle/assets/mounts';
import { forkliftConfig } from '../../src/vehicle/config';
import { cameraBox, segmentEntry } from '../../src/scene/cameraObstacles';
import { CAMERA_MODES, nextCameraMode, vehiclePoint, perspectiveRig, perspectiveFov, chaseAlpha } from '../../src/scene/cameraViews';
import { applyDriverCutaway } from '../../src/scene/driverCutaway';
import type { Vec3 } from '../../src/scene/config';

describe('G01-T01 camera mode and vehicle-local rig math', () => {
  it('cycles overview, chase, driver and back without another mode', () => {
    expect(CAMERA_MODES).toEqual(['isometric', 'third-person', 'first-person']);
    expect(nextCameraMode('isometric')).toBe('third-person');
    expect(nextCameraMode('third-person')).toBe('first-person');
    expect(nextCameraMode('first-person')).toBe('isometric');
  });

  it('matches the +X forward convention and rotates about the true vehicle origin', () => {
    const origin: Vec3 = [2, 0, -1];
    expect(vehiclePoint(origin, 0, [1, 2, 0])).toEqual([3, 2, -1]);
    const turned = vehiclePoint(origin, Math.PI / 2, [1, 2, 0]);
    expect(turned[0]).toBeCloseTo(2, 9);
    expect(turned[1]).toBe(2);
    expect(turned[2]).toBeCloseTo(-2, 9);
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7]) {
      const chase = perspectiveRig(origin, yaw, 'third-person');
      const driver = perspectiveRig(origin, yaw, 'first-person');
      const forwardDot = (point: Vec3) =>
        (point[0] - origin[0]) * Math.cos(yaw) - (point[2] - origin[2]) * Math.sin(yaw);
      expect(forwardDot(chase.eye)).toBeCloseTo(-3.65, 9);
      expect(forwardDot(chase.target)).toBeCloseTo(0.95, 9);
      expect(forwardDot(driver.eye)).toBeCloseTo(0.12, 9);
      expect(forwardDot(driver.target)).toBeCloseTo(3, 9);
      expect(driver.eye[1]).toBeCloseTo(1.32);
      expect(driver.target[1]).toBeLessThan(driver.eye[1]);
      expect(chase.eye[1]).toBeGreaterThan(driver.eye[1]);
    }
  });

  it('widens FOV in portrait and has bounded frame-rate-independent chase damping', () => {
    for (const mode of ['third-person', 'first-person'] as const) {
      expect(perspectiveFov(mode, 0.5)).toBeGreaterThan(perspectiveFov(mode, 1.8));
      expect(perspectiveFov(mode, 0.1)).toBeLessThan(90);
    }
    expect(chaseAlpha(0)).toBe(0);
    expect(chaseAlpha(NaN)).toBe(0);
    expect(chaseAlpha(100)).toBe(chaseAlpha(0.1));
    expect(chaseAlpha(0, true)).toBe(1);
    expect(chaseAlpha(1 / 30)).toBeCloseTo(1 - (1 - chaseAlpha(1 / 60)) ** 2, 12);
    expect(chaseAlpha(1 / 60)).toBeGreaterThan(0);
    expect(chaseAlpha(1 / 60)).toBeLessThan(1);
  });
});

describe('G01-T02 first-person visibility is a reversible cutaway, not an asset swap', () => {
  it.each(['cabin-classic', 'cabin-bubble', 'cabin-robot'])('hides only opaque cabin and common mast for %s', (id) => {
    const root = new Group();
    const cabin = new Group();
    cabin.userData = { forkliftSlot: 'cabin', assetId: id };
    const mast = new Group();
    mast.name = 'common-mast';
    const wheel = new Group();
    wheel.userData = { forkliftSlot: 'wheels', assetId: 'wheels-neon' };
    const body = new Group();
    body.userData = { forkliftSlot: 'body', assetId: 'body-space' };
    const rear = new Group();
    rear.userData = { forkliftSlot: 'rear', assetId: 'rear-booster' };
    const carriage = new Group();
    carriage.userData = { forkliftSlot: 'forks', assetId: 'forks-claw' };
    root.add(cabin, mast, wheel, body, rear);
    expect(applyDriverCutaway(root, true)).toBe(2);
    expect(cabin.visible).toBe(false);
    expect(mast.visible).toBe(false);
    expect([wheel, body, rear, carriage].every((part) => part.visible)).toBe(true);
    expect(root.children).toHaveLength(5);
    expect(cabin.userData.assetId).toBe(id);
    expect(applyDriverCutaway(root, false)).toBe(0);
    expect(root.children.every((part) => part.visible)).toBe(true);
  });
});

describe('G02-T03 driver sightline and lift-aware projection', () => {
  it('keeps the eye within the existing cab and the lowered tip sightline above the body', () => {
    const rig = perspectiveRig([0, 0, 0], 0, 'first-person');
    const body = cameraBox('body', bodyMount.position, bodyMount.size);
    for (let i = 0; i < 3; i++) {
      expect(Math.abs(rig.eye[i] - cabinMount.position[i])).toBeLessThan(cabinMount.size[i] / 2);
    }
    for (const mount of forkMounts) {
      const tip: Vec3 = [mount.position[0] + mount.size[0] / 2,
        mount.position[1] + mount.size[1] / 2, mount.position[2]];
      expect(segmentEntry(rig.eye, tip, body, 0)).toBeNull();
    }
  });

  it.each([0.3, 0.5, 0.8, 1, 1.8, 3])('frames both true fork tips across the lift range at aspect %f', (aspect) => {
    const camera = new PerspectiveCamera(perspectiveFov('first-person', aspect), aspect, 0.04, 100);
    const origin: Vec3 = [2, 0, -1];
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      for (let i = 0; i <= 20; i++) {
        const lift = forkliftConfig.liftMax * i / 20;
        const rig = perspectiveRig(origin, yaw, 'first-person', lift);
        camera.position.set(...rig.eye);
        camera.lookAt(...rig.target);
        camera.updateMatrixWorld();
        for (const mount of forkMounts) {
          const tip = vehiclePoint(origin, yaw, [mount.position[0] + mount.size[0] / 2,
            mount.position[1] + mount.size[1] / 2 + lift, mount.position[2]]);
          const projected = new Vector3(...tip).project(camera);
          expect(Math.abs(projected.x)).toBeLessThan(0.99);
          expect(Math.abs(projected.y)).toBeLessThan(0.99);
          expect(Math.abs(projected.z)).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('bounds lift-aware aim without moving the driver eye', () => {
    const base = perspectiveRig([0, 0, 0], 0, 'first-person');
    const raised = perspectiveRig([0, 0, 0], 0, 'first-person', 1.25);
    expect(raised.eye).toEqual(base.eye);
    expect(raised.target[1] - base.target[1]).toBeCloseTo(0.375);
    expect(perspectiveRig([0, 0, 0], 0, 'first-person', 100)).toEqual(raised);
    expect(perspectiveRig([0, 0, 0], 0, 'first-person', NaN)).toEqual(base);
  });
});
