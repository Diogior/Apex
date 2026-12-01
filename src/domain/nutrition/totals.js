// Dates, per-entry macros and day totals for the nutrition log.
// An entry stores macros per serving; `servings` scales them.
// Dates are local calendar days as 'YYYY-MM-DD'.

const pad = (n) => String(n).padStart(2, '0');

export function dateKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(date) {
  return date.slice(0, 7);
}

function parse(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(date, n) {
  const d = parse(date);
  d.setDate(d.getDate() + n);
  return dateKey(d.getTime());
}

/** Monday to Sunday of the week containing `date`. */
export function weekOf(date) {
  const back = (parse(date).getDay() + 6) % 7;
  const monday = addDays(date, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export const ZERO = { kcal: 0, p: 0, c: 0, f: 0 };

/** Macros of one entry after scaling by servings (rounded). */
export function entryMacros(e) {
  const k = e.servings ?? 1;
  return { kcal: Math.round(e.per.kcal * k), p: Math.round(e.per.p * k), c: Math.round(e.per.c * k), f: Math.round(e.per.f * k) };
}

export function sumMacros(entries) {
  return entries.reduce((a, e) => {
    const m = entryMacros(e);
    return { kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f };
  }, ZERO);
}

/** Eaten, left, goal and fraction for the macro views. Left can go negative. */
export function progress(eaten, goal) {
  const frac = (a, g) => (g > 0 ? a / g : 0);
  return {
    eaten,
    goal,
    left: { kcal: goal.kcal - eaten.kcal, p: goal.p - eaten.p, c: goal.c - eaten.c, f: goal.f - eaten.f },
    pct: { kcal: frac(eaten.kcal, goal.kcal), p: frac(eaten.p, goal.p), c: frac(eaten.c, goal.c), f: frac(eaten.f, goal.f) },
  };
}

/** Entries of a day grouped by hour (0-23), oldest first within an hour. */
export function byHour(entries) {
  const out = {};
  for (const e of [...entries].sort((a, b) => a.ts - b.ts)) (out[e.hour] ||= []).push(e);
  return out;
}

/** Hours to show: the chosen range, optionally dropping empty hours. Hours with entries always show. */
export function visibleHours(entries, { from = 0, to = 23, hideEmpty = false } = {}) {
  const used = new Set(entries.map((e) => e.hour));
  const hours = [];
  for (let h = 0; h < 24; h++) {
    if (used.has(h)) hours.push(h);
    else if (h >= from && h <= to && !hideEmpty) hours.push(h);
  }
  return hours;
}

function newId(now) {
  return `n_${now}_${Math.random().toString(36).slice(2, 7)}`;
}

/** A new entry built from AI or fallback output ({items, totals, confidence, notes}). */
export function entryFromParsed(parsed, { date, hour, meal, name, source, rawInput, now = Date.now(), id }) {
  const t = parsed.totals;
  return {
    id: id ?? newId(now),
    date,
    hour,
    name: name || meal || 'Meal',
    ...(meal ? { meal } : {}),
    source,
    servings: 1,
    per: { kcal: t.calories, p: t.protein_g, c: t.carbs_g, f: t.fat_g },
    items: parsed.items.map((x) => ({ food: x.food, qty_g: x.qty_g, kcal: x.calories, p: x.protein_g, c: x.carbs_g, f: x.fat_g })),
    ...(parsed.confidence ? { confidence: parsed.confidence } : {}),
    ...(parsed.notes ? { notes: parsed.notes } : {}),
    ...(rawInput ? { rawInput } : {}),
    ts: now,
  };
}

const round1 = (n) => Math.round(n * 10) / 10;
const minus = (per, it, sign) => ({
  kcal: Math.max(0, Math.round(per.kcal + sign * it.kcal)),
  p: Math.max(0, round1(per.p + sign * it.p)),
  c: Math.max(0, round1(per.c + sign * it.c)),
  f: Math.max(0, round1(per.f + sign * it.f)),
});

/**
 * Change one item of an entry to a new weight, keeping the item's macro density. The entry's
 * per-serving macros move by the item's change, so any gap between the items and the totals stays.
 * Returns the entry unchanged when the item has no known weight or the new weight isn't positive.
 */
export function setEntryItemGrams(e, index, grams) {
  const it = e.items?.[index];
  const g = Math.round(Number(grams));
  if (!it || !(it.qty_g > 0) || !(g > 0) || g === it.qty_g) return e;
  const k = g / it.qty_g;
  const next = { ...it, qty_g: g, kcal: Math.round(it.kcal * k), p: round1(it.p * k), c: round1(it.c * k), f: round1(it.f * k) };
  const per = minus(minus(e.per, it, -1), next, 1);
  return { ...e, items: e.items.map((x, i) => (i === index ? next : x)), per };
}

/** Take one item out of an entry, and its macros with it. The last item stays: delete the entry instead. */
export function removeEntryItem(e, index) {
  const it = e.items?.[index];
  if (!it || e.items.length < 2) return e;
  return { ...e, items: e.items.filter((_, i) => i !== index), per: minus(e.per, it, -1) };
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** A name for a logged meal from its foods: "Chicken breast & rice", "Eggs, toast +2". */
export function nameFromItems(items, fallback = 'Meal') {
  const foods = (items ?? []).map((x) => String(x.food ?? '').trim()).filter(Boolean);
  if (!foods.length) return fallback;
  if (foods.length === 1) return cap(foods[0]);
  if (foods.length === 2) return `${cap(foods[0])} & ${foods[1]}`;
  return `${cap(foods[0])}, ${foods[1]} +${foods.length - 2}`;
}

/** Share of calories from protein, carbs and fat (0-1 each, summing to 1), for a split bar. */
export function macroSplit({ p = 0, c = 0, f = 0 }) {
  const kp = p * 4;
  const kc = c * 4;
  const kf = f * 9;
  const total = kp + kc + kf;
  if (total <= 0) return { p: 0, c: 0, f: 0 };
  return { p: kp / total, c: kc / total, f: kf / total };
}

/** A manual entry (Quick Cals): calories required, macros optional. */
export function quickEntry({ kcal, p = 0, c = 0, f = 0 }, { date, hour, name = 'Quick calories', now = Date.now(), id }) {
  return { id: id ?? newId(now), date, hour, name, source: 'quick', servings: 1, per: { kcal, p, c, f }, ts: now };
}
