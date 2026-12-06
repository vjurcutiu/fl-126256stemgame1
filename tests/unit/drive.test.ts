import { describe, expect, it } from 'vitest';
import { computeDriveCommand, driveInputFromKeys, forwardSpeed, isDriveKey, neutralDrive, yawFromQuaternion } from '../../src/vehicle/drive';
import type { DriveInput, DriveState } from '../../src/vehicle/drive';
import { forkliftConfig } from '../../src/vehicle/config';

const dt = 1 / 60;
const forward: DriveInput = { throttle: 1, steer: 0, brake: false };
const reverse: DriveInput = { throttle: -1, steer: 0, brake: false };
const initial: DriveState = { yaw: 0, vx: 0, vz: 0, angularY: 0 };

function run(state: DriveState, input: DriveInput, frames: number): DriveState {
  for (let i = 0; i < frames; i++) {
    state = { ...state, ...computeDriveCommand(state, input, dt) };
  }
  return state;
}

describe('D04 keyboard mapping', () => {
  it('combines movement and steering, accepts arrow aliases and ignores camera keys', () => {
    expect(driveInputFromKeys(new Set(['KeyW', 'KeyA', 'ArrowUp', 'KeyE'])))
      .toEqual({ throttle: 1, steer: 1, brake: false });
    expect(driveInputFromKeys(new Set(['ArrowDown', 'ArrowRight', 'Space'])))
      .toEqual({ throttle: -1, steer: -1, brake: true });
    expect(isDriveKey('KeyQ')).toBe(false);
    expect(isDriveKey('KeyE')).toBe(false);
  });

  it('uses either Shift key for precision without changing steering or braking', () => {
    for (const key of ['ShiftLeft', 'ShiftRight']) {
      expect(isDriveKey(key)).toBe(true);
      expect(driveInputFromKeys(new Set([key, 'KeyW', 'KeyA', 'Space'])))
        .toEqual({ throttle: 1, steer: 1, brake: true, precision: true });
    }
    expect(driveInputFromKeys(new Set(['KeyW']))).toEqual(forward);
  });

  it('cancels opposing keys and returns neutral when all keys are released', () => {
    expect(driveInputFromKeys(new Set(['KeyW', 'ArrowDown', 'KeyA', 'KeyD'])))
      .toEqual(neutralDrive());
    expect(driveInputFromKeys(new Set())).toEqual(neutralDrive());
  });
});

describe('D04-T01 fixed-step drive motor', () => {
  it('accelerates gradually and caps forward and reverse speed', () => {
    expect(computeDriveCommand(initial, forward, dt).vx)
      .toBeCloseTo(forkliftConfig.acceleration * dt, 8);
    expect(run(initial, forward, 240).vx).toBeCloseTo(forkliftConfig.maxForwardSpeed, 6);
    expect(run(initial, reverse, 240).vx).toBeCloseTo(-forkliftConfig.maxReverseSpeed, 6);
  });

  it('brakes before reversing and stops on release or service brake', () => {
    const moving = run(initial, forward, 120);
    const first = computeDriveCommand(moving, reverse, dt);
    expect(first.vx).toBeGreaterThan(0);
    expect(first.vx).toBeLessThan(moving.vx);
    expect(run(moving, reverse, 180).vx).toBeCloseTo(-forkliftConfig.maxReverseSpeed);
    expect(run(moving, neutralDrive(), 60).vx).toBeCloseTo(0);
    expect(run(moving, { ...forward, brake: true }, 30).vx).toBeCloseTo(0);
  });

  it('crosses zero within a fixed step instead of getting trapped by solver residuals', () => {
    for (const residual of [0.001, 0.02, 0.05, 0.10]) {
      const expected = forkliftConfig.acceleration *
        (dt - residual / forkliftConfig.brakeDeceleration);
      expect(computeDriveCommand({ ...initial, vx: residual }, reverse, dt).vx)
        .toBeCloseTo(-expected, 8);
      expect(computeDriveCommand({ ...initial, vx: -residual }, forward, dt).vx)
        .toBeCloseTo(expected, 8);
    }
    // A genuinely moving truck must still brake before changing direction.
    expect(computeDriveCommand({ ...initial, vx: 1 }, reverse, dt).vx).toBeGreaterThan(0);
  });

  it('caps precision travel symmetrically and restores normal speed on release', () => {
    const slowForward = run(initial, { ...forward, precision: true }, 240);
    const slowReverse = run(initial, { ...reverse, precision: true }, 240);
    expect(slowForward.vx).toBeCloseTo(forkliftConfig.precisionSpeed, 6);
    expect(slowReverse.vx).toBeCloseTo(-forkliftConfig.precisionSpeed, 6);
    expect(run(slowForward, forward, 240).vx).toBeCloseTo(forkliftConfig.maxForwardSpeed, 6);
    expect(run(slowForward, { ...forward, precision: true, brake: true }, 60).vx).toBeCloseTo(0);
  });

  it('steers relative to vehicle heading, including reversed travel', () => {
    const left = { ...forward, steer: 1 as const };
    const f = computeDriveCommand({ ...initial, vx: 2 }, left, dt);
    const r = computeDriveCommand({ ...initial, vx: -1 }, { ...reverse, steer: 1 }, dt);
    expect(f.angularY).toBeGreaterThan(0);
    expect(r.angularY).toBeLessThan(0);
    expect(computeDriveCommand(initial, { ...neutralDrive(), steer: 1 }, dt).angularY).toBe(0);
    const turned = computeDriveCommand({ ...initial, yaw: Math.PI / 2 }, forward, dt);
    expect(turned.vx).toBeCloseTo(0);
    expect(turned.vz).toBeLessThan(0);
    expect(forwardSpeed(Math.PI / 2, turned.vx, turned.vz)).toBeCloseTo(forkliftConfig.acceleration * dt);
    expect(yawFromQuaternion({ x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 })).toBeCloseTo(Math.PI / 2);
  });

  it('reduces sideways drift rather than resetting position', () => {
    const command = computeDriveCommand({ ...initial, vz: 2 }, neutralDrive(), dt);
    expect(command.vz).toBeGreaterThan(0);
    expect(command.vz).toBeLessThan(2);
  });
});

describe('M05-T02 proportional motor commands', () => {
  it.each([0.1, 0.25, 0.5, 0.75, 1])('settles at %f of the existing speed limits', (amount) => {
    expect(run(initial, { ...forward, throttle: amount }, 240).vx).toBeCloseTo(amount * forkliftConfig.maxForwardSpeed, 6);
    expect(run(initial, { ...reverse, throttle: -amount }, 240).vx).toBeCloseTo(-amount * forkliftConfig.maxReverseSpeed, 6);
    expect(run(initial, { ...forward, throttle: amount, precision: true }, 240).vx).toBeCloseTo(amount * forkliftConfig.precisionSpeed, 6);
  });
  it('scales steering without changing acceleration or reversing behavior', () => {
    const moving = { ...initial, vx: 2 };
    const half = computeDriveCommand(moving, { ...forward, steer: 0.5 }, 1);
    const full = computeDriveCommand(moving, { ...forward, steer: 1 }, 1);
    expect(half.angularY).toBeCloseTo(full.angularY / 2, 8);
    expect(half.vx).toBe(full.vx);
    expect(computeDriveCommand({ ...initial, vx: -1 }, { ...reverse, steer: 0.4 }, 1).angularY).toBeLessThan(0);
    expect(run(run(initial, forward, 240), { ...forward, throttle: 0.2 }, 240).vx).toBeCloseTo(0.2 * forkliftConfig.maxForwardSpeed, 6);
    expect(run(run(initial, forward, 240), { ...reverse, throttle: -0.3 }, 240).vx).toBeCloseTo(-0.3 * forkliftConfig.maxReverseSpeed, 6);
    expect(run(run(initial, forward, 240), { ...forward, throttle: 0.5, brake: true }, 60).vx).toBeCloseTo(0);
  });
  it('clamps excess axes and treats nonfinite input as neutral', () => {
    expect(computeDriveCommand(initial, { ...forward, throttle: 10, steer: 10 }, dt))
      .toEqual(computeDriveCommand(initial, { ...forward, steer: 1 }, dt));
    expect(computeDriveCommand(initial, { ...forward, throttle: NaN, steer: Infinity }, dt))
      .toEqual(computeDriveCommand(initial, neutralDrive(), dt));
  });
});
