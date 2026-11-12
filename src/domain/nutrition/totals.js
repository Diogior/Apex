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

/** A manual entry (Quick Cals): calories required, macros optional. */
export function quickEntry({ kcal, p = 0, c = 0, f = 0 }, { date, hour, name = 'Quick calories', now = Date.now(), id }) {
  return { id: id ?? newId(now), date, hour, name, source: 'quick', servings: 1, per: { kcal, p, c, f }, ts: now };
}
