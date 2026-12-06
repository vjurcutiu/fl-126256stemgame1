import { clampDriveAxis } from './drive';
export const MAX_VISUAL_STEER = Math.PI / 6;
const STEER_SPEED = 7;

/** The rear axle steers; local +X is forward and positive yaw turns
 * toward -Z. Rear-wheel swivel is opposite the requested nose turn.
 * Roll remains on the nested local Z axle, independent of steering. */
export function visualSteerAngle(current: number, input: number, delta: number): number {
  const target = -clampDriveAxis(input) * MAX_VISUAL_STEER;
  if (!Number.isFinite(current)) return target;
  if (!Number.isFinite(delta) || delta <= 0) return current;
  const step = STEER_SPEED * Math.min(delta, 0.1);
  return current + Math.sign(target - current) * Math.min(Math.abs(target - current), step);
}
