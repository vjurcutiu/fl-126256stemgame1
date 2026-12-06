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

export function advanceLiftTarget(current: number, input: Axis, dt: number): number {
  const delta = Number.isFinite(dt) && dt > 0 ? input * settings.liftSpeed * dt : 0;
  return Math.max(settings.liftMin, Math.min(settings.liftMax, current + delta));
}
