// Each pointer owns one logical control independently of other fingers
// and of the existing keyboard state.
export type HoldCode = 'KeyW' | 'KeyS' | 'KeyA' | 'KeyD' | 'Space' | 'KeyZ' | 'KeyX';
type Owner = number | string;

export class TouchInput {
  private readonly holds = new Map<Owner, readonly HoldCode[]>();
  private precision = false;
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
    if (this.holds.has(owner)) return;
    this.holds.set(owner, typeof code === 'string' ? [code] : [...code]);
    this.changed();
  }

  release(owner: Owner): void {
    if (this.holds.delete(owner)) this.changed();
  }

  active(code: HoldCode): boolean {
    for (const held of this.holds.values()) if (held.includes(code)) return true;
    return false;
  }

  heldBy(owner: Owner): boolean { return this.holds.has(owner); }

  get precise(): boolean { return this.precision; }

  togglePrecision(): void {
    this.precision = !this.precision;
    this.changed();
  }

  clear(): void {
    if (!this.holds.size && !this.precision) return;
    this.holds.clear();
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
