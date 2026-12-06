import { clampDriveAxis, driveInputFromKeys } from '../vehicle/drive';
import type { DriveInput } from '../vehicle/drive';
import { clampStick, stickDrive } from './joystickMath';
import type { StickPosition } from './joystickMath';

// Each pointer owns one logical control independently of other fingers
// and of the existing keyboard state.
export type HoldCode = 'KeyW' | 'KeyS' | 'KeyA' | 'KeyD' | 'Space' | 'KeyZ' | 'KeyX';
type Owner = number | string;

export class TouchInput {
  private readonly holds = new Map<Owner, readonly HoldCode[]>();
  private precision = false;
  private stickOwner: number | null = null;
  private stick: StickPosition = { x: 0, y: 0 };
  private revision = 0;
  private readonly listeners = new Set<() => void>();

  getSnapshot = (): number => this.revision;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private changed() {
    this.revision++;
    for (const listener of this.listeners) listener();
  }

  press(owner: Owner, code: HoldCode | readonly HoldCode[]): void {
    if (this.holds.has(owner) || this.stickOwner === owner) return;
    this.holds.set(owner, typeof code === 'string' ? [code] : [...code]);
    this.changed();
  }

  release(owner: Owner): void {
    let changed = this.holds.delete(owner);
    if (this.stickOwner === owner) {
      this.stickOwner = null;
      this.stick = { x: 0, y: 0 };
      changed = true;
    }
    if (changed) this.changed();
  }

  beginStick(owner: number, x: number, y: number): boolean {
    if (this.stickOwner !== null || this.holds.has(owner)) return false;
    this.stickOwner = owner;
    this.stick = clampStick(x, y);
    this.changed();
    return true;
  }

  moveStick(owner: number, x: number, y: number): void {
    if (this.stickOwner !== owner) return;
    const next = clampStick(x, y);
    if (next.x === this.stick.x && next.y === this.stick.y) return;
    this.stick = next;
    this.changed();
  }

  get stickPosition(): Readonly<StickPosition> { return this.stick; }
  get stickHeld(): boolean { return this.stickOwner !== null; }

  ownsStick(owner: number): boolean { return this.stickOwner === owner; }

  drive(keyboard: ReadonlySet<string>): DriveInput {
    const digital = driveInputFromKeys(this.combined(keyboard));
    if (!this.stickHeld) return digital;
    const analog = stickDrive(this.stick);
    // Opposing keyboard and analog commands cancel proportionally; matching
    // commands saturate at the original limits. Brake always takes priority.
    return {
      ...digital,
      throttle: clampDriveAxis(digital.throttle + analog.throttle),
      steer: clampDriveAxis(digital.steer + analog.steer),
    };
  }

  active(code: HoldCode): boolean {
    for (const held of this.holds.values()) if (held.includes(code)) return true;
    return false;
  }

  heldBy(owner: Owner): boolean { return this.holds.has(owner) || this.stickOwner === owner; }

  get precise(): boolean { return this.precision; }

  togglePrecision(): void {
    this.precision = !this.precision;
    this.changed();
  }

  clear(): void {
    if (!this.holds.size && !this.precision && !this.stickHeld) return;
    this.holds.clear();
    this.stickOwner = null;
    this.stick = { x: 0, y: 0 };
    this.precision = false;
    this.changed();
  }

  combined(keyboard: ReadonlySet<string>): ReadonlySet<string> {
    if (!this.holds.size && !this.precision) return keyboard;
    const keys = new Set(keyboard);
    for (const held of this.holds.values()) for (const code of held) keys.add(code);
    if (this.precision) keys.add('ShiftLeft');
    return keys;
  }
}
