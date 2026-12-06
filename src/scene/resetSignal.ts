import type { RecoveryReason } from '../physics/health';

export type ResetReason = 'initial' | 'manual' | RecoveryReason;

/** Shared between the renderer and simulation; each consumes the same epoch. */
export class SceneResetSignal {
  generation = 0;
  reason: ResetReason = 'initial';

  request(reason: Exclude<ResetReason, 'initial'>): void {
    this.reason = reason;
    this.generation++;
  }
}
