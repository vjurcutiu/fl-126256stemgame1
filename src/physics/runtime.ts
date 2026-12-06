import RAPIER from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import { cargoParts, warehouseLayout } from '../scene/layout';
import type { CargoSpec, StaticBoxSpec, WarehouseLayout } from '../scene/layout';
import { FIXED_STEP_SECONDS, FixedStepClock } from './fixedStep';
import { createForklift, ForkliftController } from '../vehicle/controller';
import { neutralDrive } from '../vehicle/drive';
import type { Axis, DriveInput } from '../vehicle/drive';
import { assessBodyState } from './health';
import type { RecoveryReason } from './health';
import { collisionGroups } from './collisionGroups';
import { cargoContainmentBoxes, cargoOutsideFloor } from './cargoContainment';

export const SOLVER_ITERATIONS = 8;
export const GRAVITY = { x: 0, y: -9.81, z: 0 } as const;

let initialization: Promise<void> | undefined;

export function initializePhysics(): Promise<void> {
  initialization ??= RAPIER.init().catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

interface SimulationState {
  world: World;
  cargoBodies: Map<string, RigidBody>;
  vehicle: ForkliftController | null;
}

function createFixedBox(world: World, box: StaticBoxSpec, group = box.id === 'floor' ? collisionGroups.floor : collisionGroups.obstacle): void {
  const [width, height, depth] = box.size;
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
      .setTranslation(...box.position)
      .setCollisionGroups(group)
      .setFriction(box.friction)
      .setRestitution(box.restitution),
  );
}

function createCargo(world: World, cargo: CargoSpec): RigidBody {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...cargo.position)
      .setLinearDamping(0.18)
      .setAngularDamping(0.35)
      .setAdditionalSolverIterations(2)
      .setCcdEnabled(true),
  );
  const parts = cargoParts(cargo);
  const volume = (size: readonly number[]) => size[0] * size[1] * size[2];
  const totalVolume = parts.reduce((sum, part) => sum + volume(part.size), 0);
  if (!Number.isFinite(totalVolume) || totalVolume <= 0) throw new Error('Invalid cargo geometry: ' + cargo.id);
  for (const part of parts) {
    const [width, height, depth] = part.size;
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
        .setTranslation(...part.position)
        .setMass(cargo.mass * volume(part.size) / totalVolume)
        .setCollisionGroups(collisionGroups.cargo)
        .setFriction(cargo.friction)
        .setRestitution(cargo.restitution),
      body,
    );
  }
  return body;
}

function buildWorld(layout: WarehouseLayout): SimulationState {
  const world = new RAPIER.World({ ...GRAVITY });
  try {
    world.timestep = FIXED_STEP_SECONDS;
    world.numSolverIterations = SOLVER_ITERATIONS;
    const cargoBodies = new Map<string, RigidBody>();
    for (const box of layout.staticBoxes) createFixedBox(world, box);
    for (const box of cargoContainmentBoxes(layout)) createFixedBox(world, box, collisionGroups.containment);
    for (const cargo of layout.cargo) {
      if (cargoBodies.has(cargo.id)) throw new Error('Duplicate cargo ID: ' + cargo.id);
      cargoBodies.set(cargo.id, createCargo(world, cargo));
    }
    const vehicle = layout.forklift ? createForklift(world, layout.forklift) : null;
    return { world, cargoBodies, vehicle };
  } catch (error) {
    world.free();
    throw error;
  }
}

/** Plain TypeScript physics world, shared between gameplay and headless tests.
 * Do not retain native body/world references across reset or disposal.
 */
export class PhysicsRuntime {
  private state: SimulationState | null;
  private readonly clock = new FixedStepClock();
  private stepCount = 0;
  private drive: DriveInput = neutralDrive();
  private lift: Axis = 0;

  private constructor(private readonly layout: WarehouseLayout) {
    this.state = buildWorld(layout);
  }

  static async create(layout: WarehouseLayout = warehouseLayout): Promise<PhysicsRuntime> {
    await initializePhysics();
    return new PhysicsRuntime(layout);
  }

  private active(): SimulationState {
    if (!this.state) throw new Error('Physics runtime is disposed');
    return this.state;
  }

  get world(): World {
    return this.active().world;
  }

  get steps(): number {
    return this.stepCount;
  }

  get vehicle(): ForkliftController | null {
    return this.active().vehicle;
  }

  setDriveInput(input: DriveInput): void {
    this.active();
    this.drive = { ...input };
  }

  setLiftInput(input: Axis): void {
    this.active();
    this.lift = input;
  }

  cargoBody(id: string): RigidBody {
    const body = this.active().cargoBodies.get(id);
    if (!body) throw new Error('Unknown cargo ID: ' + id);
    return body;
  }

  counts(): { bodies: number; colliders: number } {
    let bodies = 0;
    let colliders = 0;
    this.world.forEachRigidBody(() => { bodies++; });
    this.world.forEachCollider(() => { colliders++; });
    return { bodies, colliders };
  }

  /** Report pathological states only; normal tilting and collapse are allowed. */
  recoveryReason(): RecoveryReason | null {
    let reason: RecoveryReason | null = null;
    this.world.forEachRigidBody((body) => {
      if (reason !== null) return;
      reason = assessBodyState({
        position: body.translation(),
        rotation: body.rotation(),
        velocity: body.linvel(),
        angularVelocity: body.angvel(),
      });
    });
    if (reason === null) {
      for (const body of this.active().cargoBodies.values()) {
        if (cargoOutsideFloor(this.layout, body.translation())) return 'escaped';
      }
    }
    return reason;
  }

  /** Explicit fixed step shared by gameplay and headless tests. */
  step(count = 1): void {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new RangeError('Physics step count must be a nonnegative safe integer');
    }
    const { world, vehicle } = this.active();
    for (let i = 0; i < count; i++) {
      vehicle?.beforeStep(this.drive, FIXED_STEP_SECONDS, this.lift);
      world.step();
      vehicle?.afterStep();
      this.stepCount++;
    }
  }

  advanceFrame(deltaSeconds: number): number {
    this.active();
    return this.clock.advance(deltaSeconds, () => this.step());
  }

  reset(): void {
    const previous = this.active();
    // Construct a complete replacement before releasing the old WASM world.
    const replacement = buildWorld(this.layout);
    this.state = replacement;
    previous.world.free();
    this.clock.reset();
    this.stepCount = 0;
    this.drive = neutralDrive();
    this.lift = 0;
  }

  dispose(): void {
    const previous = this.state;
    this.state = null;
    this.clock.reset();
    if (previous) previous.world.free();
  }
}
