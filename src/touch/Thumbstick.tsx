import { useSyncExternalStore } from 'react';
import type { PointerEvent } from 'react';
import type { TouchInput } from './TouchInput';
import { STICK_TRAVEL_FRACTION } from './joystickMath';

export function Thumbstick({ input, ready }: { input: TouchInput; ready: boolean }) {
  useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);
  const { x, y } = input.stickPosition;

  function position(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const travel = Math.max(1, Math.min(bounds.width, bounds.height) * STICK_TRAVEL_FRACTION);
    return {
      x: (event.clientX - bounds.left - bounds.width / 2) / travel,
      y: (event.clientY - bounds.top - bounds.height / 2) / travel,
    };
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!ready || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const p = position(event);
    if (!input.beginStick(event.pointerId, p.x, p.y)) return;
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); }
    catch {
      // Fail neutral if we cannot guarantee tracking outside the control.
      input.release(event.pointerId);
    }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!input.ownsStick(event.pointerId)) return;
    event.preventDefault();
    const p = position(event);
    input.moveStick(event.pointerId, p.x, p.y);
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (input.ownsStick(event.pointerId)) input.release(event.pointerId);
  }

  return (
    <div className={'touch-stick' + (input.stickHeld ? ' is-held' : '')}
      role="group" aria-label="Movement thumbstick"
      aria-disabled={!ready} data-testid="movement-thumbstick"
      data-stick-held={input.stickHeld} data-stick-x={x.toFixed(5)} data-stick-y={y.toFixed(5)}
      onPointerDown={begin} onPointerMove={move}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onContextMenu={(event) => event.preventDefault()}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="50" r="48" fill="#263e4d" stroke="#68828f" strokeWidth="1.5"/>
        <circle cx="50" cy="50" r="32" fill="#354f5d" stroke="#8098a2" strokeDasharray="1.7 2.8"/>
        <path d="M50 5l-3.5 5h7Z M50 95l-3.5 -5h7Z M5 50l5 -3.5v7Z M95 50l-5 -3.5v7Z" fill="#c0d3d9"/>
        <circle cx="50" cy="50" r="4" fill="#9ab2bc"/>
        <g className="touch-stick-knob" style={{ transform: 'translate(' + (x * 32) + 'px, ' + (y * 32) + 'px)' }}>
          <circle cx="50" cy="51" r="16" fill="#122d3b" opacity=".65"/>
          <circle cx="50" cy="50" r="16" fill="#efbb53" stroke="#956922" strokeWidth="1.2"/>
          <circle cx="50" cy="50" r="11.5" fill="none" stroke="#ffe0a0" strokeWidth="1.2"/>
          <path d="M45 47h10M45 50h10M45 53h10" stroke="#ad7e30" strokeWidth="1.2" strokeLinecap="round"/>
        </g>
      </svg>
    </div>
  );
}
