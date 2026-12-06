export type Vec3 = [number, number, number];

export const sceneConfig = {
  background: '#dce8f0',
  floor: { width: 12, depth: 10, thickness: 0.25, top: 0 },
  // D01 fixed preview camera. D02 will introduce the four-angle controller.
  camera: {
    position: [11, 9, 11] as Vec3,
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
