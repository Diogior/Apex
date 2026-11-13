// Changing a plan. Only edits are stored; everything else is rebuilt, so the saved plan stays tiny.
// A meal is automatic (no entry), re-rolled (auto + a seed), chosen (foods kept, portions rebuilt) or locked (foods and grams kept).
// Each function returns a new plan and never changes its input.

const set = (plan, key, entry) => ({ ...plan, meals: { ...plan.meals, [key]: entry } });
const without = (plan, key) => {
  const meals = { ...plan.meals };
  delete meals[key];
  return { ...plan, meals };
};
const foodsOf = (built) => Object.fromEntries(built.items.map((i) => [i.slot, i.id]));

/** Swap one food in a meal. The meal keeps its other foods and its portions are rebuilt. A locked meal is left alone. */
export function chooseFood(plan, key, built, slot, foodId) {
  const prev = plan.meals[key];
  if (prev?.state === 'locked') return plan;
  return set(plan, key, { state: 'chosen', foods: { ...foodsOf(built), [slot]: foodId }, seed: prev?.seed ?? 0 });
}

/** Keep this meal exactly as it is now: its foods and its grams. */
export function lockMeal(plan, key, built) {
  const grams = Object.fromEntries(built.items.map((i) => [i.slot, i.grams]));
  return set(plan, key, { state: 'locked', foods: foodsOf(built), grams, seed: plan.meals[key]?.seed ?? 0 });
}

/** Release a locked meal. It keeps its foods; its portions are rebuilt with the rest of the day. */
export function unlockMeal(plan, key) {
  const prev = plan.meals[key];
  if (prev?.state !== 'locked') return plan;
  return set(plan, key, { state: 'chosen', foods: prev.foods, seed: prev.seed ?? 0 });
}

/** Pick new foods for one meal. A locked meal is left alone. */
export function rerollMeal(plan, key) {
  const prev = plan.meals[key];
  if (prev?.state === 'locked') return plan;
  return set(plan, key, { state: 'auto', seed: (prev?.seed ?? 0) + 1 });
}

/** Forget every edit to one meal. */
export const resetMeal = (plan, key) => without(plan, key);

/**
 * Build a new version of a day plan: new foods everywhere except locked meals.
 * (Keys look like "train.A.2", so the day type and version pick out the meals.)
 */
export function newDayPlan(plan, dayType, version) {
  const prefix = `${dayType}.${version}.`;
  const meals = {};
  for (const [k, v] of Object.entries(plan.meals)) if (!k.startsWith(prefix) || v.state === 'locked') meals[k] = v;
  const seeds = { ...plan.seeds, [dayType]: { ...plan.seeds[dayType], [version]: (plan.seeds[dayType]?.[version] ?? 0) + 1 } };
  return { ...plan, seeds, meals };
}
