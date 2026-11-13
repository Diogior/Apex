import { describe, expect, it } from 'vitest';

import {
  AVOID_TAGS,
  DIETS,
  DIET_BLOCKS,
  STAPLES,
  TEMPLATES,
  allocate,
  alternatives,
  assignRoles,
  buildDay,
  checkDay,
  chooseFood,
  defaultSettings,
  describeIssues,
  emptyPlan,
  libraryToFoods,
  lockMeal,
  mealKey,
  newDayPlan,
  normalizeSettings,
  rerollMeal,
  resetMeal,
  roleLabel,
  unlockMeal,
  versionFor,
} from './index.js';

const withKcal = ({ p, c, f }) => ({ kcal: 4 * p + 4 * c + 9 * f, p, c, f });
const TARGETS = [withKcal({ p: 130, c: 150, f: 50 }), withKcal({ p: 170, c: 250, f: 65 }), withKcal({ p: 200, c: 320, f: 80 }), withKcal({ p: 240, c: 420, f: 100 }), withKcal({ p: 160, c: 400, f: 90 })];
const settings = (o = {}) => normalizeSettings({ ...defaultSettings(), ...o });
const stapleById = new Map(STAPLES.map((f) => [f.id, f]));
const sameFoods = (a, b) => JSON.stringify(a.meals.map((m) => m.items.map((i) => i.id))) === JSON.stringify(b.meals.map((m) => m.items.map((i) => i.id)));

describe('settings', () => {
  it('has sensible defaults and fixes bad input', () => {
    expect(defaultSettings()).toMatchObject({ meals: 4, hours: [8, 12, 16, 20], trainHour: null, diet: 'everything', avoid: [], rotate: false, useMyFoods: true });
    const s = normalizeSettings({ meals: 9, hours: [5, 4], trainHour: 40, diet: 'carnivore', avoid: ['soy', 'soy', 'kale'], rotate: 1, useMyFoods: false });
    expect(s).toMatchObject({ meals: 4, hours: [8, 12, 16, 20], trainHour: null, diet: 'everything', avoid: ['soy'], rotate: true, useMyFoods: false });
    expect(normalizeSettings({ meals: 3, hours: [7, 12, 18], trainHour: 17 })).toMatchObject({ meals: 3, hours: [7, 12, 18], trainHour: 17 });
    expect(normalizeSettings({ meals: 3, hours: [7, 12] }).hours).toEqual([8, 13, 19]);
  });

  it('alternates plan A and B by day, or stays on A', () => {
    expect(versionFor('2026-11-12', false)).toBe('A');
    const a = versionFor('2026-11-12', true);
    const b = versionFor('2026-11-13', true);
    expect(a).not.toBe(b);
    expect(versionFor('2026-11-14', true)).toBe(a);
    expect(versionFor('2026-12-31', true)).not.toBe(versionFor('2027-01-01', true));
  });
});

describe('roles and budgets', () => {
  it('shapes a train day around a training time', () => {
    // Training at 17:00: pre is the last meal 1-3 h before, post the first 1-3 h after.
    expect(assignRoles([8, 12, 16, 20], 17, true)).toEqual(['breakfast', 'main', 'pre', 'post']);
    expect(assignRoles([8, 12, 16, 20], 17, false)).toEqual(['breakfast', 'main', 'main', 'main']);
    expect(assignRoles([8, 12, 16, 20], null, true)).toEqual(['breakfast', 'main', 'main', 'main']);
    // An early session makes the first meal the pre-workout meal.
    expect(assignRoles([7, 10, 13, 16], 8, true)[0]).toBe('pre');
  });

  it('turns the smallest gaps into snacks when there are 5 or 6 meals', () => {
    const five = assignRoles([7, 10, 13, 16, 20], null, false);
    expect(five.filter((r) => r === 'snack')).toHaveLength(1);
    expect(five[3]).toBe('snack');
    expect(assignRoles([7, 10, 13, 16, 19, 21], null, false).filter((r) => r === 'snack')).toHaveLength(2);
    expect(assignRoles([8, 13, 19], null, false)).toEqual(['breakfast', 'main', 'main']);
  });

  it('names meals by role and hour', () => {
    expect(roleLabel('breakfast', 8)).toBe('Breakfast');
    expect(roleLabel('main', 13)).toBe('Lunch');
    expect(roleLabel('main', 19)).toBe('Dinner');
    expect(roleLabel('snack', 21)).toBe('Snack');
    expect(roleLabel('pre', 16)).toBe('Pre-workout');
  });

  it('shares a total by weight and lifts a meal to its floor', () => {
    expect(allocate(100, [1, 1, 2]).map(Math.round)).toEqual([25, 25, 50]);
    const lifted = allocate(100, [1, 1, 1, 1], [0, 0, 40, 0]);
    expect(lifted[2]).toBe(40);
    expect(lifted.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    // Floors that don't fit are ignored.
    expect(allocate(30, [1, 1], [25, 25]).map(Math.round)).toEqual([15, 15]);
    expect(allocate(0, [1, 1])).toEqual([0, 0]);
  });

  it('holds a meal to its ceiling and shares the rest, unless the ceilings cannot fit the total', () => {
    const held = allocate(300, [1, 1, 3], [], [Infinity, Infinity, 100]);
    expect(held[2]).toBe(100);
    expect(held[0]).toBeCloseTo(100);
    expect(held.reduce((a, b) => a + b, 0)).toBeCloseTo(300);
    // 150 + 150 can't hold 400, so the ceilings are ignored rather than dropping carbs.
    expect(allocate(400, [1, 1], [], [150, 150]).map(Math.round)).toEqual([200, 200]);
  });
});

describe('buildDay', () => {
  it('gives the same plan for the same inputs, and a new one for a new seed', () => {
    const a = buildDay({ settings: settings(), dayType: 'rest', target: TARGETS[2] });
    const b = buildDay({ settings: settings(), dayType: 'rest', target: TARGETS[2] });
    expect(a).toEqual(b);
    const plan = newDayPlan(emptyPlan(), 'rest', 'A');
    expect(plan.seeds.rest.A).toBe(1);
    const c = buildDay({ settings: settings(), plan, dayType: 'rest', target: TARGETS[2] });
    expect(sameFoods(a, c)).toBe(false);
  });

  it('returns nothing to build when there is no target', () => {
    expect(buildDay({ settings: settings(), dayType: 'train', target: null }).meals).toEqual([]);
    expect(buildDay({ settings: settings(), dayType: 'train', target: { kcal: 0, p: 0, c: 0, f: 0 } }).meals).toEqual([]);
  });

  it('lands every ordinary day within tolerance across meals, day types, training times and targets', () => {
    // Hard days: very high carbs or protein in 3 meals, very high protein for a vegetarian, and a vegetarian's
    // 3 meals with a post-workout breakfast. Those must land or say plainly what is off (next test).
    const hard = (diet, meals, trainHour, t) => (meals === 3 && (t.c >= 400 || t.p >= 240 || (diet === 'vegetarian' && trainHour === 7))) || (diet === 'vegetarian' && t.p >= 240);
    const misses = [];
    for (const diet of ['everything', 'pescatarian', 'vegetarian']) {
      for (const meals of [3, 4, 5, 6]) {
        for (const [dayType, trainHour] of [['rest', null], ['train', null], ['train', 17], ['train', 7]]) {
          for (const target of TARGETS) {
            if (hard(diet, meals, trainHour, target)) continue;
            const day = buildDay({ settings: settings({ meals, hours: undefined, diet, trainHour }), dayType, target });
            if (!day.ok) misses.push(`${diet} ${meals} meals ${dayType} ${trainHour} p${target.p} c${target.c} f${target.f}: ${JSON.stringify(day.issues)}`);
          }
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('lands the hard days too, or says plainly what is off', () => {
    for (const meals of [3, 4]) {
      for (const [dayType, trainHour] of [['train', 7], ['rest', null]]) {
        for (const target of [withKcal({ p: 240, c: 420, f: 100 }), withKcal({ p: 160, c: 400, f: 90 })]) {
          const day = buildDay({ settings: settings({ meals, hours: undefined, diet: 'vegetarian', trainHour }), dayType, target });
          if (!day.ok) expect(describeIssues(day.issues).join(' ')).toMatch(/short|over/);
        }
      }
    }
  });

  it('lands vegan days too, or says plainly what is short', () => {
    for (const meals of [3, 4, 5, 6]) {
      for (const target of TARGETS) {
        const day = buildDay({ settings: settings({ meals, hours: undefined, diet: 'vegan' }), dayType: 'rest', target });
        if (!day.ok) {
          expect(day.issues.length).toBeGreaterThan(0);
          expect(describeIssues(day.issues).join(' ')).toMatch(/short|over/);
        }
      }
    }
    // The ordinary vegan day is fine.
    expect(buildDay({ settings: settings({ diet: 'vegan' }), dayType: 'rest', target: TARGETS[2] }).ok).toBe(true);
  });

  it('reports a shortfall it cannot solve, in plain words', () => {
    // A vegan with no soy and no gluten and a very high protein target.
    const day = buildDay({ settings: settings({ diet: 'vegan', avoid: ['soy', 'gluten'] }), dayType: 'rest', target: withKcal({ p: 300, c: 250, f: 70 }) });
    expect(day.ok).toBe(false);
    const notes = describeIssues(day.issues);
    expect(notes.join(' ')).toMatch(/short on protein/);
    expect(notes.join(' ')).toMatch(/Saved foods/);
  });

  it('never breaks a diet or a leave-out rule', () => {
    const tagsOf = (day) => day.meals.flatMap((m) => m.items).flatMap((i) => stapleById.get(i.id)?.contains ?? []);
    for (const diet of DIETS) {
      for (const avoid of [[], ['dairy'], ['egg', 'nuts'], ['gluten', 'soy'], ['fish', 'shellfish', 'dairy']]) {
        for (const meals of [3, 5]) {
          const day = buildDay({ settings: settings({ meals, hours: undefined, diet, avoid }), dayType: 'train', target: TARGETS[2] });
          const banned = new Set([...DIET_BLOCKS[diet], ...avoid]);
          const bad = tagsOf(day).filter((t) => banned.has(t));
          expect(bad).toEqual([]);
        }
      }
    }
    expect(AVOID_TAGS).toContain('shellfish');
  });

  it('does not repeat a protein food in a day when there is a choice', () => {
    for (const meals of [3, 4, 5, 6]) {
      const day = buildDay({ settings: settings({ meals, hours: undefined }), dayType: 'rest', target: TARGETS[2] });
      const proteins = day.meals.map((m) => m.items.find((i) => i.slot === 'protein')?.id);
      expect(new Set(proteins).size).toBe(proteins.length);
    }
  });

  it('puts more carbs and less fat into the meals around training', () => {
    const day = buildDay({ settings: settings({ trainHour: 17 }), dayType: 'train', target: TARGETS[2] });
    const by = (role) => day.meals.find((m) => m.title === role);
    const pre = by('Pre-workout');
    const post = by('Post-workout');
    const main = day.meals.find((m) => m.title === 'Lunch');
    expect(pre && post && main).toBeTruthy();
    expect(pre.totals.c).toBeGreaterThan(main.totals.c);
    expect(post.totals.c).toBeGreaterThan(main.totals.c);
    expect(pre.totals.f).toBeLessThan(main.totals.f);
    expect(post.totals.f).toBeLessThan(main.totals.f);
    expect(pre.items.map((i) => i.slot)).toContain('protein');
    expect(pre.items.map((i) => i.slot)).toContain('carb');
    expect(pre.items.map((i) => i.slot)).not.toContain('veg');
  });

  it('keeps the same foods and moves the portions when targets change a little', () => {
    const a = buildDay({ settings: settings(), dayType: 'rest', target: TARGETS[2] });
    const bigger = withKcal({ p: 204, c: 326, f: 82 });
    const b = buildDay({ settings: settings(), dayType: 'rest', target: bigger });
    expect(sameFoods(a, b)).toBe(true);
    expect(b.totals.kcal).toBeGreaterThan(a.totals.kcal);
  });

  it('shows amounts the way people say them', () => {
    const day = buildDay({ settings: settings({ meals: 6, hours: undefined }), dayType: 'rest', target: TARGETS[2] });
    const labels = day.meals.flatMap((m) => m.items.map((i) => i.label));
    expect(labels.every((l) => /^\d+(\.\d)? (g|[a-z ]+s?)$|^\d+(\.\d)? [a-z ]+$|^\d+ g$/.test(l))).toBe(true);
    expect(labels.some((l) => / g$/.test(l))).toBe(true);
  });
});

describe('your own foods', () => {
  const bar = { id: 'cf1', name: 'Protein bar', brand: '', servingLabel: '1 bar', servingG: 60, per: { kcal: 210, p: 20, c: 22, f: 7 }, source: 'created' };
  const chicken = { id: 'cf2', name: 'My chicken', brand: '', servingLabel: '150 g', servingG: 150, per: { kcal: 250, p: 46, c: 0, f: 5 }, source: 'created' };

  it('sorts them into a role by where their calories come from', () => {
    const [b, c] = libraryToFoods([bar, chicken]);
    expect(b).toMatchObject({ id: 'lib:cf1', role: 'carb', lib: true });
    expect(c).toMatchObject({ id: 'lib:cf2', role: 'protein' });
    expect(b.per100.kcal).toBeCloseTo(350);
    expect(libraryToFoods([{ ...bar, per: { kcal: 0, p: 0, c: 0, f: 0 } }])).toEqual([]);
  });

  it('uses your protein foods in plans, but keeps your carb and fat foods for swaps; and not at all when switched off', () => {
    const ids = (day) => day.meals.flatMap((m) => m.items.map((i) => i.id));
    let usedProtein = false;
    for (const seed of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const plan = { ...emptyPlan(), seeds: { train: { A: seed, B: 0 }, rest: { A: seed, B: 0 } } };
      const on = ids(buildDay({ settings: settings(), plan, dayType: 'rest', target: TARGETS[2], library: [bar, chicken] }));
      usedProtein ||= on.includes('lib:cf2');
      // The bar counts as a carb food, so it never lands in a meal on its own.
      expect(on).not.toContain('lib:cf1');
      const off = ids(buildDay({ settings: settings({ useMyFoods: false }), plan, dayType: 'rest', target: TARGETS[2], library: [bar, chicken] }));
      expect(off.some((id) => id.startsWith('lib:'))).toBe(false);
    }
    expect(usedProtein).toBe(true);
  });

  it('lists them first when swapping', () => {
    const day = buildDay({ settings: settings(), dayType: 'rest', target: TARGETS[2], library: [chicken] });
    const meal = day.meals[1];
    const cur = meal.items.find((i) => i.slot === 'protein');
    const alts = alternatives({ settings: settings(), library: [chicken], role: meal.role, slot: 'protein', current: cur });
    expect(alts[0].id).toBe('lib:cf2');
    expect(alts[0].label).toMatch(/× 150 g/);
  });

  it('falls back to automatic when a food you chose has been deleted', () => {
    const day = buildDay({ settings: settings(), dayType: 'rest', target: TARGETS[2], library: [chicken] });
    const key = mealKey('rest', 'A', 1);
    const plan = chooseFood(emptyPlan(), key, day.meals[1], 'protein', 'lib:cf2');
    const withIt = buildDay({ settings: settings(), plan, dayType: 'rest', target: TARGETS[2], library: [chicken] });
    expect(withIt.meals[1].items.find((i) => i.slot === 'protein').id).toBe('lib:cf2');
    const without = buildDay({ settings: settings(), plan, dayType: 'rest', target: TARGETS[2], library: [] });
    expect(without.meals[1].items.find((i) => i.slot === 'protein').id).not.toBe('lib:cf2');
    expect(without.ok).toBe(true);
  });
});

describe('editing a plan', () => {
  const build = (plan, extra = {}) => buildDay({ settings: settings(), plan, dayType: 'rest', target: TARGETS[2], ...extra });

  it('swaps one food, keeps the others and rebuilds the portions', () => {
    const base = build(emptyPlan());
    const meal = base.meals[1];
    const cur = meal.items.find((i) => i.slot === 'protein');
    const alt = alternatives({ settings: settings(), role: meal.role, slot: 'protein', current: cur })[0];
    const plan = chooseFood(emptyPlan(), meal.key, meal, 'protein', alt.id);
    const day = build(plan);
    expect(day.meals[1].state).toBe('chosen');
    expect(day.meals[1].items.find((i) => i.slot === 'protein').id).toBe(alt.id);
    expect(day.meals[1].items.filter((i) => i.slot !== 'protein').map((i) => i.id)).toEqual(meal.items.filter((i) => i.slot !== 'protein').map((i) => i.id));
    expect(day.ok).toBe(true);
    // The input plan is untouched.
    expect(Object.keys(emptyPlan().meals)).toHaveLength(0);
  });

  it('offers swaps of the same role that the diet allows, closest first, never the current food', () => {
    const vegan = settings({ diet: 'vegan' });
    const day = buildDay({ settings: vegan, dayType: 'rest', target: TARGETS[2] });
    const meal = day.meals[0];
    const cur = meal.items.find((i) => i.slot === 'protein');
    const alts = alternatives({ settings: vegan, role: meal.role, slot: 'protein', current: cur });
    expect(alts.length).toBeGreaterThan(0);
    for (const a of alts) {
      const f = stapleById.get(a.id);
      expect(f.role).toBe('protein');
      expect(f.contains.some((t) => DIET_BLOCKS.vegan.includes(t))).toBe(false);
      expect(a.id).not.toBe(cur.id);
    }
    expect(alts.length).toBeLessThanOrEqual(12);
  });

  it('locks a meal at its exact grams while the rest of the day makes up the difference', () => {
    const base = build(emptyPlan());
    const meal = base.meals[2];
    const plan = lockMeal(emptyPlan(), meal.key, meal);
    const bigger = withKcal({ p: 215, c: 345, f: 85 });
    const day = build(plan, { target: bigger });
    expect(day.meals[2].state).toBe('locked');
    expect(day.meals[2].items.map((i) => [i.id, i.grams])).toEqual(meal.items.map((i) => [i.id, i.grams]));
    expect(day.totals.kcal).toBeGreaterThan(base.totals.kcal);
    expect(day.ok).toBe(true);
  });

  it('leaves a locked meal alone when swapping or re-rolling, and unlocks it with its foods kept', () => {
    const base = build(emptyPlan());
    const meal = base.meals[2];
    const locked = lockMeal(emptyPlan(), meal.key, meal);
    expect(chooseFood(locked, meal.key, meal, 'protein', 'salmon')).toBe(locked);
    expect(rerollMeal(locked, meal.key)).toBe(locked);
    const open = unlockMeal(locked, meal.key);
    expect(open.meals[meal.key].state).toBe('chosen');
    expect(build(open).meals[2].items.map((i) => i.id)).toEqual(meal.items.map((i) => i.id));
    expect(unlockMeal(emptyPlan(), meal.key)).toEqual(emptyPlan());
  });

  it('re-rolls one meal without touching the others, and resets it', () => {
    const base = build(emptyPlan());
    const key = base.meals[1].key;
    const rolled = build(rerollMeal(emptyPlan(), key));
    expect(rolled.meals.map((m) => m.items.map((i) => i.id)).filter((_, i) => i !== 1)).toEqual(base.meals.map((m) => m.items.map((i) => i.id)).filter((_, i) => i !== 1));
    const back = build(resetMeal(rerollMeal(emptyPlan(), key), key));
    expect(sameFoods(back, base)).toBe(true);
  });

  it('makes a new day plan: new foods, locked meals stay, other day types untouched', () => {
    const base = build(emptyPlan());
    let plan = lockMeal(emptyPlan(), base.meals[0].key, base.meals[0]);
    plan = chooseFood(plan, base.meals[1].key, base.meals[1], 'protein', 'salmon');
    plan = chooseFood(plan, mealKey('train', 'A', 1), base.meals[1], 'protein', 'tuna');
    const next = newDayPlan(plan, 'rest', 'A');
    expect(next.seeds.rest.A).toBe(1);
    expect(next.seeds.train.A).toBe(0);
    expect(next.meals[base.meals[0].key].state).toBe('locked');
    expect(next.meals[base.meals[1].key]).toBeUndefined();
    expect(next.meals[mealKey('train', 'A', 1)]).toBeDefined();
  });
});

describe('checking a day', () => {
  const target = withKcal({ p: 200, c: 300, f: 80 });
  it('passes a day on target and flags numbers outside the tolerance', () => {
    expect(checkDay({ kcal: target.kcal, p: 200, c: 300, f: 80 }, target).ok).toBe(true);
    expect(checkDay({ kcal: target.kcal - 60, p: 198, c: 290, f: 76 }, target).ok).toBe(true);
    const bad = checkDay({ kcal: target.kcal - 300, p: 180, c: 300, f: 80 }, target);
    expect(bad.ok).toBe(false);
    expect(bad.issues.map((i) => i.macro)).toEqual(['kcal', 'p']);
  });

  it('writes the notes in plain words', () => {
    expect(describeIssues([{ macro: 'p', diff: -18 }])[0]).toBe('This plan is 18 g short on protein. Add a protein food you like to Saved foods, or lock fewer meals.');
    expect(describeIssues([{ macro: 'f', diff: 12.4 }])[0]).toBe('This plan is 12 g over on fat.');
    expect(describeIssues([{ macro: 'kcal', diff: -150 }])[0]).toBe('This plan is 150 kcal short on calories.');
  });
});

describe('meals make sense', () => {
  const sweep = (fn) => {
    for (const diet of DIETS) {
      for (const meals of [3, 4, 5, 6]) {
        for (const seed of [0, 1, 2, 3]) {
          const plan = { ...emptyPlan(), seeds: { train: { A: seed, B: 0 }, rest: { A: seed, B: 0 } } };
          for (const [dayType, trainHour, target] of [['train', 17, TARGETS[2]], ['rest', null, TARGETS[1]], ['train', 7, TARGETS[3]]]) {
            fn(buildDay({ settings: settings({ meals, hours: undefined, diet, trainHour }), plan, dayType, target }), `${diet} ${meals} meals seed ${seed} ${dayType}`);
          }
        }
      }
    }
  };

  it('has only real foods in the right slots in every shape', () => {
    const roleFor = { protein: 'protein', protein2: 'protein', carb: ['carb', 'fruit'], carb2: ['carb', 'fruit'], fruit: 'fruit', veg: 'veg', fat: 'fat' };
    for (const tpl of TEMPLATES) {
      for (const [slot, list] of Object.entries(tpl.slots)) {
        for (const id of list) {
          const food = stapleById.get(id);
          expect(food, `${tpl.id} ${slot} ${id}`).toBeTruthy();
          expect([].concat(roleFor[slot])).toContain(food.role);
        }
      }
    }
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it('builds each meal from foods that belong in its shape', () => {
    sweep((day, label) => {
      for (const meal of day.meals) {
        if (!meal.template) continue;
        const tpl = TEMPLATES.find((t) => t.id === meal.template);
        for (const item of meal.items) {
          if (item.id.startsWith('lib:')) continue;
          expect(tpl.slots[item.slot], `${label}: ${meal.template} has no ${item.slot}`).toBeTruthy();
          expect(tpl.slots[item.slot], `${label}: ${item.id} in ${meal.template} ${item.slot}`).toContain(item.id);
        }
      }
    });
  });

  it('never repeats a food within one meal', () => {
    sweep((day, label) => {
      for (const meal of day.meals) {
        const ids = meal.items.map((i) => i.id);
        expect(new Set(ids).size, `${label} ${meal.title}: ${ids.join(', ')}`).toBe(ids.length);
      }
    });
  });

  it('keeps portions to what one person eats at a sitting', () => {
    sweep((day, label) => {
      for (const meal of day.meals) {
        for (const item of meal.items) {
          const food = stapleById.get(item.id);
          if (!food) continue;
          expect(item.grams, `${label}: ${item.name}`).toBeLessThanOrEqual(food.max);
        }
        const count = (id) => meal.items.filter((i) => i.id === id).reduce((a, i) => a + i.grams, 0);
        expect(count('whole-wheat-bread') / 30, `${label}: slices of bread`).toBeLessThanOrEqual(4);
        expect(count('wrap') / 60, `${label}: wraps`).toBeLessThanOrEqual(2);
        expect(count('eggs') / 50, `${label}: eggs`).toBeLessThanOrEqual(6);
      }
    });
  });

  it('uses breakfast shapes for a main meal before 11 AM', () => {
    const day = buildDay({ settings: settings({ meals: 5, hours: [7, 10, 13, 16, 20] }), dayType: 'rest', target: TARGETS[2] });
    const second = day.meals[1];
    expect(second.role).toBe('main');
    expect(TEMPLATES.find((t) => t.id === second.template).role).toBe('breakfast');
    const lunch = day.meals[2];
    expect(TEMPLATES.find((t) => t.id === lunch.template).role).not.toBe('breakfast');
  });

  it('gives a big meal a second protein food, so one capped food is not asked to carry it all', () => {
    const day = buildDay({ settings: settings({ meals: 3, hours: undefined }), dayType: 'rest', target: withKcal({ p: 210, c: 280, f: 80 }) });
    const slots = day.meals.flatMap((m) => m.items.map((i) => i.slot));
    expect(slots).toContain('protein2');
    expect(day.ok).toBe(true);
  });

  it('ranks swaps that fit the meal ahead of ones that do not', () => {
    let checked = 0;
    sweep((day) => {
      for (const meal of day.meals) {
        const tpl = TEMPLATES.find((t) => t.id === meal.template);
        const item = meal.items.find((i) => i.slot === 'protein');
        if (!tpl || !item) continue;
        const alts = alternatives({ settings: settings(), role: meal.role, slot: 'protein', current: item, template: meal.template });
        const fits = alts.map((a) => tpl.slots.protein.includes(a.id));
        // Once an option that doesn't fit appears, none that fits comes after it.
        expect(fits.join()).toBe([...fits].sort((a, b) => Number(b) - Number(a)).join());
        checked++;
      }
    });
    expect(checked).toBeGreaterThan(50);
  });
});
