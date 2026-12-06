import { useEffect, useRef } from 'react';
import { SceneResetSignal } from './resetSignal';

export function useSceneReset(): SceneResetSignal {
  const signal = useRef(new SceneResetSignal()).current;

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.code !== 'KeyR' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;

      event.preventDefault();
      signal.request('manual');
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [signal]);

  return signal;
}
