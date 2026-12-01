import { describe, expect, it } from 'vitest';

import { macroSplit, nameFromItems, removeEntryItem, setEntryItemGrams } from './totals.js';

// Editing a logged entry: item weights, removing items, names and the macro split bar.

const entry = () => ({
  id: 'e1',
  date: '2026-11-25',
  hour: 13,
  name: 'Lunch',
  source: 'ai',
  servings: 1,
  per: { kcal: 500, p: 50, c: 45, f: 10 },
  items: [
    { food: 'chicken breast', qty_g: 200, kcal: 330, p: 46, c: 0, f: 7 },
    { food: 'rice', qty_g: 130, kcal: 170, p: 4, c: 45, f: 3 },
  ],
  ts: 1,
});

describe('setEntryItemGrams', () => {
  it('scales the item and moves the entry totals by the same amount', () => {
    const e = setEntryItemGrams(entry(), 0, 100);
    expect(e.items[0]).toEqual({ food: 'chicken breast', qty_g: 100, kcal: 165, p: 23, c: 0, f: 3.5 });
    expect(e.per).toEqual({ kcal: 335, p: 27, c: 45, f: 6.5 });
    expect(e.items[1]).toEqual(entry().items[1]);
  });

  it('ignores zero, blanks, unknown items and items without a weight', () => {
    const e = entry();
    expect(setEntryItemGrams(e, 0, 0)).toBe(e);
    expect(setEntryItemGrams(e, 0, Number(''))).toBe(e);
    expect(setEntryItemGrams(e, 5, 100)).toBe(e);
    const noWeight = { ...e, items: [{ ...e.items[0], qty_g: 0 }] };
    expect(setEntryItemGrams(noWeight, 0, 100)).toBe(noWeight);
  });

  it('never takes totals below zero', () => {
    const e = { ...entry(), per: { kcal: 100, p: 10, c: 0, f: 0 } };
    expect(setEntryItemGrams(e, 0, 10).per.kcal).toBeGreaterThanOrEqual(0);
  });
});

describe('removeEntryItem', () => {
  it('drops the item and its macros', () => {
    const e = removeEntryItem(entry(), 1);
    expect(e.items.map((x) => x.food)).toEqual(['chicken breast']);
    expect(e.per).toEqual({ kcal: 330, p: 46, c: 0, f: 7 });
  });

  it('keeps the last item', () => {
    const one = removeEntryItem(entry(), 1);
    expect(removeEntryItem(one, 0)).toBe(one);
  });
});

describe('nameFromItems', () => {
  it('names a meal from its foods', () => {
    expect(nameFromItems([{ food: 'eggs' }])).toBe('Eggs');
    expect(nameFromItems([{ food: 'chicken breast' }, { food: 'rice' }])).toBe('Chicken breast & rice');
    expect(nameFromItems([{ food: 'eggs' }, { food: 'toast' }, { food: 'butter' }, { food: 'jam' }])).toBe('Eggs, toast +2');
    expect(nameFromItems([], 'Lunch')).toBe('Lunch');
  });
});

describe('macroSplit', () => {
  it('splits calories by macro', () => {
    const s = macroSplit({ p: 25, c: 25, f: 0 });
    expect(s).toEqual({ p: 0.5, c: 0.5, f: 0 });
    expect(macroSplit({ p: 0, c: 0, f: 0 })).toEqual({ p: 0, c: 0, f: 0 });
    const t = macroSplit({ p: 10, c: 10, f: 10 });
    expect(t.p + t.c + t.f).toBeCloseTo(1);
  });
});
