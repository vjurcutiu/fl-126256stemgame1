import { describe, expect, it } from 'vitest';
import { restingCenterY, sceneConfig } from '../../src/scene/config';

describe('D01 scene configuration', () => {
  it('uses a finite positive floor size and a valid initial camera', () => {
    const { floor, camera } = sceneConfig;
    expect(floor.width).toBeGreaterThan(0);
    expect(floor.depth).toBeGreaterThan(0);
    expect(floor.thickness).toBeGreaterThan(0);
    expect(camera.position.every(Number.isFinite)).toBe(true);
    expect(camera.position[1]).toBeGreaterThan(floor.top);
    expect(camera.zoom).toBeGreaterThan(0);
    expect(camera.near).toBeGreaterThan(0);
    expect(camera.far).toBeGreaterThan(camera.near);
  });

  it('places cargo at the floor or an elevated support without initial penetration', () => {
    expect(restingCenterY(1)).toBe(0.5);
    expect(restingCenterY(0.6, 1.5)).toBeCloseTo(1.8);
  });

  it.each([0, -1, NaN, Infinity])('rejects invalid object height %s', (height) => {
    expect(() => restingCenterY(height)).toThrow(RangeError);
  });

  it('rejects non-finite support positions', () => {
    expect(() => restingCenterY(1, Infinity)).toThrow(RangeError);
  });
});
