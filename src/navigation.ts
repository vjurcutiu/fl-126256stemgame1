export type Screen = 'warehouse' | 'workshop';

// Hash routing keeps both screens available on any static host. Preserve
// the original root game entry until C04 deliberately changes the default.
export function screenFromHash(hash: string): Screen {
  return hash === '#/workshop' ? 'workshop' : 'warehouse';
}
