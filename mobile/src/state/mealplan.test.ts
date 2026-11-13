import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPlanDay, defaultPlanSettings, type MealPlan, type PlanSettings } from '@/domain';
import { mealPlanDoc, useMealPlanStore } from './mealplan';

// Hoisted above the imports by vitest: the phone's SQLite store isn't available under Node.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const s = () => useMealPlanStore.getState();
const target = { kcal: 2800, p: 200, c: 320, f: 80 };
const day = (settings: PlanSettings, plan: MealPlan) => buildPlanDay({ settings, plan, dayType: 'rest', target });

beforeEach(() => s().clear());

describe('meal plan store', () => {
  it('starts empty and is not synced until set up', () => {
    expect(s().settings).toBeNull();
    expect(s().dirty).toBe(false);
    expect(mealPlanDoc(s())).toBeNull();
  });

  it('keeps the show-plan switch on this phone: it does not mark the plan changed or travel in the synced doc', () => {
    expect(s().showPlan).toBe(false);
    s().saveSettings(defaultPlanSettings());
    s().clearDirty();
    s().setShowPlan(true);
    expect(s().showPlan).toBe(true);
    expect(s().dirty).toBe(false);
    expect(JSON.stringify(mealPlanDoc(s()))).not.toMatch(/showPlan/);
    // A pulled plan doesn't switch it either way.
    s().adopt({ v: 1, settings: defaultPlanSettings(), plan: { seeds: { train: { A: 0, B: 0 }, rest: { A: 0, B: 0 } }, meals: {} }, updatedAt: 5 });
    expect(s().showPlan).toBe(true);
    s().clear();
    expect(s().showPlan).toBe(false);
  });

  it('saves settings, clamps bad input and marks the plan dirty', () => {
    s().saveSettings({ ...defaultPlanSettings(), meals: 5, hours: [1, 2], diet: 'vegan' });
    expect(s().settings?.meals).toBe(5);
    expect(s().settings?.hours).toEqual([7, 10, 13, 16, 20]);
    expect(s().settings?.diet).toBe('vegan');
    expect(s().dirty).toBe(true);
    expect(s().updatedAt).toBeGreaterThan(0);
    expect(mealPlanDoc(s())).toMatchObject({ v: 1, settings: { diet: 'vegan' } });
  });

  it('keeps your meal edits when you change diet, but clears them when meals or times change', () => {
    s().saveSettings(defaultPlanSettings());
    const built = day(s().settings!, s().plan);
    s().lock(built.meals[1].key, built.meals[1]);
    expect(Object.keys(s().plan.meals)).toHaveLength(1);
    s().saveSettings({ diet: 'vegetarian' });
    expect(Object.keys(s().plan.meals)).toHaveLength(1);
    s().saveSettings({ hours: [9, 12, 16, 20] });
    expect(s().plan.meals).toEqual({});
    s().saveSettings({ meals: 3 });
    expect(s().settings?.hours).toEqual([8, 13, 19]);
  });

  it('swaps, locks, unlocks, re-rolls, resets and makes a new plan', () => {
    s().saveSettings(defaultPlanSettings());
    const built = day(s().settings!, s().plan);
    const m = built.meals[2];
    s().chooseFood(m.key, m, 'protein', 'salmon');
    expect(s().plan.meals[m.key]).toMatchObject({ state: 'chosen', foods: { protein: 'salmon' } });
    s().lock(m.key, m);
    expect(s().plan.meals[m.key].state).toBe('locked');
    s().unlock(m.key);
    expect(s().plan.meals[m.key].state).toBe('chosen');
    s().reroll(m.key);
    expect(s().plan.meals[m.key]).toMatchObject({ state: 'auto', seed: 1 });
    s().reset(m.key);
    expect(s().plan.meals[m.key]).toBeUndefined();
    s().newDay('rest', 'A');
    expect(s().plan.seeds.rest.A).toBe(1);
    expect(s().plan.seeds.train.A).toBe(0);
  });

  it('adopts a pulled doc without marking it dirty, and clearDirty settles a push', () => {
    s().adopt({ v: 1, settings: { ...defaultPlanSettings(), diet: 'pescatarian' }, plan: { seeds: { train: { A: 2, B: 0 }, rest: { A: 0, B: 0 } }, meals: {} }, updatedAt: 123 });
    expect(s().settings?.diet).toBe('pescatarian');
    expect(s().plan.seeds.train.A).toBe(2);
    expect(s().updatedAt).toBe(123);
    expect(s().dirty).toBe(false);
    s().reroll('rest.A.0');
    expect(s().dirty).toBe(true);
    s().clearDirty();
    expect(s().dirty).toBe(false);
  });
});
