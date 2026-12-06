import RAPIER from '@dimforge/rapier3d-compat';
import type { PrismaticImpulseJoint, RigidBody, World } from '@dimforge/rapier3d-compat';
import { forkliftConfig, chassisParts, liftParts, forkliftWheels } from './config';
import type { ForkliftSpawn } from './config';
import { computeDriveCommand, forwardSpeed, yawFromQuaternion } from './drive';
import type { Axis, DriveInput } from './drive';
import { advanceLiftTarget, relieveLoweringTarget } from './lift';
import { collisionGroups } from '../physics/collisionGroups';

export class ForkliftController {
  private beforeX = 0;
  private beforeZ = 0;
  private beforeYaw = 0;
  private angle = 0;
  private target = forkliftConfig.liftMin;
  private relieved = false;

  constructor(
    readonly body: RigidBody,
    readonly carriage: RigidBody,
    private readonly liftJoint: PrismaticImpulseJoint,
  ) {}

  get liftTarget(): number { return this.target; }
  get liftPressureRelieved(): boolean { return this.relieved; }

  get liftHeight(): number {
    return this.carriage.translation().y - this.body.translation().y;
  }

  get yaw(): number {
    return yawFromQuaternion(this.body.rotation());
  }

  get speed(): number {
    const v = this.body.linvel();
    return forwardSpeed(this.yaw, v.x, v.z);
  }

  get wheelAngle(): number {
    return this.angle;
  }

  beforeStep(input: DriveInput, dt: number, lift: Axis = 0): void {
    const requested = advanceLiftTarget(this.target, lift, dt, input.precision);
    this.target = relieveLoweringTarget(
      requested, this.liftHeight, this.carriage.linvel().y - this.body.linvel().y,
    );
    this.relieved = this.target > requested + 1e-6;
    this.liftJoint.configureMotorPosition(
      this.target, forkliftConfig.liftMotorStiffness, forkliftConfig.liftMotorDamping,
    );
    const p = this.body.translation();
    this.beforeX = p.x;
    this.beforeZ = p.z;
    this.beforeYaw = this.yaw;
    const velocity = this.body.linvel();
    const command = computeDriveCommand({
      yaw: this.beforeYaw,
      vx: velocity.x,
      vz: velocity.z,
      angularY: this.body.angvel().y,
    }, input, dt);
    this.body.setLinvel({ x: command.vx, y: 0, z: command.vz }, true);
    this.body.setAngvel({ x: 0, y: command.angularY, z: 0 }, true);
  }

  afterStep(): void {
    const p = this.body.translation();
    const distance = forwardSpeed(this.beforeYaw, p.x - this.beforeX, p.z - this.beforeZ);
    // Negative spin around local Z rolls the tire forward along +X.
    this.angle = (this.angle - distance / forkliftConfig.wheelRadius) % (2 * Math.PI);
  }
}

export function createForklift(world: World, spawn: ForkliftSpawn): ForkliftController {
  const yaw = spawn.yaw ?? 0;
  const rotation = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...spawn.position)
      .setRotation(rotation)
      .setAdditionalSolverIterations(8)
      .enabledTranslations(true, false, true)
      .enabledRotations(false, true, false)
      .setGravityScale(0)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  for (const part of chassisParts) {
    const [x, y, z] = part.size;
    const collider = RAPIER.ColliderDesc.cuboid(x / 2, y / 2, z / 2)
      .setTranslation(...part.position)
      .setCollisionGroups(collisionGroups.chassis)
      .setFriction(0.35)
      .setRestitution(0);
    if (part.mass > 0) collider.setMass(part.mass);
    else collider.setDensity(0);
    world.createCollider(collider, body);
  }

  for (const wheel of forkliftWheels) {
    world.createCollider(
      RAPIER.ColliderDesc.cylinder(forkliftConfig.wheelWidth / 2, forkliftConfig.wheelRadius)
        .setTranslation(...wheel.position)
        .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
        .setDensity(0)
        .setCollisionGroups(collisionGroups.chassis)
        .setFriction(0.35)
        .setRestitution(0),
      body,
    );
  }
  // Both bodies start with matching local frames. A prismatic joint constrains
  // carriage motion to the vehicle's vertical axis; no collider teleportation.
  const carriage = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...spawn.position)
      .setRotation(rotation)
      .setAdditionalSolverIterations(8)
      // Hydraulic counterbalance supports the empty carriage. Cargo retains
      // its full weight and transfers that load through the contact solver.
      .setGravityScale(0)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );
  for (const part of liftParts) {
    const [x, y, z] = part.size;
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(x / 2, y / 2, z / 2)
        .setTranslation(...part.position)
        .setMass(forkliftConfig.carriageMass / liftParts.length)
        .setCollisionGroups(collisionGroups.carriage)
        .setFriction(1.0)
        .setRestitution(0),
      carriage,
    );
  }
  const anchor = { x: 1.12, y: 0.13, z: 0 };
  const joint = world.createImpulseJoint(
    RAPIER.JointData.prismatic(anchor, anchor, { x: 0, y: 1, z: 0 }),
    body, carriage, true,
  ) as PrismaticImpulseJoint;
  joint.setContactsEnabled(false);
  joint.configureMotorModel(RAPIER.MotorModel.ForceBased);
  joint.setLimits(forkliftConfig.liftMin, forkliftConfig.liftMax);
  joint.configureMotorPosition(
    forkliftConfig.liftMin, forkliftConfig.liftMotorStiffness, forkliftConfig.liftMotorDamping,
  );
  return new ForkliftController(body, carriage, joint);
}
