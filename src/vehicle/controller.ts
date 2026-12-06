import RAPIER from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import { forkliftConfig, forkliftParts, forkliftWheels } from './config';
import type { ForkliftSpawn } from './config';
import { computeDriveCommand, forwardSpeed, yawFromQuaternion } from './drive';
import type { DriveInput } from './drive';

export class ForkliftController {
  private beforeX = 0;
  private beforeZ = 0;
  private beforeYaw = 0;
  private angle = 0;

  constructor(readonly body: RigidBody) {}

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

  beforeStep(input: DriveInput, dt: number): void {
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
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...spawn.position)
      .enabledTranslations(true, false, true)
      .enabledRotations(false, true, false)
      .setGravityScale(0)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  for (const part of forkliftParts) {
    const [x, y, z] = part.size;
    const collider = RAPIER.ColliderDesc.cuboid(x / 2, y / 2, z / 2)
      .setTranslation(...part.position)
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
        .setFriction(0.35)
        .setRestitution(0),
      body,
    );
  }
  return new ForkliftController(body);
}
