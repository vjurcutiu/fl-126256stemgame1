import { describe, expect, it } from 'vitest';
import { screenFromHash } from '../../src/navigation';
import { workshopCategories } from '../../src/workshop/categories';

describe('C01 workshop foundation', () => {
  it('preserves direct gameplay and recognizes the workshop route', () => {
    for (const hash of ['', '#/play', '#/unknown']) expect(screenFromHash(hash)).toBe('warehouse');
    expect(screenFromHash('#/workshop')).toBe('workshop');
  });

  it('exposes five distinct categories with one default and two planned options each', () => {
    expect(workshopCategories.map((category) => category.id)).toEqual(['wheels', 'forks', 'cabin', 'body', 'rear']);
    const names = workshopCategories.flatMap((category) => {
      expect(category.options).toHaveLength(3);
      return category.options.map((option) => option.name);
    });
    expect(new Set(names).size).toBe(15);
  });
});
