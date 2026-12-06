import { assetCatalog, FORKLIFT_SLOTS } from '../vehicle/assets/catalog';
import type { AssetEntry, ForkliftSlot } from '../vehicle/assets/catalog';

const labels: Record<ForkliftSlot, string> = {
  wheels: 'Wheels', forks: 'Forks', cabin: 'Cabin', body: 'Body', rear: 'Rear',
};

export const workshopCategories = FORKLIFT_SLOTS.map((id) => ({
  id,
  label: labels[id],
  options: assetCatalog[id] as readonly AssetEntry[],
}));

export type WorkshopCategoryId = ForkliftSlot;
