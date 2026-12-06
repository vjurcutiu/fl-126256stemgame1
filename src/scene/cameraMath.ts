import type { Vec3 } from './config';

export type TurnDirection = -1 | 1;
export interface RotationState {
  current: number;
  target: number;
}

export interface CameraRig {
  target: Vec3;
  radius: number;
  elevation: number;
  margin: number;
}

export interface SceneBounds {
  min: Vec3;
  max: Vec3;
}

const SNAP_THRESHOLD = 0.001;
const MAX_TURNS_PER_SECOND = 3;
// One active quarter-turn plus at most one buffered quarter-turn.
const MAX_OUTSTANDING_TURNS = 2;
const DAMPING = 14;

export function normalizeTurn(turn: number): number {
  return ((turn % 4) + 4) % 4;
}

/** Extend the active target by at most one extra quarter-turn. Interpolate
 * directly towards the final target, without stopping at intermediate angles.
 * Once the first quarter-turn is traversed, the buffer has room again.
 * Opposite presses consume the buffered turn before reversing active motion.
 */
export function requestTurn(state: RotationState, direction: TurnDirection): RotationState {
  const target = state.target + direction;
  if (Math.abs(target - state.current) > MAX_OUTSTANDING_TURNS) return state;
  return { current: state.current, target };
}

export function isRotating(state: RotationState): boolean {
  return state.current !== state.target;
}

/** Frame-rate-independent damping, bounded angular speed and exact final alignment. */
export function advanceRotation(state: RotationState, deltaSeconds: number): RotationState {
  const remaining = state.target - state.current;
  if (Math.abs(remaining) <= SNAP_THRESHOLD) {
    const settled = normalizeTurn(state.target);
    return { current: settled, target: settled };
  }
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return state;

  // Avoid a large jump after returning to an inactive tab.
  const dt = Math.min(deltaSeconds, 0.1);
  const distance = Math.min(
    Math.abs(remaining) * -Math.expm1(-DAMPING * dt),
    MAX_TURNS_PER_SECOND * dt,
  );
  const current = state.current + Math.sign(remaining) * distance;
  if (Math.abs(state.target - current) <= SNAP_THRESHOLD) {
    const settled = normalizeTurn(state.target);
    return { current: settled, target: settled };
  }
  return { current, target: state.target };
}

/** Turn zero views from +X,+Z. Each signed turn changes azimuth by 90 degrees. */
export function cameraPosition(turn: number, rig: CameraRig): Vec3 {
  const azimuth = Math.PI / 4 + turn * Math.PI / 2;
  const [x, y, z] = rig.target;
  return [
    x + Math.sin(azimuth) * rig.radius,
    y + Math.tan(rig.elevation) * rig.radius,
    z + Math.cos(azimuth) * rig.radius,
  ];
}

export function boundsCorners(bounds: SceneBounds): Vec3[] {
  return [bounds.min[0], bounds.max[0]].flatMap((x) =>
    [bounds.min[1], bounds.max[1]].flatMap((y) =>
      [bounds.min[2], bounds.max[2]].map((z): Vec3 => [x, y, z]),
    ),
  );
}

/** Fit a conservative projected bounding cylinder for every intermediate angle.
 * The frustum uses CSS pixels, matching the renderer size rather than DPR.
 */
export function fitOrthographicZoom(
  width: number,
  height: number,
  bounds: SceneBounds,
  rig: CameraRig,
): number {
  const [x, y, z] = rig.target;
  const dx = Math.max(Math.abs(bounds.min[0] - x), Math.abs(bounds.max[0] - x));
  const dz = Math.max(Math.abs(bounds.min[2] - z), Math.abs(bounds.max[2] - z));
  const dy = Math.max(Math.abs(bounds.min[1] - y), Math.abs(bounds.max[1] - y));
  const radius = Math.hypot(dx, dz);
  const vertical = radius * Math.sin(rig.elevation) + dy * Math.cos(rig.elevation);
  return rig.margin * Math.min(Math.max(1, width) / (2 * radius), Math.max(1, height) / (2 * vertical));
}
