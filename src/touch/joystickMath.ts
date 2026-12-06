// The response is applied exactly once, in the touch adapter. The motor
// consumes normalized linear commands; keyboard +/-1 remains unchanged.
export const STICK_DEAD_ZONE = 0.12;
export const STICK_EXPONENT = 1.5;
export const STICK_TRAVEL_FRACTION = 0.32;

export interface StickPosition { x: number; y: number }
export interface AnalogDrive { throttle: number; steer: number }

export function clampStick(x: number, y: number): StickPosition {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const magnitude = Math.hypot(x, y);
  if (!Number.isFinite(magnitude)) return { x: 0, y: 0 };
  if (magnitude <= 1) return { x, y };
  return { x: x / magnitude, y: y / magnitude };
}

/** x positive = right; y positive = down, in screen coordinates. */
export function stickDrive(position: StickPosition): AnalogDrive {
  const { x, y } = clampStick(position.x, position.y);
  const magnitude = Math.hypot(x, y);
  if (magnitude <= STICK_DEAD_ZONE + Number.EPSILON) return { throttle: 0, steer: 0 };
  const effective = Math.min(1, (magnitude - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE));
  const strength = effective ** STICK_EXPONENT;
  return { throttle: y === 0 ? 0 : -y / magnitude * strength, steer: x === 0 ? 0 : -x / magnitude * strength };
}
