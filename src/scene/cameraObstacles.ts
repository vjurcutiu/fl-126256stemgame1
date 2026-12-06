import type { Vec3 } from './config';

export const CAMERA_CLEARANCE = 0.18;
const EDGE_GAP = 0.015;
const EPS = 1e-9;

export interface CameraBox {
  id: string;
  min: Vec3;
  max: Vec3;
}
export interface CameraRoom {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}
export interface CameraQuaternion { x: number; y: number; z: number; w: number }

export function cameraBox(id: string, center: Vec3, size: Vec3): CameraBox {
  return {
    id,
    min: [center[0] - size[0] / 2, center[1] - size[1] / 2, center[2] - size[2] / 2],
    max: [center[0] + size[0] / 2, center[1] + size[1] / 2, center[2] + size[2] / 2],
  };
}

/** Conservative world AABB of a real compound cargo part. The body
 * quaternion and position are the post-step rendered transform, not
 * initial spawn data. The camera needs no additional rigid bodies. */
export function transformedCameraBox(id: string, local: Vec3, size: Vec3, position: Vec3, quaternion: CameraQuaternion): CameraBox {
  const { x, y, z, w } = quaternion;
  const r = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
  const center: Vec3 = [0, 0, 0], extent: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    center[i] = position[i];
    for (let j = 0; j < 3; j++) {
      center[i] += r[i][j] * local[j];
      extent[i] += Math.abs(r[i][j]) * size[j] / 2;
    }
  }
  return cameraBox(id, center, [2 * extent[0], 2 * extent[1], 2 * extent[2]]);
}

function contains(point: Vec3, box: CameraBox, margin: number): boolean {
  return point.every((v, i) => v >= box.min[i] - margin && v <= box.max[i] + margin);
}

/** First segment entry into an expanded obstacle. Slab intersection is
 * conservative (square corners), so the camera's near plane has room. */
export function segmentEntry(start: Vec3, end: Vec3, box: CameraBox, margin = CAMERA_CLEARANCE): number | null {
  let enter = 0, exit = 1;
  for (let i = 0; i < 3; i++) {
    const lo = box.min[i] - margin, hi = box.max[i] + margin;
    const d = end[i] - start[i];
    if (Math.abs(d) < EPS) {
      if (start[i] < lo || start[i] > hi) return null;
      continue;
    }
    const a = (lo - start[i]) / d, b = (hi - start[i]) / d;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (enter > exit) return null;
  }
  return enter;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function interpolatePoint(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function cameraEyeClear(eye: Vec3, room: CameraRoom, obstacles: readonly CameraBox[], margin = CAMERA_CLEARANCE): boolean {
  return eye.every(Number.isFinite) &&
    eye[0] >= room.minX + margin - EPS && eye[0] <= room.maxX - margin + EPS &&
    eye[2] >= room.minZ + margin - EPS && eye[2] <= room.maxZ - margin + EPS &&
    eye[1] >= room.floorY + margin - EPS &&
    obstacles.every((box) => !contains(eye, box, margin - EPS));
}

export interface CameraBoomResult {
  eye: Vec3;
  anchor: Vec3;
  fraction: number;
  obstruction: string | null;
  anchorRaised: boolean;
}

/**
 * Anchor over the cab/vehicle, not at the forward look-at point (which
 * can be inside the carried load). If cargo occupies the anchor, move
 * above its conservative bounds first. Constrain the boom within the
 * room even when the current perimeter walls are low. Only the camera
 * moves. The vehicle and its colliders are never touched.
 */
export function constrainCameraBoom(
  anchor: Vec3, desired: Vec3, room: CameraRoom, obstacles: readonly CameraBox[],
  margin = CAMERA_CLEARANCE,
): CameraBoomResult {
  const padding = margin + EDGE_GAP;
  const safe: Vec3 = [
    clamp(anchor[0], room.minX + padding, room.maxX - padding),
    Math.max(anchor[1], room.floorY + padding),
    clamp(anchor[2], room.minZ + padding, room.maxZ - padding),
  ];
  // Jump upward across any overlapping vertical intervals. Each
  // iteration clears at least one obstacle, and the set is finite.
  for (let i = 0; i <= obstacles.length; i++) {
    let nextY = safe[1];
    for (const box of obstacles) if (contains(safe, box, padding)) {
      nextY = Math.max(nextY, box.max[1] + padding + EDGE_GAP);
    }
    if (nextY === safe[1]) break;
    safe[1] = nextY;
  }
  const anchorRaised = safe[1] > anchor[1] + EPS;
  // Do not interpolate the boom down through the vehicle's own roof.
  const goal: Vec3 = [desired[0], Math.max(desired[1], safe[1]), desired[2]];
  let fraction = 1;
  let obstruction: string | null = null;

  function limit(t: number, id: string) {
    if (t < fraction) {
      fraction = Math.max(0, t);
      obstruction = id;
    }
  }

  for (const [axis, lo, hi] of [
    [0, room.minX + padding, room.maxX - padding],
    [2, room.minZ + padding, room.maxZ - padding],
  ] as const) {
    const d = goal[axis] - safe[axis];
    if (goal[axis] < lo) limit((lo - safe[axis]) / d, 'room-boundary');
    if (goal[axis] > hi) limit((hi - safe[axis]) / d, 'room-boundary');
  }
  for (const box of obstacles) {
    const entry = segmentEntry(safe, goal, box, padding);
    if (entry !== null) limit(entry, box.id);
  }
  const eye = interpolatePoint(safe, goal, fraction);
  return { eye, anchor: safe, fraction, obstruction, anchorRaised };
}

export interface ChaseCameraResult extends CameraBoomResult {
  desiredFraction: number;
  recovering: boolean;
  clear: boolean;
}

/**
 * First constrain the ideal boom, then smooth the actual eye toward it.
 * Recheck the interpolated boom against the CURRENT obstacles: a
 * moving crate or sudden heading change cannot make smoothing tunnel
 * into an object. Pull inward immediately, ease outward when clear.
 */
export function solveChaseCamera(
  anchor: Vec3, desired: Vec3, previousEye: Vec3 | null,
  alpha: number, room: CameraRoom, obstacles: readonly CameraBox[],
  margin = CAMERA_CLEARANCE,
): ChaseCameraResult {
  const ideal = constrainCameraBoom(anchor, desired, room, obstacles, margin);
  const retract = ideal.fraction < 1 || ideal.anchorRaised;
  const amount = previousEye && !retract && cameraEyeClear(previousEye, room, obstacles, margin)
    ? clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1) : 1;
  const next = previousEye ? interpolatePoint(previousEye, ideal.eye, amount) : ideal.eye;
  const actual = constrainCameraBoom(anchor, next, room, obstacles, margin);
  const recovering = Math.hypot(...actual.eye.map((v, i) => v - ideal.eye[i])) > 0.015;
  return {
    ...actual,
    obstruction: ideal.obstruction ?? actual.obstruction,
    desiredFraction: ideal.fraction,
    recovering,
    clear: cameraEyeClear(actual.eye, room, obstacles, margin),
  };
}
