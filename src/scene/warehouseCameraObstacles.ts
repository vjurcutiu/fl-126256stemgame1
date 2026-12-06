import type { Group } from 'three';
import type { Vec3 } from './config';
import { sceneConfig } from './config';
import { cargoParts, warehouseLayout } from './layout';
import { cameraBox, transformedCameraBox } from './cameraObstacles';
import type { CameraBox, CameraRoom } from './cameraObstacles';
import { overheadArchitecture } from './warehouseArt';

const { floor } = sceneConfig;

// Derive the interior planes from the real wall boxes. The chase camera
// stays inside these planes even though the current walls are only 0.44m tall.
function wallFace(id: string, axis: 0 | 2, sign: -1 | 1): number {
  const wall = warehouseLayout.staticBoxes.find((box) => box.id === id);
  if (!wall) throw new Error('Missing camera boundary: ' + id);
  return wall.position[axis] - sign * wall.size[axis] / 2;
}
export const cameraRoom: CameraRoom = {
  minX: wallFace('wall-x--1', 0, -1), maxX: wallFace('wall-x-1', 0, 1),
  minZ: wallFace('wall-z--1', 2, -1), maxZ: wallFace('wall-z-1', 2, 1),
  floorY: floor.top,
};

export const staticCameraBoxes: readonly CameraBox[] = warehouseLayout.staticBoxes
  .filter((box) => box.id !== 'floor')
  .map((box) => cameraBox(box.id, box.position, box.size));

// Wall relief is bounded by the existing interior wall planes at all
// heights. The overhead structure has explicit camera-only bounds.
export const overheadCameraBoxes: readonly CameraBox[] = overheadArchitecture.map((box) =>
  cameraBox(box.id, box.position, box.size));

const cargoShapes = warehouseLayout.cargo.map((cargo) => ({ id: cargo.id, parts: cargoParts(cargo) }));

export function cameraObstacles(cargoRoots: ReadonlyMap<string, Group>): CameraBox[] {
  const boxes = [...staticCameraBoxes];
  for (const cargo of cargoShapes) {
    const root = cargoRoots.get(cargo.id);
    if (!root) continue;
    const position: Vec3 = [root.position.x, root.position.y, root.position.z];
    for (const part of cargo.parts) {
      boxes.push(transformedCameraBox(cargo.id + ':' + part.id, part.position, part.size, position, root.quaternion));
    }
  }
  return boxes;
}
