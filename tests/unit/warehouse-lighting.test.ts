import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, OrthographicCamera, Vector3 } from 'three';
import { sceneConfig } from '../../src/scene/config';
import { boundsCorners } from '../../src/scene/cameraMath';
import { warehouseLayout } from '../../src/scene/layout';
import { ART_PALETTE, overheadArchitecture } from '../../src/scene/warehouseArt';
import type { ArtFinish } from '../../src/scene/warehouseArt';
import { warehouseLightingConfig, warehouseShadowFrustum, staticCastsShadow, warehouseEmissive } from '../../src/scene/warehouseLighting';
import { enableVehicleShadows, countShadowMeshes } from '../../src/scene/shadowMeshes';

describe('G04-T01 warehouse lighting budgets and fitted light-space shadow coverage', () => {
  it.each(['desktop', 'touch'] as const)('uses bounded local illumination from actual fixture positions (%s)', (profile) => {
    const config = warehouseLightingConfig(profile);
    expect(config.profile).toBe(profile);
    expect(config.mapSize).toBe(profile === 'desktop' ? 2048 : 1024);
    expect(config.fixtures).toHaveLength(profile === 'desktop' ? 4 : 2);
    expect(new Set(config.fixtures.map((light) => light.id)).size).toBe(config.fixtures.length);
    for (const light of config.fixtures) {
      const fixture = overheadArchitecture.find((box) => box.id === light.id)!;
      expect(fixture.finish).toBe('fixture');
      expect(light.position[0]).toBe(fixture.position[0]);
      expect(light.position[2]).toBe(fixture.position[2]);
      expect(light.position[1]).toBeCloseTo(fixture.position[1] - fixture.size[1] / 2 - 0.06, 9);
      expect(light.intensity).toBeGreaterThan(0);
      expect(light.distance).toBe(7.5);
      expect(light.decay).toBe(2);
    }
    expect(config.hemisphere.intensity).toBeGreaterThan(0);
    expect(config.daylight.intensity).toBeGreaterThan(0);
    expect(config.daylight.position[1]).toBeGreaterThan(sceneConfig.bounds.max[1]);
  });

  it('covers the entire physical scene and raised cargo in the real Three shadow camera', () => {
    const config = warehouseLightingConfig('desktop');
    const fit = warehouseShadowFrustum(config.daylight.position);
    const camera = new OrthographicCamera(fit.left, fit.right, fit.top, fit.bottom, fit.near, fit.far);
    camera.position.set(...config.daylight.position);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    expect(fit.near).toBeGreaterThan(0);
    expect(fit.far).toBeGreaterThan(fit.near);
    for (const corner of boundsCorners({
      min: [sceneConfig.bounds.min[0] - 0.3, sceneConfig.bounds.min[1], sceneConfig.bounds.min[2] - 0.3],
      max: [sceneConfig.bounds.max[0] + 0.3, sceneConfig.bounds.max[1] + 0.7, sceneConfig.bounds.max[2] + 0.3],
    })) {
      const projected = new Vector3(...corner).project(camera);
      expect(Math.abs(projected.x)).toBeLessThan(1);
      expect(Math.abs(projected.y)).toBeLessThan(1);
      expect(Math.abs(projected.z)).toBeLessThan(1);
    }
    expect(warehouseShadowFrustum(warehouseLightingConfig('touch').daylight.position)).toEqual(fit);
  });

  it('lights the fixtures and window cues without altering asset materials or physical data', () => {
    const before = JSON.stringify(warehouseLayout);
    for (const finish of Object.keys(ART_PALETTE) as ArtFinish[]) {
      const emission = warehouseEmissive(finish);
      expect(emission.emissive).toMatch(/^#[0-9a-f]{6}$/i);
      expect(Number.isFinite(emission.emissiveIntensity)).toBe(true);
      expect(emission.emissiveIntensity).toBeGreaterThanOrEqual(0);
      expect(emission.emissiveIntensity).toBeLessThanOrEqual(2);
    }
    expect(warehouseEmissive('fixture').emissiveIntensity).toBeGreaterThan(1);
    expect(warehouseEmissive('skylight').emissiveIntensity).toBeGreaterThan(0);
    expect(warehouseEmissive('glass').emissiveIntensity).toBeGreaterThan(0);
    expect(warehouseEmissive('steel').emissiveIntensity).toBe(0);
    expect(warehouseLayout.staticBoxes.filter((box) => staticCastsShadow(box.id))).toHaveLength(warehouseLayout.staticBoxes.length - 1);
    expect(staticCastsShadow('floor')).toBe(false);
    expect(JSON.stringify(warehouseLayout)).toBe(before);
  });
});

describe('G04-T02 dynamic shadow registration uses the actual mounted hierarchy', () => {
  it('enables shadows on every nested mesh, including hidden cutaway parts, without changing its transform or materials', () => {
    const root = new Group();
    const geometry = new BoxGeometry(1, 1, 1);
    const material = new MeshStandardMaterial({ color: '#556677', emissive: '#4ed3cd', emissiveIntensity: 0.48 });
    const body = new Mesh(geometry, material);
    const cabin = new Group();
    cabin.visible = false;
    cabin.userData.assetId = 'cabin-robot';
    const wheel = new Group();
    const tire = new Mesh(geometry, material);
    wheel.add(tire);
    const interior = new Mesh(geometry, material);
    cabin.add(interior);
    root.add(body, cabin, wheel);
    root.position.set(1, 0, -2);
    wheel.rotation.z = 0.7;
    try {
      expect(countShadowMeshes(root)).toEqual({ meshes: 3, casters: 0, receivers: 0 });
      expect(enableVehicleShadows(root)).toEqual({ meshes: 3, casters: 3, receivers: 3 });
      expect(enableVehicleShadows(root)).toEqual({ meshes: 3, casters: 3, receivers: 3 });
      expect(root.position.toArray()).toEqual([1, 0, -2]);
      expect(wheel.rotation.z).toBe(0.7);
      expect(cabin.visible).toBe(false);
      expect(cabin.userData.assetId).toBe('cabin-robot');
      expect(tire.geometry).toBe(geometry);
      expect(tire.material).toBe(material);
      expect(material.emissiveIntensity).toBe(0.48);
      // A new build group can be registered using the exact same helper.
      const replacement = new Mesh(geometry, material);
      root.add(replacement);
      expect(countShadowMeshes(root).casters).toBe(3);
      expect(enableVehicleShadows(root).casters).toBe(4);
    } finally {
      geometry.dispose();
      material.dispose();
    }
  });
});
