import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import {
  advancedLightingConfig, headlampSpecs, bakedFloorLight, bakedFloorPixels, environmentRadiance,
  environmentPixels, contactPixels, groundContact, vehicleContactBounds, cargoContactBounds,
  FLOOR_BAKE_SIZE, ENVIRONMENT_WIDTH, ENVIRONMENT_HEIGHT, CONTACT_TEXTURE_SIZE, CONTACT_HEIGHT,
} from '../../src/scene/advancedLighting';
import { sceneConfig } from '../../src/scene/config';
import { warehouseLayout } from '../../src/scene/layout';
import { cameraBox } from '../../src/scene/cameraObstacles';
import { cameraRoom } from '../../src/scene/warehouseCameraObstacles';
import { vehiclePoint } from '../../src/scene/cameraViews';

describe('G05-T01 vehicle-local headlight pair and bounded profiles', () => {
  it.each(['desktop', 'touch'] as const)('has two forward-facing, downward-aimed non-shadowing beam specs (%s)', (profile) => {
    const pair = headlampSpecs(profile);
    expect(pair).toHaveLength(2);
    expect(pair[0].position[2]).toBeCloseTo(-pair[1].position[2], 9);
    expect(pair[0].target[2]).toBeCloseTo(-pair[1].target[2], 9);
    for (const spec of pair) {
      expect(spec.position[0]).toBeGreaterThan(0.74);
      expect(spec.target[0]).toBeGreaterThan(spec.position[0]);
      expect(spec.target[1]).toBeLessThan(spec.position[1]);
      expect(spec.intensity).toBe(advancedLightingConfig(profile).headlightIntensity);
      expect(spec.distance).toBe(6.5);
      expect(spec.decay).toBe(2);
      expect(spec.angle).toBeLessThan(Math.PI / 4);
      for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7]) {
        const origin: [number, number, number] = [2, 0, -3];
        const from = vehiclePoint(origin, yaw, spec.position);
        const to = vehiclePoint(origin, yaw, spec.target);
        const direction = new Vector3(...to).sub(new Vector3(...from)).normalize();
        expect(direction.dot(new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)))).toBeGreaterThan(0.98);
        expect(direction.y).toBeLessThan(0);
      }
    }
  });

  it('keeps exposure consistent and limits advanced effects on touch', () => {
    const desktop = advancedLightingConfig('desktop');
    const touch = advancedLightingConfig('touch');
    expect(desktop.exposure).toBe(touch.exposure);
    expect(desktop.exposure).toBeGreaterThan(0);
    expect(touch.reflectionIntensity).toBeLessThan(desktop.reflectionIntensity);
    expect(touch.contactOpacity).toBeLessThan(desktop.contactOpacity);
    expect(touch.headlightIntensity).toBeLessThan(desktop.headlightIntensity);
  });
});

describe('G05-T02 deterministic baked static lighting and authored HDR-like environment', () => {
  it('darkens static contacts and makes broad skylight areas lighter without baking movable cargo', () => {
    expect(bakedFloorLight(0, -2)).toBeGreaterThan(bakedFloorLight(0, 0));
    expect(bakedFloorLight(-5.7, 0)).toBeLessThan(bakedFloorLight(0, 0));
    const platform = warehouseLayout.staticBoxes.find((box) => box.id === 'loading-platform')!;
    expect(bakedFloorLight(platform.position[0], platform.position[2])).toBeLessThan(bakedFloorLight(0, 0));
    const first = bakedFloorPixels();
    expect(first).toHaveLength(FLOOR_BAKE_SIZE ** 2 * 4);
    expect(bakedFloorPixels()).toEqual(first);
    for (let i = 0; i < first.length; i += 4) {
      expect(first[i]).toBeGreaterThanOrEqual(Math.round(0.65 * 255));
      expect(first[i]).toBe(first[i + 1]);
      expect(first[i]).toBe(first[i + 2]);
      expect(first[i + 3]).toBe(255);
    }
  });

  it('generates finite, bounded linear radiance with a brighter ceiling/window pattern', () => {
    expect(environmentRadiance(0, 1, 0)[1]).toBeGreaterThan(environmentRadiance(0, -1, 0)[1]);
    const values = environmentPixels();
    expect(values).toHaveLength(ENVIRONMENT_WIDTH * ENVIRONMENT_HEIGHT * 4);
    expect(environmentPixels()).toEqual(values);
    let maximum = 0;
    for (let i = 0; i < values.length; i += 4) {
      for (let channel = 0; channel < 3; channel++) {
        const value = values[i + channel];
        if (!Number.isFinite(value) || value < 0 || value > 3.2) throw new Error('Radiance outside authored range');
        maximum = Math.max(maximum, value);
      }
      if (values[i + 3] !== 1) throw new Error('Reflection source alpha is not opaque');
    }
    expect(maximum).toBeGreaterThan(1.5);
  });
});

describe('G05-T03 shared ground-contact shading follows real geometry without changing physics', () => {
  it('generates a symmetric soft alpha texture with a transparent perimeter', () => {
    const pixels = contactPixels();
    const s = CONTACT_TEXTURE_SIZE;
    const alpha = (x: number, y: number) => pixels[(y * s + x) * 4 + 3];
    expect(pixels).toHaveLength(s * s * 4);
    expect(alpha(s / 2, s / 2)).toBe(255);
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(s - 1, s - 1)).toBe(0);
    for (let x = 0; x < s; x++) {
      expect(alpha(x, s / 2)).toBe(alpha(s - 1 - x, s / 2));
    }
    expect(alpha(5, s / 2)).toBeLessThan(alpha(s / 2, s / 2));
  });

  it('clamps the footprint to the playable floor and fades elevated cargo completely', () => {
    const ground = cameraBox('crate', [-5.5, 0.5, 4.5], [1, 1, 1]);
    const near = groundContact(ground, cameraRoom, 0.28);
    expect(near.opacity).toBeCloseTo(0.28);
    expect(near.position[1]).toBeCloseTo(sceneConfig.floor.top + CONTACT_HEIGHT);
    expect(near.position[0] - near.width / 2).toBeGreaterThanOrEqual(cameraRoom.minX - 1e-8);
    expect(near.position[2] + near.depth / 2).toBeLessThanOrEqual(cameraRoom.maxZ + 1e-8);
    const mid = groundContact(cameraBox('mid', [0, 0.82, 0], [1, 1, 1]), cameraRoom, 0.28);
    expect(mid.opacity).toBeGreaterThan(0);
    expect(mid.opacity).toBeLessThan(0.10);
    expect(groundContact(cameraBox('raised', [0, 1.15, 0], [1, 1, 1]), cameraRoom, 0.28).opacity).toBeCloseTo(0);
    expect(groundContact(cameraBox('outside', [20, 0.5, 20], [1, 1, 1]), cameraRoom, 0.28).opacity).toBe(0);
  });

  it('uses the transformed wheel footprint and each real pallet part, including a rotated and lifted load', () => {
    const snapshot = JSON.stringify(warehouseLayout);
    const pallet = warehouseLayout.cargo.find((cargo) => cargo.id === 'pallet-orange')!;
    const identity = new Quaternion();
    const initial = cargoContactBounds(pallet, pallet.position, identity);
    expect(initial.min[1]).toBeCloseTo(0, 9);
    const raised = cargoContactBounds(pallet, [pallet.position[0], pallet.position[1] + 1, pallet.position[2]], identity);
    expect(raised.min[1] - initial.min[1]).toBeCloseTo(1, 9);
    expect(groundContact(raised, cameraRoom, 0.28).opacity).toBe(0);
    const vehicle = vehicleContactBounds([0, 0, 0], identity);
    const turned = vehicleContactBounds([1, 0, 2], new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));
    expect(vehicle.min[1]).toBeCloseTo(0, 9);
    expect(turned.max[0] - turned.min[0]).toBeCloseTo(vehicle.max[2] - vehicle.min[2], 9);
    expect(turned.max[2] - turned.min[2]).toBeCloseTo(vehicle.max[0] - vehicle.min[0], 9);
    expect(JSON.stringify(warehouseLayout)).toBe(snapshot);
  });
});
