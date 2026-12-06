import { useSyncExternalStore } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { HoldCode, TouchInput } from './TouchInput';
import type { CameraTurnSignal } from '../scene/cameraTurnSignal';
import type { SceneResetSignal } from '../scene/resetSignal';

interface HoldButtonProps {
  input: TouchInput;
  code: HoldCode | readonly HoldCode[];
  label: string;
  glyph: string;
  caption?: string;
  className?: string;
  disabled: boolean;
}

function HoldButton({ input, code, label, glyph, caption, className = '', disabled }: HoldButtonProps) {
  const keyOwner = 'control:' + (typeof code === 'string' ? code : code.join('+'));
  const pressed = typeof code === 'string' ? input.active(code) : code.every((value) => input.active(value));

  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    // Do not filter isPrimary: both thumbs may be active at once.
    try { event.currentTarget.setPointerCapture(event.pointerId); }
    catch { /* Window pointerup/cancel provides a defensive release. */ }
    input.press(event.pointerId, code);
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    input.release(event.pointerId);
  }

  function key(event: KeyboardEvent<HTMLButtonElement>, down: boolean) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    if (down && !event.repeat && !disabled) input.press(keyOwner, code);
    else if (!down) input.release(keyOwner);
  }

  return (
    <button type="button" className={'touch-hold ' + className}
      aria-label={label} aria-pressed={pressed} disabled={disabled}
      onPointerDown={begin} onPointerUp={end} onPointerCancel={end}
      onLostPointerCapture={end} onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => key(event, true)} onKeyUp={(event) => key(event, false)}
      onBlur={() => input.release(keyOwner)}
    >
      <span className="touch-glyph" aria-hidden="true">{glyph}</span>
      {caption && <span className="touch-caption" aria-hidden="true">{caption}</span>}
    </button>
  );
}

function actionKey(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
}

export function TouchToolbar({ input, camera, reset, ready }: {
  input: TouchInput; camera: CameraTurnSignal; reset: SceneResetSignal; ready: boolean;
}) {
  return (
    <header className="touch-toolbar" aria-label="Warehouse actions">
      <a className="touch-workshop-link" href="#/workshop">Workshop</a>
      <div className="touch-camera-buttons" role="group" aria-label="Camera">
        <button type="button" aria-label="Rotate camera left" onKeyDown={actionKey}
          onClick={() => camera.request(-1)} disabled={!ready}>↶</button>
        <button type="button" aria-label="Rotate camera right" onKeyDown={actionKey}
          onClick={() => camera.request(1)} disabled={!ready}>↷</button>
      </div>
      <button type="button" className="touch-reset" aria-label="Reset level" onKeyDown={actionKey}
        onClick={() => { input.clear(); reset.request('manual'); }} disabled={!ready}>Reset</button>
    </header>
  );
}

export function TouchDrivingControls({ input, ready }: { input: TouchInput; ready: boolean }) {
  useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);
  const props = { input, disabled: !ready };
  return (
    <>
      <section className="touch-drive" aria-label="Driving controls">
        <div className="touch-section-label">DRIVE</div>
        <div className="touch-dpad">
          <HoldButton {...props} className="touch-forward-left" code={['KeyW', 'KeyA']} label="Forward and steer left (hold)" glyph="↖" />
          <HoldButton {...props} className="touch-forward-right" code={['KeyW', 'KeyD']} label="Forward and steer right (hold)" glyph="↗" />
          <HoldButton {...props} className="touch-forward" code="KeyW" label="Drive forward (hold)" glyph="↑" />
          <HoldButton {...props} className="touch-left" code="KeyA" label="Steer left (hold)" glyph="←" />
          <HoldButton {...props} className="touch-brake" code="Space" label="Brake (hold)" glyph="■" />
          <HoldButton {...props} className="touch-right" code="KeyD" label="Steer right (hold)" glyph="→" />
          <HoldButton {...props} className="touch-reverse-left" code={['KeyS', 'KeyA']} label="Reverse and steer left (hold)" glyph="↙" />
          <HoldButton {...props} className="touch-reverse" code="KeyS" label="Reverse (hold)" glyph="↓" />
          <HoldButton {...props} className="touch-reverse-right" code={['KeyS', 'KeyD']} label="Reverse and steer right (hold)" glyph="↘" />
        </div>
      </section>
      <section className="touch-lift" aria-label="Fork controls">
        <div className="touch-section-label">FORKS</div>
        <div className="touch-fork-buttons">
          <HoldButton {...props} code="KeyZ" label="Raise forks (hold)" glyph="↑" caption="Raise" />
          <HoldButton {...props} code="KeyX" label="Lower forks (hold)" glyph="↓" caption="Lower" />
        </div>
        <button type="button" className="touch-precision" aria-label="Precision mode"
          aria-pressed={input.precise} disabled={!ready} onKeyDown={actionKey}
          onClick={() => input.togglePrecision()}>
          <span aria-hidden="true">◎</span> Precision
        </button>
      </section>
    </>
  );
}
