export const FIXED_STEP_SECONDS = 1 / 60;
export const MAX_SUBSTEPS = 8;
const EPSILON = 1e-10;

/** Accumulates render time but always advances simulation in identical steps. */
export class FixedStepClock {
  private accumulator = 0;

  advance(deltaSeconds: number, step: () => void): number {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return 0;

    // Drop excess time on long stalls (e.g. background tabs). No huge physics dt.
    this.accumulator = Math.min(
      this.accumulator + deltaSeconds,
      FIXED_STEP_SECONDS * MAX_SUBSTEPS,
    );
    let count = 0;
    while (this.accumulator + EPSILON >= FIXED_STEP_SECONDS && count < MAX_SUBSTEPS) {
      step();
      this.accumulator = Math.max(0, this.accumulator - FIXED_STEP_SECONDS);
      count++;
    }
    return count;
  }

  reset(): void {
    this.accumulator = 0;
  }
}
