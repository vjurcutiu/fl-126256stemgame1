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

  it.each([-1, 1] as const)('accepts two rapid turns but discards a longer burst in direction %i', (direction) => {
    let state = requestTurn({ current: 0, target: 0 }, direction);
    // A double press before the first rendered frame must be accepted.
    state = requestTurn(state, direction);
    expect(state.current).toBe(0);
    expect(state.target).toBe(2 * direction);
    for (let i = 0; i < 50; i++) state = requestTurn(state, direction);
    expect(state.target).toBe(2 * direction);
    state = advanceRotation(state, 1 / 60);
    const before = state.current;
    for (let i = 0; i < 50; i++) state = requestTurn(state, direction);
    expect(state.current).toBe(before);
    expect(state.target).toBe(2 * direction);
    const finished = settle(state);
    expect(finished.current).toBe(normalizeTurn(2 * direction));
    expect(advanceRotation(finished, 1)).toEqual(finished);
    // Once settled, another deliberate press must still work.
    expect(settle(requestTurn(finished, direction)).current).toBe(normalizeTurn(3 * direction));
  });

  it.each([-1, 1] as const)('extends a moving turn and crosses the intermediate angle without pausing (%i)', (direction) => {
    const first = requestTurn({ current: 0, target: 0 }, direction);
    let state = advanceRotation(first, 0.1);
    const before = state.current;
    state = requestTurn(state, direction);
    expect(state.current).toBe(before);
    expect(state.target).toBe(2 * direction);
    // The animation must remain active and move continuously at the
    // intermediate quarter-turn, rather than settling or starting over.
    let crossed = false;
    for (let i = 0; i < 120; i++) {
      const previous = state.current * direction;
      state = advanceRotation(state, 1 / 60);
      const next = state.current * direction;
      if (previous < 1 && next >= 1) {
        expect(isRotating(state)).toBe(true);
        expect(next - previous).toBeGreaterThan(0.02);
        const following = advanceRotation(state, 1 / 60);
        expect((following.current - state.current) * direction).toBeGreaterThan(0.02);
        crossed = true;
        break;
      }
    }
    expect(crossed).toBe(true);
    expect(settle(state).current).toBe(normalizeTurn(2 * direction));
  });

  it('refills only the available buffer slot after passing an intermediate angle', () => {
    let state = requestTurn(requestTurn({ current: 3, target: 3 }, 1), 1);
    expect(requestTurn(state, 1)).toEqual(state);
    for (let i = 0; i < 120 && state.current < 4; i++) {
      state = advanceRotation(state, 1 / 60);
    }
    expect(state.current).toBeGreaterThanOrEqual(4);
    expect(isRotating(state)).toBe(true);
    const before = state.current;
    state = requestTurn(state, 1);
    expect(state.current).toBe(before);
    expect(state.target).toBe(6);
    expect(requestTurn(state, 1)).toEqual(state);
    expect(settle(state).current).toBe(2);
  });

  it('cancels the extra turn before reversing the active turn', () => {
    let state = requestTurn(requestTurn({ current: 0, target: 0 }, 1), 1);
    state = advanceRotation(state, 0.05);
    const before = state.current;
    state = requestTurn(state, -1);
    expect(state.current).toBe(before);
    expect(state.target).toBe(1);
    state = requestTurn(state, -1);
    expect(state.target).toBe(0);
    expect(settle(state).current).toBe(0);
  });

  it('reverses an active turn without accumulating alternating requests', () => {
    let state = advanceRotation(requestTurn({ current: 3, target: 3 }, 1), 0.05);
    const before = state.current;
    for (let i = 0; i < 20; i++) {
      state = requestTurn(state, -1);
      expect(state.current).toBe(before);
      expect(state.target).toBe(3);
      state = requestTurn(state, 1);
      expect(state.target).toBe(4);
    }
    state = requestTurn(state, -1);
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
