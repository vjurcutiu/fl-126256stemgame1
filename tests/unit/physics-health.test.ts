import { describe, expect, it } from 'vitest';
import { assessBodyState } from '../../src/physics/health';
import { SceneResetSignal } from '../../src/scene/resetSignal';

function body() {
  return {
    position: { x: 0, y: 1, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    velocity: { x: 0, y: 0, z: 0 },
    angularVelocity: { x: 0, y: 0, z: 0 },
  };
}

describe('D06 simulation recovery guard', () => {
  it('allows ordinary tilting and falling', () => {
    const state = body();
    state.rotation = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
    state.velocity.y = -7;
    state.angularVelocity.z = 5;
    expect(assessBodyState(state)).toBeNull();
  });

  it('detects pathological states without modifying them', () => {
    const state = body();
    state.position.y = -5;
    expect(assessBodyState(state)).toBe('escaped');
    expect(state.position.y).toBe(-5);
    expect(assessBodyState({ ...body(), velocity: { x: 41, y: 0, z: 0 } })).toBe('runaway');
    expect(assessBodyState({ ...body(), rotation: { x: 0, y: 0, z: 0, w: 0 } })).toBe('invalid-rotation');
    expect(assessBodyState({ ...body(), position: { x: NaN, y: 0, z: 0 } })).toBe('non-finite');
  });

  it('publishes the same monotonic reset generation to both scene controllers', () => {
    const signal = new SceneResetSignal();
    expect(signal.generation).toBe(0);
    signal.request('manual');
    expect(signal.generation).toBe(1);
    expect(signal.reason).toBe('manual');
    signal.request('escaped');
    expect(signal.generation).toBe(2);
    expect(signal.reason).toBe('escaped');
  });
});
