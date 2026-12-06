import { describe, expect, it } from 'vitest';
import { DEFAULT_BUILD, sanitizeBuild, selectAsset } from '../../src/vehicle/assets/catalog';
import type { ForkliftBuildV1 } from '../../src/vehicle/assets/catalog';
import { BUILD_STORAGE_KEY, deserializeBuild, loadBuild, saveBuild, serializeBuild } from '../../src/vehicle/assets/storage';
import type { BuildStorage } from '../../src/vehicle/assets/storage';

const mixed: ForkliftBuildV1 = {
  version: 1,
  slots: { wheels: 'wheels-neon', forks: 'forks-claw', cabin: 'cabin-robot', body: 'body-space', rear: 'rear-battery' },
};

function memoryStorage() {
  const values = new Map<string, string>();
  const storage: BuildStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
  return { values, storage, access: () => storage };
}

describe('C04-T01 local build persistence', () => {
  it('round-trips the versioned five-slot build and explicit reset', () => {
    const { values, access } = memoryStorage();
    values.set('unrelated-key', 'untouched');
    expect(loadBuild(access)).toEqual(DEFAULT_BUILD);
    expect(saveBuild(mixed, access)).toBe(true);
    expect(JSON.parse(values.get(BUILD_STORAGE_KEY)!)).toEqual(mixed);
    expect(loadBuild(access)).toEqual(mixed);
    expect(deserializeBuild(serializeBuild(mixed))).toEqual(mixed);
    const changed = selectAsset(loadBuild(access), 'rear', 'rear-booster');
    expect(saveBuild(changed, access)).toBe(true);
    expect(loadBuild(access)).toEqual({ ...mixed, slots: { ...mixed.slots, rear: 'rear-booster' } });
    expect(saveBuild(DEFAULT_BUILD, access)).toBe(true);
    expect(loadBuild(access)).toEqual(DEFAULT_BUILD);
    expect(values.get('unrelated-key')).toBe('untouched');
  });

  it('sanitizes corrupt, unknown-version and incomplete persisted data', () => {
    for (const raw of [null, '', '{', 'null', '[]', '{}', JSON.stringify({ ...mixed, version: 2 })]) {
      expect(deserializeBuild(raw)).toEqual(DEFAULT_BUILD);
    }
    const invalid = { version: 1, slots: {
      wheels: 'wheels-neon', forks: 'wheels-neon', cabin: 'https://example.invalid/asset', body: 'body-space',
      extra: 'ignored',
    } };
    expect(deserializeBuild(JSON.stringify(invalid))).toEqual({
      version: 1,
      slots: { ...DEFAULT_BUILD.slots, wheels: 'wheels-neon', body: 'body-space' },
    });
    const { values, access } = memoryStorage();
    values.set(BUILD_STORAGE_KEY, JSON.stringify(invalid));
    expect(loadBuild(access)).toEqual(sanitizeBuild(invalid));
  });

  it('falls back safely when the storage getter or read operation throws', () => {
    const unavailable = () => { throw new Error('Storage disabled'); };
    expect(loadBuild(unavailable)).toEqual(DEFAULT_BUILD);
    expect(saveBuild(mixed, unavailable)).toBe(false);
    const readFailure: BuildStorage = {
      getItem: () => { throw new Error('Read denied'); },
      setItem: () => {},
    };
    expect(loadBuild(() => readFailure)).toEqual(DEFAULT_BUILD);
  });

  it('keeps the selected in-memory build usable after a failed write', () => {
    const quota: BuildStorage = {
      getItem: () => JSON.stringify(mixed),
      setItem: () => { throw new Error('Quota exceeded'); },
    };
    const build = selectAsset(loadBuild(() => quota), 'forks', 'forks-brick');
    expect(saveBuild(build, () => quota)).toBe(false);
    expect(build.slots.forks).toBe('forks-brick');
    expect(build.slots.wheels).toBe(mixed.slots.wheels);
  });
});
