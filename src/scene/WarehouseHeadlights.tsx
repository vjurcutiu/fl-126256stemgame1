import { useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D, SpotLight, Vector3 } from 'three';
import type { Group } from 'three';
import { headlampSpecs } from './advancedLighting';
import type { LightingProfile } from './warehouseLighting';

export function WarehouseHeadlights({ profile, vehicle }: {
  profile: LightingProfile;
  vehicle: RefObject<Group | null>;
}) {
  const rig = useRef<Group>(null);
  const specs = useMemo(() => headlampSpecs(profile), [profile]);
  // Local positions are identical between device profiles.
  const targets = useMemo(() => headlampSpecs('desktop').map((spec) => {
    const target = new Object3D();
    target.name = 'headlamp-target-' + spec.id;
    target.position.set(...spec.target);
    return target;
  }), []);
  const world = useMemo(() => ({
    light: new Vector3(), target: new Vector3(), local: new Vector3(), forward: new Vector3(),
  }), []);

  // Physics runs at priority -1. Update both light and target matrices
  // from that same real vehicle pose before shadow/lighting rendering.
  useFrame(({ gl }) => {
    const source = vehicle.current, group = rig.current;
    if (!source || !group) return;
    group.position.copy(source.position);
    group.quaternion.copy(source.quaternion);
    group.updateMatrixWorld(true);
    source.updateWorldMatrix(true, false);
    world.forward.set(1, 0, 0).applyQuaternion(source.quaternion);
    let count = 0, shadowCount = 0, minForwardDot = 1, positionError = 0;
    for (const spec of specs) {
      const light = group.getObjectByName('headlamp-' + spec.id);
      if (!(light instanceof SpotLight)) continue;
      count++;
      if (light.castShadow) shadowCount++;
      light.getWorldPosition(world.light);
      light.target.getWorldPosition(world.target);
      world.local.set(...spec.position).applyMatrix4(source.matrixWorld);
      positionError = Math.max(positionError, world.light.distanceTo(world.local));
      const direction = world.target.sub(world.light).normalize();
      minForwardDot = Math.min(minForwardDot, direction.dot(world.forward));
      if (spec.id === 'left') {
        gl.domElement.dataset.headlightX = world.light.x.toFixed(5);
        gl.domElement.dataset.headlightY = world.light.y.toFixed(5);
        gl.domElement.dataset.headlightZ = world.light.z.toFixed(5);
      }
    }
    const canvas = gl.domElement;
    if (!count) {
      delete canvas.dataset.headlightX;
      delete canvas.dataset.headlightY;
      delete canvas.dataset.headlightZ;
    }
    canvas.dataset.lightingHeadlights = String(count);
    canvas.dataset.lightingHeadlightShadows = String(shadowCount);
    canvas.dataset.lightingHeadlightPositionError = positionError.toFixed(7);
    canvas.dataset.lightingHeadlightForwardDot = minForwardDot.toFixed(5);
  }, -0.8);

  return (
    <group ref={rig} name="warehouse-headlights">
      {specs.map((spec, i) => (
        <group key={spec.id}>
          <primitive object={targets[i]} />
          <spotLight name={'headlamp-' + spec.id} position={spec.position} target={targets[i]}
            color={spec.color} intensity={spec.intensity} distance={spec.distance}
            angle={spec.angle} penumbra={spec.penumbra} decay={spec.decay} castShadow={false} />
        </group>
      ))}
    </group>
  );
}
