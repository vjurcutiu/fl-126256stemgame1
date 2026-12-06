import type { StaticBoxSpec, WarehouseLayout } from '../scene/layout';
import type { Vec3 } from '../scene/config';

// Keep the original low collision walls for the vehicle. Their cargo-
// only extensions reach beyond the existing pathological height guard.
export const CARGO_CONTAINMENT_TOP = 13;
const wallPattern = /^wall-[xz]-(?:-1|1)$/;

export function cargoContainmentBoxes(layout: WarehouseLayout): StaticBoxSpec[] {
  return layout.staticBoxes.filter((box) => wallPattern.test(box.id)).flatMap((box) => {
    const top = box.position[1] + box.size[1] / 2;
    if (top >= CARGO_CONTAINMENT_TOP) return [];
    const size: Vec3 = [box.size[0], CARGO_CONTAINMENT_TOP - top, box.size[2]];
    const position: Vec3 = [box.position[0], top + size[1] / 2, box.position[2]];
    return [{ ...box, id: 'cargo-containment:' + box.id, size, position }];
  });
}

/** Last-resort recovery for a numerical escape, not normal tilting or
 * falling from shelving. Only a complete enclosed floor uses this. */
export function cargoOutsideFloor(layout: WarehouseLayout, position: { x: number; y: number; z: number }): boolean {
  const floor = layout.staticBoxes.find((box) => box.id === 'floor');
  if (!floor || new Set(layout.staticBoxes.filter((box) => wallPattern.test(box.id)).map((box) => box.id)).size !== 4) return false;
  const margin = 0.1;
  return Math.abs(position.x - floor.position[0]) > floor.size[0] / 2 + margin ||
    Math.abs(position.z - floor.position[2]) > floor.size[2] / 2 + margin ||
    position.y < floor.position[1] - floor.size[1] / 2 - 0.5;
}
