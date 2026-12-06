import { describe, expect, it } from 'vitest';
import { screenFromHash } from '../../src/navigation';
import { workshopCategories } from '../../src/workshop/categories';

describe('C01 workshop foundation', () => {
  it('defaults to the workshop and preserves explicit direct gameplay', () => {
    for (const hash of ['', '#/workshop', '#/unknown', '#/play-extra']) expect(screenFromHash(hash)).toBe('workshop');
    expect(screenFromHash('#/play')).toBe('warehouse');
  });

  it('exposes five distinct categories with three available options each', () => {
    expect(workshopCategories.map((category) => category.id)).toEqual(['wheels', 'forks', 'cabin', 'body', 'rear']);
    const names = workshopCategories.flatMap((category) => {
      expect(category.options).toHaveLength(3);
      expect(category.options.every((asset) => asset.status === 'ready')).toBe(true);
      return category.options.map((option) => option.name);
    });
    expect(new Set(names).size).toBe(15);
  });
});
