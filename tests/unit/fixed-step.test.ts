import { describe, expect, it } from 'vitest';
import { FIXED_STEP_SECONDS, FixedStepClock, MAX_SUBSTEPS } from '../../src/physics/fixedStep';

describe('fixed-step clock', () => {
  it.each([30, 60, 120, 144])('produces 120 fixed steps over two seconds at %i FPS', (fps) => {
    const clock = new FixedStepClock();
    let steps = 0;
    for (let frame = 0; frame < 2 * fps; frame++) {
      clock.advance(1 / fps, () => { steps++; });
    }
    expect(steps).toBe(120);
  });

  it('accumulates fractional frames and resets pending time', () => {
    const clock = new FixedStepClock();
    let steps = 0;
    const step = () => { steps++; };
    expect(clock.advance(FIXED_STEP_SECONDS / 2, step)).toBe(0);
    expect(clock.advance(FIXED_STEP_SECONDS / 2, step)).toBe(1);
    clock.advance(FIXED_STEP_SECONDS / 2, step);
    clock.reset();
    expect(clock.advance(FIXED_STEP_SECONDS / 2, step)).toBe(0);
    expect(steps).toBe(1);
  });

  it('bounds stalls, drops excess elapsed time and ignores invalid deltas', () => {
    const clock = new FixedStepClock();
    let steps = 0;
    const step = () => { steps++; };
    expect(clock.advance(10, step)).toBe(MAX_SUBSTEPS);
    expect(clock.advance(FIXED_STEP_SECONDS, step)).toBe(1);
    for (const bad of [0, -1, NaN, Infinity]) expect(clock.advance(bad, step)).toBe(0);
    expect(steps).toBe(MAX_SUBSTEPS + 1);
  });
});
