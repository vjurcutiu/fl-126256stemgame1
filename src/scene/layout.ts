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

export interface CargoSpec extends BoxSpec {
  mass: number;
  friction: number;
  restitution: number;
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

export const warehouseLayout: WarehouseLayout = {
  staticBoxes: [floorBox, ...walls, ...shelf],
  forklift: { position: forkliftConfig.spawn },
  cargo: [
    { id: 'crate-orange', position: [2.8, restingCenterY(1), -1.6],
      size: [1, 1, 1], color: '#c78145', mass: 24, friction: 0.7, restitution: 0.03 },
    { id: 'crate-green', position: [3.9, restingCenterY(0.7), -1.6],
      size: [0.85, 0.7, 0.85], color: '#549a92', mass: 12, friction: 0.7, restitution: 0.03 },
    // The slight drop on load demonstrates real gravity.
    { id: 'crate-blue', position: [2.8, restingCenterY(0.65, 0.8), 1.2],
      size: [1.2, 0.65, 0.8], color: '#637fb3', mass: 18, friction: 0.7, restitution: 0.03 },
  ],
};
