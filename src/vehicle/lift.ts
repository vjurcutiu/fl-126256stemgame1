import { forkliftConfig as settings } from './config';
import type { Axis } from './drive';

export function isLiftKey(code: string): boolean {
  return code === 'KeyZ' || code === 'KeyX';
}

export function liftInputFromKeys(keys: ReadonlySet<string>): Axis {
  const up = keys.has('KeyZ');
  const down = keys.has('KeyX');
  return up === down ? 0 : up ? 1 : -1;
}

export function advanceLiftTarget(current: number, input: Axis, dt: number, precision = false): number {
  const speed = precision ? settings.precisionLiftSpeed : settings.liftSpeed;
  const delta = Number.isFinite(dt) && dt > 0 ? input * speed * dt : 0;
  return Math.max(settings.liftMin, Math.min(settings.liftMax, current + delta));
}

/** Anti-windup for the downward half of the position servo.
 *
 * While the tines descend freely, the target may lead the measured height
 * enough to overcome normal motor damping. When contact stops descent,
 * shrink that lead to a small nominal force budget. Rebase the stored
 * target, not just this frame's motor command, so releasing X cannot leave
 * the servo pressing indefinitely towards an unreachable floor height.
 * This works with physical contacts on any support, at any yaw.
 */
export function relieveLoweringTarget(
  requested: number, measuredHeight: number, relativeVerticalSpeed: number,
): number {
  if (!Number.isFinite(measuredHeight) || !Number.isFinite(relativeVerticalSpeed)) return requested;
  if (requested >= measuredHeight) return requested;
  const descendingSpeed = Math.max(0, -relativeVerticalSpeed);
  const allowedLead = Math.min(
    settings.liftMaxLoweringLead,
    (settings.liftLoweringForceBudget + settings.liftMotorDamping * descendingSpeed) /
      settings.liftMotorStiffness,
  );
  return Math.min(settings.liftMax, Math.max(settings.liftMin, requested, measuredHeight - allowedLead));
}
