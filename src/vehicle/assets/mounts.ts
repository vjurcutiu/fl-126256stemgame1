import { chassisParts, liftParts, forkliftWheels, forkliftConfig } from '../config';
import type { ForkliftPart } from '../config';
import type { Vec3 } from '../../scene/config';

function requiredPart(id: string): ForkliftPart {
  const part = chassisParts.find((item) => item.id === id);
  if (!part) throw new Error('Missing physical mount: ' + id);
  return part;
}

export interface BoxMount {
  id: string;
  position: Vec3;
  size: Vec3;
  color: string;
}

// Visual coordinates are derived from the accepted collision configuration.
// Body and rear partition the existing chassis volume at a shared seam.
export const chassisMount = requiredPart('chassis');
export const cabinMount = requiredPart('cab');
export const mastMount = requiredPart('mast');
export const REAR_SEAM_X = -0.40;

function section(id: string, minX: number, maxX: number): BoxMount {
  return {
    id,
    position: [(minX + maxX) / 2, chassisMount.position[1], chassisMount.position[2]],
    size: [maxX - minX, chassisMount.size[1], chassisMount.size[2]],
    color: chassisMount.color,
  };
}

const chassisMinX = chassisMount.position[0] - chassisMount.size[0] / 2;
const chassisMaxX = chassisMount.position[0] + chassisMount.size[0] / 2;
if (REAR_SEAM_X <= chassisMinX || REAR_SEAM_X >= chassisMaxX) {
  throw new Error('Rear seam must partition the existing chassis');
}

export const bodyMount = section('body', REAR_SEAM_X, chassisMaxX);
export const rearMount = section('rear', chassisMinX, REAR_SEAM_X);
export const forkMounts = liftParts;
export const wheelMounts = forkliftWheels;
export const wheelEnvelope = {
  radius: forkliftConfig.wheelRadius,
  width: forkliftConfig.wheelWidth,
  // The original hub and wheel marking already protrude this far.
  hubExtension: 0.0375,
} as const;
