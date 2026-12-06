export type Screen = 'warehouse' | 'workshop';

// Hash routing keeps both screens available on any static host.
// Unknown routes safely fall back to the default workshop.
export function screenFromHash(hash: string): Screen {
  return hash === '#/play' ? 'warehouse' : 'workshop';
}
