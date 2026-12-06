import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, OrthographicCamera, Vector3 } from 'three';
import { sceneConfig } from '../../src/scene/config';
import { warehouseLayout, cargoParts } from '../../src/scene/layout';
import { raisedWallIds, overviewArtBounds, cargoObscuresForks,
  VEHICLE_GHOST_OPACITY, LOAD_GHOST_OPACITY } from '../../src/scene/gameplayPolish';
import { boundsCorners, cameraPosition, fitOrthographicZoom } from '../../src/scene/cameraMath';
import { cameraBox } from '../../src/scene/cameraObstacles';
import { GhostMaterialController } from '../../src/scene/ghostMaterials';
import { visualSteerAngle, MAX_VISUAL_STEER } from '../../src/vehicle/visualSteering';
import { cargoContainmentBoxes, cargoOutsideFloor, CARGO_CONTAINMENT_TOP } from '../../src/physics/cargoContainment';
import { collisionGroups, groupsInteract } from '../../src/physics/collisionGroups';

describe('P01-T01 Sims-style camera-relative rear walls and framing', () => {
  it('raises exactly the two far walls at each isometric angle; perspective raises all four', () => {
    const expected = [
      ['wall-x--1', 'wall-z--1'], ['wall-x--1', 'wall-z-1'],
      ['wall-x-1', 'wall-z-1'], ['wall-x-1', 'wall-z--1'],
    ];
    for (let turn = 0; turn < 4; turn++) {
      const [x, , z] = cameraPosition(turn, sceneConfig.cameraRig);
      expect(raisedWallIds('isometric', x, z).sort()).toEqual(expected[turn].sort());
    }
    for (const mode of ['first-person', 'third-person'] as const) {
      expect(raisedWallIds(mode, 0, 0)).toHaveLength(4);
    }
    for (let turn = 0; turn < 4; turn += 1 / 64) {
      const [x, , z] = cameraPosition(turn, sceneConfig.cameraRig);
      const raised = raisedWallIds('isometric', x, z);
      expect(raised).toHaveLength(2);
      for (const id of raised) {
        const axis = id.startsWith('wall-x-') ? x : z;
        expect(axis * (id.endsWith('--1') ? -1 : 1)).toBeLessThanOrEqual(1e-8);
      }
    }
  });

  it('frames full-height walls and the physical scene on desktop, phone and tablet', () => {
    const bounds = overviewArtBounds(sceneConfig.bounds);
    expect(bounds.max[1]).toBe(4.8);
    for (const [width, height] of [[1280, 620], [900, 410], [320, 240], [844, 280], [768, 720]]) {
      const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 100);
      camera.zoom = fitOrthographicZoom(width, height, bounds, sceneConfig.cameraRig);
      camera.updateProjectionMatrix();
      for (let turn = 0; turn < 4; turn += 1 / 8) {
        camera.position.set(...cameraPosition(turn, sceneConfig.cameraRig));
        camera.lookAt(...sceneConfig.cameraRig.target);
        camera.updateMatrixWorld();
        for (const corner of boundsCorners(bounds)) {
          const p = new Vector3(...corner).project(camera);
          expect(Math.abs(p.x)).toBeLessThan(0.96);
          expect(Math.abs(p.y)).toBeLessThan(0.96);
          expect(Math.abs(p.z)).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('P01-T02 reversible view-specific transparency', () => {
  it('ghosts actual mounted materials and restores exact flags when modes or loads change', () => {
    const geometry = new BoxGeometry(1, 1, 1);
    const vehicleMaterial = new MeshStandardMaterial({ opacity: 0.85, transparent: true, depthWrite: true });
    const loadMaterial = new MeshStandardMaterial();
    const unrelated = new MeshStandardMaterial();
    const vehicle = new Group(), load = new Group();
    vehicle.add(new Mesh(geometry, vehicleMaterial));
    load.add(new Mesh(geometry, loadMaterial));
    const controller = new GhostMaterialController();
    try {
      expect(controller.update([vehicle], VEHICLE_GHOST_OPACITY)).toBe(1);
      expect(vehicleMaterial.opacity).toBeCloseTo(0.85 * VEHICLE_GHOST_OPACITY);
      expect(vehicleMaterial.transparent).toBe(true);
      expect(vehicleMaterial.depthWrite).toBe(false);
      expect(loadMaterial.opacity).toBe(1);
      expect(controller.update([load], LOAD_GHOST_OPACITY)).toBe(1);
      expect(vehicleMaterial.opacity).toBe(0.85);
      expect(vehicleMaterial.transparent).toBe(true);
      expect(vehicleMaterial.depthWrite).toBe(true);
      expect(loadMaterial.transparent).toBe(true);
      expect(loadMaterial.depthWrite).toBe(false);
      expect(loadMaterial.opacity).toBe(LOAD_GHOST_OPACITY);
      expect(unrelated.opacity).toBe(1);
      controller.restore();
      expect(loadMaterial.opacity).toBe(1);
      expect(loadMaterial.transparent).toBe(false);
      expect(loadMaterial.depthWrite).toBe(true);
      expect(vehicle.children[0]).toBeInstanceOf(Mesh);
    } finally {
      controller.restore();
      geometry.dispose(); vehicleMaterial.dispose(); loadMaterial.dispose(); unrelated.dispose();
    }
  });

  it('selects only cargo near the actual fork working area across headings and lift heights', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const lift of [0, 0.5, 1.25]) {
        const x = 1.35 * c, z = -1.35 * s;
        const load = cameraBox('load', [x, lift + 0.5, z], [0.8, 0.8, 0.8]);
        expect(cargoObscuresForks(load, [0, 0, 0], yaw, lift)).toBe(true);
        const behind = cameraBox('behind', [-2 * c, lift + 0.5, 2 * s], [0.8, 0.8, 0.8]);
        expect(cargoObscuresForks(behind, [0, 0, 0], yaw, lift)).toBe(false);
        const far = cameraBox('far', [4 * c, lift + 0.5, -4 * s], [0.8, 0.8, 0.8]);
        expect(cargoObscuresForks(far, [0, 0, 0], yaw, lift)).toBe(false);
        const high = cameraBox('high', [x, lift + 3, z], [0.8, 0.8, 0.8]);
        expect(cargoObscuresForks(high, [0, 0, 0], yaw, lift)).toBe(false);
      }
    }
  });
});

describe('P01-T03 rear wheel steering visual motion', () => {
  it('steers at rest, supports fractional touch input and recenters smoothly', () => {
    let angle = 0;
    for (let i = 0; i < 30; i++) angle = visualSteerAngle(angle, 1, 1 / 60);
    expect(angle).toBeCloseTo(-MAX_VISUAL_STEER, 12);
    for (let i = 0; i < 30; i++) angle = visualSteerAngle(angle, -0.5, 1 / 60);
    expect(angle).toBeCloseTo(MAX_VISUAL_STEER / 2, 12);
    for (let i = 0; i < 30; i++) angle = visualSteerAngle(angle, 0, 1 / 60);
    expect(angle).toBe(0);
    expect(visualSteerAngle(0, 1, 0)).toBe(0);
    expect(visualSteerAngle(0, NaN, 1 / 60)).toBe(0);
    expect(Math.abs(visualSteerAngle(0, 100, 100))).toBeLessThanOrEqual(MAX_VISUAL_STEER);
  });
});

describe('P01-T04 cargo containment is camera-independent', () => {
  it('extends the original four wall footprints, with cargo-only interaction', () => {
    const guards = cargoContainmentBoxes(warehouseLayout);
    expect(guards).toHaveLength(4);
    for (const guard of guards) {
      const wall = warehouseLayout.staticBoxes.find((box) => 'cargo-containment:' + box.id === guard.id)!;
      expect(guard.position[0]).toBe(wall.position[0]);
      expect(guard.position[2]).toBe(wall.position[2]);
      expect(guard.size[0]).toBe(wall.size[0]);
      expect(guard.size[2]).toBe(wall.size[2]);
      expect(guard.position[1] - guard.size[1] / 2).toBeCloseTo(wall.position[1] + wall.size[1] / 2);
      expect(guard.position[1] + guard.size[1] / 2).toBeCloseTo(CARGO_CONTAINMENT_TOP);
    }
    expect(groupsInteract(collisionGroups.containment, collisionGroups.cargo)).toBe(true);
    for (const group of [collisionGroups.chassis, collisionGroups.carriage, collisionGroups.floor, collisionGroups.obstacle]) {
      expect(groupsInteract(collisionGroups.containment, group)).toBe(false);
    }
    expect(warehouseLayout.cargo.reduce((sum, cargo) => sum + cargoParts(cargo).length, 0)).toBe(13);
    expect(cargoOutsideFloor(warehouseLayout, { x: 5.7, y: 1.5, z: 0 })).toBe(false);
    expect(cargoOutsideFloor(warehouseLayout, { x: 6.2, y: 1.5, z: 0 })).toBe(true);
    expect(cargoOutsideFloor(warehouseLayout, { x: 0, y: 1.5, z: -5.2 })).toBe(true);
    expect(cargoOutsideFloor(warehouseLayout, { x: 0, y: -1, z: 0 })).toBe(true);
    expect(cargoOutsideFloor({ ...warehouseLayout, staticBoxes: [] }, { x: 20, y: 1, z: 0 })).toBe(false);
  });
});
