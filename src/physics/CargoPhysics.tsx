import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { RigidBody } from '@dimforge/rapier3d-compat';
import { warehouseLayout } from '../scene/layout';
import { forkliftConfig } from '../vehicle/config';
import { ForkliftModel } from '../vehicle/ForkliftModel';
import { driveInputFromKeys } from '../vehicle/drive';
import { useDrivingInput } from '../vehicle/useDrivingInput';
import { PhysicsRuntime } from './runtime';

function syncTransform(mesh: Mesh | Group, body: RigidBody) {
  const position = body.translation();
  const rotation = body.rotation();
  mesh.position.set(position.x, position.y, position.z);
  mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

export function CargoPhysics({ onReady }: { onReady: () => void }) {
  const runtime = useRef<PhysicsRuntime | null>(null);
  const meshes = useRef(new Map<string, Mesh>());
  const forkliftMesh = useRef<Group>(null);
  const wheelMeshes = useRef(new Map<string, Group>());
  const heldKeys = useDrivingInput();
  const reported = useRef(false);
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
    const input = driveInputFromKeys(heldKeys.current);
    active.setDriveInput(input);
    active.advanceFrame(delta);

    for (const cargo of warehouseLayout.cargo) {
      const mesh = meshes.current.get(cargo.id);
      if (mesh) syncTransform(mesh, active.cargoBody(cargo.id));
    }

    const canvas = gl.domElement;
    const vehicle = active.vehicle;
    if (vehicle && forkliftMesh.current) {
      const mesh = forkliftMesh.current;
      syncTransform(mesh, vehicle.body);
      for (const wheel of wheelMeshes.current.values()) wheel.rotation.z = vehicle.wheelAngle;
      // Nonvisual browser-test signals are read from the rendered state.
      canvas.dataset.forkliftX = mesh.position.x.toFixed(5);
      canvas.dataset.forkliftZ = mesh.position.z.toFixed(5);
      canvas.dataset.forkliftYaw = vehicle.yaw.toFixed(5);
      canvas.dataset.forkliftSpeed = vehicle.speed.toFixed(5);
      canvas.dataset.forkliftWheelAngle = vehicle.wheelAngle.toFixed(5);
      canvas.dataset.driveThrottle = String(input.throttle);
      canvas.dataset.driveSteer = String(input.steer);
      canvas.dataset.driveBrake = String(input.brake);
    }

    canvas.dataset.physicsReady = String(active.steps > 0);
    canvas.dataset.physicsSteps = String(active.steps);
    const blue = meshes.current.get('crate-blue');
    if (blue) canvas.dataset.cargoBlueY = blue.position.y.toFixed(5);

    if (hadStep && !reported.current && gl.info.render.calls > 0) {
      reported.current = true;
      onReady();
    }
  }, -1);

  if (error) throw error;

  return (
    <>
      {warehouseLayout.cargo.map((cargo) => (
        <mesh
          key={cargo.id}
          position={cargo.position}
          ref={(mesh) => {
            if (mesh) meshes.current.set(cargo.id, mesh);
            else meshes.current.delete(cargo.id);
          }}
        >
          <boxGeometry args={cargo.size} />
          <meshStandardMaterial color={cargo.color} roughness={0.85} />
        </mesh>
      ))}
      <group ref={forkliftMesh} position={forkliftConfig.spawn}>
        <ForkliftModel wheels={wheelMeshes.current} />
      </group>
    </>
  );
}
