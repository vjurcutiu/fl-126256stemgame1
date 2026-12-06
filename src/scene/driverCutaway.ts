import type { Object3D } from 'three';

/**
 * The accepted asset pack contains opaque cockpit shells and a solid
 * mast blockout. A driver view needs a cutaway, not modified assets.
 * Only these shared mount groups are hidden; the body, wheels, physical
 * cargo and real moving fork carriage remain rendered and simulated.
 */
export function applyDriverCutaway(root: Object3D, firstPerson: boolean): number {
  let hidden = 0;
  for (const child of root.children) {
    if (child.userData.forkliftSlot !== 'cabin' && child.name !== 'common-mast') continue;
    child.visible = !firstPerson;
    if (!child.visible) hidden++;
  }
  return hidden;
}
