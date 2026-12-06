import type { Vec3 } from './config';
import { cabinMount, mastMount } from '../vehicle/assets/mounts';
import { forkliftConfig } from '../vehicle/config';

export const CAMERA_MODES = ['isometric', 'third-person', 'first-person'] as const;
export type CameraMode = typeof CAMERA_MODES[number];
export type PerspectiveMode = Exclude<CameraMode, 'isometric'>;

export const CAMERA_LABELS: Record<CameraMode, { name: string; short: string }> = {
  isometric: { name: 'Isometric', short: 'ISO' },
  'third-person': { name: 'Third person', short: 'CHASE' },
  'first-person': { name: 'First person', short: 'CAB' },
};

export function nextCameraMode(mode: CameraMode): CameraMode {
  return CAMERA_MODES[(CAMERA_MODES.indexOf(mode) + 1) % CAMERA_MODES.length];
}

// Local +X is forward. These offsets are visual-only and independent
// of the chosen cabin geometry and Rapier collider dimensions.
const CHASE_EYE: Vec3 = [-3.65, 2.45, 0];
const CHASE_TARGET: Vec3 = [0.95, 0.75, 0];
// Front/top of the existing cab. The original rearward eye let the
// opaque body obscure even the lowered fork tips. Keep the new eye
// inside the cab envelope and verify the sightline across the lift range.
export const CAB_EYE: Vec3 = [
  cabinMount.position[0] + cabinMount.size[0] / 2 - 0.035,
  cabinMount.position[1] + cabinMount.size[1] / 2 - 0.015,
  0,
];
const CAB_TARGET: Vec3 = [3.0, 0.57, 0];
export const CHASE_ANCHOR: Vec3 = [-0.15, mastMount.position[1] + mastMount.size[1] / 2 + 0.22, 0];

export function vehiclePoint(position: Vec3, yaw: number, local: Vec3): Vec3 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [
    position[0] + local[0] * c + local[2] * s,
    position[1] + local[1],
    position[2] - local[0] * s + local[2] * c,
  ];
}

export function perspectiveRig(position: Vec3, yaw: number, mode: PerspectiveMode, liftHeight = 0) {
  const lift = Number.isFinite(liftHeight)
    ? Math.max(forkliftConfig.liftMin, Math.min(forkliftConfig.liftMax, liftHeight)) : 0;
  const target: Vec3 = mode === 'third-person' ? CHASE_TARGET : [CAB_TARGET[0], CAB_TARGET[1] + 0.30 * lift, 0];
  return {
    eye: vehiclePoint(position, yaw, mode === 'third-person' ? CHASE_EYE : CAB_EYE),
    target: vehiclePoint(position, yaw, target),
    anchor: vehiclePoint(position, yaw, CHASE_ANCHOR),
  };
}

// A modestly wider vertical FOV in portrait keeps the visible driving
// area usable without changing the controls or the simulated world.
export function perspectiveFov(mode: PerspectiveMode, aspect: number): number {
  const base = mode === 'first-person' ? 68 : 55;
  return base + Math.max(0, Math.min(1, (1 - aspect) / 0.55)) * 10;
}

export function chaseAlpha(delta: number, snap = false): number {
  if (snap) return 1;
  if (!Number.isFinite(delta) || delta <= 0) return 0;
  return -Math.expm1(-12 * Math.min(delta, 0.1));
}
