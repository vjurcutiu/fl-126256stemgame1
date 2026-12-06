import type { Object3D } from 'three';
import { availableAsset, FORKLIFT_SLOTS } from './catalog';
import type { ForkliftSlot } from './catalog';

// Read the actually mounted asset groups, not just the requested build.
// Four wheels and two tines must agree on their selected asset; the other
// three slots have one mounted group each. Used by nonvisual browser checks.
const expectedCounts: Record<ForkliftSlot, number> = { wheels: 4, forks: 2, cabin: 1, body: 1, rear: 1 };

export function mountedBuildSignature(...roots: Object3D[]): string | null {
  const found = new Map<ForkliftSlot, string[]>();
  for (const root of roots) {
    root.traverse((object) => {
      const slot = FORKLIFT_SLOTS.find((item) => item === object.userData.forkliftSlot);
      if (!slot) return;
      const asset = availableAsset(slot, object.userData.assetId);
      const ids = found.get(slot) ?? [];
      ids.push(asset?.id ?? '');
      found.set(slot, ids);
    });
  }
  const ids: string[] = [];
  for (const slot of FORKLIFT_SLOTS) {
    const matches = found.get(slot) ?? [];
    if (matches.length !== expectedCounts[slot] || !matches[0] || matches.some((id) => id !== matches[0])) {
      return null;
    }
    ids.push(matches[0]);
  }
  return ids.join('|');
}
