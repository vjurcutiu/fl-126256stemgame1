import { useSyncExternalStore } from 'react';
import { Thumbstick } from './Thumbstick';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { HoldCode, TouchInput } from './TouchInput';
import type { CameraTurnSignal } from '../scene/cameraTurnSignal';
import { CAMERA_LABELS } from '../scene/cameraViews';
import type { CameraMode } from '../scene/cameraViews';
import type { SceneResetSignal } from '../scene/resetSignal';
import { GraphicsQualitySelect } from '../scene/GraphicsQualitySelect';
import type { GraphicsPreference, GraphicsQuality } from '../scene/graphicsQuality';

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

export function TouchToolbar({ input, camera, reset, ready, mode, onCycleCamera, graphics, quality, onGraphics }: {
  input: TouchInput; camera: CameraTurnSignal; reset: SceneResetSignal; ready: boolean;
  mode: CameraMode; onCycleCamera: () => void;
  graphics: GraphicsPreference; quality: GraphicsQuality; onGraphics: (preference: GraphicsPreference) => void;
}) {
  return (
    <header className="touch-toolbar" aria-label="Warehouse actions">
      <a className="touch-workshop-link" href="#/workshop">Workshop</a>
      <div className="touch-camera-buttons" role="group" aria-label="Camera">
        <button type="button" aria-label="Rotate camera left" onKeyDown={actionKey}
          onClick={() => camera.request(-1)} disabled={!ready || mode !== 'isometric'}>↶</button>
        <button type="button" className="touch-view-switch" aria-label="Switch camera view"
          title={CAMERA_LABELS[mode].name} onKeyDown={actionKey}
          onClick={onCycleCamera} disabled={!ready}>{CAMERA_LABELS[mode].short}</button>
        <button type="button" aria-label="Rotate camera right" onKeyDown={actionKey}
          onClick={() => camera.request(1)} disabled={!ready || mode !== 'isometric'}>↷</button>
      </div>
      <button type="button" className="touch-reset" aria-label="Reset level" onKeyDown={actionKey}
        onClick={() => { input.clear(); reset.request('manual'); }} disabled={!ready}>Reset</button>
      <GraphicsQualitySelect preference={graphics} quality={quality} onChange={onGraphics} disabled={!ready} />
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
        <Thumbstick input={input} ready={ready} />
        <HoldButton {...props} className="touch-brake" code="Space" label="Brake (hold)" glyph="■" caption="Brake" />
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
