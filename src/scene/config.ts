export type Vec3 = [number, number, number];

const floor = { width: 12, depth: 10, thickness: 0.25, top: 0 };
const maxSceneY = 2.6;
const centerY = (maxSceneY + floor.top - floor.thickness) / 2;

export const sceneConfig = {
  background: '#dce8f0',
  floor,
  // This volume includes the entire blockout, including the forklift mast and two-pallet stacks.
  bounds: {
    min: [-floor.width / 2, floor.top - floor.thickness, -floor.depth / 2] as Vec3,
    max: [floor.width / 2, maxSceneY, floor.depth / 2] as Vec3,
  },
  cameraRig: {
    target: [0, centerY, 0] as Vec3,
    radius: Math.sqrt(2) * 11,
    elevation: Math.atan(1 / Math.sqrt(2)),
    margin: 0.90,
  },
  camera: {
    position: [11, centerY + 11, 11] as Vec3,
    zoom: 44,
    near: 0.1,
    far: 100,
  },
};

/** Compute a box center so its underside touches a specified support height. */
export function restingCenterY(height: number, supportY = sceneConfig.floor.top): number {
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(supportY)) {
    throw new RangeError('Height must be finite and positive; support must be finite');
  }
  return supportY + height / 2;
}
