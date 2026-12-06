import { useEffect, useMemo } from 'react';
import type { Group } from 'three';
import type { Vec3 } from '../scene/config';
import { bodyMount, rearMount, cabinMount, mastMount, forkMounts, wheelMounts } from './assets/mounts';
import { commonMast } from './assets/geometry';
import type { VisualMesh, WheelSide } from './assets/geometry';
import { createMeshGeometry, meshScale } from './assets/meshGeometry';
import { DEFAULT_BUILD, resolveAsset } from './assets/catalog';
import type { ForkliftBuildV1, ForkliftSlot } from './assets/catalog';

function MeshPart({ part }: { part: VisualMesh }) {
  const geometry = useMemo(() => createMeshGeometry(part), [part]);
  // R3F leaves external primitives under the owner's disposal control.
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh position={part.position} rotation={part.rotation} scale={meshScale(part)}>
      <primitive object={geometry} attach="geometry" />
      <meshStandardMaterial color={part.color} roughness={part.roughness} metalness={part.metalness}
        emissive={part.emissive} emissiveIntensity={part.emissiveIntensity} />
    </mesh>
  );
}

function MeshParts({ meshes }: { meshes: readonly VisualMesh[] }) {
  return <>{meshes.map((part) => <MeshPart key={part.id} part={part} />)}</>;
}

function AssetGroup({ build, slot, position, side = 1 }: {
  build: ForkliftBuildV1; slot: ForkliftSlot; position?: Vec3; side?: WheelSide;
}) {
  const asset = resolveAsset(slot, build.slots[slot]);
  return (
    <group name={'visual-' + asset.id} position={position} userData={{ forkliftSlot: slot, assetId: asset.id }}>
      <MeshParts key={asset.id} meshes={asset.geometry(side)} />
    </group>
  );
}

export function ForkliftModel({ wheels, build = DEFAULT_BUILD }: { wheels: Map<string, Group>; build?: ForkliftBuildV1 }) {
  return (
    <>
      <AssetGroup build={build} slot="body" position={bodyMount.position} />
      <AssetGroup build={build} slot="rear" position={rearMount.position} />
      <AssetGroup build={build} slot="cabin" position={cabinMount.position} />
      <group name="common-mast" position={mastMount.position}>
        <MeshParts meshes={commonMast(1)} />
      </group>
      {wheelMounts.map((wheel) => (
        <group key={wheel.id} position={wheel.position} name={'wheel-steer-' + wheel.id}
          userData={{ rearSteering: wheel.position[0] < 0 }}>
          <group ref={(group) => {
            if (group) wheels.set(wheel.id, group);
            else wheels.delete(wheel.id);
          }}>
            <AssetGroup build={build} slot="wheels" side={wheel.side} />
          </group>
        </group>
      ))}
    </>
  );
}

/** Separate visual root follows the real dynamic carriage, unchanged. */
export function ForkCarriageModel({ build = DEFAULT_BUILD }: { build?: ForkliftBuildV1 }) {
  return (
    <>
      {forkMounts.map((part) => (
        <AssetGroup key={part.id} build={build} slot="forks" position={part.position} side={part.position[2] < 0 ? -1 : 1} />
      ))}
    </>
  );
}
