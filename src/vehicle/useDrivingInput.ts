import { useEffect, useRef } from 'react';
import { isDriveKey } from './drive';
import { isLiftKey } from './lift';

const isVehicleKey = (code: string) => isDriveKey(code) || isLiftKey(code);

export function useDrivingInput() {
  const held = useRef(new Set<string>());

  useEffect(() => {
    const clear = () => held.current.clear();

    function keydown(event: KeyboardEvent) {
      if (!isVehicleKey(event.code) || event.defaultPrevented) return;
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;

      event.preventDefault();
      // After losing focus, a still-held physical key must be pressed anew.
      if (event.repeat && !held.current.has(event.code)) return;
      held.current.add(event.code);
    }

    function keyup(event: KeyboardEvent) {
      if (!isVehicleKey(event.code)) return;
      held.current.delete(event.code);
    }

    function visibility() {
      if (document.hidden) clear();
    }

    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', clear);
    window.addEventListener('pagehide', clear);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clear();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
      window.removeEventListener('pagehide', clear);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  return held;
}
