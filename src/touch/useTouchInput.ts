import { useEffect, useState } from 'react';
import { TouchInput } from './TouchInput';

// Touch laptops may also have a mouse. Narrow desktop windows can
// use the same accessible controls without changing the keyboard.
const CONTROL_QUERY = '(any-pointer: coarse), (max-width: 700px)';

export function useTouchInput() {
  const [input] = useState(() => new TouchInput());
  const [enabled, setEnabled] = useState(() => window.matchMedia(CONTROL_QUERY).matches);

  useEffect(() => {
    const controls = window.matchMedia(CONTROL_QUERY);
    const orientation = window.matchMedia('(orientation: portrait)');
    const clear = () => input.clear();
    const update = () => { clear(); setEnabled(controls.matches); };
    const visibility = () => { if (document.hidden) clear(); };
    const release = (event: PointerEvent) => input.release(event.pointerId);
    controls.addEventListener('change', update);
    orientation.addEventListener('change', clear);
    window.addEventListener('blur', clear);
    window.addEventListener('pagehide', clear);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    document.addEventListener('visibilitychange', visibility);
    setEnabled(controls.matches);
    return () => {
      clear();
      controls.removeEventListener('change', update);
      orientation.removeEventListener('change', clear);
      window.removeEventListener('blur', clear);
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [input]);

  return { input, enabled };
}
