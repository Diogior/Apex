import { describe, expect, it } from 'vitest';

import { buildDay, defaultSettings, entryMacros, normalizeSettings, pendingPlanMeals, planEntryName, planMealEntry, scalePlanMeal } from '../index.js';

const target = { kcal: 2800, p: 200, c: 320, f: 80 };
const day = () => buildDay({ settings: normalizeSettings(defaultSettings()), dayType: 'rest', target });
const item = (slot, name, grams, kcal, p, c, f) => ({ slot, id: name, name, grams, label: `${grams} g`, kcal, p, c, f });
const meal = { index: 2, key: 'rest.A.2', hour: 16, role: 'main', title: 'Afternoon meal', template: 'plate', state: 'auto', items: [item('protein', 'Chicken breast', 150, 248, 46.5, 0, 5.4), item('carb', 'White rice', 300, 390, 8.1, 84, 0.9), item('veg', 'Broccoli', 100, 34, 2.8, 7, 0.4)], totals: { kcal: 672, p: 57.4, c: 91, f: 6.7 } };

describe('planEntryName', () => {
  it('joins the foods and cuts the name to 40 characters', () => {
    expect(planEntryName(meal.items)).toBe('Chicken breast, White rice, Broccoli');
    const long = planEntryName([item('protein', 'Lean ground beef (90/10)', 1, 1, 1, 1, 1), item('carb', 'Whole-wheat bread', 1, 1, 1, 1, 1)]);
    expect(long).toHaveLength(40);
    expect(long.endsWith('…')).toBe(true);
  });
});

describe('scalePlanMeal', () => {
  it('scales a food with its grams, leaves the others, and re-adds the totals', () => {
    const m = scalePlanMeal(meal, { protein: 300 });
    const chicken = m.items.find((i) => i.slot === 'protein');
    expect(chicken).toMatchObject({ grams: 300, label: '300 g', kcal: 496, p: 93, c: 0 });
    expect(m.items.find((i) => i.slot === 'carb')).toBe(meal.items[1]);
    expect(m.totals.kcal).toBe(496 + 390 + 34);
    expect(m.totals.p).toBeCloseTo(93 + 8.1 + 2.8, 1);
  });

  it('ignores blanks, zero and unchanged amounts', () => {
    const m = scalePlanMeal(meal, { protein: 0, carb: 300, veg: NaN });
    expect(m.items).toEqual(meal.items);
    expect(m.totals.kcal).toBe(672);
    expect(scalePlanMeal(meal).items).toEqual(meal.items);
  });
});

describe('planMealEntry', () => {
  it('logs a planned meal as one entry that remembers which meal it was', () => {
    const e = planMealEntry(meal, { date: '2026-11-13', mealName: 'Dinner', now: 1000, id: 'n_1' });
    expect(e).toMatchObject({ id: 'n_1', date: '2026-11-13', hour: 16, name: 'Chicken breast, White rice, Broccoli', meal: 'Dinner', source: 'plan', servings: 1, ts: 1000, planRef: { date: '2026-11-13', mealIndex: 2 } });
    expect(e.per).toEqual({ kcal: 672, p: 57.4, c: 91, f: 6.7 });
    expect(e.items).toEqual([
      { food: 'Chicken breast', qty_g: 150, kcal: 248, p: 46.5, c: 0, f: 5.4 },
      { food: 'White rice', qty_g: 300, kcal: 390, p: 8.1, c: 84, f: 0.9 },
      { food: 'Broccoli', qty_g: 100, kcal: 34, p: 2.8, c: 7, f: 0.4 },
    ]);
    expect(entryMacros(e).kcal).toBe(672);
  });

  it('logs the changed amounts when you log with changes', () => {
    const e = planMealEntry(meal, { date: '2026-11-13', grams: { carb: 150 }, id: 'n_2' });
    expect(e.items.find((i) => i.food === 'White rice')).toMatchObject({ qty_g: 150, kcal: 195, c: 42 });
    expect(e.per.kcal).toBe(248 + 195 + 34);
    expect(e.planRef.mealIndex).toBe(2);
  });

  it('works on a real built meal and gives each entry its own id', () => {
    const d = day();
    const a = planMealEntry(d.meals[0], { date: '2026-11-13' });
    const b = planMealEntry(d.meals[1], { date: '2026-11-13' });
    expect(a.id).not.toBe(b.id);
    expect(a.per.kcal).toBe(d.meals[0].totals.kcal);
    expect(a.hour).toBe(d.meals[0].hour);
  });
});

describe('pendingPlanMeals', () => {
  it('drops the meals already logged on that date, and only those', () => {
    const d = day();
    const entry = (date, mealIndex) => ({ planRef: { date, mealIndex } });
    expect(pendingPlanMeals(d.meals, [], '2026-11-13')).toHaveLength(4);
    expect(pendingPlanMeals(d.meals, [entry('2026-11-13', 1)], '2026-11-13').map((m) => m.index)).toEqual([0, 2, 3]);
    // A meal logged on another day, or an entry that didn't come from the plan, changes nothing.
    expect(pendingPlanMeals(d.meals, [entry('2026-11-12', 1), {}], '2026-11-13')).toHaveLength(4);
    expect(pendingPlanMeals(d.meals, [0, 1, 2, 3].map((i) => entry('2026-11-13', i)), '2026-11-13')).toEqual([]);
  });
});
