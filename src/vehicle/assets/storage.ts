import { DEFAULT_BUILD, sanitizeBuild } from './catalog';
import type { ForkliftBuildV1 } from './catalog';

export const BUILD_STORAGE_KEY = 'stem-warehouse:forklift-build:v1';

// Accept a getter rather than a Storage instance: even accessing
// window.localStorage may throw when storage is disabled.
export type BuildStorage = Pick<Storage, 'getItem' | 'setItem'>;
type StorageAccess = () => BuildStorage;

const browserStorage: StorageAccess = () => window.localStorage;

export function deserializeBuild(raw: string | null): ForkliftBuildV1 {
  if (raw === null) return DEFAULT_BUILD;
  try {
    return sanitizeBuild(JSON.parse(raw) as unknown);
  } catch {
    return DEFAULT_BUILD;
  }
}

export function serializeBuild(build: ForkliftBuildV1): string {
  return JSON.stringify(sanitizeBuild(build));
}

export function loadBuild(storage: StorageAccess = browserStorage): ForkliftBuildV1 {
  try {
    return deserializeBuild(storage().getItem(BUILD_STORAGE_KEY));
  } catch {
    return DEFAULT_BUILD;
  }
}

export function saveBuild(build: ForkliftBuildV1, storage: StorageAccess = browserStorage): boolean {
  try {
    storage().setItem(BUILD_STORAGE_KEY, serializeBuild(build));
    return true;
  } catch {
    // The selected build remains usable in memory for this session.
    return false;
  }
}
