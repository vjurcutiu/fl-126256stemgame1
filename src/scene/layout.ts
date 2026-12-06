import { restingCenterY, sceneConfig } from './config';
import type { Vec3 } from './config';
import { forkliftConfig } from '../vehicle/config';
import type { ForkliftSpawn } from '../vehicle/config';

export interface BoxSpec {
  id: string;
  position: Vec3;
  size: Vec3;
  color: string;
}

export interface StaticBoxSpec extends BoxSpec {
  friction: number;
  restitution: number;
}

export interface CargoPart {
  id: string;
  position: Vec3;
  size: Vec3;
  color: string;
}

export interface CargoSpec extends BoxSpec {
  mass: number;
  friction: number;
  restitution: number;
  /** Optional compound geometry in body-local coordinates. */
  parts?: readonly CargoPart[];
}

export interface WarehouseLayout {
  staticBoxes: readonly StaticBoxSpec[];
  cargo: readonly CargoSpec[];
  forklift?: ForkliftSpawn;
}

const { floor } = sceneConfig;

function fixed(id: string, position: Vec3, size: Vec3, color: string): StaticBoxSpec {
  return { id, position, size, color, friction: 0.8, restitution: 0.02 };
}

const floorBox = fixed(
  'floor', [0, floor.top - floor.thickness / 2, 0],
  [floor.width, floor.thickness, floor.depth], '#9aafb9',
);

const walls = [
  ...[-1, 1].map((sign) => fixed(
    'wall-z-' + sign,
    [0, 0.22, sign * (floor.depth / 2 - 0.15)],
    [floor.width, 0.44, 0.3], '#b4c6cf',
  )),
  ...[-1, 1].map((sign) => fixed(
    'wall-x-' + sign,
    [sign * (floor.width / 2 - 0.15), 0.22, 0],
    [0.3, 0.44, floor.depth - 0.6], '#b4c6cf',
  )),
];

const shelfOrigin = [-3.8, 0, -3.1] as const;
const shelf = [
  ...[-1.1, 1.1].flatMap((x) => [-0.42, 0.42].map((z) => fixed(
    'shelf-post-' + x + ':' + z,
    [shelfOrigin[0] + x, 0.8, shelfOrigin[2] + z],
    [0.12, 1.6, 0.12], '#526779',
  ))),
  ...[0.25, 0.85, 1.45].map((y) => fixed(
    'shelf-deck-' + y, [shelfOrigin[0], y, shelfOrigin[2]],
    [2.3, 0.1, 0.96], '#8497a4',
  )),
];

/** Shared physical and rendered pieces; a plain crate uses one cuboid. */
export function cargoParts(cargo: CargoSpec): readonly CargoPart[] {
  return cargo.parts ?? [{
    id: 'box', position: [0, 0, 0], size: cargo.size, color: cargo.color,
  }];
}

export const PALLET_HEIGHT = 0.86;
export const PALLET_DECK_UNDERSIDE = 0.20;

/** Three longitudinal runners leave two open fork channels along local X. */
export function palletizedCrate(
  id: string,
  x: number,
  z: number,
  color = '#d8a465',
  supportY = 0,
): CargoSpec {
  const size: Vec3 = [0.98, PALLET_HEIGHT, 0.98];
  const centerY = PALLET_HEIGHT / 2;
  const wood = '#a17a4c';
  const runners: CargoPart[] = [-0.44, 0, 0.44].map((side) => ({
    id: 'runner-' + side,
    position: [0, PALLET_DECK_UNDERSIDE / 2 - centerY, side],
    size: [0.98, PALLET_DECK_UNDERSIDE, 0.10],
    color: wood,
  }));
  return {
    id, position: [x, supportY + centerY, z], size, color,
    mass: 24, friction: 0.9, restitution: 0.01,
    parts: [
      ...runners,
      { id: 'deck', position: [0, 0.23 - centerY, 0], size: [0.98, 0.06, 0.98], color: wood },
      { id: 'crate', position: [0, 0.56 - centerY, 0], size: [0.96, 0.60, 0.96], color },
    ],
  };
}

export const LOADING_PLATFORM_TOP = 0.65;
export const loadingPlatform = fixed(
  'loading-platform', [3.8, LOADING_PLATFORM_TOP / 2, 3.65],
  [1.15, LOADING_PLATFORM_TOP, 1.35], '#657b8c',
);

export const warehouseLayout: WarehouseLayout = {
  staticBoxes: [floorBox, ...walls, ...shelf, loadingPlatform],
  forklift: { position: forkliftConfig.spawn },
  cargo: [
    // Aligned with the initial driving direction, with space to approach.
    palletizedCrate('pallet-orange', 0.85, 0.8),
    // The second pallet is a physical stacking surface in the same lane.
    palletizedCrate('pallet-teal', 3.45, 0.8, '#52a59a'),
    { id: 'crate-orange', position: [2.8, restingCenterY(1), -1.6],
      size: [1, 1, 1], color: '#c78145', mass: 24, friction: 0.7, restitution: 0.03 },
    { id: 'crate-green', position: [3.9, restingCenterY(0.7), -1.6],
      size: [0.85, 0.7, 0.85], color: '#549a92', mass: 12, friction: 0.7, restitution: 0.03 },
    // The slight drop on load demonstrates real gravity.
    { id: 'crate-blue', position: [1.8, restingCenterY(0.65, 0.8), 2.6],
      size: [1.2, 0.65, 0.8], color: '#637fb3', mass: 18, friction: 0.7, restitution: 0.03 },
  ],
};
