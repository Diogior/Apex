import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createdFood, makeMeal, makeRecipe, type LibraryFood } from '@/domain';
import { foodsSnapshot, useFoodsStore } from './foods';

// Hoisted above the imports by vitest: the phone's SQLite store isn't available under Node.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const food = (id: string, name = id): LibraryFood => ({ id, name, brand: '', servingLabel: '1 serving', servingG: 0, per: { kcal: 100, p: 5, c: 10, f: 2 }, source: 'created' });
const s = () => useFoodsStore.getState();

beforeEach(() => s().reset());

describe('foods store', () => {
  it('saves a food once and marks the library dirty', () => {
    s().save(food('a'));
    s().save(food('a', 'A renamed'));
    expect(s().saved).toHaveLength(1);
    expect(s().saved[0].name).toBe('A renamed');
    expect(s().dirty).toBe(true);
  });

  it('removes with a tombstone, and saving it again lifts the tombstone', () => {
    s().save(food('a'));
    s().unsave('a');
    expect(s().saved).toEqual([]);
    expect(s().deleted.a).toBe(true);
    s().save(food('a'));
    expect(s().deleted.a).toBeUndefined();
  });

  it('keeps created foods, meals and recipes in their own lists', () => {
    s().upsertCreated(createdFood({ name: 'Bar', kcal: 200 }, { id: 'cf1' }));
    s().upsertMeal(makeMeal({ name: 'Usual', items: [] }, { id: 'ml1' }));
    s().upsertRecipe(makeRecipe({ name: 'Stew', yields: 2, ingredients: [] }, { id: 'rc1' }));
    expect([s().created.length, s().meals.length, s().recipes.length]).toEqual([1, 1, 1]);
    s().removeRecipe('rc1');
    expect(s().recipes).toEqual([]);
    expect(s().deleted.rc1).toBe(true);
  });

  it('keeps a short recent list without repeats', () => {
    for (let i = 0; i < 25; i++) s().addRecent(food(`r${i % 22}`));
    expect(s().recent.length).toBeLessThanOrEqual(20);
    expect(new Set(s().recent.map((f) => f.id)).size).toBe(s().recent.length);
    expect(s().dirty).toBe(false);
  });

  it('merges a pulled library: local wins, tombstones win, and nothing is pushed back', () => {
    s().save(food('local', 'Mine'));
    s().clearDirty();
    s().unsave('gone-here');
    s().clearDirty();
    s().merge({
      saved: [food('local', 'Theirs'), food('remote'), food('gone-here'), food('gone-there')],
      deleted: ['gone-there'],
    });
    expect(s().saved.map((f) => f.id).sort()).toEqual(['local', 'remote']);
    expect(s().saved.find((f) => f.id === 'local')?.name).toBe('Mine');
    expect(s().dirty).toBe(false);
  });

  it('drops a saved food that was deleted on another device', () => {
    s().save(food('x'));
    s().merge({ deleted: ['x'] });
    expect(s().saved).toEqual([]);
  });

  it('makes a snapshot for the cloud with tombstones as a list', () => {
    s().save(food('a'));
    s().unsave('b');
    expect(foodsSnapshot(s())).toMatchObject({ saved: [expect.objectContaining({ id: 'a' })], deleted: ['b'] });
  });
});
