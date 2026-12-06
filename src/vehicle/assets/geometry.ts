import type { Vec3 } from '../../scene/config';
import { bodyMount, rearMount, cabinMount, mastMount, forkMounts, wheelEnvelope, wheelMounts } from './mounts';

export type WheelSide = -1 | 1;
type ProfilePoint = [radius: number, axial: number];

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
  | { shape: 'rounded-box'; size: Vec3; radius: number }
  | { shape: 'lathe'; profile: readonly ProfilePoint[]; segments: number }
  | { shape: 'mesh'; positions: number[]; normals: number[]; indices: number[]; mirrored: boolean }
);

export type AssetGeometry = (side: WheelSide) => readonly VisualMesh[];
type Finish = Pick<MeshBase, 'roughness' | 'metalness' | 'emissive' | 'emissiveIntensity'>;

const steel: Finish = { roughness: 0.39, metalness: 0.38 };
const plastic: Finish = { roughness: 0.38, metalness: 0.06 };
const rubber: Finish = { roughness: 0.88 };
const glow = (color: string): Finish => ({ emissive: color, emissiveIntensity: 0.48, roughness: 0.32 });
const graphite = '#263345';
const silver = '#beceda';
const amber = '#ffbd49';
const ice = '#94fff3';

function box(id: string, size: Vec3, color: string, position: Vec3 = [0, 0, 0], finish: Finish = {}, rotation?: Vec3): VisualMesh {
  return { id, shape: 'box', size, color, position, roughness: 0.85, ...finish, rotation };
}
function rounded(id: string, size: Vec3, radius: number, color: string, position: Vec3 = [0, 0, 0],
  finish: Finish = plastic, rotation?: Vec3): VisualMesh {
  return { id, shape: 'rounded-box', size, radius, color, position, ...finish, rotation };
}
function lathe(id: string, profile: readonly ProfilePoint[], segments: number, color: string, position: Vec3,
  rotation: Vec3, finish: Finish): VisualMesh {
  return { id, shape: 'lathe', profile, segments, color, position, rotation, ...finish };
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
const shoulder = wheelEnvelope.width / 2;
const face = (side: WheelSide, offset: number) => side * (shoulder + offset);

function tire(positiveHalf: readonly ProfilePoint[], color: string): VisualMesh {
  const profile: ProfilePoint[] = [
    [0, -shoulder],
    ...[...positiveHalf].reverse().map(([radius, z]): ProfilePoint => [radius, -z]),
    ...positiveHalf,
    [0, shoulder],
  ];
  return lathe('tire', profile, 32, color, [0, 0, 0], [Math.PI / 2, 0, 0], rubber);
}

function wheelFace(id: string, profile: readonly ProfilePoint[], side: WheelSide, segments: number,
  color: string, finish: Finish): VisualMesh {
  return lathe(id, profile, segments, color, [0, 0, face(side, 0)], [side * Math.PI / 2, 0, 0], finish);
}

function bothSides(build: AssetGeometry): AssetGeometry {
  const left = build(-1);
  const right = build(1);
  return (side) => side === -1 ? left : right;
}

// Each molded tire has its own shoulders and a continuous band at rolling radius.
// The hub stack is mirrored inside the original one-sided extension.
const workTire = tire([[r - 0.012, 0.009], [r, 0.017], [r, 0.059], [r - 0.009, 0.082],
  [r - 0.026, 0.096], [0.183, shoulder]], '#303743');
export const classicWheel = bothSides((side) => [
  workTire,
  wheelFace('rolled-steel-rim', [[0, -0.006], [0.173, -0.006], [0.178, 0.004],
    [0.166, 0.014], [0.145, 0.014], [0.132, 0.005], [0, 0.005]], side, 32, '#6d8392', steel),
  axleDisc('hub', 0.077, 0.025, graphite, [0, 0, face(side, 0.016)], steel, 16),
  axleDisc('axle-cap', 0.044, 0.019, amber, [0, 0, face(side, 0.026)], plastic, 12),
  ...Array.from({ length: 5 }, (_, i) => {
    const angle = side * i * Math.PI * 2 / 5;
    return axleDisc('lug-' + i, 0.017, 0.017, silver,
      [Math.cos(angle) * 0.102, Math.sin(angle) * 0.102, face(side, 0.008)], steel, 6);
  }),
  rounded('index-mark', [0.043, 0.019, 0.01], 0.004, amber, [0.153, 0, face(side, 0.015)]),
]);

const monsterTire = tire([[r - 0.006, 0.008], [r, 0.025], [r, 0.038], [r - 0.014, 0.058],
  [r - 0.033, 0.079], [r - 0.049, 0.094], [0.161, shoulder]], '#292936');
const monsterTreads = Array.from({ length: 12 }, (_, i) => {
  const angle = i * Math.PI / 6;
  const center = r - 0.019;
  return rounded('tread-' + i, [0.027, 0.076, i % 2 ? 0.177 : 0.166], 0.009, '#434351',
    [Math.cos(angle) * center, Math.sin(angle) * center, 0], rubber, [0, 0, angle]);
});
export const monsterWheel = bothSides((side) => [
  monsterTire,
  ...monsterTreads,
  wheelFace('cast-beadlock', [[0, -0.009], [0.155, -0.009], [0.163, 0.003],
    [0.153, 0.017], [0.121, 0.017], [0.109, 0.007], [0, 0.007]], side, 24, '#f17b51', plastic),
  axleDisc('hex-nut', 0.073, 0.031, '#53394a', [0, 0, face(side, 0.014)], steel, 6),
  axleDisc('nut-cap', 0.042, 0.017, '#f6d8a3', [0, 0, face(side, 0.028)], steel, 6),
  ...Array.from({ length: 3 }, (_, i) => {
    const angle = side * i * Math.PI * 2 / 3 + Math.PI / 2;
    return axleDisc('bead-bolt-' + i, 0.019, 0.014, silver,
      [Math.cos(angle) * 0.124, Math.sin(angle) * 0.124, face(side, 0.018)], steel, 6);
  }),
]);

const neonTire = tire([[r, 0.013], [r, 0.064], [r - 0.005, 0.085],
  [r - 0.018, 0.097], [0.196, shoulder]], '#202f43');
export const neonWheel = bothSides((side) => [
  neonTire,
  wheelFace('turbine-dish', [[0, -0.014], [0.208, -0.014], [0.214, 0.002],
    [0.198, 0.016], [0.171, 0.017], [0.145, 0.005], [0, 0.005]], side, 32, '#456b89', steel),
  wheelFace('light-ring', [[0.185, 0.015], [0.193, 0.015], [0.195, 0.022],
    [0.183, 0.022], [0.180, 0.017]], side, 32, ice, glow('#4ed3cd')),
  ...Array.from({ length: 5 }, (_, i) => {
    const angle = side * i * Math.PI * 2 / 5;
    return rounded('turbine-blade-' + i, [0.105, 0.042, 0.017], 0.007, silver,
      [Math.cos(angle) * 0.105, Math.sin(angle) * 0.105, face(side, 0.014)], steel,
      [0, 0, angle + side * 0.54]);
  }),
  axleDisc('turbine-hub', 0.068, 0.03, graphite, [0, 0, face(side, 0.017)], steel, 20),
  axleDisc('core', 0.034, 0.015, ice, [0, 0, face(side, 0.030)], glow('#4ed3cd'), 12),
]);

// Every tine retains full-width continuous upper and lower contact slabs.
// The recessed web leaves room for hardware on both flanks of each tine.
const [tineLength, tineHeight, tineWidth] = forkMounts[0].size;
function forkCore(surface: string, web: string, skin: number, finish: Finish = steel): VisualMesh[] {
  return [
    box('tine-top', [tineLength, skin, tineWidth], surface, [0, (tineHeight - skin) / 2, 0], finish),
    box('tine-bottom', [tineLength, skin, tineWidth], surface, [0, -(tineHeight - skin) / 2, 0], finish),
    rounded('tine-web', [tineLength - 0.006, tineHeight - skin, tineWidth - 0.038], 0.016, web,
      [0, 0, 0], steel),
  ];
}
function tinePanel(id: string, size: Vec3, color: string, x: number, flank: WheelSide,
  inset: number, finish: Finish = plastic, tilt = 0): VisualMesh {
  return rounded(id + '-' + flank, size, Math.min(0.012, size[2] * 0.45), color,
    [x, 0, flank * (tineWidth / 2 - size[2] / 2 - inset)], finish, [0, 0, tilt]);
}
const tineFlanks = [-1, 1] as const;
const classicForkMeshes = [
  ...forkCore('#b1c3d0', '#597485', 0.013),
  ...tineFlanks.flatMap((flank) => [
    tinePanel('forged-heel', [0.23, 0.069, 0.027], '#3b5365', -0.304, flank, 0.002, steel),
    tinePanel('safety-toe', [0.138, 0.061, 0.027], amber, 0.359, flank, 0.001),
    axleDisc('rivet-' + flank, 0.019, 0.008, silver,
      [-0.326, 0, flank * (tineWidth / 2 - 0.004)], steel, 8),
  ]),
];
export const classicFork: AssetGeometry = () => classicForkMeshes;

export const clawFork = bothSides((side) => [
  ...forkCore('#455571', '#323a57', 0.010),
  ...tineFlanks.flatMap((flank) => [
    tinePanel('pivot-housing', [0.235, 0.074, 0.03], '#e67959', -0.307, flank, 0.004),
    tinePanel('claw-toe', [0.225, 0.055, 0.026], '#ffe0a6', 0.313, flank, 0.001, steel, -0.10),
  ]),
  axleDisc('pivot', 0.028, 0.015, '#f4c38f',
    [-0.324, 0, side * (tineWidth / 2 - 0.0075)], steel, 12),
  tinePanel('actuator-shaft', [0.36, 0.032, 0.026], silver, -0.027, side, 0.004, steel),
]);

export const brickFork = bothSides((side) => [
  ...forkCore('#efbc56', '#70523d', 0.019, plastic),
  ...tineFlanks.flatMap((flank) => [
    ...[-0.284, 0, 0.284].map((x, i) =>
      tinePanel('molded-shoe-' + i, [0.252, 0.057, 0.026],
        ['#ee816a', '#69bdb1', '#fff0bd'][flank === side ? i : 2 - i], x, flank, 0.003)),
  ]),
]);

const [cx, cy, cz] = cabinMount.size;
const cabinBottom = -cy / 2;
const cabinTop = cy / 2;
const glass: Finish = { roughness: 0.19, metalness: 0.22 };
const classicCabinMeshes: VisualMesh[] = [
  rounded('cast-floor', [cx, 0.091, cz], 0.040, '#405267', [0, cabinBottom + 0.0455, 0], steel),
  rounded('canopy', [cx * 0.89, 0.112, cz * 0.94], 0.052, '#f2a834', [-0.016, cabinTop - 0.062, 0]),
  ...[-1, 1].flatMap((end) => [-1, 1].map((side) =>
    rounded('roll-bar-' + end + ':' + side, [0.072, cy - 0.105, 0.076], 0.024, graphite,
      [end * 0.257 - 0.019, -0.01, side * 0.296], steel, [side * -0.09, 0, end * 0.17]))),
  rounded('seat-cushion', [0.255, 0.088, 0.32], 0.035, '#97624a', [-0.121, -0.139, 0], rubber),
  rounded('seat-back', [0.085, 0.249, 0.31], 0.039, '#9b5b43', [-0.223, -0.021, 0], rubber, [0, 0, 0.19]),
  rounded('control-pod', [0.172, 0.102, 0.44], 0.036, '#718799', [0.211, -0.034, 0], steel, [0, 0, -0.17]),
  rounded('canopy-inlay', [0.382, 0.014, 0.46], 0.006, '#c98129', [-0.071, cabinTop - 0.007, 0]),
];
export const classicCabin: AssetGeometry = () => classicCabinMeshes;

const bubbleCabinMeshes: VisualMesh[] = [
  rounded('pod-sill', [cx * 0.94, 0.14, cz * 0.89], 0.062, '#3c6475', [-0.01, cabinBottom + 0.07, 0]),
  oval('canopy-flange', [cx, 0.29, cz], '#43aeaa', [0, -0.081, 0], plastic),
  oval('bubble-glass', [cx * 0.95, 0.432, cz * 0.92], '#234869', [-0.004, cabinTop - 0.216, 0], glass),
  rounded('dorsal-rail', [0.212, 0.065, 0.134], 0.031, '#a4e0ce', [-0.226, 0.178, 0],
    plastic, [0, 0, 0.63]),
  ...[-1, 1].flatMap((side) => [
    axleDisc('canopy-hinge-' + side, 0.082, 0.05, '#efac55', [-0.1, -0.062, side * (cz / 2 - 0.025)], steel, 20),
    axleDisc('hinge-pin-' + side, 0.032, 0.022, '#315467', [-0.1, -0.062, side * (cz / 2 - 0.011)], steel, 12),
  ]),
  rounded('nose-marker', [0.035, 0.042, 0.167], 0.015, ice, [0.342, -0.081, 0], glow('#4ed3cd')),
];
export const bubbleCabin: AssetGeometry = () => bubbleCabinMeshes;

const robotCabinMeshes: VisualMesh[] = [
  rounded('neck-joint', [0.5, 0.168, cz * 0.71], 0.057, '#344662', [-0.072, cabinBottom + 0.084, 0], steel),
  rounded('robot-shell', [cx * 0.91, 0.429, cz * 0.88], 0.094, '#7485c0', [-0.029, 0.042, 0]),
  rounded('wraparound-face', [0.328, 0.236, cz * 0.97], 0.067, '#28354f', [0.196, 0.054, 0], glass),
  ...[-1, 1].flatMap((side) => [
    rounded('eye-' + side, [0.02, 0.089, 0.111], 0.009, ice, [0.364, 0.072, side * 0.181], glow('#58e4d8')),
    axleDisc('ear-' + side, 0.125, 0.078, '#eda94d', [-0.127, 0.033, side * (cz / 2 - 0.042)], plastic, 20),
    axleDisc('ear-socket-' + side, 0.057, 0.027, '#405270', [-0.127, 0.033, side * (cz / 2 - 0.0135)], steel, 12),
  ]),
  rounded('rear-hatch', [0.069, 0.124, 0.32], 0.031, '#a0b4dd', [-0.34, 0.054, 0]),
];
export const robotCabin: AssetGeometry = () => robotCabinMeshes;

const [bx, by, bz] = bodyMount.size;
const shoulderBase = wheelEnvelope.radius * 2 - bodyMount.position[1] + 0.005;
const shoulderHeight = by / 2 - shoulderBase;
const sillHeight = by - shoulderHeight;
const sillWidth = 2 * (Math.abs(wheelMounts[0].position[2]) - shoulder) - 0.020;

// Each side of the cosmetic seam uses the same stepped cross-section. The
// lower section clears the inside tire faces, and the wide shoulder sits above them.
function chassisCoupling(x: number): VisualMesh[] {
  const depth = 0.042;
  return [
    box('coupling-shoulder', [depth, shoulderHeight, bz], graphite, [x, by / 2 - shoulderHeight / 2, 0], plastic),
    box('coupling-sill', [depth, sillHeight, sillWidth], graphite, [x, -by / 2 + sillHeight / 2, 0], steel),
  ];
}

const bodyFoundation = [
  ...chassisCoupling(-bx / 2 + 0.021),
  rounded('cast-sill', [bx - 0.025, sillHeight + 0.065, sillWidth - 0.015], 0.059, '#344252',
    [0.0125, -by / 2 + (sillHeight + 0.065) / 2, 0], steel),
];

function sidePanel(id: string, size: Vec3, color: string, x: number, y: number,
  side: number, inset = 0, finish: Finish = plastic, tilt = 0): VisualMesh {
  return rounded(id + '-' + side, size, Math.min(0.026, size[2] * 0.45), color,
    [x, y, side * (bz / 2 - size[2] / 2 - inset)], finish, [0, 0, tilt]);
}

const classicBodyMeshes = [
  ...bodyFoundation,
  rounded('cast-engine-hood', [bx - 0.069, shoulderHeight - 0.004, bz - 0.025], 0.084, '#e99a31',
    [0.0075, by / 2 - (shoulderHeight + 0.004) / 2, 0]),
  rounded('mast-saddle', [0.167, 0.184, 0.69], 0.053, '#677d8b', [bx / 2 - 0.0835, 0.113, 0], steel),
  ...[-1, 1].flatMap((side) => [
    sidePanel('engine-access', [0.451, 0.174, 0.066], '#ba702d', -0.16, 0.144, side, 0.011),
    sidePanel('recessed-grille', [0.276, 0.101, 0.034], '#414c5a', -0.183, 0.152, side, 0.006),
    ...[-0.237, -0.127].map((x, i) =>
      sidePanel('grille-fin-' + i, [0.058, 0.079, 0.023], '#8495a4', x, 0.155, side, 0.001, steel, -0.23)),
    sidePanel('boarding-step', [0.283, 0.091, 0.114], '#637482', -0.190, -0.082, side, 0.019, steel),
  ]),
];
export const classicBody: AssetGeometry = () => classicBodyMeshes;

const brickBodyMeshes = [
  ...bodyFoundation,
  rounded('module-tray', [bx - 0.049, 0.149, bz - 0.096], 0.055, '#394963', [0.02, 0.095, 0]),
  ...[-0.357, -0.015, 0.328].map((x, i) =>
    rounded('molded-module-' + i, [0.312, [0.241, 0.269, 0.21][i], bz - [0.072, 0.014, 0.043][i]],
      0.064, ['#ef785d', '#70beb8', '#e6ab3f'][i], [x, [0.198, 0.181, 0.178][i], 0])),
  ...[-1, 1].flatMap((side) => [
    sidePanel('connector-bed', [0.208, 0.115, 0.055], '#355968', -0.015, 0.180, side, 0.002),
    ...[-0.368, 0.328].map((x, i) =>
      axleDisc('connector-stud-' + side + ':' + i, 0.050, 0.054, '#ffe4aa',
        [x, 0.178, side * (bz / 2 - 0.029)], plastic, 12)),
    axleDisc('center-fastener-' + side, 0.034, 0.02, silver,
      [-0.015, 0.18, side * (bz / 2 - 0.010)], steel, 8),
  ]),
];
export const brickBody: AssetGeometry = () => brickBodyMeshes;

const spaceBodyMeshes = [
  ...bodyFoundation,
  rounded('cockpit-deck', [bx - 0.075, 0.203, bz * 0.76], 0.098, '#a8c9dd', [-0.004, 0.218, 0],
    { roughness: 0.28, metalness: 0.21 }),
  oval('forward-nacelle', [0.473, 0.234, 0.70], '#527a9c', [0.326, 0.138, 0], steel),
  ...[-1, 1].flatMap((side) => [
    oval('swept-fender-' + side, [1.029, 0.266, 0.329], '#366d89', [0.012, 0.159, side * 0.283]),
    sidePanel('light-bar-housing', [0.524, 0.080, 0.057], '#294960', 0.02, 0.162, side, 0.004),
    sidePanel('light-bar', [0.448, 0.035, 0.018], ice, 0.025, 0.164, side, 0, glow('#57d3ce')),
    sidePanel('access-latch', [0.126, 0.052, 0.048], '#a6bad1', -0.33, 0.134, side, 0.014, steel),
  ]),
];
export const spaceBody: AssetGeometry = () => spaceBodyMeshes;

const [rx, ry, rz] = rearMount.size;
const rearFace = -rx / 2;
const rearFoundation = [
  ...chassisCoupling(rx / 2 - 0.021),
  rounded('ballast-base', [rx - 0.052, sillHeight + 0.071, sillWidth - 0.01], 0.059, '#344252',
    [-0.002, -ry / 2 + (sillHeight + 0.071) / 2, 0], steel),
];

const classicRearMeshes = [
  ...rearFoundation,
  rounded('cast-counterweight', [rx - 0.054, 0.285, rz - 0.033], 0.11, '#e99a31',
    [rearFace + 0.030 + (rx - 0.054) / 2, 0.171, 0]),
  rounded('molded-bumper', [0.119, 0.197, 0.673], 0.056, '#3f4b60', [rearFace + 0.0725, -0.014, 0]),
  rounded('tow-eye-surround', [0.055, 0.102, 0.192], 0.026, '#657d8b', [rearFace + 0.0335, -0.019, 0], steel),
  rounded('tow-eye-inset', [0.028, 0.047, 0.105], 0.012, '#233044', [rearFace + 0.014, -0.019, 0]),
  ...[-1, 1].flatMap((side) => [
    rounded('marker-gasket-' + side, [0.088, 0.108, 0.174], 0.036, '#7b4739',
      [rearFace + 0.056, 0.145, side * 0.234]),
    rounded('marker-lens-' + side, [0.056, 0.068, 0.128], 0.026, '#f27150',
      [rearFace + 0.029, 0.145, side * 0.234], glow('#d15331')),
  ]),
];
export const classicRear: AssetGeometry = () => classicRearMeshes;

const batteryRearMeshes = [
  ...rearFoundation,
  rounded('power-pack', [rx - 0.052, 0.249, rz - 0.068], 0.066, '#419789', [0.003, 0.152, 0]),
  rounded('removable-lid', [0.240, 0.098, 0.854], 0.044, '#aadac1', [0.013, 0.268, 0]),
  ...[-1, 1].map((side) => rounded('lid-latch-' + side, [0.117, 0.109, 0.073], 0.032, amber,
    [-0.007, 0.224, side * 0.393])),
  rounded('charge-display', [0.086, 0.156, 0.569], 0.041, '#203b48', [rearFace + 0.052, 0.105, 0], glass),
  ...[-0.189, -0.063, 0.063, 0.189].map((z, i) =>
    rounded('charge-bar-' + i, [0.031, 0.078, 0.086], 0.014, i === 3 ? '#5d897e' : '#c4f497',
      [rearFace + 0.0155, 0.105, z], i === 3 ? plastic : glow('#6ec287'))),
  rounded('lower-guard', [0.118, 0.091, 0.625], 0.037, '#57797c', [rearFace + 0.059, -0.085, 0], steel),
];
export const batteryRear: AssetGeometry = () => batteryRearMeshes;

const boosterRearMeshes = [
  ...rearFoundation,
  rounded('thruster-yoke', [0.219, 0.286, 0.841], 0.072, '#596d9e', [0.018, 0.164, 0]),
  rounded('upper-heat-shield', [0.193, 0.099, 0.557], 0.046, '#aebed7', [-0.020, 0.244, 0], steel),
  ...[-1, 1].flatMap((side) => [
    lathe('bell-' + side, [[0.106, -0.006], [0.138, -0.006], [0.170, 0.045], [0.174, 0.072],
      [0.158, 0.089], [0.123, 0.089], [0.108, 0.073], [0.092, 0.029], [0.106, -0.006]],
      24, '#f1a36b', [rearFace + 0.089, 0.121, side * 0.199], [0, 0, Math.PI / 2], steel),
    rearDisc('nozzle-throat-' + side, 0.111, 0.028, '#2b394f',
      [rearFace + 0.054, 0.121, side * 0.199], steel),
    rearDisc('booster-core-' + side, 0.062, 0.025, ice,
      [rearFace + 0.038, 0.121, side * 0.199], glow('#43cece')),
  ]),
  rounded('lower-heat-shield', [0.127, 0.092, 0.611], 0.040, '#556786', [rearFace + 0.067, -0.092, 0], steel),
];
export const boosterRear: AssetGeometry = () => boosterRearMeshes;

const mastSteel: Finish = { roughness: 0.48, metalness: 0.5 };
const mast = [
  box('common-mast', [mastMount.size[0] - 0.012, mastMount.size[1], mastMount.size[2]], '#354553', [-0.006, 0, 0], mastSteel),
  ...[-1, 1].map((side) => box('guide-' + side, [0.012, mastMount.size[1] * 0.9, 0.045],
    '#8195a3', [mastMount.size[0] / 2 - 0.006, 0, side * 0.29], mastSteel)),
];
export const commonMast: AssetGeometry = () => mast;
