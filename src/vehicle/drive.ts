import { forkliftConfig as settings } from './config';

export type Axis = -1 | 0 | 1;
export interface DriveInput {
  throttle: Axis;
  steer: Axis;
  brake: boolean;
}

export interface DriveState {
  yaw: number;
  vx: number;
  vz: number;
  angularY: number;
}

export interface DriveCommand {
  vx: number;
  vz: number;
  angularY: number;
}

export function neutralDrive(): DriveInput {
  return { throttle: 0, steer: 0, brake: false };
}

const driveKeys = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

export function isDriveKey(code: string): boolean {
  return driveKeys.has(code);
}

function axis(positive: boolean, negative: boolean): Axis {
  return positive === negative ? 0 : positive ? 1 : -1;
}

export function driveInputFromKeys(keys: ReadonlySet<string>): DriveInput {
  return {
    throttle: axis(keys.has('KeyW') || keys.has('ArrowUp'), keys.has('KeyS') || keys.has('ArrowDown')),
    steer: axis(keys.has('KeyA') || keys.has('ArrowLeft'), keys.has('KeyD') || keys.has('ArrowRight')),
    brake: keys.has('Space'),
  };
}

export function yawFromQuaternion(q: { x: number; y: number; z: number; w: number }): number {
  return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
}

function approach(current: number, target: number, maxDelta: number): number {
  return current + Math.sign(target - current) * Math.min(Math.abs(target - current), maxDelta);
}

/** Positive forward speed is along the vehicle's local +X axis. */
export function forwardSpeed(yaw: number, vx: number, vz: number): number {
  return vx * Math.cos(yaw) - vz * Math.sin(yaw);
}

/** Pure fixed-step arcade motor. Start from the solver's actual velocity.
 * Rapier remains responsible for collision detection, impulses and integration.
 */
export function computeDriveCommand(state: DriveState, input: DriveInput, dt: number): DriveCommand {
  const { yaw, vx, vz, angularY } = state;
  if (!Number.isFinite(dt) || dt <= 0) return { vx, vz, angularY };

  const forward = forwardSpeed(yaw, vx, vz);
  const lateral = vx * Math.sin(yaw) + vz * Math.cos(yaw);
  const desired = input.brake ? 0 :
    input.throttle > 0 ? settings.maxForwardSpeed :
    input.throttle < 0 ? -settings.maxReverseSpeed : 0;
  // First brake to zero when reversing direction. Don't instantaneously flip velocity.
  const changingDirection = desired !== 0 && forward * desired < 0;
  const target = changingDirection ? 0 : desired;
  const deceleration = input.brake || changingDirection ? settings.brakeDeceleration :
    input.throttle === 0 || Math.abs(forward) > Math.abs(target) ? settings.coastDeceleration :
    settings.acceleration;
  const speed = approach(forward, target, deceleration * dt);
  const sideSpeed = approach(lateral, 0, settings.lateralGrip * dt);

  // The driver steers relative to the vehicle, not the camera. Reverse travel
  // reverses the yaw response, and stationary vehicles don't pivot in place.
  const steerScale = Math.min(1, Math.abs(speed) / settings.fullSteeringSpeed);
  const desiredYawRate = input.brake ? 0 :
    input.steer * settings.maxSteerRate * steerScale * Math.sign(speed);
  const turn = approach(angularY, desiredYawRate, settings.steeringAcceleration * dt);

  return {
    vx: Math.cos(yaw) * speed + Math.sin(yaw) * sideSpeed,
    vz: -Math.sin(yaw) * speed + Math.cos(yaw) * sideSpeed,
    angularY: turn,
  };
}
