// Logging planned meals as food entries (step 5d-2). A planned meal becomes one entry, the way an AI-log meal
// does: the foods are kept as a breakdown, and `planRef` says which planned meal it was, so the timeline
// knows to stop showing that meal as planned.

const r1 = (n) => Math.round(n * 10) / 10;

/** "Chicken breast, White rice, Broccoli", cut to 40 characters. */
export function planEntryName(items) {
  const name = items.map((i) => i.name).join(', ');
  return name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name;
}

/**
 * A planned meal with some foods at new amounts (slot → grams). Foods you don't name keep their amount.
 * Macros scale with the grams; the label becomes plain grams.
 */
export function scalePlanMeal(meal, grams = {}) {
  const items = meal.items.map((it) => {
    const g = Number(grams[it.slot]);
    if (!(g > 0) || !(it.grams > 0) || g === it.grams) return it;
    const k = g / it.grams;
    return { ...it, grams: g, label: `${Math.round(g)} g`, kcal: Math.round(it.kcal * k), p: r1(it.p * k), c: r1(it.c * k), f: r1(it.f * k) };
  });
  const sum = (key) => items.reduce((a, x) => a + x[key], 0);
  return { ...meal, items, totals: { kcal: Math.round(sum('kcal')), p: r1(sum('p')), c: r1(sum('c')), f: r1(sum('f')) } };
}

/**
 * The log entry for eating a planned meal, as planned or with `grams` changes.
 * @param {object} meal   a meal from buildDay
 * @param {object} ctx    { date, mealName?, grams?, hour?, now?, id? }
 */
export function planMealEntry(meal, { date, mealName, grams, hour = meal.hour, now = Date.now(), id }) {
  const m = grams ? scalePlanMeal(meal, grams) : meal;
  return {
    id: id ?? `n_${now}_${Math.random().toString(36).slice(2, 7)}`,
    date,
    hour,
    name: planEntryName(m.items),
    ...(mealName ? { meal: mealName } : {}),
    source: 'plan',
    servings: 1,
    per: { kcal: m.totals.kcal, p: m.totals.p, c: m.totals.c, f: m.totals.f },
    items: m.items.map((i) => ({ food: i.name, qty_g: Math.round(i.grams), kcal: i.kcal, p: i.p, c: i.c, f: i.f })),
    planRef: { date, mealIndex: meal.index },
    ts: now,
  };
}

/** The planned meals of a day that haven't been logged yet. */
export function pendingPlanMeals(meals, entries, date) {
  const done = new Set(entries.filter((e) => e.planRef?.date === date).map((e) => e.planRef.mealIndex));
  return meals.filter((m) => !done.has(m.index));
}
