import type { Vec3 } from '../../scene/config';
import { bodyMount, rearMount, cabinMount, mastMount, forkMounts, wheelEnvelope } from './mounts';

export type WheelSide = -1 | 1;

interface MeshBase {
  id: string;
  position: Vec3;
  rotation?: Vec3;
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export type VisualMesh = MeshBase & (
  | { shape: 'box'; size: Vec3 }
  | { shape: 'cylinder'; radius: number; height: number; segments: number }
);

export type AssetGeometry = (side: WheelSide) => readonly VisualMesh[];

function box(id: string, size: Vec3, color: string): VisualMesh {
  return { id, shape: 'box', size, color, position: [0, 0, 0], roughness: 0.85 };
}

const body = [box('body-shell', bodyMount.size, bodyMount.color)];
const rear = [box('rear-shell', rearMount.size, rearMount.color)];
const cabin = [box('cabin-shell', cabinMount.size, cabinMount.color)];
const mast = [box('common-mast', mastMount.size, mastMount.color)];
const fork = [box('tine', forkMounts[0].size, forkMounts[0].color)];

// C02 preserves the exact classic silhouette. C03 adds authored geometry
// using the same mesh data and mount adapters, rather than new physics.
export const classicBody: AssetGeometry = () => body;
export const classicRear: AssetGeometry = () => rear;
export const classicCabin: AssetGeometry = () => cabin;
export const commonMast: AssetGeometry = () => mast;
export const classicFork: AssetGeometry = () => fork;

export const classicWheel: AssetGeometry = (side) => [
  {
    id: 'tire', shape: 'cylinder', radius: wheelEnvelope.radius,
    height: wheelEnvelope.width, segments: 20,
    position: [0, 0, 0], rotation: [Math.PI / 2, 0, 0],
    color: '#26333d', roughness: 0.95,
  },
  {
    id: 'hub', shape: 'cylinder', radius: 0.14,
    height: 0.025, segments: 16,
    position: [0, 0, side * (wheelEnvelope.width / 2 + 0.012)],
    rotation: [Math.PI / 2, 0, 0], color: '#8d9aa2', roughness: 0.7,
  },
  {
    id: 'rotation-mark', shape: 'box', size: [0.09, 0.035, 0.015],
    position: [0.075, 0, side * (wheelEnvelope.width / 2 + 0.03)],
    color: '#435361',
  },
];
