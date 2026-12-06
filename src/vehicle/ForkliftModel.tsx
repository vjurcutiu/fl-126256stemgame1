import type { Group } from 'three';
import type { Vec3 } from '../scene/config';
import { bodyMount, rearMount, cabinMount, mastMount, forkMounts, wheelMounts } from './assets/mounts';
import { commonMast } from './assets/geometry';
import type { VisualMesh, WheelSide } from './assets/geometry';
import { DEFAULT_BUILD, resolveAsset } from './assets/catalog';
import type { ForkliftBuildV1, ForkliftSlot } from './assets/catalog';

function MeshParts({ meshes }: { meshes: readonly VisualMesh[] }) {
  return (
    <>
      {meshes.map((part) => (
        <mesh key={part.id} position={part.position} rotation={part.rotation}
          scale={part.shape === 'ellipsoid' ? part.size : undefined}>
          {part.shape === 'box'
            ? <boxGeometry args={part.size} />
            : part.shape === 'ellipsoid'
              ? <sphereGeometry args={[0.5, 24, 16]} />
              : <cylinderGeometry args={[part.radius, part.radius, part.height, part.segments]} />}
          <meshStandardMaterial
            color={part.color}
            roughness={part.roughness}
            metalness={part.metalness}
            emissive={part.emissive}
            emissiveIntensity={part.emissiveIntensity}
          />
        </mesh>
      ))}
    </>
  );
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
        <group key={wheel.id} position={wheel.position}>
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
