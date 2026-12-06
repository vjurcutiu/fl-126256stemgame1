import { sceneConfig } from './config';
import type { Vec3 } from './config';
import { warehouseLayout, loadingPlatform } from './layout';
import type { StaticBoxSpec, CargoPart } from './layout';
import type { CameraMode } from './cameraViews';

export const WAREHOUSE_ART_VERSION = 'g03';
export const SHELL_TOP = 4.8;

export const ART_PALETTE = {
  shell: '#bdcbd0',
  lowerPanel: '#819ba5',
  steel: '#405666',
  trim: '#627e8c',
  glass: '#a7d4e4',
  glassHighlight: '#e1eff0',
  door: '#718a99',
  doorSlat: '#526b79',
  safety: '#e8b64e',
  vent: '#334955',
  pipe: '#778b97',
  roof: '#8599a5',
  skylight: '#d3eaf0',
  fixture: '#ecf2e8',
  sign: '#ffffff',
} as const;

export type ArtFinish = keyof typeof ART_PALETTE;
export interface ArtBox {
  id: string;
  position: Vec3;
  size: Vec3;
  finish: ArtFinish;
  section: 'walls' | 'overhead';
  wallId?: string;
}

export type SurfaceTexture = 'floor' | 'wallBase' | 'rackPost' | 'rackDeck' | 'platform' | 'crate' | 'wood' | 'sign';
export interface SurfaceFinish {
  color: string;
  roughness: number;
  metalness: number;
  texture: SurfaceTexture;
}

export function staticSurface(box: StaticBoxSpec): SurfaceFinish {
  if (box.id === 'floor') return { color: '#ffffff', roughness: 0.91, metalness: 0.02, texture: 'floor' };
  if (box.id.startsWith('wall-')) return { color: '#ffffff', roughness: 0.81, metalness: 0.12, texture: 'wallBase' };
  if (box.id.startsWith('shelf-post-')) return { color: '#668091', roughness: 0.61, metalness: 0.22, texture: 'rackPost' };
  if (box.id.startsWith('shelf-deck-')) return { color: '#ca8841', roughness: 0.66, metalness: 0.15, texture: 'rackDeck' };
  return { color: '#ffffff', roughness: 0.77, metalness: 0.16, texture: 'platform' };
}

export function cargoSurface(part: CargoPart): SurfaceFinish {
  const wood = part.id === 'deck' || part.id.startsWith('runner-');
  return wood
    ? { color: part.color, roughness: 0.92, metalness: 0, texture: 'wood' }
    : { color: part.color, roughness: 0.8, metalness: 0.04, texture: 'crate' };
}

/** Architecture stays inside the existing perimeter-wall footprint.
 * Depth is measured OUTWARD from the original interior face. Nothing
 * projects into the driving area; the low physical wall remains intact. */
function wallArt(wall: StaticBoxSpec): ArtBox[] {
  const axis = wall.id.startsWith('wall-x-') ? 0 : 2;
  const along = axis === 0 ? 2 : 0;
  const sign = wall.position[axis] < 0 ? -1 : 1;
  const inner = wall.position[axis] - sign * wall.size[axis] / 2;
  const length = wall.size[along];
  const base = wall.position[1] + wall.size[1] / 2;
  const result: ArtBox[] = [];
  function panel(id: string, offset: number, width: number, bottom: number, top: number, depth: number, thickness: number, finish: ArtFinish) {
    const position: Vec3 = [0, (bottom + top) / 2, 0];
    const size: Vec3 = [0, top - bottom, 0];
    position[axis] = inner + sign * (depth + thickness / 2);
    position[along] = wall.position[along] + offset;
    size[axis] = thickness;
    size[along] = width;
    result.push({ id: wall.id + ':' + id, position, size, finish, section: 'walls', wallId: wall.id });
  }
  // Continuous recessed shell; shallow relief layers do not cross the
  // physical inner plane. All seams/frames are real, bounded geometry.
  panel('shell', 0, length, base, SHELL_TOP, 0.062, wall.size[axis] - 0.062, 'shell');
  panel('lower-panel', 0, length, base, 1.18, 0.033, 0.028, 'lowerPanel');
  panel('belt', 0, length, 1.18, 1.25, 0.014, 0.02, 'trim');
  panel('top-rail', 0, length, 4.52, 4.8, 0, 0.062, 'steel');
  const bays = Math.max(3, Math.round(length / 2.4));
  const bayWidth = length / bays;
  const doorOffset = wall.id === 'wall-x-1' ? 0.0 : null;
  const doorWidth = 2.65;
  const reserved = (offset: number, width: number) => doorOffset !== null &&
    Math.abs(offset - doorOffset) < (width + doorWidth) / 2 + 0.18;

  for (let i = 0; i <= bays; i++) {
    const width = 0.14;
    const center = -length / 2 + i * bayWidth;
    const offset = Math.max(-length / 2 + width / 2, Math.min(length / 2 - width / 2, center));
    if (!reserved(offset, width)) panel('column-' + i, offset, width, base, 4.52, 0, 0.063, 'steel');
  }
  for (let i = 0; i < bays; i++) {
    const offset = -length / 2 + (i + 0.5) * bayWidth;
    const width = bayWidth - 0.44;
    if (reserved(offset, width)) continue;
    panel('window-frame-' + i, offset, width, 2.3, 3.71, 0.008, 0.04, 'steel');
    panel('window-' + i, offset, width - 0.12, 2.36, 3.65, 0.004, 0.004, 'glass');
    panel('mullion-v-' + i, offset, 0.05, 2.35, 3.66, 0, 0.005, 'steel');
    panel('mullion-h-' + i, offset, width - 0.11, 3.07, 3.12, 0, 0.005, 'steel');
    panel('glass-top-' + i, offset, width - 0.18, 3.57, 3.62, 0.002, 0.003, 'glassHighlight');
    panel('sill-' + i, offset, width + 0.08, 2.24, 2.34, 0, 0.05, 'trim');
  }

  if (doorOffset !== null) {
    panel('dock-frame', doorOffset, doorWidth, base, 3.51, 0.005, 0.054, 'steel');
    panel('dock-panel', doorOffset, doorWidth - 0.16, base + 0.035, 3.42, 0.003, 0.002, 'door');
    for (let i = 1; i < 13; i++) {
      const y = base + 0.035 + i * (3.42 - base - 0.035) / 13;
      panel('dock-slat-' + i, doorOffset, doorWidth - 0.21, y, y + 0.022, 0, 0.004, 'doorSlat');
    }
    panel('dock-sign', doorOffset, 1.35, 3.72, 4.12, 0, 0.045, 'sign');
    for (const side of [-1, 1]) {
      panel('dock-safety-' + side, doorOffset + side * (doorWidth / 2 - 0.055), 0.075, base + 0.05, 1.30, 0, 0.004, 'safety');
    }
  }

  // High service conduits and flush louvres are outside the drive area.
  panel('conduit', 0, length - 0.22, 4.20, 4.26, 0.025, 0.03, 'pipe');
  if (doorOffset === null) {
    const offset = -length / 2 + 0.70;
    panel('vent-back', offset, 0.85, 3.94, 4.42, 0.009, 0.045, 'vent');
    for (let i = 0; i < 5; i++) {
      const y = 3.98 + i * 0.08;
      panel('vent-louvre-' + i, offset, 0.75, y, y + 0.035, 0, 0.012, 'pipe');
    }
  }
  return result;
}

function overheadArt(): ArtBox[] {
  const floor = sceneConfig.floor;
  const width = floor.width - 0.6, depth = floor.depth - 0.6;
  const result: ArtBox[] = [];
  const add = (id: string, position: Vec3, size: Vec3, finish: ArtFinish) =>
    result.push({ id: 'overhead:' + id, position, size, finish, section: 'overhead' });
  for (const x of [-4, -2, 0, 2, 4]) {
    add('rafter-' + x, [x, 4.65, 0], [0.19, 0.25, depth], 'steel');
    // G04 selects a bounded subset of these actual fixture positions for lighting.
    for (const z of [-2.5, 2.5]) {
      add('fixture-housing-' + x + ':' + z, [x, 4.45, z], [0.38, 0.15, 1.22], 'trim');
      add('fixture-lens-' + x + ':' + z, [x, 4.365, z], [0.29, 0.02, 1.10], 'fixture');
    }
  }
  for (const z of [-3.6, -1.2, 1.2, 3.6]) {
    add('purlin-' + z, [0, 4.82, z], [width, 0.12, 0.12], 'trim');
  }
  // Continuous roof panels with two stylized skylight strips. They
  // disappear as a unit in the overview and for exceptionally high cameras.
  const strip = floor.depth / 5;
  for (let i = 0; i < 5; i++) {
    add('roof-' + i, [0, SHELL_TOP + 0.07, -floor.depth / 2 + strip * (i + 0.5)],
      [floor.width, 0.14, strip], i === 1 || i === 3 ? 'skylight' : 'roof');
  }
  return result;
}

export const wallArchitecture: readonly ArtBox[] = warehouseLayout.staticBoxes
  .filter((box) => box.id.startsWith('wall-')).flatMap(wallArt);
export const overheadArchitecture: readonly ArtBox[] = overheadArt();
export const overheadMinimumY = Math.min(...overheadArchitecture.map((box) => box.position[1] - box.size[1] / 2));

/** Full-interior shell policy. Overview selects individual rear walls separately. */
export function architectureVisibility(mode: CameraMode, eyeY: number, clearance = 0.18) {
  const interior = mode !== 'isometric';
  // Keep the entire roof cut away if a raised/obstructed chase camera
  // approaches its lowest fixture. No near-plane intersection.
  return { walls: interior, overhead: interior && Number.isFinite(eyeY) &&
    eyeY + clearance + 0.03 < overheadMinimumY };
}

export interface FloorMark {
  id: string;
  center: [number, number];
  size: [number, number];
  label: string;
  color: string;
}
const palletMarks: FloorMark[] = warehouseLayout.cargo
  .filter((cargo) => cargo.id.startsWith('pallet-'))
  .map((cargo, i) => ({
    id: cargo.id, center: [cargo.position[0], cargo.position[2]],
    size: [cargo.size[0] + 0.38, cargo.size[2] + 0.38],
    label: 'P-' + String(i + 1).padStart(2, '0'), color: '#dfb64c',
  }));

export const floorMarks: readonly FloorMark[] = [
  ...palletMarks,
  { id: loadingPlatform.id, center: [loadingPlatform.position[0], loadingPlatform.position[2]],
    size: [loadingPlatform.size[0] + 0.42, loadingPlatform.size[2] + 0.42], label: 'DOCK', color: '#d9b44b' },
];

/** Keep the printed label outside its bay but inside the perimeter. */
export function floorLabelZ(mark: FloorMark): number {
  const edge = sceneConfig.floor.depth / 2 - 0.30;
  const [ , z] = mark.center;
  const half = mark.size[1] / 2;
  return z + half + 0.335 <= edge ? z + half + 0.025 : z - half - 0.335;
}
