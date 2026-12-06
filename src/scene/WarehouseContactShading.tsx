import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { DataTexture, LinearFilter, MeshBasicMaterial, RGBAFormat } from 'three';
import type { Group, Mesh } from 'three';
import { warehouseLayout } from './layout';
import { cameraRoom } from './warehouseCameraObstacles';
import { advancedLightingConfig, CONTACT_TEXTURE_SIZE, contactPixels, groundContact,
  cargoContactBounds, vehicleContactBounds } from './advancedLighting';
import type { GroundContact } from './advancedLighting';
import type { LightingProfile } from './warehouseLighting';

const contactIds = ['vehicle-contact', ...warehouseLayout.cargo.map((cargo) => cargo.id)];

function setContact(mesh: Mesh | undefined, contact: GroundContact | null): boolean {
  if (!mesh || !(mesh.material instanceof MeshBasicMaterial)) return false;
  mesh.visible = Boolean(contact && contact.opacity > 0.001);
  if (!contact) return false;
  mesh.position.set(...contact.position);
  mesh.scale.set(contact.width, contact.depth, 1);
  mesh.material.opacity = contact.opacity;
  return mesh.visible;
}

export function WarehouseContactShading({ profile, vehicle, cargoRoots }: {
  profile: LightingProfile;
  vehicle: RefObject<Group | null>;
  cargoRoots: RefObject<Map<string, Group>>;
}) {
  const meshes = useRef(new Map<string, Mesh>());
  const opacity = advancedLightingConfig(profile).contactOpacity;
  const texture = useMemo(() => {
    const map = new DataTexture(contactPixels(), CONTACT_TEXTURE_SIZE, CONTACT_TEXTURE_SIZE, RGBAFormat);
    map.minFilter = map.magFilter = LinearFilter;
    map.generateMipmaps = false;
    map.needsUpdate = true;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(({ gl }) => {
    let count = 0;
    const root = vehicle.current;
    if (root) {
      const p = root.position;
      const bounds = vehicleContactBounds([p.x, p.y, p.z], root.quaternion);
      if (setContact(meshes.current.get('vehicle-contact'), groundContact(bounds, cameraRoom, opacity))) count++;
    } else setContact(meshes.current.get('vehicle-contact'), null);
    for (const cargo of warehouseLayout.cargo) {
      const group = cargoRoots.current.get(cargo.id);
      const mesh = meshes.current.get(cargo.id);
      if (!group) { setContact(mesh, null); continue; }
      const p = group.position;
      const bounds = cargoContactBounds(cargo, [p.x, p.y, p.z], group.quaternion);
      if (setContact(mesh, groundContact(bounds, cameraRoom, opacity))) count++;
    }
    const canvas = gl.domElement;
    const signal = (name: string, value: string) => {
      if (canvas.dataset[name] !== value) canvas.dataset[name] = value;
    };
    signal('lightingContactPlanes', String(meshes.current.size));
    signal('lightingContactVisible', String(count));
    signal('lightingContactTextureId', texture.uuid);
    const pallet = meshes.current.get('pallet-orange');
    if (pallet && pallet.material instanceof MeshBasicMaterial) {
      signal('lightingPalletContactOpacity', pallet.material.opacity.toFixed(5));
    }
  }, -0.7);

  return (
    <group name="warehouse-contact-shading">
      {contactIds.map((id) => (
        <mesh key={id} name={'contact-' + id} rotation={[-Math.PI / 2, 0, 0]}
          visible={false} castShadow={false} receiveShadow={false} renderOrder={1}
          ref={(mesh) => { if (mesh) meshes.current.set(id, mesh); else meshes.current.delete(id); }}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color="#24323d" map={texture} transparent opacity={0}
            depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
