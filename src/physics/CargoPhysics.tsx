import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { RigidBody } from '@dimforge/rapier3d-compat';
import { cargoParts, warehouseLayout } from '../scene/layout';
import { forkliftConfig } from '../vehicle/config';
import { ForkliftModel, ForkCarriageModel } from '../vehicle/ForkliftModel';
import { liftInputFromKeys } from '../vehicle/lift';
import { useDrivingInput } from '../vehicle/useDrivingInput';
import { visualSteerAngle } from '../vehicle/visualSteering';
import { PhysicsRuntime } from './runtime';
import type { SceneResetSignal } from '../scene/resetSignal';
import type { TouchInput } from '../touch/TouchInput';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';
import { mountedBuildSignature } from '../vehicle/assets/mountedBuild';
import { CargoSurface } from '../scene/WarehouseEnvironment';
import type { WarehouseTextures } from '../scene/warehouseTextures';

function syncTransform(mesh: Mesh | Group, body: RigidBody) {
  const position = body.translation();
  const rotation = body.rotation();
  mesh.position.set(position.x, position.y, position.z);
  mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

export function CargoPhysics({ onReady, reset, build, touch, vehicleRoot, carriageRoot, cargoRoots, textures }: {
  onReady: () => void; reset: SceneResetSignal; build: ForkliftBuildV1; touch: TouchInput;
  vehicleRoot: RefObject<Group | null>;
  carriageRoot: RefObject<Group | null>;
  cargoRoots: RefObject<Map<string, Group>>;
  textures: WarehouseTextures;
}) {
  const observedReset = useRef(reset.generation);
  const runtime = useRef<PhysicsRuntime | null>(null);
  const wheelMeshes = useRef(new Map<string, Group>());
  const steerAngle = useRef(0);
  const heldKeys = useDrivingInput();
  const reported = useRef(false);
  const reportedBuild = useRef<ForkliftBuildV1 | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    let owned: PhysicsRuntime | null = null;
    reported.current = false;

    void PhysicsRuntime.create().then((created) => {
      if (cancelled) {
        created.dispose();
        return;
      }
      owned = created;
      runtime.current = created;
    }).catch((failure: unknown) => {
      if (!cancelled) {
        setError(failure instanceof Error ? failure : new Error(String(failure)));
      }
    });

    return () => {
      cancelled = true;
      if (runtime.current === owned) runtime.current = null;
      owned?.dispose();
    };
  }, []);

  useFrame(({ gl }, delta) => {
    const active = runtime.current;
    if (!active) return;

    const hadStep = active.steps > 0;

    function applyReset() {
      if (!active) return;
      heldKeys.current.clear();
      touch.clear();
      active.reset();
      steerAngle.current = 0;
      observedReset.current = reset.generation;
    }

    // Consume a manual reset before advancing. Never render an invalid pose.
    if (observedReset.current !== reset.generation) applyReset();
    else {
      const before = active.recoveryReason();
      if (before) {
        reset.request(before);
        applyReset();
      } else {
        const combined = touch.combined(heldKeys.current);
        active.setDriveInput(touch.drive(heldKeys.current));
        active.setLiftInput(liftInputFromKeys(combined));
        active.advanceFrame(delta);
        const after = active.recoveryReason();
        if (after) {
          reset.request(after);
          applyReset();
        }
      }
    }
    const combined = touch.combined(heldKeys.current);
    const input = touch.drive(heldKeys.current);
    const liftInput = liftInputFromKeys(combined);

    for (const cargo of warehouseLayout.cargo) {
      const mesh = cargoRoots.current.get(cargo.id);
      if (mesh) syncTransform(mesh, active.cargoBody(cargo.id));
    }

    const canvas = gl.domElement;
    const artCargoParts = String([...cargoRoots.current.values()].reduce((count, root) => count + root.children.length, 0));
    if (canvas.dataset.artCargoParts !== artCargoParts) canvas.dataset.artCargoParts = artCargoParts;
    canvas.dataset.resetEpoch = String(observedReset.current);
    canvas.dataset.resetReason = reset.reason;
    const vehicle = active.vehicle;
    if (vehicle && vehicleRoot.current) {
      const mesh = vehicleRoot.current;
      syncTransform(mesh, vehicle.body);
      if (carriageRoot.current) {
        syncTransform(carriageRoot.current, vehicle.carriage);
        canvas.dataset.forkHeight = (carriageRoot.current.position.y - mesh.position.y).toFixed(5);
        if (reportedBuild.current !== build) {
          const signature = mountedBuildSignature(mesh, carriageRoot.current);
          if (signature !== null) {
            canvas.dataset.visualBuild = signature;
            reportedBuild.current = build;
          }
        }
      }
      canvas.dataset.liftTarget = vehicle.liftTarget.toFixed(5);
      canvas.dataset.liftPressureRelieved = String(vehicle.liftPressureRelieved);
      canvas.dataset.liftInput = String(liftInput);
      steerAngle.current = visualSteerAngle(steerAngle.current, input.steer, delta);
      let wheelAngleError = 0;
      let rearSteer = 0, frontSteer = 0, rearCount = 0;
      for (const wheel of wheelMeshes.current.values()) {
        wheel.rotation.z = vehicle.wheelAngle;
        const pivot = wheel.parent;
        if (pivot?.userData.rearSteering) {
          pivot.rotation.y = steerAngle.current;
          rearSteer = pivot.rotation.y;
          rearCount++;
        } else if (pivot) {
          pivot.rotation.y = 0;
          frontSteer = pivot.rotation.y;
        }
        wheelAngleError = Math.max(wheelAngleError, Math.abs(wheel.rotation.z - vehicle.wheelAngle));
      }
      canvas.dataset.visualRearSteer = rearSteer.toFixed(5);
      canvas.dataset.visualFrontSteer = frontSteer.toFixed(5);
      canvas.dataset.visualSteerWheelCount = String(rearCount);
      canvas.dataset.visualWheelCount = String(wheelMeshes.current.size);
      canvas.dataset.visualWheelAngleError = wheelAngleError.toFixed(7);
      // Nonvisual browser-test signals are read from the rendered state.
      canvas.dataset.forkliftX = mesh.position.x.toFixed(5);
      canvas.dataset.forkliftZ = mesh.position.z.toFixed(5);
      canvas.dataset.forkliftYaw = vehicle.yaw.toFixed(5);
      canvas.dataset.forkliftSpeed = vehicle.speed.toFixed(5);
      canvas.dataset.forkliftWheelAngle = vehicle.wheelAngle.toFixed(5);
      canvas.dataset.driveThrottle = String(input.throttle);
      canvas.dataset.driveSteer = String(input.steer);
      canvas.dataset.driveBrake = String(input.brake);
      canvas.dataset.drivePrecision = String(Boolean(input.precision));
    }

    canvas.dataset.physicsReady = String(active.steps > 0);
    canvas.dataset.physicsSteps = String(active.steps);
    const pallet = cargoRoots.current.get('pallet-orange');
    if (pallet) {
      canvas.dataset.palletX = pallet.position.x.toFixed(5);
      canvas.dataset.palletY = pallet.position.y.toFixed(5);
      canvas.dataset.palletZ = pallet.position.z.toFixed(5);
    }
    const basePallet = cargoRoots.current.get('pallet-teal');
    if (basePallet) {
      canvas.dataset.basePalletX = basePallet.position.x.toFixed(5);
      canvas.dataset.basePalletY = basePallet.position.y.toFixed(5);
      canvas.dataset.basePalletZ = basePallet.position.z.toFixed(5);
    }
    const blue = cargoRoots.current.get('crate-blue');
    if (blue) canvas.dataset.cargoBlueY = blue.position.y.toFixed(5);

    if (hadStep && active.steps > 0 && !reported.current && gl.info.render.calls > 0) {
      reported.current = true;
      onReady();
    }
  }, -1);

  if (error) throw error;

  return (
    <>
      {warehouseLayout.cargo.map((cargo) => (
        <group
          key={cargo.id}
          position={cargo.position}
          ref={(group) => {
            if (group) cargoRoots.current.set(cargo.id, group);
            else cargoRoots.current.delete(cargo.id);
          }}
        >
          {cargoParts(cargo).map((part) => <CargoSurface key={part.id} part={part} textures={textures} />)}
        </group>
      ))}
      <group ref={vehicleRoot} position={forkliftConfig.spawn}>
        <ForkliftModel wheels={wheelMeshes.current} build={build} />
      </group>
      <group ref={carriageRoot} position={forkliftConfig.spawn}>
        <ForkCarriageModel build={build} />
      </group>
    </>
  );
}
