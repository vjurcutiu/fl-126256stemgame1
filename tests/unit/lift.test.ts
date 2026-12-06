import { describe, expect, it } from 'vitest';
import { advanceLiftTarget, isLiftKey, liftInputFromKeys } from '../../src/vehicle/lift';
import { chassisParts, forkliftConfig, liftParts } from '../../src/vehicle/config';
import { cargoParts, palletizedCrate, PALLET_DECK_UNDERSIDE } from '../../src/scene/layout';
import { FIXED_STEP_SECONDS } from '../../src/physics/fixedStep';

describe('D05 lift input and bounded travel', () => {
  it('uses independent raise/lower keys and cancels opposing inputs', () => {
    expect(liftInputFromKeys(new Set(['KeyZ', 'KeyW']))).toBe(1);
    expect(liftInputFromKeys(new Set(['KeyX', 'KeyE']))).toBe(-1);
    expect(liftInputFromKeys(new Set(['KeyZ', 'KeyX']))).toBe(0);
    expect(liftInputFromKeys(new Set())).toBe(0);
    expect(isLiftKey('KeyZ')).toBe(true);
    expect(isLiftKey('KeyQ')).toBe(false);
  });

  it('ramps the target, holds it on release and clamps both limits', () => {
    let target = forkliftConfig.liftMin;
    for (let i = 0; i < 60; i++) target = advanceLiftTarget(target, 1, FIXED_STEP_SECONDS);
    expect(target).toBeCloseTo(forkliftConfig.liftSpeed, 6);
    expect(advanceLiftTarget(target, 0, 1)).toBe(target);
    expect(advanceLiftTarget(target, 1, NaN)).toBe(target);
    for (let i = 0; i < 600; i++) target = advanceLiftTarget(target, 1, FIXED_STEP_SECONDS);
    expect(target).toBe(forkliftConfig.liftMax);
    for (let i = 0; i < 600; i++) target = advanceLiftTarget(target, -1, FIXED_STEP_SECONDS);
    expect(target).toBe(forkliftConfig.liftMin);
  });

  it('supports slower lift positioning with Shift and preserves the same limits', () => {
    let target = 0;
    for (let i = 0; i < 60; i++) target = advanceLiftTarget(target, 1, FIXED_STEP_SECONDS, true);
    expect(target).toBeCloseTo(forkliftConfig.precisionLiftSpeed, 6);
    expect(advanceLiftTarget(target, 0, 1, true)).toBe(target);
    expect(advanceLiftTarget(0.01, -1, 1, true)).toBe(forkliftConfig.liftMin);
    expect(advanceLiftTarget(forkliftConfig.liftMax - 0.01, 1, 1, true)).toBe(forkliftConfig.liftMax);
  });

  it('gives both lowered tines geometric clearance under the pallet deck', () => {
    const pallet = palletizedCrate('probe', 0, 0);
    const runners = cargoParts(pallet).filter((part) => part.id.startsWith('runner-'));
    expect(runners).toHaveLength(3);
    expect(liftParts.map((part) => part.id).sort()).toEqual(['fork-left', 'fork-right']);
    expect(chassisParts.some((part) => part.id.startsWith('fork-'))).toBe(false);
    expect(liftParts.reduce((sum, part) => sum + part.mass, 0)).toBe(forkliftConfig.carriageMass);
    for (const tine of liftParts) {
      expect(tine.position[1] + tine.size[1] / 2).toBeLessThan(PALLET_DECK_UNDERSIDE);
      expect(tine.position[1] - tine.size[1] / 2).toBeGreaterThan(0);
      for (const runner of runners) {
        expect(Math.abs(tine.position[2] - runner.position[2]))
          .toBeGreaterThan((tine.size[2] + runner.size[2]) / 2);
      }
    }
  });
});
