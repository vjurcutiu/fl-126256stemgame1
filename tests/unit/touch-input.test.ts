import { describe, expect, it } from 'vitest';
import { TouchInput } from '../../src/touch/TouchInput';
import { driveInputFromKeys } from '../../src/vehicle/drive';
import { liftInputFromKeys } from '../../src/vehicle/lift';
import { CameraTurnSignal } from '../../src/scene/cameraTurnSignal';

const noKeys = new Set<string>();

describe('M01-T01 touch input ownership and mapping', () => {
  it('combines diagonal steering and lifting with separate fingers', () => {
    const input = new TouchInput();
    input.press(1, ['KeyW', 'KeyA']);
    input.press(2, 'KeyZ');
    expect(driveInputFromKeys(input.combined(noKeys))).toEqual({ throttle: 1, steer: 1, brake: false });
    expect(liftInputFromKeys(input.combined(noKeys))).toBe(1);
    input.release(2);
    expect(liftInputFromKeys(input.combined(noKeys))).toBe(0);
    expect(driveInputFromKeys(input.combined(noKeys)).throttle).toBe(1);
    input.release(1);
    expect(input.combined(noKeys)).toBe(noKeys);
  });

  it('keeps duplicate owners and keyboard holds independent', () => {
    const input = new TouchInput();
    const keyboard = new Set(['KeyW', 'KeyZ']);
    input.press(1, 'KeyW');
    input.press(2, 'KeyW');
    input.press(3, 'KeyX');
    input.release(1);
    expect(input.active('KeyW')).toBe(true);
    expect(liftInputFromKeys(input.combined(keyboard))).toBe(0);
    input.release(2);
    expect(input.active('KeyW')).toBe(false);
    expect(driveInputFromKeys(input.combined(keyboard)).throttle).toBe(1);
    input.release(3);
    expect(liftInputFromKeys(input.combined(keyboard))).toBe(1);
    expect(keyboard).toEqual(new Set(['KeyW', 'KeyZ']));
  });

  it('cancels opposite directions and keeps braking/precision semantics', () => {
    const input = new TouchInput();
    input.press(1, ['KeyW', 'KeyA']);
    input.press(2, ['KeyS', 'KeyD']);
    input.press(3, 'Space');
    input.togglePrecision();
    expect(driveInputFromKeys(input.combined(noKeys))).toEqual({ throttle: 0, steer: 0, brake: true, precision: true });
    input.release(3);
    expect(driveInputFromKeys(input.combined(noKeys)).brake).toBe(false);
    input.release(1);
    expect(driveInputFromKeys(input.combined(noKeys))).toEqual({ throttle: -1, steer: -1, brake: false, precision: true });
    input.clear();
    expect(input.precise).toBe(false);
    expect(input.combined(noKeys)).toBe(noKeys);
    input.release(2);
    expect(input.combined(noKeys)).toBe(noKeys);
  });

  it('notifies only on changes and handles repeated/released pointer IDs', () => {
    const input = new TouchInput();
    let changes = 0;
    const unsubscribe = input.subscribe(() => changes++);
    input.press(10, 'KeyW');
    input.press(10, 'KeyS');
    expect(input.active('KeyW')).toBe(true);
    expect(input.active('KeyS')).toBe(false);
    input.clear();
    input.release(10);
    expect(changes).toBe(2);
    expect(input.heldBy(10)).toBe(false);
    input.press(10, 'KeyS');
    expect(input.active('KeyS')).toBe(true);
    unsubscribe();
    input.clear();
    expect(changes).toBe(3);
  });
});

describe('M01-T02 shared camera signal', () => {
  it('uses the existing two-turn buffer and exact reset', () => {
    const signal = new CameraTurnSignal();
    for (let i = 0; i < 5; i++) signal.request(1);
    const first = signal.advance(0);
    expect(first.target).toBe(2);
    let state = first;
    for (let i = 0; i < 240; i++) state = signal.advance(1 / 60);
    expect(state).toEqual({ current: 2, target: 2 });
    signal.request(-1);
    signal.advance(1 / 60);
    signal.reset();
    expect(signal.advance(1 / 60)).toEqual({ current: 0, target: 0 });
  });
});
