import type { Vec3 } from '../../scene/config';
import { bodyMount, rearMount, cabinMount, mastMount, forkMounts, wheelEnvelope } from './mounts';

export type WheelSide = -1 | 1;

interface MeshBase {
  id: string;
  position: Vec3;
  rotation?: Vec3;
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export type VisualMesh = MeshBase & (
  | { shape: 'box'; size: Vec3 }
  | { shape: 'cylinder'; radius: number; height: number; segments: number }
  | { shape: 'ellipsoid'; size: Vec3 }
);

export type AssetGeometry = (side: WheelSide) => readonly VisualMesh[];
type Finish = Pick<MeshBase, 'roughness' | 'metalness' | 'emissive' | 'emissiveIntensity'>;

const steel: Finish = { roughness: 0.48, metalness: 0.5 };
const plastic: Finish = { roughness: 0.42, metalness: 0.05 };
const rubber: Finish = { roughness: 0.96 };
const glow = (color: string): Finish => ({ emissive: color, emissiveIntensity: 0.6, roughness: 0.42 });

function box(id: string, size: Vec3, color: string, position: Vec3 = [0, 0, 0], finish: Finish = {}, rotation?: Vec3): VisualMesh {
  return { id, shape: 'box', size, color, position, roughness: 0.85, ...finish, rotation };
}
function oval(id: string, size: Vec3, color: string, position: Vec3, finish: Finish = {}): VisualMesh {
  return { id, shape: 'ellipsoid', size, color, position, roughness: 0.6, ...finish };
}
function axleDisc(id: string, radius: number, height: number, color: string, position: Vec3, finish: Finish = {}, segments = 32): VisualMesh {
  return { id, shape: 'cylinder', radius, height, segments, color, position,
    rotation: [Math.PI / 2, 0, 0], roughness: 0.65, ...finish };
}
function rearDisc(id: string, radius: number, height: number, color: string, position: Vec3, finish: Finish = {}): VisualMesh {
  return { id, shape: 'cylinder', radius, height, segments: 24, color, position,
    rotation: [0, 0, Math.PI / 2], roughness: 0.6, ...finish };
}

const r = wheelEnvelope.radius;
const w = wheelEnvelope.width;
const face = (side: WheelSide, offset: number) => side * (w / 2 + offset);

// Wheel variants retain the exact tire rolling radius and axis. Tread
// decorations live inside that radius and the pre-existing hub allowance.
export const classicWheel: AssetGeometry = (side) => [
  axleDisc('tire', r, w, '#26333d', [0, 0, 0], rubber),
  axleDisc('rim', 0.158, 0.018, '#536774', [0, 0, face(side, 0.006)], steel),
  axleDisc('hub', 0.112, 0.023, '#b8c5cc', [0, 0, face(side, 0.018)], steel),
  ...Array.from({ length: 5 }, (_, i) => {
    const a = i * Math.PI * 2 / 5;
    return axleDisc('lug-' + i, 0.018, 0.009, '#33434c',
      [Math.cos(a) * 0.075, Math.sin(a) * 0.075, face(side, 0.03)], steel, 12);
  }),
  box('rotation-mark', [0.07, 0.022, 0.01], '#f4c652', [0.126, 0, face(side, 0.024)], plastic),
];

export const monsterWheel: AssetGeometry = (side) => [
  axleDisc('tire', r, w, '#26323a', [0, 0, 0], rubber),
  axleDisc('sidewall', 0.224, 0.014, '#414d53', [0, 0, face(side, 0.004)], rubber),
  ...Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6;
    return box('tread-' + i, [0.078, 0.037, 0.018], i % 2 ? '#202930' : '#596269',
      [Math.cos(a) * 0.202, Math.sin(a) * 0.202, face(side, 0.008)], rubber, [0, 0, a]);
  }),
  axleDisc('heavy-rim', 0.143, 0.024, '#ef7d45', [0, 0, face(side, 0.016)], plastic, 12),
  axleDisc('hub-cap', 0.065, 0.019, '#e8d8ae', [0, 0, face(side, 0.026)], steel, 6),
];

export const neonWheel: AssetGeometry = (side) => [
  axleDisc('tire', r, w, '#152936', [0, 0, 0], rubber),
  axleDisc('luminous-rim', 0.205, 0.018, '#4ce7dd', [0, 0, face(side, 0.009)], glow('#30bfbf')),
  axleDisc('rim-recess', 0.174, 0.023, '#224765', [0, 0, face(side, 0.018)], steel),
  ...Array.from({ length: 6 }, (_, i) => {
    const a = i * Math.PI / 3;
    return box('spoke-' + i, [0.108, 0.026, 0.008], '#b6f1ef',
      [Math.cos(a) * 0.109, Math.sin(a) * 0.109, face(side, 0.031)], glow('#57bfbf'), [0, 0, a]);
  }),
  axleDisc('core', 0.065, 0.014, '#b7e9fc', [0, 0, face(side, 0.03)], steel, 12),
];

// Every tine retains full-width continuous upper and lower contact slabs.
// The narrower middle web leaves room for visible sculpted side detailing
// inside the original collider, rather than coplanar decals or protrusions.
const tineSize = forkMounts[0].size;
function forkCore(color: string, finish: Finish = steel): VisualMesh[] {
  const [length, height, width] = tineSize;
  const skin = 0.015;
  return [
    box('tine-top', [length, skin, width], color, [0, (height - skin) / 2, 0], finish),
    box('tine-bottom', [length, skin, width], color, [0, -(height - skin) / 2, 0], finish),
    box('tine-web', [length, height - 2 * skin, width - 0.026], color, [0, 0, 0], finish),
  ];
}
function tineSide(id: string, x: number, length: number, color: string, side: WheelSide, height = 0.062): VisualMesh {
  return box(id, [length, height, 0.015], color, [x, 0, side * (tineSize[2] / 2 - 0.0075)], plastic);
}
export const classicFork: AssetGeometry = (side) => [
  ...forkCore('#899da8'),
  tineSide('root-reinforcement', -0.31, 0.17, '#415663', side),
  tineSide('safety-tip', 0.365, 0.12, '#f4be4d', side),
];
export const clawFork: AssetGeometry = (side) => [
  ...forkCore('#536985'),
  tineSide('claw-root', -0.30, 0.23, '#da6855', side),
  tineSide('claw-mid', -0.04, 0.20, '#ed9864', side, 0.052),
  tineSide('claw-tip', 0.33, 0.19, '#f2d6a5', side, 0.042),
  ...[-0.165, 0.10, 0.215].map((x, i) => tineSide('joint-' + i, x, 0.035, '#263c50', side, 0.054)),
];
export const brickFork: AssetGeometry = (side) => [
  ...forkCore('#d9b540', plastic),
  ...[-0.32, -0.12, 0.08, 0.28].map((x, i) =>
    tineSide('block-' + i, x, 0.17, ['#ef8b47', '#64b9ad', '#f4d872', '#ea6d63'][i], side)),
];

// Classic cage uses the exact existing cab bounds; the other two designs
// keep all geometry inside the same cab envelope. The cabin is decorative.
const [cx, cy, cz] = cabinMount.size;
const cabinBottom = -cy / 2;
const cabinTop = cy / 2;
const classicCabinMeshes: VisualMesh[] = [
  box('floor', [cx, 0.085, cz], '#435563', [0, cabinBottom + 0.0425, 0], steel),
  box('roof', [cx, 0.075, cz], '#e8b746', [0, cabinTop - 0.0375, 0], plastic),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) =>
    box('pillar-' + a + ':' + b, [0.065, cy - 0.12, 0.065], '#3f5263',
      [a * (cx / 2 - 0.033), 0, b * (cz / 2 - 0.033)], steel))),
  box('seat', [0.26, 0.085, 0.35], '#263d46', [-0.10, -0.105, 0], plastic),
  box('seat-back', [0.07, 0.24, 0.35], '#263d46', [-0.22, 0.018, 0], plastic),
  box('dashboard', [0.15, 0.10, 0.38], '#647c87', [0.23, 0.005, 0], steel),
];
export const classicCabin: AssetGeometry = () => classicCabinMeshes;

const bubbleCabinMeshes: VisualMesh[] = [
  box('pod-base', [cx - 0.045, 0.085, cz], '#2b7c8e', [-0.0225, cabinBottom + 0.0425, 0], plastic),
  oval('bubble-shell', [cx * 0.86, cy - 0.065, cz], '#77b4ca', [0, 0.0325, 0], { roughness: 0.22, metalness: 0.14 }),
  oval('visor', [0.25, 0.22, 0.58], '#294d65', [0.25, 0.09, 0], { roughness: 0.24, metalness: 0.12 }),
  ...[-1, 1].map((side) => axleDisc('pod-hinge-' + side, 0.098, 0.018, '#f6bd65',
    [-0.12, -0.06, side * 0.35], plastic, 16)),
  box('dash-light', [0.048, 0.035, 0.19], '#b4fff3', [cx / 2 - 0.024, cabinBottom + 0.0425, 0], glow('#5ae4d7')),
];
export const bubbleCabin: AssetGeometry = () => bubbleCabinMeshes;

const robotCabinMeshes: VisualMesh[] = [
  box('robot-shell', [cx - 0.03, cy, cz * 0.88], '#8194bc', [-0.015, 0, 0], plastic),
  box('face-panel', [0.028, 0.31, 0.54], '#243b54', [cx / 2 - 0.022, 0.025, 0], plastic),
  ...[-1, 1].map((side) => box('eye-' + side, [0.008, 0.092, 0.13], '#b9fff0',
    [cx / 2 - 0.004, 0.074, side * 0.13], glow('#57dccb'))),
  box('smile', [0.008, 0.032, 0.19], '#f4c568', [cx / 2 - 0.004, -0.067, 0], glow('#d5a856')),
  ...[-1, 1].map((side) => axleDisc('ear-' + side, 0.12, 0.046, '#f3bb64',
    [-0.07, 0.025, side * (cz / 2 - 0.023)], plastic, 16)),
];
export const robotCabin: AssetGeometry = () => robotCabinMeshes;

// Independent adjacent body/rear sections. Shared seam slabs keep every
// combination compatible. Insets provide space for layered visible panels.
const [bx, by, bz] = bodyMount.size;
function sidePanel(id: string, x: number, y: number, sizeX: number, sizeY: number, side: number, color: string, depth = 0.014, inset = 0): VisualMesh {
  return box(id, [sizeX, sizeY, depth], color, [x, y, side * (bz / 2 - depth / 2 - inset)], plastic);
}
function bodyCore(color: string): VisualMesh[] {
  return [
    box('body-shell', [bx, by, bz - 0.034], color, [0, 0, 0], plastic),
    box('rear-seam', [0.035, by, bz], color, [-bx / 2 + 0.0175, 0, 0], plastic),
    box('front-seam', [0.035, by, bz], color, [bx / 2 - 0.0175, 0, 0], plastic),
  ];
}
const classicBodyMeshes = [
  ...bodyCore('#e7ae31'),
  ...[-1, 1].flatMap((side) => [
    sidePanel('lower-rail-' + side, 0, -0.21, bx * 0.90, 0.10, side, '#715b3d', 0.018),
    sidePanel('service-panel-' + side, -0.04, 0.07, 0.60, 0.25, side, '#f4c653', 0.018, 0.005),
    ...[-0.21, -0.10, 0.01].map((x, i) =>
      sidePanel('vent-' + side + ':' + i, x, 0.07, 0.05, 0.14, side, '#9e732f', 0.008)),
  ]),
];
export const classicBody: AssetGeometry = () => classicBodyMeshes;

const brickBodyMeshes = [
  ...bodyCore('#d8a543'),
  ...[-1, 1].flatMap((side) => [
    sidePanel('lower-bumper-' + side, 0, -0.225, bx * 0.90, 0.12, side, '#344f62', 0.018),
    ...[-0.34, 0, 0.34].map((x, i) =>
      sidePanel('brick-panel-' + side + ':' + i, x, 0.055, 0.30, 0.34, side,
        ['#ee7952', '#7bbfc1', '#f2cb56'][i], 0.019, 0.009)),
    ...[-0.43, -0.25, -0.09, 0.09, 0.25, 0.43].map((x, i) =>
      axleDisc('stud-' + side + ':' + i, 0.047, 0.013, '#e9e1c4',
        [x, 0.055, side * (bz / 2 - 0.0065)], plastic, 12)),
  ]),
];
export const brickBody: AssetGeometry = () => brickBodyMeshes;

const spaceBodyMeshes = [
  box('seam-core', [bx, by * 0.76, bz * 0.84], '#344f70', [0, -by * 0.12, 0], steel),
  oval('streamlined-shell', [bx * 0.98, by, bz * 0.93], '#aec7db', [0, 0, 0], { roughness: 0.3, metalness: 0.22 }),
  ...[-1, 1].flatMap((side) => [
    oval('side-pod-' + side, [bx * 0.80, 0.25, 0.13], '#3c7796', [0, -0.04, side * (bz / 2 - 0.065)], plastic),
    sidePanel('light-bar-' + side, 0.02, -0.04, bx * 0.54, 0.034, side, '#8ef0e7', 0.015, 0.006),
  ]),
  box('rear-seam', [0.06, by, bz], '#344f70', [-bx / 2 + 0.03, 0, 0], steel),
  box('front-seam', [0.035, by, bz], '#344f70', [bx / 2 - 0.0175, 0, 0], steel),
];
export const spaceBody: AssetGeometry = () => spaceBodyMeshes;

const [rx, ry, rz] = rearMount.size;
const rearFace = -rx / 2;
function rearCore(color: string, recess = 0.036): VisualMesh[] {
  return [
    box('rear-shell', [rx - recess, ry, rz], color, [recess / 2, 0, 0], plastic),
    box('rear-edge-top', [recess, 0.045, rz], color, [rearFace + recess / 2, ry / 2 - 0.0225, 0], plastic),
    box('rear-edge-bottom', [recess, 0.045, rz], color, [rearFace + recess / 2, -ry / 2 + 0.0225, 0], plastic),
  ];
}
const classicRearMeshes = [
  ...rearCore('#e7ae31'),
  box('rear-panel', [0.032, 0.36, 0.50], '#a8782a', [rearFace + 0.018, 0.02, 0], plastic),
  ...[-1, 1].map((side) => box('marker-' + side, [0.039, 0.09, 0.13], '#e76d50',
    [rearFace + 0.0195, -0.14, side * 0.32], plastic)),
];
export const classicRear: AssetGeometry = () => classicRearMeshes;

const batteryRearMeshes = [
  ...rearCore('#327f75'),
  box('battery-band', [0.034, 0.085, rz * 0.78], '#243f4b', [rearFace + 0.017, 0.218, 0], steel),
  box('charge-screen', [0.031, 0.28, 0.65], '#213b42', [rearFace + 0.020, -0.02, 0], plastic),
  ...[-0.22, -0.075, 0.075, 0.22].map((z, i) => box('charge-bar-' + i, [0.012, 0.15, 0.105],
    ['#f5c85f', '#a8d16d', '#a8d16d', '#a8d16d'][i], [rearFace + 0.006, -0.02, z], glow('#6bba72'))),
];
export const batteryRear: AssetGeometry = () => batteryRearMeshes;

const boosterRearMeshes = [
  ...rearCore('#49617e', 0.084),
  ...[-1, 1].flatMap((side) => [
    rearDisc('booster-ring-' + side, 0.185, 0.07, '#eb9361', [rearFace + 0.054, 0.005, side * 0.215], steel),
    rearDisc('nozzle-' + side, 0.139, 0.024, '#263747', [rearFace + 0.020, 0.005, side * 0.215], steel),
    rearDisc('booster-core-' + side, 0.09, 0.011, '#7ce4e1', [rearFace + 0.0055, 0.005, side * 0.215], glow('#42bdbb')),
  ]),
  box('top-band', [0.084, 0.06, rz * 0.87], '#edba62', [rearFace + 0.042, 0.22, 0], plastic),
];
export const boosterRear: AssetGeometry = () => boosterRearMeshes;

const mast = [
  box('common-mast', [mastMount.size[0] - 0.012, mastMount.size[1], mastMount.size[2]], '#354553', [-0.006, 0, 0], steel),
  ...[-1, 1].map((side) => box('guide-' + side, [0.012, mastMount.size[1] * 0.9, 0.045],
    '#8195a3', [mastMount.size[0] / 2 - 0.006, 0, side * 0.29], steel)),
];
export const commonMast: AssetGeometry = () => mast;
