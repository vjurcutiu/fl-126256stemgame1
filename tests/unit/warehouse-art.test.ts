import { describe, expect, it } from 'vitest';
import { BoxGeometry } from 'three';
import { sceneConfig } from '../../src/scene/config';
import { warehouseLayout, cargoParts } from '../../src/scene/layout';
import { cameraBox, CAMERA_CLEARANCE, solveChaseCamera, segmentEntry } from '../../src/scene/cameraObstacles';
import { cameraRoom, staticCameraBoxes, overheadCameraBoxes } from '../../src/scene/warehouseCameraObstacles';
import {
  ART_PALETTE, SHELL_TOP, architectureVisibility, cargoSurface, staticSurface,
  floorMarks, floorLabelZ, wallArchitecture, overheadArchitecture, overheadMinimumY,
} from '../../src/scene/warehouseArt';
import { perspectiveRig } from '../../src/scene/cameraViews';

describe('G03-T01 architecture respects the physical warehouse', () => {
  it('keeps every tall wall detail inside its own existing perimeter footprint', () => {
    const all = [...wallArchitecture, ...overheadArchitecture];
    expect(new Set(all.map((box) => box.id)).size).toBe(all.length);
    for (const box of all) {
      expect(box.position.every(Number.isFinite)).toBe(true);
      expect(box.size.every((value) => Number.isFinite(value) && value > 0)).toBe(true);
      expect(ART_PALETTE[box.finish]).toMatch(/^#[0-9a-f]{6}$/i);
    }
    const epsilon = 1e-8;
    for (const art of wallArchitecture) {
      const wall = warehouseLayout.staticBoxes.find((box) => box.id === art.wallId)!;
      expect(wall).toBeDefined();
      const bounds = cameraBox(art.id, art.position, art.size);
      const physical = cameraBox(wall.id, wall.position, wall.size);
      for (const axis of [0, 2] as const) {
        expect(bounds.min[axis]).toBeGreaterThanOrEqual(physical.min[axis] - epsilon);
        expect(bounds.max[axis]).toBeLessThanOrEqual(physical.max[axis] + epsilon);
      }
      expect(bounds.min[1]).toBeGreaterThanOrEqual(physical.max[1] - epsilon);
      expect(bounds.max[1]).toBeLessThanOrEqual(SHELL_TOP + epsilon);
    }
    for (const wall of warehouseLayout.staticBoxes.filter((box) => box.id.startsWith('wall-'))) {
      expect(wallArchitecture.some((box) => box.id === wall.id + ':shell')).toBe(true);
    }
    expect(wallArchitecture.some((box) => box.id.endsWith(':dock-sign'))).toBe(true);
    expect(overheadMinimumY).toBeGreaterThan(sceneConfig.bounds.max[1] + 1);
    expect(overheadArchitecture.filter((box) => box.finish === 'skylight')).toHaveLength(2);
    expect(overheadArchitecture.filter((box) => box.finish === 'fixture')).toHaveLength(10);
    for (const box of overheadArchitecture) {
      const b = cameraBox(box.id, box.position, box.size);
      expect(b.min[0]).toBeGreaterThanOrEqual(-sceneConfig.floor.width / 2 - epsilon);
      expect(b.max[0]).toBeLessThanOrEqual(sceneConfig.floor.width / 2 + epsilon);
      expect(b.min[2]).toBeGreaterThanOrEqual(-sceneConfig.floor.depth / 2 - epsilon);
      expect(b.max[2]).toBeLessThanOrEqual(sceneConfig.floor.depth / 2 + epsilon);
    }
    expect(overheadCameraBoxes).toEqual(overheadArchitecture.map((box) => cameraBox(box.id, box.position, box.size)));
    // Art is batched by finish, not a draw call for every window/slat.
    expect(all.length).toBeLessThan(260);
    expect(new Set(wallArchitecture.map((box) => box.finish)).size +
      new Set(overheadArchitecture.map((box) => box.finish)).size).toBeLessThanOrEqual(24);
  });

  it('preserves the overview cutaway and removes the roof for high camera eyes', () => {
    expect(architectureVisibility('isometric', 11)).toEqual({ walls: false, overhead: false });
    expect(architectureVisibility('first-person', 1.32)).toEqual({ walls: true, overhead: true });
    expect(architectureVisibility('third-person', 2.45)).toEqual({ walls: true, overhead: true });
    expect(architectureVisibility('third-person', overheadMinimumY - 0.1)).toEqual({ walls: true, overhead: false });
    expect(architectureVisibility('third-person', overheadMinimumY - 0.4, 0.5)).toEqual({ walls: true, overhead: false });
    expect(architectureVisibility('third-person', NaN).overhead).toBe(false);
  });

  it('registers overhead bounds without altering original G02 chase behavior below them', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const rig = perspectiveRig([0, 0, 0], yaw, 'third-person');
      const plain = solveChaseCamera(rig.anchor, rig.eye, null, 1, cameraRoom, staticCameraBoxes);
      const furnished = solveChaseCamera(rig.anchor, rig.eye, null, 1, cameraRoom,
        [...staticCameraBoxes, ...overheadCameraBoxes]);
      expect(furnished.eye).toEqual(plain.eye);
      expect(furnished.clear).toBe(true);
      for (const box of overheadCameraBoxes) {
        expect(segmentEntry(furnished.anchor, furnished.eye, box, CAMERA_CLEARANCE)).toBeNull();
      }
    }
  });
});

describe('G03-T02 physical surface art and floor plan', () => {
  it('matches +Y face UV coordinates to world floor markings', () => {
    const floor = warehouseLayout.staticBoxes.find((box) => box.id === 'floor')!;
    const geometry = new BoxGeometry(...floor.size);
    try {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const uv = geometry.getAttribute('uv');
      const index = geometry.getIndex()!;
      const top = geometry.groups.find((group) => group.materialIndex === 2)!;
      expect(top.count).toBe(6);
      for (let i = top.start; i < top.start + top.count; i++) {
        const vertex = index.getX(i);
        expect(normal.getY(vertex)).toBeCloseTo(1);
        expect(position.getY(vertex) + floor.position[1]).toBeCloseTo(sceneConfig.floor.top);
        expect(uv.getX(vertex)).toBeCloseTo(position.getX(vertex) / floor.size[0] + 0.5);
        expect(1 - uv.getY(vertex)).toBeCloseTo(position.getZ(vertex) / floor.size[2] + 0.5);
      }
    } finally { geometry.dispose(); }
  });

  it('uses paint-only bay markings and keeps their labels inside the physical perimeter', () => {
    expect(floorMarks).toHaveLength(3);
    for (const mark of floorMarks) {
      const physical = [...warehouseLayout.cargo, ...warehouseLayout.staticBoxes].find((item) => item.id === mark.id)!;
      expect(mark.center).toEqual([physical.position[0], physical.position[2]]);
      expect(mark.size[0]).toBeGreaterThan(physical.size[0]);
      expect(mark.size[1]).toBeGreaterThan(physical.size[2]);
      expect(mark.center[0] - mark.size[0] / 2).toBeGreaterThan(cameraRoom.minX);
      expect(mark.center[0] + mark.size[0] / 2).toBeLessThan(cameraRoom.maxX);
      expect(mark.center[1] - mark.size[1] / 2).toBeGreaterThan(cameraRoom.minZ);
      expect(mark.center[1] + mark.size[1] / 2).toBeLessThan(cameraRoom.maxZ);
      expect(floorLabelZ(mark)).toBeGreaterThanOrEqual(cameraRoom.minZ);
      expect(floorLabelZ(mark) + 0.31).toBeLessThanOrEqual(cameraRoom.maxZ + 1e-8);
    }
  });

  it('changes finishes only, preserving cargo colors, compound channels and support geometry', () => {
    const snapshot = JSON.stringify(warehouseLayout);
    const textures = new Set(warehouseLayout.staticBoxes.map((box) => staticSurface(box).texture));
    expect(textures).toEqual(new Set(['floor', 'wallBase', 'rackPost', 'rackDeck', 'platform']));
    for (const cargo of warehouseLayout.cargo) {
      for (const part of cargoParts(cargo)) {
        const finish = cargoSurface(part);
        expect(finish.color).toBe(part.color);
        expect(finish.texture).toBe(part.id === 'deck' || part.id.startsWith('runner-') ? 'wood' : 'crate');
      }
    }
    expect(JSON.stringify(warehouseLayout)).toBe(snapshot);
  });
});
