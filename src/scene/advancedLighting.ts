import { sceneConfig } from './config';
import type { Vec3 } from './config';
import { cargoParts, warehouseLayout } from './layout';
import type { CargoSpec } from './layout';
import { cameraBox, transformedCameraBox } from './cameraObstacles';
import type { CameraBox, CameraQuaternion, CameraRoom } from './cameraObstacles';
import { chassisMount, mastMount, wheelEnvelope, wheelMounts } from '../vehicle/assets/mounts';
import { overheadArchitecture } from './warehouseArt';
import type { LightingProfile } from './warehouseLighting';
import { budgetForProfile } from './graphicsQuality';

export const ADVANCED_LIGHTING_VERSION = 'g05';
export const ENVIRONMENT_WIDTH = 256;
export const ENVIRONMENT_HEIGHT = 128;
export const FLOOR_BAKE_SIZE = 128;
export const CONTACT_TEXTURE_SIZE = 64;
export const CONTACT_HEIGHT = 0.008;

export function advancedLightingConfig(profile: LightingProfile) {
  const budget = budgetForProfile(profile);
  return {
    exposure: 0.94,
    reflectionIntensity: budget.reflectionIntensity,
    headlightIntensity: budget.headlightIntensity,
    contactOpacity: budget.contactOpacity,
  };
}

export interface HeadlampSpec {
  id: string;
  position: Vec3;
  target: Vec3;
  color: string;
  intensity: number;
  distance: number;
  angle: number;
  penumbra: number;
  decay: number;
}

export function headlampSpecs(profile: LightingProfile): HeadlampSpec[] {
  if (!budgetForProfile(profile).headlights) return [];
  const x = Math.max(chassisMount.position[0] + chassisMount.size[0] / 2,
    mastMount.position[0] + mastMount.size[0] / 2) + 0.02;
  const y = chassisMount.position[1] + chassisMount.size[1] / 2 - 0.12;
  const z = chassisMount.size[2] / 2 - 0.11;
  return [-1, 1].map((side): HeadlampSpec => ({
    id: side < 0 ? 'left' : 'right',
    position: [x, y, z * side],
    target: [x + 4.0, sceneConfig.floor.top + 0.12, z * side * 0.65],
    color: '#fff3dc',
    intensity: advancedLightingConfig(profile).headlightIntensity,
    distance: 6.5,
    angle: 0.38,
    penumbra: 0.65,
    decay: 2,
  }));
}

const saturate = (value: number) => Math.max(0, Math.min(1, value));

interface BakedOccluder {
  box: CameraBox;
  spread: number;
  weight: number;
}

const bakedOccluders: readonly BakedOccluder[] = warehouseLayout.staticBoxes
  .filter((box) => box.id !== 'floor')
  .map((box) => ({
    box: cameraBox(box.id, box.position, box.size),
    spread: box.id.startsWith('wall-') ? 0.43 : box.id.startsWith('shelf-post-') ? 0.22 : 0.38,
    weight: box.id.startsWith('shelf-deck-') ? 0.12 : box.id.startsWith('wall-') ? 0.20 : 0.26,
  }));
const skylights = overheadArchitecture.filter((box) => box.finish === 'skylight');

/** Art-directed static diffuse/contact approximation, precomputed once
 * into the existing floor atlas. It intentionally excludes moving cargo. */
export function bakedFloorLight(x: number, z: number): number {
  let occlusion = 0;
  for (const { box, spread, weight } of bakedOccluders) {
    const dx = Math.max(box.min[0] - x, 0, x - box.max[0]);
    const dz = Math.max(box.min[2] - z, 0, z - box.max[2]);
    occlusion = Math.max(occlusion, weight * Math.exp(-(dx * dx + dz * dz) / (spread * spread)));
  }
  let sky = 0;
  for (const strip of skylights) {
    const d = (z - strip.position[2]) / (strip.size[2] * 0.85);
    sky = Math.max(sky, Math.exp(-d * d));
  }
  return Math.max(0.65, Math.min(1, (1 - occlusion) * (0.90 + 0.10 * sky)));
}

export function bakedFloorPixels(): Uint8ClampedArray {
  const size = FLOOR_BAKE_SIZE;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const x = ((col + 0.5) / size - 0.5) * sceneConfig.floor.width;
    const z = ((row + 0.5) / size - 0.5) * sceneConfig.floor.depth;
    const value = Math.round(255 * bakedFloorLight(x, z));
    const offset = (row * size + col) * 4;
    data[offset] = data[offset + 1] = data[offset + 2] = value;
    data[offset + 3] = 255;
  }
  return data;
}

/** Locally authored, linear HDR-like room radiance. Broad ceiling
 * strips, side windows, cool steel and darker floor; no external HDRI. */
export function environmentRadiance(x: number, y: number, z: number): Vec3 {
  const sky = saturate(y * 0.85 + 0.48);
  const ceiling = Math.exp(-Math.pow((y - 0.83) / 0.22, 2));
  const strip = Math.exp(-Math.pow((Math.abs(z) - 0.36) / 0.11, 2));
  const window = Math.exp(-Math.pow((y - 0.28) / 0.17, 2)) *
    Math.pow(Math.abs(x), 6) * (0.58 + 0.42 * Math.cos(z * 14) ** 2);
  const bright = 1.65 * ceiling * strip + 0.95 * window;
  return [
    0.10 + 0.34 * sky + bright * 0.96,
    0.13 + 0.40 * sky + bright,
    0.17 + 0.46 * sky + bright * 1.06,
  ];
}

export function environmentPixels(): Float32Array {
  const data = new Float32Array(ENVIRONMENT_WIDTH * ENVIRONMENT_HEIGHT * 4);
  for (let row = 0; row < ENVIRONMENT_HEIGHT; row++) {
    // DataTexture has flipY=false; row zero is the lower hemisphere.
    const latitude = ((row + 0.5) / ENVIRONMENT_HEIGHT - 0.5) * Math.PI;
    const y = Math.sin(latitude), horizontal = Math.cos(latitude);
    for (let col = 0; col < ENVIRONMENT_WIDTH; col++) {
      const longitude = ((col + 0.5) / ENVIRONMENT_WIDTH - 0.5) * 2 * Math.PI;
      const rgb = environmentRadiance(horizontal * Math.cos(longitude), y, horizontal * Math.sin(longitude));
      const offset = (row * ENVIRONMENT_WIDTH + col) * 4;
      data.set(rgb, offset);
      data[offset + 3] = 1;
    }
  }
  return data;
}

export function contactPixels(): Uint8Array {
  const size = CONTACT_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const x = ((col + 0.5) / size - 0.5) * 2;
    const y = ((row + 0.5) / size - 0.5) * 2;
    // Rounded rectangle with a smooth, transparent perimeter.
    const r = Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(y), 4), 0.25);
    const alpha = saturate((1 - r) / 0.50);
    const offset = (row * size + col) * 4;
    data[offset] = data[offset + 1] = data[offset + 2] = 255;
    data[offset + 3] = Math.round(255 * alpha * alpha * (3 - 2 * alpha));
  }
  return data;
}

export interface GroundContact {
  position: Vec3;
  width: number;
  depth: number;
  opacity: number;
}

/** Ground-only shading: fade out when the actual load leaves the
 * ground; never float a decal on a raised load or fake stack support. */
export function groundContact(box: CameraBox, room: CameraRoom, opacity: number): GroundContact {
  const height = Math.max(0, box.min[1] - room.floorY);
  const fade = saturate(1 - height / 0.65);
  const left = Math.max(room.minX, box.min[0] - 0.28);
  const right = Math.min(room.maxX, box.max[0] + 0.28);
  const front = Math.max(room.minZ, box.min[2] - 0.28);
  const back = Math.min(room.maxZ, box.max[2] + 0.28);
  const width = Math.max(0, right - left);
  const depth = Math.max(0, back - front);
  return {
    position: [(left + right) / 2, room.floorY + CONTACT_HEIGHT, (front + back) / 2],
    width, depth,
    opacity: width > 0 && depth > 0 ? saturate(opacity) * fade * fade : 0,
  };
}

const wheelRadius = wheelEnvelope.radius;
const wheelMinX = Math.min(...wheelMounts.map((wheel) => wheel.position[0] - wheelRadius));
const wheelMaxX = Math.max(...wheelMounts.map((wheel) => wheel.position[0] + wheelRadius));
const vehicleMinX = Math.min(wheelMinX, chassisMount.position[0] - chassisMount.size[0] / 2);
const vehicleMaxX = Math.max(wheelMaxX, chassisMount.position[0] + chassisMount.size[0] / 2);
const halfWidth = Math.max(chassisMount.size[2] / 2, ...wheelMounts.map((wheel) =>
  Math.abs(wheel.position[2]) + wheelEnvelope.width / 2 + wheelEnvelope.hubExtension));

export function vehicleContactBounds(position: Vec3, quaternion: CameraQuaternion): CameraBox {
  return transformedCameraBox('vehicle-contact',
    [(vehicleMinX + vehicleMaxX) / 2, wheelRadius, 0],
    [vehicleMaxX - vehicleMinX, wheelRadius * 2, halfWidth * 2], position, quaternion);
}

export function cargoContactBounds(cargo: CargoSpec, position: Vec3, quaternion: CameraQuaternion): CameraBox {
  const boxes = cargoParts(cargo).map((part) =>
    transformedCameraBox(part.id, part.position, part.size, position, quaternion));
  return {
    id: cargo.id,
    min: [0, 1, 2].map((axis) => Math.min(...boxes.map((box) => box.min[axis]))) as Vec3,
    max: [0, 1, 2].map((axis) => Math.max(...boxes.map((box) => box.max[axis]))) as Vec3,
  };
}
