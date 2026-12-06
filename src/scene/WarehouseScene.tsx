import { useRef } from 'react';
import type { Group } from 'three';
import type { CameraMode } from './cameraViews';
import type { SceneResetSignal } from './resetSignal';
import type { CameraTurnSignal } from './cameraTurnSignal';
import type { TouchInput } from '../touch/TouchInput';
import { CameraController } from './CameraController';
import { sceneConfig } from './config';
import { WarehouseEnvironment } from './WarehouseEnvironment';
import { WarehouseLightRig } from './WarehouseLightRig';
import { WarehouseReflections } from './WarehouseReflections';
import { WarehouseHeadlights } from './WarehouseHeadlights';
import { WarehouseContactShading } from './WarehouseContactShading';
import type { LightingProfile } from './warehouseLighting';
import type { GraphicsQuality, GraphicsPreference } from './graphicsQuality';
import { WarehouseGraphicsTelemetry } from './WarehouseGraphicsTelemetry';
import { useWarehouseTextures } from './warehouseTextures';
import { CargoPhysics } from '../physics/CargoPhysics';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';

export function WarehouseScene({ onReady, build, reset, camera, touch, mode, lightingProfile, quality, graphics }: {
  onReady: () => void; build: ForkliftBuildV1; reset: SceneResetSignal;
  camera: CameraTurnSignal; touch: TouchInput; mode: CameraMode; lightingProfile: LightingProfile;
  quality: GraphicsQuality; graphics: GraphicsPreference;
}) {
  const { background } = sceneConfig;
  const textures = useWarehouseTextures();
  const walls = useRef<Group>(null);
  const overhead = useRef<Group>(null);
  const vehicle = useRef<Group>(null);
  const carriage = useRef<Group>(null);
  const cargoRoots = useRef(new Map<string, Group>());
  return (
    <>
      <color attach="background" args={[background]} />
      <WarehouseLightRig profile={lightingProfile} build={build} vehicle={vehicle} carriage={carriage} cargoRoots={cargoRoots} />
      <WarehouseReflections profile={lightingProfile} />
      <WarehouseHeadlights profile={lightingProfile} vehicle={vehicle} />
      <WarehouseContactShading profile={lightingProfile} vehicle={vehicle} cargoRoots={cargoRoots} />
      <WarehouseEnvironment textures={textures} walls={walls} overhead={overhead} />
      <CargoPhysics onReady={onReady} reset={reset} build={build} touch={touch} vehicleRoot={vehicle} carriageRoot={carriage} cargoRoots={cargoRoots} textures={textures} />
      <CameraController reset={reset} turns={camera} mode={mode} vehicle={vehicle} carriage={carriage} cargoRoots={cargoRoots} walls={walls} overhead={overhead} />
      <WarehouseGraphicsTelemetry quality={quality} preference={graphics} />
    </>
  );
}
