import { sceneConfig } from './config';
import type { Vec3 } from './config';
import { boundsCorners } from './cameraMath';
import { overheadArchitecture } from './warehouseArt';
import type { ArtFinish } from './warehouseArt';

import { budgetForProfile } from './graphicsQuality';
import type { LightingProfile } from './graphicsQuality';
export type { LightingProfile } from './graphicsQuality';
export interface FixtureLight {
  id: string;
  position: Vec3;
  color: string;
  intensity: number;
  distance: number;
  decay: number;
}
export interface WarehouseLightingConfig {
  profile: LightingProfile;
  mapSize: number;
  hemisphere: { sky: string; ground: string; intensity: number };
  daylight: { position: Vec3; color: string; intensity: number; bias: number; normalBias: number };
  fixtures: readonly FixtureLight[];
}

// A fixed, stylized daylight direction from the skylight side. The
// nonphysical decorative roof must not block this approximation.
const DAYLIGHT_POSITION: Vec3 = [-4, 10, 5];
const FIXTURE_COLOR = '#fff0d9';

export function warehouseLightingConfig(profile: LightingProfile): WarehouseLightingConfig {
  const desktop = profile === 'desktop';
  const budget = budgetForProfile(profile);
  // Reuse actual fixture lenses, not independently positioned lamps.
  // Four local lights on desktop, two on touch; no point shadow maps.
  const fixtures = overheadArchitecture.filter((box) => budget.fixtureLights > 0 && box.finish === 'fixture' &&
    (desktop ? Math.abs(box.position[0]) === 2 : box.position[0] === 0)).map((box): FixtureLight => ({
      id: box.id,
      position: [box.position[0], box.position[1] - box.size[1] / 2 - 0.06, box.position[2]],
      color: FIXTURE_COLOR,
      intensity: desktop ? 17 : 25,
      distance: 7.5,
      decay: 2,
    }));
  return {
    profile,
    mapSize: budget.shadowMapSize,
    hemisphere: { sky: '#e5f1ff', ground: '#8397a7', intensity: profile === 'low' ? 1.65 : 1.35 },
    daylight: { position: [...DAYLIGHT_POSITION], color: '#fff3de', intensity: 2.15, bias: -0.00015, normalBias: 0.022 },
    fixtures,
  };
}

export interface ShadowFrustum {
  left: number;
  right: number;
  top: number;
  bottom: number;
  near: number;
  far: number;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function unit(v: Vec3): Vec3 {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
}

/** Camera-independent coverage of the original play bounds plus room
 * for raised cargo. Use actual light-space coordinates rather than
 * guessing a shadow camera box from world X/Z dimensions. */
export function warehouseShadowFrustum(position: Vec3 = DAYLIGHT_POSITION): ShadowFrustum {
  const back = unit(position);
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  const distance = Math.hypot(...position);
  const bounds = {
    min: [sceneConfig.bounds.min[0] - 0.30, sceneConfig.bounds.min[1], sceneConfig.bounds.min[2] - 0.30] as Vec3,
    max: [sceneConfig.bounds.max[0] + 0.30, sceneConfig.bounds.max[1] + 0.7, sceneConfig.bounds.max[2] + 0.30] as Vec3,
  };
  const corners = boundsCorners(bounds);
  const xs = corners.map((corner) => dot(corner, right));
  const ys = corners.map((corner) => dot(corner, up));
  const depths = corners.map((corner) => distance - dot(corner, back));
  const x = Math.max(...xs.map(Math.abs)) + 0.35;
  const y = Math.max(...ys.map(Math.abs)) + 0.35;
  return { left: -x, right: x, bottom: -y, top: y,
    near: Math.max(0.1, Math.min(...depths) - 0.7), far: Math.max(...depths) + 1 };
}

export function warehouseEmissive(finish: ArtFinish): { emissive: string; emissiveIntensity: number } {
  switch (finish) {
    case 'fixture': return { emissive: '#fff2d6', emissiveIntensity: 1.7 };
    case 'skylight': return { emissive: '#bddded', emissiveIntensity: 0.38 };
    case 'glass': return { emissive: '#83c0dc', emissiveIntensity: 0.20 };
    case 'glassHighlight': return { emissive: '#b8deec', emissiveIntensity: 0.26 };
    default: return { emissive: '#000000', emissiveIntensity: 0 };
  }
}

/** Tall architecture is a cutaway visual shell, not a physical blocker.
 * Keep shadow contribution stable when switching camera views. The
 * original low walls, racks and platform cast real shadows. */
export function staticCastsShadow(id: string): boolean {
  return id !== 'floor';
}
