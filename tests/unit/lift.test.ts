import { describe, expect, it } from 'vitest';
import { advanceLiftTarget, isLiftKey, liftInputFromKeys, relieveLoweringTarget } from '../../src/vehicle/lift';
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

  it('relieves sustained downward pressure when contact prevents further descent', () => {
    const height = 0.78;
    let target = height;
    for (let i = 0; i < 600; i++) {
      target = relieveLoweringTarget(
        advanceLiftTarget(target, -1, FIXED_STEP_SECONDS), height, 0,
      );
    }
    const lead = height - target;
    expect(lead).toBeGreaterThan(0);
    expect(lead * forkliftConfig.liftMotorStiffness)
      .toBeCloseTo(forkliftConfig.liftLoweringForceBudget, 5);
    // Releasing X does not restore the blocked/unsafe downward target.
    expect(relieveLoweringTarget(advanceLiftTarget(target, 0, FIXED_STEP_SECONDS), height, 0))
      .toBeCloseTo(target, 8);
    // A normal raise command remains effective after relief.
    const up = advanceLiftTarget(target, 1, FIXED_STEP_SECONDS);
    expect(relieveLoweringTarget(up, height, 0)).toBe(up);
    expect(up).toBeGreaterThan(height);
  });

  it('preserves ordinary descent tracking and upward load support', () => {
    const height = 0.9;
    const normalLead = forkliftConfig.liftSpeed * forkliftConfig.liftMotorDamping /
      forkliftConfig.liftMotorStiffness;
    expect(relieveLoweringTarget(height - normalLead, height, -forkliftConfig.liftSpeed))
      .toBeCloseTo(height - normalLead, 8);
    expect(relieveLoweringTarget(height + 0.05, height, 0)).toBeCloseTo(height + 0.05, 8);
    expect(relieveLoweringTarget(0, 0, 0)).toBe(0);
    expect(relieveLoweringTarget(0, 0.01, -0.5)).toBe(0);
    // Even a transient large velocity cannot accumulate a large position error.
    expect(height - relieveLoweringTarget(0, height, -5))
      .toBeCloseTo(forkliftConfig.liftMaxLoweringLead, 8);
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
