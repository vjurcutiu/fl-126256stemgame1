import { Mesh } from 'three';
import type { Object3D } from 'three';

export interface ShadowMeshCounts {
  meshes: number;
  casters: number;
  receivers: number;
}

/** Apply shadow flags to the existing shared model without changing
 * asset geometry, material values, IDs or physics. */
export function enableVehicleShadows(root: Object3D): ShadowMeshCounts {
  root.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return countShadowMeshes(root);
}

export function countShadowMeshes(root: Object3D): ShadowMeshCounts {
  const result = { meshes: 0, casters: 0, receivers: 0 };
  root.traverse((object) => {
    if (object instanceof Mesh) {
      result.meshes++;
      if (object.castShadow) result.casters++;
      if (object.receiveShadow) result.receivers++;
    }
  });
  return result;
}
