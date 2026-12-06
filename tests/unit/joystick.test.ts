import { describe, expect, it } from 'vitest';
import { clampStick, stickDrive, STICK_DEAD_ZONE, STICK_EXPONENT } from '../../src/touch/joystickMath';
import { TouchInput } from '../../src/touch/TouchInput';
import { liftInputFromKeys } from '../../src/vehicle/lift';
import { neutralDrive } from '../../src/vehicle/drive';

describe('M05-T01 progressive radial thumbstick', () => {
  it('has a circular dead zone and a monotonic progressive response', () => {
    for (const [x, y] of [[0, 0], [0.06, 0.06], [STICK_DEAD_ZONE, 0], [0, -STICK_DEAD_ZONE]]) {
      expect(stickDrive({ x, y })).toEqual({ throttle: 0, steer: 0 });
    }
    let previous = 0;
    for (let i = 13; i <= 100; i++) {
      const throttle = stickDrive({ x: 0, y: -i / 100 }).throttle;
      expect(throttle).toBeGreaterThan(previous);
      expect(throttle).toBeLessThanOrEqual(1);
      previous = throttle;
    }
    expect(previous).toBe(1);
    expect(stickDrive({ x: 0, y: -0.5 }).throttle).toBeCloseTo(((0.5 - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE)) ** STICK_EXPONENT, 10);
  });
  it('preserves direction, circular saturation, steering and reverse', () => {
    expect(stickDrive({ x: 0, y: 1 })).toEqual({ throttle: -1, steer: 0 });
    expect(stickDrive({ x: -1, y: 0 })).toEqual({ throttle: 0, steer: 1 });
    expect(stickDrive({ x: 1, y: 0 })).toEqual({ throttle: 0, steer: -1 });
    const diagonal = stickDrive({ x: -2, y: -2 });
    expect(diagonal.throttle).toBeCloseTo(Math.SQRT1_2, 10);
    expect(diagonal.steer).toBeCloseTo(Math.SQRT1_2, 10);
    expect(Math.hypot(diagonal.throttle, diagonal.steer)).toBeCloseTo(1, 10);
    expect(clampStick(Infinity, 0)).toEqual({ x: 0, y: 0 });
    expect(stickDrive({ x: NaN, y: 1 })).toEqual({ throttle: 0, steer: 0 });
  });
  it('owns exactly one stick pointer, independently of forks, brake and keyboard', () => {
    const input = new TouchInput();
    const keyboard = new Set<string>();
    expect(input.beginStick(1, -0.4, -0.5)).toBe(true);
    expect(input.beginStick(2, 0, 1)).toBe(false);
    input.press(2, 'KeyZ');
    input.press(3, 'Space');
    input.togglePrecision();
    const held = input.drive(keyboard);
    expect(held.throttle).toBeGreaterThan(0);
    expect(held.steer).toBeGreaterThan(0);
    expect(held.brake).toBe(true);
    expect(held.precision).toBe(true);
    expect(liftInputFromKeys(input.combined(keyboard))).toBe(1);
    input.moveStick(2, 0, 1);
    expect(input.drive(keyboard)).toEqual(held);
    input.release(3);
    expect(input.drive(keyboard).brake).toBe(false);
    input.release(2);
    expect(input.stickHeld).toBe(true);
    expect(liftInputFromKeys(input.combined(keyboard))).toBe(0);
    input.press(4, 'KeyX');
    input.release(1);
    expect(input.stickPosition).toEqual({ x: 0, y: 0 });
    expect(liftInputFromKeys(input.combined(keyboard))).toBe(-1);
    expect(input.drive(new Set(['KeyW'])).throttle).toBe(1);
    input.moveStick(1, 0, -1);
    expect(input.drive(keyboard).throttle).toBe(0);
    input.clear();
    expect(input.drive(keyboard)).toEqual(neutralDrive());
  });
  it('combines hardware keys proportionally and clears captured ownership on reset', () => {
    const input = new TouchInput();
    input.beginStick(1, 0, -1);
    expect(input.drive(new Set(['KeyW'])).throttle).toBe(1);
    expect(input.drive(new Set(['KeyS'])).throttle).toBe(0);
    input.moveStick(1, 0, -0.5);
    expect(input.drive(new Set(['KeyS'])).throttle).toBeLessThan(0);
    input.clear();
    input.moveStick(1, 0, -1);
    expect(input.drive(new Set())).toEqual(neutralDrive());
    expect(input.beginStick(1, 0, 1)).toBe(true);
    expect(input.drive(new Set()).throttle).toBe(-1);
  });
});
