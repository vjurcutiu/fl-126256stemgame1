export const FRAME_SAMPLE_CAPACITY = 120;

export interface FrameStatistics {
  count: number;
  medianMs: number;
  p95Ms: number;
}

export function summarizeFrameIntervals(samples: readonly number[]): FrameStatistics {
  const sorted = samples.filter((ms) => Number.isFinite(ms) && ms > 0).sort((a, b) => a - b);
  const count = sorted.length;
  if (!count) return { count: 0, medianMs: 0, p95Ms: 0 };
  const middle = Math.floor(count / 2);
  return {
    count,
    medianMs: count % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95Ms: sorted[Math.max(0, Math.ceil(count * 0.95) - 1)],
  };
}

/** Bounded, foreground render-cadence samples, not GPU timings.
 * Ignore the first delta after a reset/resume; it can span inactivity. */
export class FrameIntervalWindow {
  private readonly values: number[] = [];
  private index = 0;
  private skip = true;

  reset(): void {
    this.values.length = 0;
    this.index = 0;
    this.skip = true;
  }

  push(deltaSeconds: number): void {
    if (this.skip) {
      this.skip = false;
      return;
    }
    const ms = deltaSeconds * 1000;
    if (!Number.isFinite(ms) || ms <= 0) return;
    if (this.values.length < FRAME_SAMPLE_CAPACITY) this.values.push(ms);
    else {
      this.values[this.index] = ms;
      this.index = (this.index + 1) % FRAME_SAMPLE_CAPACITY;
    }
  }

  summary(): FrameStatistics { return summarizeFrameIntervals(this.values); }
}
