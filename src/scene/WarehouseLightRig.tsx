import { useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Light, PointLight } from 'three';
import type { DirectionalLight, Group } from 'three';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';
import { warehouseLightingConfig, warehouseShadowFrustum } from './warehouseLighting';
import type { LightingProfile } from './warehouseLighting';
import { enableVehicleShadows, countShadowMeshes } from './shadowMeshes';

function signal(canvas: HTMLCanvasElement, name: string, value: string | number | boolean) {
  const serialized = String(value);
  if (canvas.dataset[name] !== serialized) canvas.dataset[name] = serialized;
}

export function WarehouseLightRig({ profile, build, vehicle, carriage, cargoRoots }: {
  profile: LightingProfile;
  build: ForkliftBuildV1;
  vehicle: RefObject<Group | null>;
  carriage: RefObject<Group | null>;
  cargoRoots: RefObject<Map<string, Group>>;
}) {
  const config = useMemo(() => warehouseLightingConfig(profile), [profile]);
  const rig = useRef<Group>(null);
  const key = useRef<DirectionalLight>(null);
  const marked = useRef<{ build: ForkliftBuildV1; vehicle: Group; carriage: Group } | null>(null);
  const vehicleCount = useRef(0);
  const carriageCount = useRef(0);
  const untilReport = useRef(0);
  const shadows = config.mapSize > 0;

  useLayoutEffect(() => {
    const light = key.current;
    if (!light) return;
    const shadow = light.shadow;
    const frustum = warehouseShadowFrustum(config.daylight.position);
    Object.assign(shadow.camera, frustum);
    shadow.camera.updateProjectionMatrix();
    // Changing touch/desktop profile must not keep an old-size GPU map.
    if (shadow.map && (!shadows || shadow.map.width !== config.mapSize || shadow.map.height !== config.mapSize)) {
      shadow.map.dispose();
      shadow.map = null;
    }
    // Never allocate a zero-sized render target.
    if (shadows) shadow.mapSize.set(config.mapSize, config.mapSize);
    shadow.bias = config.daylight.bias;
    shadow.normalBias = config.daylight.normalBias;
    shadow.autoUpdate = shadows;
    shadow.needsUpdate = shadows;
    untilReport.current = 0;
  }, [config, shadows]);

  useLayoutEffect(() => {
    const shadow = key.current?.shadow;
    return () => {
      // Clear the owned shadow target explicitly on screen exit. The
      // renderer can allocate a new one if StrictMode replays setup.
      if (shadow) {
        shadow.map?.dispose();
        shadow.map = null;
      }
    };
  }, []);

  // A ref-only pass after physical transforms and before rendering. Mark
  // new asset groups on mount or build replacement, not on every frame.
  useFrame(({ gl, scene }, delta) => {
    const previous = marked.current;
    if (vehicle.current && carriage.current && (!previous || previous.build !== build ||
      previous.vehicle !== vehicle.current || previous.carriage !== carriage.current)) {
      vehicleCount.current = enableVehicleShadows(vehicle.current).casters;
      carriageCount.current = enableVehicleShadows(carriage.current).casters;
      marked.current = { build, vehicle: vehicle.current, carriage: carriage.current };
      untilReport.current = 0;
    }
    // Telemetry need not traverse the whole mounted scene every frame.
    untilReport.current -= Number.isFinite(delta) ? Math.max(0, delta) : 0;
    if (untilReport.current > 0) return;
    untilReport.current = 0.20;
    const canvas = gl.domElement;
    const light = key.current;
    const map = light?.shadow.map;
    let cargoCasters = 0;
    for (const root of cargoRoots.current.values()) cargoCasters += countShadowMeshes(root).casters;
    const physical = scene.getObjectByName('warehouse-physical-surfaces');
    const physicalCounts = physical ? countShadowMeshes(physical) : { casters: 0, receivers: 0 };
    const lights = rig.current?.children.filter((object): object is Light => object instanceof Light) ?? [];
    const shadowLights = lights.filter((object) => object.castShadow).length;
    const fixtureLights = lights.filter((object) => object instanceof PointLight).length;
    const wallRoot = scene.getObjectByName('warehouse-interior-walls');
    const overheadRoot = scene.getObjectByName('warehouse-interior-overhead');
    const architectureCasters = (wallRoot ? countShadowMeshes(wallRoot).casters : 0) +
      (overheadRoot ? countShadowMeshes(overheadRoot).casters : 0);
    signal(canvas, 'lightingVersion', 'g04');
    signal(canvas, 'lightingProfile', profile);
    signal(canvas, 'lightingShadowEnabled', gl.shadowMap.enabled && Boolean(light?.castShadow));
    signal(canvas, 'lightingShadowMapSize', map ? map.width + 'x' + map.height : shadows ? 'pending' : 'disabled');
    signal(canvas, 'lightingShadowAutoUpdate', Boolean(light?.shadow.autoUpdate && gl.shadowMap.autoUpdate));
    signal(canvas, 'lightingShadowLights', shadowLights);
    signal(canvas, 'lightingFixtureLights', fixtureLights);
    signal(canvas, 'lightingArchitectureCasters', architectureCasters);
    signal(canvas, 'lightingShadowMapId', map?.texture.uuid ?? (shadows ? 'pending' : 'none'));
    signal(canvas, 'lightingVehicleCasters', vehicleCount.current);
    signal(canvas, 'lightingCarriageCasters', carriageCount.current);
    signal(canvas, 'lightingCargoCasters', cargoCasters);
    signal(canvas, 'lightingStaticCasters', physicalCounts.casters);
    signal(canvas, 'lightingStaticReceivers', physicalCounts.receivers);
    const shadowReady = shadows
      ? Boolean(map && map.width === config.mapSize && map.height === config.mapSize &&
        gl.shadowMap.enabled && light?.castShadow && shadowLights === 1)
      : !map && !gl.shadowMap.enabled && !light?.castShadow && shadowLights === 0;
    signal(canvas, 'lightingReady', Boolean(shadowReady && vehicleCount.current && carriageCount.current &&
      cargoCasters && physicalCounts.receivers && fixtureLights === config.fixtures.length && architectureCasters === 0));
  }, -0.5);

  return (
    <group ref={rig} name="warehouse-lighting">
      <hemisphereLight name="warehouse-ambient" args={[config.hemisphere.sky, config.hemisphere.ground, config.hemisphere.intensity]} />
      <directionalLight ref={key} name="warehouse-daylight" position={config.daylight.position}
        color={config.daylight.color} intensity={config.daylight.intensity} castShadow={shadows} />
      {config.fixtures.map((light) => (
        <pointLight key={light.id} name={light.id + ':light'} position={light.position}
          color={light.color} intensity={light.intensity} distance={light.distance}
          decay={light.decay} castShadow={false} />
      ))}
    </group>
  );
}
