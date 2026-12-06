import type { Vec3 } from '../scene/config';

export interface ForkliftSpawn {
  position: Vec3;
  yaw?: number;
}

export interface ForkliftPart {
  id: string;
  position: Vec3;
  size: Vec3;
  color: string;
  mass: number;
  movesWithLift?: boolean;
}

export interface ForkliftWheel {
  id: string;
  position: Vec3;
  side: -1 | 1;
}

// Local +X is forward, +Y is up, and +Z is the right side.
export const forkliftConfig = {
  spawn: [-1.4, 0, 0.8] as Vec3,
  wheelRadius: 0.25,
  wheelWidth: 0.20,
  maxForwardSpeed: 3.2,
  maxReverseSpeed: 1.8,
  precisionSpeed: 0.6,
  acceleration: 3.5,
  coastDeceleration: 4.5,
  brakeDeceleration: 8,
  lateralGrip: 12,
  maxSteerRate: 1.65,
  fullSteeringSpeed: 1.0,
  steeringAcceleration: 8,
  liftMin: 0,
  liftMax: 1.25,
  liftSpeed: 0.65,
  precisionLiftSpeed: 0.20,
  // Force-based hydraulic servo; the bare carriage is counterbalanced.
  // 24 kg of cargo creates about 235 N, or 0.015 m nominal static sag.
  liftMotorStiffness: 16000,
  liftMotorDamping: 1100,
  // Downward pressure relief for contact with a placed load's support.
  // This is a nominal PD force budget, not a hard solver impulse limit.
  liftLoweringForceBudget: 60,
  liftMaxLoweringLead: 0.065,
  carriageMass: 20,
};

// Single source for the blockout meshes and compound collision shapes.
// Mass is concentrated in the symmetric chassis to keep the centre of mass
// horizontally centred. The lift tines form a separate dynamic carriage.
export const forkliftParts: readonly ForkliftPart[] = [
  { id: 'chassis', position: [0, 0.48, 0], size: [1.45, 0.65, 0.9], color: '#e7ae31', mass: 180 },
  { id: 'cab', position: [-0.22, 1.06, 0], size: [0.75, 0.55, 0.74], color: '#3f5263', mass: 0 },
  { id: 'mast', position: [0.68, 0.95, 0], size: [0.12, 1.65, 0.76], color: '#354553', mass: 0 },
  { id: 'fork-left', position: [1.12, 0.13, -0.25], size: [0.88, 0.10, 0.14], color: '#788793', mass: 10, movesWithLift: true },
  { id: 'fork-right', position: [1.12, 0.13, 0.25], size: [0.88, 0.10, 0.14], color: '#788793', mass: 10, movesWithLift: true },
];

export const forkliftWheels: readonly ForkliftWheel[] =
  [-0.50, 0.45].flatMap((x) =>
    ([-1, 1] as const).map((side) => ({
      id: x + ':' + side,
      position: [x, forkliftConfig.wheelRadius, side * 0.48] as Vec3,
      side,
    })),
  );

export const chassisParts = forkliftParts.filter((part) => !part.movesWithLift);
export const liftParts = forkliftParts.filter((part) => part.movesWithLift);
