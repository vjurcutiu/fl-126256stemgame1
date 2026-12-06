import { describe, expect, it } from 'vitest';
import { assetCatalog, availableAsset, buildSignature, DEFAULT_BUILD, FORKLIFT_SLOTS, resolveAsset, sanitizeBuild, selectAsset } from '../../src/vehicle/assets/catalog';

describe('C02-T01 typed visual catalog', () => {
  it('reserves fifteen unique IDs, with one renderable default per slot in C02', () => {
    const ids = FORKLIFT_SLOTS.flatMap((slot) => {
      const options = assetCatalog[slot];
      expect(options).toHaveLength(3);
      expect(options.filter((option) => option.status === 'ready')).toHaveLength(1);
      expect(options.every((option) => option.slot === slot)).toBe(true);
      const selected = resolveAsset(slot, DEFAULT_BUILD.slots[slot]);
      expect(selected.id).toBe(slot + '-classic');
      expect(selected.geometry(1).length).toBeGreaterThan(0);
      expect(selected.provenance).not.toBe('');
      return options.map((option) => option.id);
    });
    expect(new Set(ids).size).toBe(15);
  });

  it('validates default, missing, unknown, planned and cross-slot selections', () => {
    expect(sanitizeBuild(DEFAULT_BUILD)).toEqual(DEFAULT_BUILD);
    for (const value of [undefined, null, [], {}, { version: 2, slots: DEFAULT_BUILD.slots }]) {
      expect(sanitizeBuild(value)).toEqual(DEFAULT_BUILD);
    }
    const invalid = { version: 1, slots: {
      wheels: 'forks-classic', forks: 'forks-claw', cabin: '/remote.glb', body: 2,
    } };
    expect(sanitizeBuild(invalid)).toEqual(DEFAULT_BUILD);
    expect(availableAsset('wheels', 'wheels-monster')).toBeUndefined();
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'forks-classic')).toBe(DEFAULT_BUILD);
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'wheels-neon')).toBe(DEFAULT_BUILD);
    expect(selectAsset(DEFAULT_BUILD, 'wheels', 'wheels-classic')).toBe(DEFAULT_BUILD);
    expect(buildSignature(DEFAULT_BUILD)).toBe('wheels-classic|forks-classic|cabin-classic|body-classic|rear-classic');
  });
});
