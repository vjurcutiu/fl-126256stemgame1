import { describe, expect, it } from 'vitest';
import { collisionGroups as groups, groupsInteract } from '../../src/physics/collisionGroups';
import { warehouseLayout } from '../../src/scene/layout';

describe('D04–D06 collision policy', () => {
  it('only filters redundant floor/chassis and internal vehicle contacts', () => {
    expect(groupsInteract(groups.floor, groups.chassis)).toBe(false);
    expect(groupsInteract(groups.chassis, groups.carriage)).toBe(false);
    for (const vehicle of [groups.chassis, groups.carriage]) {
      expect(groupsInteract(vehicle, groups.obstacle)).toBe(true);
      expect(groupsInteract(vehicle, groups.cargo)).toBe(true);
    }
    expect(groupsInteract(groups.carriage, groups.floor)).toBe(true);
    expect(groupsInteract(groups.cargo, groups.floor)).toBe(true);
    expect(groupsInteract(groups.cargo, groups.obstacle)).toBe(true);
    expect(groupsInteract(groups.cargo, groups.cargo)).toBe(true);
  });

  it('keeps the demonstration crate drop footprint clear of all elevated static geometry', () => {
    const blue = warehouseLayout.cargo.find((item) => item.id === 'crate-blue');
    if (!blue) throw new Error('Missing demonstration crate');
    const [x, , z] = blue.position;
    for (const box of warehouseLayout.staticBoxes.filter((item) => item.id !== 'floor')) {
      const overlapX = (blue.size[0] + box.size[0]) / 2 - Math.abs(x - box.position[0]);
      const overlapZ = (blue.size[2] + box.size[2]) / 2 - Math.abs(z - box.position[2]);
      expect(Math.min(overlapX, overlapZ), 'Drop clearance at ' + box.id).toBeLessThan(0);
    }
  });
});
