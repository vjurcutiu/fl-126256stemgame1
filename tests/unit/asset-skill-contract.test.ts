import { describe, expect, it } from 'vitest';
import contract from '../../.agents/skills/game-asset-creator/references/mount-contract.json';
import { forkliftConfig } from '../../src/vehicle/config';
import { chassisMount, cabinMount, bodyMount, rearMount, mastMount, forkMounts, wheelMounts, wheelEnvelope, REAR_SEAM_X } from '../../src/vehicle/assets/mounts';

function vector(actual: readonly number[], recorded: readonly number[]) {
  expect(actual).toHaveLength(recorded.length);
  actual.forEach((value, i) => expect(value).toBeCloseTo(recorded[i], 9));
}

describe('ASSET-SKILL-T01 external authoring contract is aligned with live mounts', () => {
  it('keeps the Blender reference snapshot synchronized with the authoritative source', () => {
    expect(contract.version).toBe(1);
    expect(contract.units).toBe('metres');
    expect(contract.axes).toEqual({ forward: '+X', up: '+Y', right: '+Z' });
    vector(chassisMount.position, contract.chassis.center);
    vector(chassisMount.size, contract.chassis.size);
    expect(REAR_SEAM_X).toBeCloseTo(contract.rearSeamX, 9);
    for (const [actual, recorded] of [
      [cabinMount, contract.slots.cabin], [bodyMount, contract.slots.body],
      [rearMount, contract.slots.rear], [mastMount, contract.mast],
    ] as const) {
      vector(actual.position, recorded.anchor);
      vector(actual.size, recorded.size);
    }
    expect(wheelMounts).toHaveLength(contract.slots.wheels.instances);
    wheelMounts.forEach((wheel, i) => vector(wheel.position, contract.slots.wheels.anchors[i]));
    expect(wheelEnvelope.radius).toBe(contract.slots.wheels.radius);
    expect(wheelEnvelope.width).toBe(contract.slots.wheels.width);
    expect(wheelEnvelope.hubExtension).toBe(contract.slots.wheels.hubExtension);
    expect(forkMounts).toHaveLength(contract.slots.forks.instances);
    forkMounts.forEach((fork, i) => {
      vector(fork.position, contract.slots.forks.anchors[i]);
      vector(fork.size, contract.slots.forks.size);
    });
    vector([forkliftConfig.liftMin, forkliftConfig.liftMax], contract.slots.forks.liftTravel);
  });
});
