import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { warehouseLayout } from '../scene/layout';
import { PhysicsRuntime } from './runtime';

export function CargoPhysics({ onReady }: { onReady: () => void }) {
  const runtime = useRef<PhysicsRuntime | null>(null);
  const meshes = useRef(new Map<string, Mesh>());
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
    active.advanceFrame(delta);
    for (const cargo of warehouseLayout.cargo) {
      const mesh = meshes.current.get(cargo.id);
      if (!mesh) continue;
      const body = active.cargoBody(cargo.id);
      const position = body.translation();
      const rotation = body.rotation();
      mesh.position.set(position.x, position.y, position.z);
      mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    }

    // Browser assertions observe actual physics-driven mesh transforms.
    // These nonvisual data attributes are not a developer playground or debug UI.
    const canvas = gl.domElement;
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
    </>
  );
}
