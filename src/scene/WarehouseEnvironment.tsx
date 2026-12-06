import { useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Matrix4, Vector3, Quaternion } from 'three';
import type { Group, InstancedMesh } from 'three';
import { warehouseLayout } from './layout';
import type { StaticBoxSpec, CargoPart } from './layout';
import {
  ART_PALETTE, WAREHOUSE_ART_VERSION, wallArchitecture, overheadArchitecture,
  staticSurface, cargoSurface,
} from './warehouseArt';
import type { ArtBox, ArtFinish } from './warehouseArt';
import type { WarehouseTextures } from './warehouseTextures';
import { staticCastsShadow, warehouseEmissive } from './warehouseLighting';

function StaticSurface({ box, textures }: { box: StaticBoxSpec; textures: WarehouseTextures }) {
  const surface = staticSurface(box);
  if (box.id === 'floor') {
    // BoxGeometry face 2 is +Y. Its UVs map +X right and +Z down,
    // matching the floor-plan artwork exactly. No overlay or changed floor.
    return (
      <mesh name={box.id} position={box.position} userData={{ physicalSurface: box.id }} receiveShadow>
        <boxGeometry args={box.size} />
        {[0, 1, 2, 3, 4, 5].map((face) => (
          <meshStandardMaterial key={face} attach={'material-' + face}
            color={face === 2 ? '#ffffff' : '#637b88'} map={face === 2 ? textures.floor : null}
            roughness={surface.roughness} metalness={surface.metalness} />
        ))}
      </mesh>
    );
  }
  return (
    <mesh name={box.id} position={box.position} userData={{ physicalSurface: box.id }} castShadow={staticCastsShadow(box.id)} receiveShadow>
      <boxGeometry args={box.size} />
      <meshStandardMaterial color={surface.color} map={textures[surface.texture]}
        roughness={surface.roughness} metalness={surface.metalness} />
    </mesh>
  );
}

export function CargoSurface({ part, textures }: { part: CargoPart; textures: WarehouseTextures }) {
  const surface = cargoSurface(part);
  return (
    <mesh name={part.id} position={part.position} userData={{ physicalCargoPart: part.id }} castShadow receiveShadow>
      <boxGeometry args={part.size} />
      <meshStandardMaterial color={surface.color} map={textures[surface.texture]}
        roughness={surface.roughness} metalness={surface.metalness} />
    </mesh>
  );
}

function batchByFinish(boxes: readonly ArtBox[]): [ArtFinish, ArtBox[]][] {
  const batches = new Map<ArtFinish, ArtBox[]>();
  for (const box of boxes) {
    const group = batches.get(box.finish) ?? [];
    group.push(box);
    batches.set(box.finish, group);
  }
  return [...batches];
}

function ArtBatch({ finish, boxes, textures }: { finish: ArtFinish; boxes: readonly ArtBox[]; textures: WarehouseTextures }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new Matrix4(), position = new Vector3(), scale = new Vector3(), rotation = new Quaternion();
    boxes.forEach((box, i) => {
      matrix.compose(position.set(...box.position), rotation, scale.set(...box.size));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);
  const metal = ['steel', 'trim', 'door', 'doorSlat', 'pipe', 'vent', 'roof'].includes(finish);
  return (
    <instancedMesh ref={ref} name={'art-' + finish} args={[undefined, undefined, boxes.length]}
      castShadow={false} receiveShadow userData={{ architectureInstances: boxes.length }}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={ART_PALETTE[finish]} map={finish === 'sign' ? textures.sign : null}
        roughness={metal ? 0.65 : finish === 'glass' ? 0.36 : 0.88} metalness={metal ? 0.24 : 0.02}
        {...warehouseEmissive(finish)} />
    </instancedMesh>
  );
}

export function WarehouseEnvironment({ textures, walls, overhead }: {
  textures: WarehouseTextures;
  walls: RefObject<Group | null>;
  overhead: RefObject<Group | null>;
}) {
  const physical = useRef<Group>(null);
  const wallBatches = useMemo(() => {
    const byWall = new Map<string, ArtBox[]>();
    for (const box of wallArchitecture) {
      if (!box.wallId) continue;
      const parts = byWall.get(box.wallId) ?? [];
      parts.push(box);
      byWall.set(box.wallId, parts);
    }
    return [...byWall].map(([id, parts]) => ({ id, batches: batchByFinish(parts) }));
  }, []);
  const roofBatches = useMemo(() => batchByFinish(overheadArchitecture), []);
  useFrame(({ gl }) => {
    const canvas = gl.domElement;
    const signal = (name: string, value: string | number) => {
      const serialized = String(value);
      if (canvas.dataset[name] !== serialized) canvas.dataset[name] = serialized;
    };
    signal('warehouseArt', WAREHOUSE_ART_VERSION);
    signal('artStaticBoxes', physical.current?.children.length ?? 0);
    signal('artTextureCount', Object.values(textures).filter(Boolean).length);
    let wallInstances = 0;
    walls.current?.traverse((object) => { wallInstances += Number(object.userData.architectureInstances ?? 0); });
    signal('artWallInstances', wallInstances);
    signal('artOverheadInstances', overhead.current?.children.reduce((count, object) =>
      count + Number(object.userData.architectureInstances ?? 0), 0) ?? 0);
    // Last completed render: informational telemetry, not a frame-time claim.
    signal('artDrawCalls', gl.info.render.calls);
    signal('artTriangles', gl.info.render.triangles);
    signal('artResidentTextures', gl.info.memory.textures);
  });
  return (
    <>
      <group ref={physical} name="warehouse-physical-surfaces">
        {warehouseLayout.staticBoxes.map((box) => <StaticSurface key={box.id} box={box} textures={textures} />)}
      </group>
      <group ref={walls} name="warehouse-interior-walls">
        {wallBatches.map(({ id, batches }) => (
          <group key={id} name={id} userData={{ warehouseWall: id }} visible={false}>
            {batches.map(([finish, boxes]) => <ArtBatch key={finish} finish={finish} boxes={boxes} textures={textures} />)}
          </group>
        ))}
      </group>
      <group ref={overhead} name="warehouse-interior-overhead" visible={false}>
        {roofBatches.map(([finish, boxes]) => <ArtBatch key={finish} finish={finish} boxes={boxes} textures={textures} />)}
      </group>
    </>
  );
}
