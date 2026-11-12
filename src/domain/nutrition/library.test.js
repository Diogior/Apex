import { describe, expect, it } from 'vitest';

import {
  createdFood,
  entryFromFood,
  foodFromEntry,
  foodMacros,
  gramsFromServings,
  linesTotal,
  lineFromFood,
  makeMeal,
  makeRecipe,
  matchesFood,
  mealEntries,
  mealFromEntries,
  newLibId,
  pushRecent,
  recipeAsFood,
  servingsFromGrams,
  toLibraryFood,
} from './library.js';

const api = { id: 'usda:1', name: 'Oats', brand: 'Acme', servingG: 40, servingLabel: '0.5 cup', per100: { kcal: 375, p: 12.5, c: 67.5, f: 6.3 }, source: 'usda' };
const ctx = { date: '2026-11-12', hour: 8, now: 1000 };

describe('toLibraryFood', () => {
  it('turns per-100g macros into per-serving macros', () => {
    const f = toLibraryFood(api);
    expect(f.per).toEqual({ kcal: 150, p: 5, c: 27, f: 2.5 });
    expect(f.servingG).toBe(40);
    expect(f.servingLabel).toBe('0.5 cup');
  });

  it('treats a food with no gram serving as 100 g', () => {
    const f = toLibraryFood({ ...api, servingG: 0, servingLabel: '100 g' });
    expect(f.servingG).toBe(100);
    expect(f.per).toEqual({ kcal: 375, p: 12.5, c: 67.5, f: 6.3 });
  });
});

describe('createdFood', () => {
  it('cleans the fields and rounds macros', () => {
    const f = createdFood({ name: '  Protein bar ', servingLabel: '', kcal: '210.4', p: '20', c: 'x', f: 7 }, { id: 'cf1' });
    expect(f).toMatchObject({ id: 'cf1', name: 'Protein bar', servingLabel: '1 serving', servingG: 0, source: 'created' });
    expect(f.per).toEqual({ kcal: 210, p: 20, c: 0, f: 7 });
  });
});

describe('serving and gram conversion', () => {
  const f = toLibraryFood(api);
  it('converts both ways when the food has a gram serving', () => {
    expect(servingsFromGrams(f, 100)).toBe(2.5);
    expect(gramsFromServings(f, 1.5)).toBe(60);
  });
  it('returns null when the food has no gram serving', () => {
    const own = createdFood({ name: 'Bar', kcal: 200 });
    expect(servingsFromGrams(own, 50)).toBeNull();
    expect(gramsFromServings(own, 1)).toBeNull();
  });
});

describe('entryFromFood and foodMacros', () => {
  const f = toLibraryFood(api);
  it('builds an entry that scales per-serving macros by servings', () => {
    const e = entryFromFood(f, 2, { ...ctx, meal: 'Breakfast', id: 'e1' });
    expect(e).toMatchObject({ id: 'e1', name: 'Oats', meal: 'Breakfast', source: 'search', servings: 2, serving: '0.5 cup', foodRef: { source: 'usda', id: 'usda:1' }, ts: 1000 });
    expect(e.per).toEqual(f.per);
    expect(foodMacros(f, 2)).toEqual({ kcal: 300, p: 10, c: 54, f: 5 });
  });

  it('labels the source by where the food came from', () => {
    expect(entryFromFood(createdFood({ name: 'x', kcal: 1 }), 1, ctx).source).toBe('created');
    expect(entryFromFood(recipeAsFood(makeMeal({ name: 'r', items: [] }) && makeRecipe({ name: 'R', yields: 1, ingredients: [] })), 1, ctx).source).toBe('recipe');
    expect(entryFromFood(f, 0, ctx).servings).toBe(1);
  });
});

describe('recipes', () => {
  const oats = toLibraryFood(api);
  const milk = createdFood({ name: 'Milk', servingLabel: '1 cup', kcal: 100, p: 8, c: 12, f: 2.5 });
  const lines = [lineFromFood(oats, 2), lineFromFood(milk, 2)];

  it('totals ingredient lines', () => {
    expect(linesTotal(lines)).toEqual({ kcal: 500, p: 26, c: 78, f: 10 });
  });

  it('works out one serving from the yield', () => {
    const r = makeRecipe({ name: ' Porridge ', yields: 4, ingredients: lines }, { id: 'rc1' });
    expect(r.name).toBe('Porridge');
    expect(r.per).toEqual({ kcal: 125, p: 6.5, c: 19.5, f: 2.5 });
    expect(recipeAsFood(r)).toMatchObject({ id: 'rc1', source: 'recipe', per: r.per });
  });

  it('never divides by zero when the yield is blank', () => {
    expect(makeRecipe({ name: 'x', yields: 0, ingredients: lines }).yields).toBe(1);
    expect(makeRecipe({ name: 'x', yields: 'abc', ingredients: lines }).per.kcal).toBe(500);
  });
});

describe('saved meals', () => {
  const entries = [
    { id: 'a', name: 'Eggs', servings: 2, per: { kcal: 70, p: 6, c: 0.5, f: 5 }, serving: '1 egg' },
    { id: 'b', name: 'Toast', servings: 1, per: { kcal: 80, p: 3, c: 15, f: 1 } },
  ];
  it('builds a meal from logged entries and logs one entry per item in the chosen slot', () => {
    const meal = mealFromEntries('Usual breakfast', entries);
    expect(meal.items).toHaveLength(2);
    const out = mealEntries(meal, { date: '2026-11-13', hour: 7, meal: 'Breakfast', now: 5000 });
    expect(out.map((e) => [e.name, e.servings, e.hour, e.date, e.meal])).toEqual([
      ['Eggs', 2, 7, '2026-11-13', 'Breakfast'],
      ['Toast', 1, 7, '2026-11-13', 'Breakfast'],
    ]);
    expect(new Set(out.map((e) => e.id)).size).toBe(2);
    expect(out[0].serving).toBe('1 egg');
  });
});

describe('helpers', () => {
  it('keeps the library food ref when saving an entry as a food', () => {
    const f = toLibraryFood(api);
    const e = entryFromFood(f, 1, ctx);
    expect(foodFromEntry(e)).toMatchObject({ id: 'usda:1', name: 'Oats', source: 'usda', servingLabel: '0.5 cup' });
  });

  it('matches on name or brand, ignoring case', () => {
    const f = toLibraryFood(api);
    expect(matchesFood(f, 'OAT')).toBe(true);
    expect(matchesFood(f, 'acm')).toBe(true);
    expect(matchesFood(f, 'rice')).toBe(false);
    expect(matchesFood(f, '  ')).toBe(true);
  });

  it('keeps a recent list free of repeats, newest first, and capped', () => {
    const mk = (id) => ({ id, name: id });
    let list = [];
    for (const id of ['a', 'b', 'c', 'a']) list = pushRecent(list, mk(id), 3);
    expect(list.map((f) => f.id)).toEqual(['a', 'c', 'b']);
    expect(pushRecent(list, mk('d'), 3).map((f) => f.id)).toEqual(['d', 'a', 'c']);
  });

  it('makes unique ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => newLibId('x', 1)));
    expect(ids.size).toBe(200);
  });
});
