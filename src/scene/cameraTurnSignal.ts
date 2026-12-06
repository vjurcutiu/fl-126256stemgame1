import { advanceRotation, requestTurn } from './cameraMath';
import type { RotationState, TurnDirection } from './cameraMath';

// Single bounded rotation buffer shared by touch buttons and keyboard.
export class CameraTurnSignal {
  private rotation: RotationState = { current: 0, target: 0 };

  request(direction: TurnDirection): void {
    this.rotation = requestTurn(this.rotation, direction);
  }

  advance(delta: number): RotationState {
    this.rotation = advanceRotation(this.rotation, delta);
    return this.rotation;
  }

  reset(): void {
    this.rotation = { current: 0, target: 0 };
  }
}
