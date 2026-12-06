import { describe, expect, it } from 'vitest';
import { OrthographicCamera, Vector3 } from 'three';
import { sceneConfig } from '../../src/scene/config';
import {
  advanceRotation, boundsCorners, cameraPosition, fitOrthographicZoom,
  isRotating, normalizeTurn, requestTurn,
} from '../../src/scene/cameraMath';
import type { RotationState } from '../../src/scene/cameraMath';

const { bounds, cameraRig } = sceneConfig;

function settle(state: RotationState, dt = 1 / 60) {
  for (let i = 0; i < 600 && isRotating(state); i++) {
    state = advanceRotation(state, dt);
  }
  expect(isRotating(state)).toBe(false);
  return state;
}

describe('D02-T01 quarter-turn camera mathematics', () => {
  it('settles at four distinct angles and returns to the original pose', () => {
    let state = { current: 0, target: 0 };
    const initial = cameraPosition(0, cameraRig);
    for (const expected of [1, 2, 3, 0]) {
      state = settle(requestTurn(state, 1));
      expect(state.current).toBe(expected);
      expect(state.target).toBe(expected);
    }
    expect(cameraPosition(state.current, cameraRig)).toEqual(initial);
  });

  it('rotates in reverse and cancels opposite commands', () => {
    let state = settle(requestTurn({ current: 0, target: 0 }, -1));
    expect(state.current).toBe(3);
    state = settle(requestTurn(state, 1));
    expect(state.current).toBe(0);
    expect(normalizeTurn(-5)).toBe(3);
    const partiallyRotated = advanceRotation(requestTurn(state, 1), 0.05);
    expect(partiallyRotated.current).toBeGreaterThan(0);
    expect(partiallyRotated.current).toBeLessThan(1);
    expect(settle(requestTurn(partiallyRotated, -1)).current).toBe(0);
  });

  it('accumulates quick presses and never snaps to a new target on input', () => {
    let state = advanceRotation(requestTurn({ current: 0, target: 0 }, 1), 1 / 60);
    const before = state.current;
    state = requestTurn(requestTurn(state, 1), 1);
    expect(state.current).toBe(before);
    expect(state.target).toBe(3);
    expect(settle(state).current).toBe(3);
  });

  it('converges at different render cadences and bounds large elapsed steps', () => {
    const initial = requestTurn({ current: 0, target: 0 }, 1);
    for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
      expect(settle(initial, dt).current).toBe(1);
    }
    const step = advanceRotation(initial, 10);
    expect(step.current).toBeLessThanOrEqual(0.3 + Number.EPSILON);
    expect(advanceRotation(initial, 0)).toEqual(initial);
  });

  it('preserves distance, elevation and exact quarter-turn spacing', () => {
    const target = new Vector3(...cameraRig.target);
    const relative = [0, 1, 2, 3].map((turn) => new Vector3(...cameraPosition(turn, cameraRig)).sub(target));
    for (let i = 0; i < relative.length; i++) {
      const p = relative[i];
      const next = relative[(i + 1) % relative.length];
      expect(Math.hypot(p.x, p.z)).toBeCloseTo(cameraRig.radius);
      expect(p.y).toBeCloseTo(relative[0].y);
      expect(p.x * next.x + p.z * next.z).toBeCloseTo(0);
    }
  });
});

describe('D02-T03 orthographic warehouse framing', () => {
  it.each([[900, 600], [1280, 800], [1920, 1080], [800, 900]])(
    'fits the full blockout at %i × %i including transitional angles',
    (width, height) => {
      const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 100);
      camera.zoom = fitOrthographicZoom(width, height, bounds, cameraRig);
      camera.updateProjectionMatrix();
      for (let turn = 0; turn < 4; turn += 0.125) {
        camera.position.set(...cameraPosition(turn, cameraRig));
        camera.lookAt(...cameraRig.target);
        camera.updateMatrixWorld();
        for (const corner of boundsCorners(bounds)) {
          const p = new Vector3(...corner).project(camera);
          expect(Math.abs(p.x)).toBeLessThanOrEqual(cameraRig.margin + 1e-8);
          expect(Math.abs(p.y)).toBeLessThanOrEqual(cameraRig.margin + 1e-8);
          expect(Math.abs(p.z)).toBeLessThanOrEqual(1);
        }
      }
    },
  );
});
