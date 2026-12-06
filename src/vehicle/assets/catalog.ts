import {
  classicWheel, monsterWheel, neonWheel, classicFork, clawFork, brickFork,
  classicCabin, bubbleCabin, robotCabin, classicBody, brickBody, spaceBody,
  classicRear, batteryRear, boosterRear,
} from './geometry';
import type { AssetGeometry } from './geometry';
import { bakedGeometry } from './blenderGeometry';
import wheelBake from './blender/wheels.json';
import forkBake from './blender/forks.json';
import cabinBake from './blender/cabin.json';
import bodyBake from './blender/body.json';
import rearBake from './blender/rear.json';

export const FORKLIFT_SLOTS = ['wheels', 'forks', 'cabin', 'body', 'rear'] as const;
export type ForkliftSlot = typeof FORKLIFT_SLOTS[number];

interface AssetMetadata<S extends ForkliftSlot> {
  slot: S;
  id: `${S}-${string}`;
  name: string;
  subtitle: string;
}

export type AssetEntry<S extends ForkliftSlot = ForkliftSlot> = AssetMetadata<S> & (
  | { status: 'ready'; geometry: AssetGeometry; provenance: string }
  | { status: 'planned'; geometry?: never; provenance?: never }
);
export type ReadyAsset = Extract<AssetEntry, { status: 'ready' }>;

const CLASSIC_SOURCE = 'Repository-authored procedural redesign of the original C03 classic part. Geometry and materials are original, with no external assets or third-party attribution.';
const ORIGINAL_SOURCE = 'Repository-authored procedural redesign of the original C03 variant. Geometry and materials are original, with no external assets or third-party attribution.';
const BLENDER_SOURCE = 'Original repository-authored Blender mesh and materials. The editable source is in art/source under this asset ID. No third-party assets or attribution.';

export const assetCatalog = {
  wheels: [
    { slot: 'wheels', id: 'wheels-classic', name: 'Workhorse', subtitle: 'Classic wheels', status: 'ready', geometry: classicWheel, provenance: CLASSIC_SOURCE },
    { slot: 'wheels', id: 'wheels-monster', name: 'Mud Munchers', subtitle: 'Chunky treads', status: 'ready', geometry: monsterWheel, provenance: ORIGINAL_SOURCE },
    { slot: 'wheels', id: 'wheels-neon', name: 'Neon Rollers', subtitle: 'Sci-fi rims', status: 'ready', geometry: neonWheel, provenance: ORIGINAL_SOURCE },
    { slot: 'wheels', id: 'wheels-clockwork', name: 'Clockwork', subtitle: 'Brass flywheel rims', status: 'ready', geometry: bakedGeometry(wheelBake['wheels-clockwork'], true), provenance: BLENDER_SOURCE },
    { slot: 'wheels', id: 'wheels-reef', name: 'Reef Rollers', subtitle: 'Coral ceramic hubs', status: 'ready', geometry: bakedGeometry(wheelBake['wheels-reef'], true), provenance: BLENDER_SOURCE },
    { slot: 'wheels', id: 'wheels-icebreaker', name: 'Icebreakers', subtitle: 'Polar traction cleats', status: 'ready', geometry: bakedGeometry(wheelBake['wheels-icebreaker'], true), provenance: BLENDER_SOURCE },
  ],
  forks: [
    { slot: 'forks', id: 'forks-classic', name: 'Steel Twins', subtitle: 'Classic forks', status: 'ready', geometry: classicFork, provenance: CLASSIC_SOURCE },
    { slot: 'forks', id: 'forks-claw', name: 'Robo Claws', subtitle: 'Robot-inspired', status: 'ready', geometry: clawFork, provenance: ORIGINAL_SOURCE },
    { slot: 'forks', id: 'forks-brick', name: 'Brick Lifts', subtitle: 'Toy-block style', status: 'ready', geometry: brickFork, provenance: ORIGINAL_SOURCE },
    { slot: 'forks', id: 'forks-circuit', name: 'Circuit Runners', subtitle: 'Copper-traced steel', status: 'ready', geometry: bakedGeometry(forkBake['forks-circuit'], true), provenance: BLENDER_SOURCE },
    { slot: 'forks', id: 'forks-kingfisher', name: 'Kingfishers', subtitle: 'Swept ceramic guards', status: 'ready', geometry: bakedGeometry(forkBake['forks-kingfisher'], true), provenance: BLENDER_SOURCE },
    { slot: 'forks', id: 'forks-truss', name: 'Truss Twins', subtitle: 'Cast bronze bracing', status: 'ready', geometry: bakedGeometry(forkBake['forks-truss'], true), provenance: BLENDER_SOURCE },
  ],
  cabin: [
    { slot: 'cabin', id: 'cabin-classic', name: 'Workshop Cage', subtitle: 'Classic cabin', status: 'ready', geometry: classicCabin, provenance: CLASSIC_SOURCE },
    { slot: 'cabin', id: 'cabin-bubble', name: 'Bubble Pilot', subtitle: 'Rounded cockpit', status: 'ready', geometry: bubbleCabin, provenance: ORIGINAL_SOURCE },
    { slot: 'cabin', id: 'cabin-robot', name: 'Bot Head', subtitle: 'Friendly robot', status: 'ready', geometry: robotCabin, provenance: ORIGINAL_SOURCE },
    { slot: 'cabin', id: 'cabin-kite', name: 'Kite Cab', subtitle: 'Swept canvas canopy', status: 'ready', geometry: bakedGeometry(cabinBake['cabin-kite']), provenance: BLENDER_SOURCE },
    { slot: 'cabin', id: 'cabin-periscope', name: 'Periscope Pod', subtitle: 'Armored survey cab', status: 'ready', geometry: bakedGeometry(cabinBake['cabin-periscope']), provenance: BLENDER_SOURCE },
    { slot: 'cabin', id: 'cabin-owl', name: 'Owl Lookout', subtitle: 'Binocular cockpit', status: 'ready', geometry: bakedGeometry(cabinBake['cabin-owl']), provenance: BLENDER_SOURCE },
  ],
  body: [
    { slot: 'body', id: 'body-classic', name: 'Yard Worker', subtitle: 'Classic body', status: 'ready', geometry: classicBody, provenance: CLASSIC_SOURCE },
    { slot: 'body', id: 'body-brick', name: 'Block Builder', subtitle: 'Toy-block panels', status: 'ready', geometry: brickBody, provenance: ORIGINAL_SOURCE },
    { slot: 'body', id: 'body-space', name: 'Space Tug', subtitle: 'Futuristic shell', status: 'ready', geometry: spaceBody, provenance: ORIGINAL_SOURCE },
    { slot: 'body', id: 'body-switchback', name: 'Switchback', subtitle: 'Stepped rally shell', status: 'ready', geometry: bakedGeometry(bodyBake['body-switchback']), provenance: BLENDER_SOURCE },
    { slot: 'body', id: 'body-kiln', name: 'Kiln Tile', subtitle: 'Ribbed ceramic housing', status: 'ready', geometry: bakedGeometry(bodyBake['body-kiln']), provenance: BLENDER_SOURCE },
    { slot: 'body', id: 'body-foldline', name: 'Foldline', subtitle: 'Folded alloy panels', status: 'ready', geometry: bakedGeometry(bodyBake['body-foldline']), provenance: BLENDER_SOURCE },
  ],
  rear: [
    { slot: 'rear', id: 'rear-classic', name: 'Counterweight', subtitle: 'Classic rear', status: 'ready', geometry: classicRear, provenance: CLASSIC_SOURCE },
    { slot: 'rear', id: 'rear-battery', name: 'Power Cell', subtitle: 'Battery housing', status: 'ready', geometry: batteryRear, provenance: ORIGINAL_SOURCE },
    { slot: 'rear', id: 'rear-booster', name: 'Turbo Buddy', subtitle: 'Decorative boosters', status: 'ready', geometry: boosterRear, provenance: ORIGINAL_SOURCE },
    { slot: 'rear', id: 'rear-jukebox', name: 'Jukebox', subtitle: 'Lacquered radio grille', status: 'ready', geometry: bakedGeometry(rearBake['rear-jukebox']), provenance: BLENDER_SOURCE },
    { slot: 'rear', id: 'rear-spool', name: 'Spool Dock', subtitle: 'Copper cable reel', status: 'ready', geometry: bakedGeometry(rearBake['rear-spool']), provenance: BLENDER_SOURCE },
    { slot: 'rear', id: 'rear-signal', name: 'Signal Stack', subtitle: 'Decorative color lamps', status: 'ready', geometry: bakedGeometry(rearBake['rear-signal']), provenance: BLENDER_SOURCE },
  ],
} as const satisfies { [S in ForkliftSlot]: readonly AssetEntry<S>[] };

export type AssetId<S extends ForkliftSlot> = typeof assetCatalog[S][number]['id'];

export interface ForkliftBuildV1 {
  readonly version: 1;
  readonly slots: { readonly [S in ForkliftSlot]: AssetId<S> };
}

export const DEFAULT_BUILD: ForkliftBuildV1 = Object.freeze({
  version: 1,
  slots: Object.freeze({
    wheels: 'wheels-classic',
    forks: 'forks-classic',
    cabin: 'cabin-classic',
    body: 'body-classic',
    rear: 'rear-classic',
  }),
});

export function availableAsset(slot: ForkliftSlot, id: unknown): ReadyAsset | undefined {
  const entries: readonly AssetEntry[] = assetCatalog[slot];
  return entries.find((entry): entry is ReadyAsset => entry.status === 'ready' && entry.id === id);
}

export function resolveAsset(slot: ForkliftSlot, id: unknown): ReadyAsset {
  const asset = availableAsset(slot, id) ?? availableAsset(slot, DEFAULT_BUILD.slots[slot]);
  if (!asset) throw new Error('Missing default visual asset for ' + slot);
  return asset;
}

function resolveId<S extends ForkliftSlot>(slot: S, value: unknown): AssetId<S> {
  // The slot-indexed catalog has already checked that the ID belongs to
  // this slot and has renderable geometry.
  return resolveAsset(slot, value).id as AssetId<S>;
}

function objectRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

// Boundary for persisted JSON. Never interpret IDs as
// file paths or URLs, and never accept unfinished assets as selections.
export function sanitizeBuild(value: unknown): ForkliftBuildV1 {
  const record = objectRecord(value);
  if (record?.version !== 1) return DEFAULT_BUILD;
  const slots = objectRecord(record.slots);
  return {
    version: 1,
    slots: {
      wheels: resolveId('wheels', slots?.wheels),
      forks: resolveId('forks', slots?.forks),
      cabin: resolveId('cabin', slots?.cabin),
      body: resolveId('body', slots?.body),
      rear: resolveId('rear', slots?.rear),
    },
  };
}

export function selectAsset(build: ForkliftBuildV1, slot: ForkliftSlot, id: unknown): ForkliftBuildV1 {
  const asset = availableAsset(slot, id);
  if (!asset || asset.id === build.slots[slot]) return build;
  return sanitizeBuild({ version: 1, slots: { ...build.slots, [slot]: asset.id } });
}

export function buildSignature(build: ForkliftBuildV1): string {
  return FORKLIFT_SLOTS.map((slot) => resolveAsset(slot, build.slots[slot]).id).join('|');
}
