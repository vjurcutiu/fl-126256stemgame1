import type { Vec3 } from './config';
import type { CameraMode } from './cameraViews';
import { warehouseLayout } from './layout';
import { SHELL_TOP } from './warehouseArt';
import { forkMounts } from '../vehicle/assets/mounts';
import type { CameraBox } from './cameraObstacles';

export const WAREHOUSE_WALL_IDS = warehouseLayout.staticBoxes
  .filter((box) => /^wall-[xz]-/.test(box.id)).map((box) => box.id);

/** The near pair remains at the original 0.44 m base height. The far
 * pair retains its full architecture. At a cardinal heading the tie
 * is deterministic, so no frame can display all four tall walls. */
export function raisedWallIds(mode: CameraMode, relativeX: number, relativeZ: number): string[] {
  if (mode !== 'isometric') return [...WAREHOUSE_WALL_IDS];
  return WAREHOUSE_WALL_IDS.filter((id) => {
    const axis = id.startsWith('wall-x-') ? relativeX : relativeZ;
    const sign = id.endsWith('--1') ? -1 : 1;
    return sign === (axis >= 0 ? -1 : 1);
  });
}

export function overviewArtBounds(bounds: { min: Vec3; max: Vec3 }): { min: Vec3; max: Vec3 } {
  return { min: [...bounds.min], max: [bounds.max[0], Math.max(bounds.max[1], SHELL_TOP), bounds.max[2]] };
}

export const VEHICLE_GHOST_OPACITY = 0.19;
export const LOAD_GHOST_OPACITY = 0.25;

// Bounds of the moving fork tips, with enough slack for a pallet sitting
// over or just ahead of them. A nearby engaged load is made transparent
// without hiding unrelated cargo across the warehouse.
const forkStart = Math.min(...forkMounts.map((part) => part.position[0] - part.size[0] / 2));
const forkEnd = Math.max(...forkMounts.map((part) => part.position[0] + part.size[0] / 2));
const forkHalfWidth = Math.max(...forkMounts.map((part) => Math.abs(part.position[2]) + part.size[2] / 2));
const forkTop = Math.max(...forkMounts.map((part) => part.position[1] + part.size[1] / 2));

/** Conservative local projection of a live cargo AABB into the
 * vehicle heading. This is a visual proximity assist, not a physical
 * assertion that the pallet is attached to the forklift. */
export function cargoObscuresForks(box: CameraBox, position: Vec3, yaw: number, lift: number): boolean {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const localX: number[] = [], localZ: number[] = [];
  for (const x of [box.min[0], box.max[0]]) for (const z of [box.min[2], box.max[2]]) {
    const dx = x - position[0], dz = z - position[2];
    localX.push(dx * c - dz * s);
    localZ.push(dx * s + dz * c);
  }
  const low = position[1] + lift + forkTop;
  return Math.max(...localX) >= forkStart - 0.15 &&
    Math.min(...localX) <= forkEnd + 0.45 &&
    Math.min(...localZ) <= forkHalfWidth + 0.15 &&
    Math.max(...localZ) >= -forkHalfWidth - 0.15 &&
    box.max[1] >= low - 0.18 && box.min[1] <= low + 0.75;
}
