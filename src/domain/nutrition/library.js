// The food library: foods from search, your own foods, saved meals and recipes.
// A library food always carries its macros per serving (`per`), so logging is one multiplication.

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);

let counter = 0;
/** A short unique id with a prefix, e.g. "cf" for created food. */
export function newLibId(prefix, now = Date.now()) {
  counter = (counter + 1) % 1296;
  return `${prefix}${now.toString(36)}${counter.toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * A food from api/food.js (macros per 100 g) as a library food (macros per serving).
 * A food with no gram serving is treated as 100 g.
 */
export function toLibraryFood(api) {
  const servingG = num(api.servingG) || 100;
  const k = servingG / 100;
  return {
    id: api.id,
    name: api.name,
    brand: api.brand || '',
    servingLabel: api.servingLabel || `${servingG} g`,
    servingG,
    per: { kcal: Math.round(api.per100.kcal * k), p: r1(api.per100.p * k), c: r1(api.per100.c * k), f: r1(api.per100.f * k) },
    source: api.source,
  };
}

/** A food the user makes themselves. Grams per serving are optional. */
export function createdFood({ name, brand = '', servingLabel = '1 serving', servingG = 0, kcal, p = 0, c = 0, f = 0, barcode = '' }, { id, now } = {}) {
  const code = String(barcode ?? '').replace(/\D/g, '');
  return {
    id: id ?? newLibId('cf', now),
    name: String(name).trim(),
    brand: String(brand).trim(),
    servingLabel: String(servingLabel).trim() || '1 serving',
    servingG: num(servingG),
    per: { kcal: Math.round(num(kcal)), p: r1(num(p)), c: r1(num(c)), f: r1(num(f)) },
    source: 'created',
    ...(code ? { barcode: code } : {}),
  };
}

/**
 * The codes to try for one scanned barcode. A UPC-A (12 digits) is often read as an EAN-13 with a leading
 * zero, and databases store either form, so the other form is tried too.
 */
export function barcodeVariants(code) {
  const d = String(code ?? '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('0')) return [d, d.slice(1)];
  if (d.length === 12) return [d, `0${d}`];
  return d ? [d] : [];
}

/** The saved or created food that carries one of these barcodes, if any. */
export function findByBarcode(foods, code) {
  const codes = barcodeVariants(code);
  return foods.find((f) => codes.some((c) => f.barcode === c || f.id === `off:${c}`)) ?? null;
}

/** Servings for an amount in grams, or null when the food has no gram serving. */
export function servingsFromGrams(food, grams) {
  return food.servingG > 0 ? r2(num(grams) / food.servingG) : null;
}

export const gramsFromServings = (food, servings) => (food.servingG > 0 ? Math.round(num(servings) * food.servingG) : null);

const entrySource = (food) => (food.source === 'usda' || food.source === 'off' ? 'search' : food.source === 'recipe' ? 'recipe' : 'created');

/** A log entry for `servings` of a library food. */
export function entryFromFood(food, servings, { date, hour, meal, source, now = Date.now(), id }) {
  return {
    id: id ?? newLibId('e', now),
    date,
    hour,
    name: food.name,
    ...(meal ? { meal } : {}),
    source: source ?? entrySource(food),
    servings: r2(num(servings) || 1),
    per: { ...food.per },
    serving: food.servingLabel,
    foodRef: { source: food.source, id: food.id },
    ts: now,
  };
}

/** Macros for `servings` of a library food. */
export function foodMacros(food, servings) {
  const k = num(servings);
  return { kcal: Math.round(food.per.kcal * k), p: r1(food.per.p * k), c: r1(food.per.c * k), f: r1(food.per.f * k) };
}

const sumItems = (items) =>
  items.reduce((t, i) => ({ kcal: t.kcal + i.per.kcal * i.servings, p: t.p + i.per.p * i.servings, c: t.c + i.per.c * i.servings, f: t.f + i.per.f * i.servings }), { kcal: 0, p: 0, c: 0, f: 0 });

/** An ingredient or meal item: a food and how much of it. */
export function lineFromFood(food, servings) {
  return { name: food.name, servings: r2(num(servings) || 1), per: { ...food.per }, serving: food.servingLabel };
}

/** Total macros of a list of lines (ingredients or meal items). */
export function linesTotal(lines) {
  const t = sumItems(lines);
  return { kcal: Math.round(t.kcal), p: r1(t.p), c: r1(t.c), f: r1(t.f) };
}

/** A recipe: ingredients and how many servings it makes. `per` is one serving. */
export function makeRecipe({ name, yields, ingredients }, { id, now } = {}) {
  const n = Math.max(1, Math.round(num(yields)) || 1);
  const t = linesTotal(ingredients);
  return {
    id: id ?? newLibId('rc', now),
    name: String(name).trim(),
    yields: n,
    ingredients,
    per: { kcal: Math.round(t.kcal / n), p: r1(t.p / n), c: r1(t.c / n), f: r1(t.f / n) },
  };
}

/** A recipe as a loggable library food (one serving, or a share such as 0.5). */
export function recipeAsFood(recipe) {
  return { id: recipe.id, name: recipe.name, brand: '', servingLabel: '1 serving', servingG: 0, per: recipe.per, source: 'recipe' };
}

/** A saved meal: a named group of lines logged together. */
export function makeMeal({ name, items }, { id, now } = {}) {
  return { id: id ?? newLibId('ml', now), name: String(name).trim(), items };
}

/** One entry per item of a saved meal, all in the same hour slot. */
export function mealEntries(meal, { date, hour, meal: mealName, now = Date.now() }) {
  return meal.items.map((it, i) => ({
    id: newLibId('e', now + i),
    date,
    hour,
    name: it.name,
    ...(mealName ? { meal: mealName } : {}),
    source: 'created',
    servings: it.servings,
    per: { ...it.per },
    ...(it.serving ? { serving: it.serving } : {}),
    ts: now + i,
  }));
}

/** A meal built from entries already in the log (for "save this slot as a meal"). */
export function mealFromEntries(name, entries) {
  return makeMeal({ name, items: entries.map((e) => ({ name: e.name, servings: e.servings, per: { ...e.per }, ...(e.serving ? { serving: e.serving } : {}) })) });
}

/** A saved library food built from a logged entry. */
export function foodFromEntry(e) {
  return { id: e.foodRef?.id ?? newLibId('cf'), name: e.name, brand: '', servingLabel: e.serving || '1 serving', servingG: 0, per: { ...e.per }, source: e.foodRef?.source ?? 'created' };
}

/** Case-insensitive match on name or brand. */
export const matchesFood = (food, text) => {
  const t = text.trim().toLowerCase();
  return !t || food.name.toLowerCase().includes(t) || (food.brand || '').toLowerCase().includes(t);
};

/** Put a food at the front of a recent list: no repeats, capped. */
export function pushRecent(list, food, max = 20) {
  return [food, ...list.filter((f) => f.id !== food.id)].slice(0, max);
}
