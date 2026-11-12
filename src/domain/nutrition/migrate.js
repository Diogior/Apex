// One-time conversion of the web app's apex_nutrition_v1 logs to v2 entries.
// v1 stored a date like "Nov 11" with no year, so the real day and hour come from `ts`.
import { dateKey } from './totals.js';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export function convertV1Log(log) {
  if (!log || typeof log !== 'object' || !log.id || !Number.isFinite(log.ts)) return null;
  const t = log.totals || {};
  const meal = MEALS.includes(log.mealName) ? log.mealName : undefined;
  return {
    id: String(log.id),
    date: dateKey(log.ts),
    hour: new Date(log.ts).getHours(),
    name: log.mealName || 'Meal',
    ...(meal ? { meal } : {}),
    source: 'v1',
    servings: 1,
    per: { kcal: Number(t.calories) || 0, p: Number(t.protein_g) || 0, c: Number(t.carbs_g) || 0, f: Number(t.fat_g) || 0 },
    items: (Array.isArray(log.items) ? log.items : []).map((x) => ({ food: x.food, qty_g: x.qty_g, kcal: x.calories, p: x.protein_g, c: x.carbs_g, f: x.fat_g })),
    ...(log.confidence ? { confidence: log.confidence } : {}),
    ...(log.notes ? { notes: log.notes } : {}),
    ...(log.rawInput ? { rawInput: log.rawInput } : {}),
    ts: log.ts,
  };
}

/** Convert a whole v1 state; skips unreadable rows and ids already converted. */
export function convertV1(state, existingIds = new Set()) {
  const logs = Array.isArray(state?.logs) ? state.logs : [];
  return logs.map(convertV1Log).filter((e) => e && !existingIds.has(e.id));
}
