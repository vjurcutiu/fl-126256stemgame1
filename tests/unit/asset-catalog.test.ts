import { describe, expect, it } from 'vitest';
import { assetCatalog, availableAsset, buildSignature, DEFAULT_BUILD, FORKLIFT_SLOTS, resolveAsset, sanitizeBuild, selectAsset } from '../../src/vehicle/assets/catalog';

describe('C02-T01 / C03-T01 typed visual catalog and complete asset pack', () => {
  it('registers thirty unique renderable assets with a classic default per slot', () => {
    const ids = FORKLIFT_SLOTS.flatMap((slot) => {
      const options = assetCatalog[slot];
      expect(options).toHaveLength(6);
      expect(options.filter((option) => option.status === 'ready')).toHaveLength(6);
      expect(options.every((option) => option.slot === slot)).toBe(true);
      for (const option of options) {
        expect(option.geometry(1).length).toBeGreaterThan(0);
        expect(option.provenance).not.toBe('');
      }
      const selected = resolveAsset(slot, DEFAULT_BUILD.slots[slot]);
      expect(selected.id).toBe(slot + '-classic');
      expect(selected.geometry(1).length).toBeGreaterThan(0);
      expect(selected.provenance).not.toBe('');
      return options.map((option) => option.id);
    });
    expect(new Set(ids).size).toBe(30);
  });

  it('validates default, missing, unknown and cross-slot selections', () => {
    expect(sanitizeBuild(DEFAULT_BUILD)).toEqual(DEFAULT_BUILD);
    for (const value of [undefined, null, [], {}, { version: 2, slots: DEFAULT_BUILD.slots }]) {
      expect(sanitizeBuild(value)).toEqual(DEFAULT_BUILD);
    }
    const invalid = { version: 1, slots: {
      wheels: 'forks-classic', forks: 'forks-unknown', cabin: '/remote.glb', body: 2,
    } };
    expect(sanitizeBuild(invalid)).toEqual(DEFAULT_BUILD);
    expect(availableAsset('wheels', 'wheels-monster')?.id).toBe('wheels-monster');
    expect(availableAsset('wheels', 'forks-classic')).toBeUndefined();
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'forks-classic')).toBe(DEFAULT_BUILD);
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'wheels-missing')).toBe(DEFAULT_BUILD);
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'wheels-neon').slots).toEqual({ ...DEFAULT_BUILD.slots, wheels: 'wheels-neon' });
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'wheels-classic')).toBe(DEFAULT_BUILD);
    expect(buildSignature(DEFAULT_BUILD)).toBe('wheels-classic|forks-classic|cabin-classic|body-classic|rear-classic');
  });
});

describe('C03-T01 independent slot combinations', () => {
  it('resolves all 7,776 builds without fallback, mutation or cross-slot interference', () => {
    let builds = [DEFAULT_BUILD];
    for (const slot of FORKLIFT_SLOTS) {
      builds = builds.flatMap((build) => assetCatalog[slot].map((asset) => {
        const next = selectAsset(build, slot, asset.id);
        expect(next.slots[slot]).toBe(asset.id);
        for (const other of FORKLIFT_SLOTS) {
          if (other !== slot) expect(next.slots[other]).toBe(build.slots[other]);
        }
        expect(resolveAsset(slot, next.slots[slot]).id).toBe(asset.id);
        return next;
      }));
    }
    expect(builds).toHaveLength(7776);
    expect(new Set(builds.map(buildSignature)).size).toBe(7776);
    for (const build of builds) expect(sanitizeBuild(build)).toEqual(build);
    expect(DEFAULT_BUILD.slots.wheels).toBe('wheels-classic');
  });
});
