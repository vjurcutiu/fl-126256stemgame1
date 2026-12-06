import { buildSignature, DEFAULT_BUILD } from '../vehicle/assets/catalog';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';

export interface WorkshopPreset {
  id: string;
  label: string;
  description: string;
  color: string;
  build: ForkliftBuildV1;
}

export const workshopPresets: readonly WorkshopPreset[] = [
  { id: 'classic', label: 'Classic', description: 'The original workhorse', color: '#f4b83f', build: DEFAULT_BUILD },
  { id: 'monster', label: 'Monster', description: 'Big personality', color: '#ef8359',
    build: { version: 1, slots: {
      wheels: 'wheels-monster', forks: 'forks-brick', cabin: 'cabin-bubble',
      body: 'body-brick', rear: 'rear-booster',
    } } },
  { id: 'robot', label: 'Robot', description: 'Straight from the future', color: '#5bd7d1',
    build: { version: 1, slots: {
      wheels: 'wheels-neon', forks: 'forks-claw', cabin: 'cabin-robot',
      body: 'body-space', rear: 'rear-battery',
    } } },
];

export function matchingPreset(build: ForkliftBuildV1): WorkshopPreset | undefined {
  const signature = buildSignature(build);
  return workshopPresets.find((preset) => buildSignature(preset.build) === signature);
}
