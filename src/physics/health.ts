interface Vector {
  x: number;
  y: number;
  z: number;
}
interface BodyState {
  position: Vector;
  rotation: Vector & { w: number };
  velocity: Vector;
  angularVelocity: Vector;
}
export type RecoveryReason = 'non-finite' | 'invalid-rotation' | 'escaped' | 'runaway';

export function assessBodyState(state: BodyState): RecoveryReason | null {
  const { position: p, rotation: q, velocity: v, angularVelocity: w } = state;
  if (![p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, w.x, w.y, w.z].every(Number.isFinite)) {
    return 'non-finite';
  }
  const norm = Math.hypot(q.x, q.y, q.z, q.w);
  if (norm < 0.9 || norm > 1.1) return 'invalid-rotation';
  // Wide safety envelope, not a gameplay collision boundary. Cargo can tip
  // freely, and a crate falling off the platform can fall before recovery.
  if (Math.abs(p.x) > 18 || Math.abs(p.z) > 18 || p.y < -4 || p.y > 12) return 'escaped';
  if (Math.hypot(v.x, v.y, v.z) > 40 || Math.hypot(w.x, w.y, w.z) > 80) return 'runaway';
  return null;
}
