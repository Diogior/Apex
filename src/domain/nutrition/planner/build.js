// The meal planner's engine: pure functions, no randomness. The same settings, targets, seeds and library
// always give the same plan. Design: docs/step5d-meal-planner.md. Tunable numbers: planConfig.js.
import { AVOID_TAGS, DIETS, DIET_BLOCKS, PLAN_CONFIG as K } from './planConfig.js';
import { STAPLES } from './staples.js';
import { TEMPLATES, templateRole } from './templates.js';

const r1 = (n) => Math.round(n * 10) / 10;
const SLOT_ORDER = ['protein', 'protein2', 'carb', 'carb2', 'fruit', 'veg', 'fat'];
/** The macro each sized slot is solved for. Fruit and vegetables have a fixed portion. */
const DRIVES = { protein: 'p', protein2: 'p', carb: 'c', carb2: 'c', fat: 'f' };
/** Which slots are sized for each macro. */
const SIZED = { p: ['protein', 'protein2'], c: ['carb', 'carb2'], f: ['fat'] };
/** The food role a slot draws from. */
const roleOfSlot = (slot) => (slot === 'carb2' ? 'carb' : slot === 'protein2' ? 'protein' : slot);
/** A big meal can have a second protein or carb food, which takes a share of the macro the first one carries. */
const PARTNER = { protein: 'protein2', carb: 'carb2' };
const secondShare = (slot) => (slot === 'carb2' ? K.secondCarbShare : K.secondProteinShare);
/** The fraction of a macro this slot is sized for, given which slots the meal has. */
const fracOf = (slot, has) => (slot === 'protein2' || slot === 'carb2' ? secondShare(slot) : PARTNER[slot] && has(PARTNER[slot]) ? 1 - secondShare(PARTNER[slot]) : 1);

// ── Settings and the saved plan ───────────────────────────────────────────────

export const defaultHours = (meals) => [...(K.defaultHours[meals] ?? K.defaultHours[4])];

export function defaultSettings() {
  return { meals: 4, hours: defaultHours(4), trainHour: null, diet: 'everything', avoid: [], rotate: false, useMyFoods: true };
}

const validHours = (h, n) => Array.isArray(h) && h.length === n && h.every((x, i) => Number.isInteger(x) && x >= 0 && x <= 23 && (i === 0 || x > h[i - 1]));

/** Clamp anything stored or typed into settings the builder can use. */
export function normalizeSettings(raw) {
  const d = defaultSettings();
  const meals = K.mealCounts.includes(raw?.meals) ? raw.meals : d.meals;
  const trainHour = Number.isInteger(raw?.trainHour) && raw.trainHour >= 0 && raw.trainHour <= 23 ? raw.trainHour : null;
  return {
    meals,
    hours: validHours(raw?.hours, meals) ? [...raw.hours] : defaultHours(meals),
    trainHour,
    diet: DIETS.includes(raw?.diet) ? raw.diet : d.diet,
    avoid: [...new Set((Array.isArray(raw?.avoid) ? raw.avoid : []).filter((t) => AVOID_TAGS.includes(t)))],
    rotate: !!raw?.rotate,
    useMyFoods: raw?.useMyFoods !== false,
  };
}

export const emptyPlan = () => ({ seeds: { train: { A: 0, B: 0 }, rest: { A: 0, B: 0 } }, meals: {} });

/** Plan A or B for a date: alternating days when rotating, otherwise always A. */
export function versionFor(date, rotate) {
  if (!rotate) return 'A';
  const [y, m, d] = String(date).split('-').map(Number);
  const days = Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
  return days % 2 === 0 ? 'A' : 'B';
}

export const mealKey = (dayType, version, index) => `${dayType}.${version}.${index}`;

// ── Foods ─────────────────────────────────────────────────────────────────────

/** Saved and created foods as planner foods. Their role comes from where most of their calories are. */
export function libraryToFoods(library = []) {
  const out = [];
  for (const f of library) {
    const kcal = f?.per?.kcal;
    if (!(kcal > 0)) continue;
    const g = f.servingG > 0 ? f.servingG : 100;
    const k = 100 / g;
    const { p = 0, c = 0, f: fat = 0 } = f.per;
    const role = (p * 4) / kcal >= 0.4 ? 'protein' : fat * 9 >= c * 4 ? 'fat' : 'carb';
    const step = Math.max(1, Math.round(g / 2));
    out.push({
      id: `lib:${f.id}`,
      name: f.name,
      role,
      per100: { kcal: kcal * k, p: p * k, c: c * k, f: fat * k },
      fits: ['breakfast', 'main', 'snack', 'workout'],
      contains: [],
      min: step,
      max: step * 8,
      step,
      piece: { g, label: f.servingLabel || 'serving' },
      lib: true,
    });
  }
  return out;
}

const allFoods = (library, useMyFoods) => (useMyFoods ? [...STAPLES, ...libraryToFoods(library)] : [...STAPLES]);

function allowedBy(settings) {
  const blocked = new Set([...DIET_BLOCKS[settings.diet], ...settings.avoid]);
  return (f) => !f.contains.some((t) => blocked.has(t));
}

const snap = (f, g) => Math.min(f.max, Math.max(f.min, Math.round(g / f.step) * f.step));
const fixedGrams = (f, slot) => (slot === 'veg' ? K.vegGrams : (f.piece?.g ?? 100));
const macrosOf = (f, g) => ({ kcal: (f.per100.kcal * g) / 100, p: (f.per100.p * g) / 100, c: (f.per100.c * g) / 100, f: (f.per100.f * g) / 100 });

/** "150 g", "2 eggs", or "1.5 × 1 bar" for a food of your own. */
export function amountLabel(food, grams) {
  if (food.piece) {
    const n = Math.round((grams / food.piece.g) * 2) / 2;
    return food.lib ? `${n} × ${food.piece.label}` : `${n} ${food.piece.label}${n === 1 ? '' : 's'}`;
  }
  return `${Math.round(grams)} g`;
}

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
};

// ── Meal roles and budgets ────────────────────────────────────────────────────

/** One role per meal from its hour: breakfast, pre/post workout, snack, or main. */
export function assignRoles(hours, trainHour, isTrainDay) {
  const n = hours.length;
  const roles = Array(n).fill(null);
  if (isTrainDay && trainHour != null) {
    const inWin = (i, [a, b], sign) => {
      const x = trainHour + sign * a;
      const y = trainHour + sign * b;
      return hours[i] >= Math.min(x, y) && hours[i] <= Math.max(x, y);
    };
    let pre = -1;
    for (let i = 0; i < n; i++) if (inWin(i, K.preWindow, -1)) pre = i;
    let post = -1;
    for (let i = 0; i < n && post < 0; i++) if (i !== pre && inWin(i, K.postWindow, 1)) post = i;
    if (pre >= 0) roles[pre] = 'pre';
    if (post >= 0) roles[post] = 'post';
  }
  if (roles[0] == null) roles[0] = 'breakfast';
  const gaps = hours.map((h, i) => (i === 0 ? Infinity : h - hours[i - 1]));
  const open = roles.map((r, i) => (r == null ? i : -1)).filter((i) => i > 0);
  open.sort((a, b) => gaps[a] - gaps[b] || b - a);
  for (const i of open.slice(0, K.snacksFor[n] ?? 0)) roles[i] = 'snack';
  return roles.map((r) => r ?? 'main');
}

const ROLE_LABELS = { breakfast: 'Breakfast', pre: 'Pre-workout', post: 'Post-workout', snack: 'Snack' };
/** A short name for a meal: Breakfast, Lunch, Dinner, Snack, Pre-workout… */
export function roleLabel(role, hour) {
  if (ROLE_LABELS[role]) return ROLE_LABELS[role];
  return hour < 11 ? 'Brunch' : hour < 15 ? 'Lunch' : hour < 18 ? 'Afternoon meal' : hour < 21 ? 'Dinner' : 'Night meal';
}

/**
 * Split `total` across meals by weight. A meal below its floor is lifted to it and a meal above its ceiling is held
 * to it, with the rest shared among the others. A floor or ceiling set that can't fit the total is ignored.
 */
export function allocate(total, weights, floors = [], caps = []) {
  const out = Array(weights.length).fill(0);
  if (!(total > 0) || !weights.length) return out;
  const useFloors = floors.reduce((a, b) => a + (b || 0), 0) <= total;
  const useCaps = caps.length > 0 && caps.reduce((a, b) => a + (b ?? Infinity), 0) >= total;
  let remaining = total;
  let free = weights.map((_, i) => i);
  while (free.length) {
    const wsum = free.reduce((a, i) => a + weights[i], 0);
    if (!(wsum > 0)) break;
    const share = (i) => (remaining * weights[i]) / wsum;
    const low = useFloors ? free.find((i) => share(i) < (floors[i] || 0)) : undefined;
    const high = low === undefined && useCaps ? free.find((i) => share(i) > (caps[i] ?? Infinity)) : undefined;
    const fix = low ?? high;
    if (fix === undefined) {
      for (const i of free) out[i] = share(i);
      break;
    }
    out[fix] = low !== undefined ? floors[fix] : caps[fix];
    remaining -= out[fix];
    free = free.filter((i) => i !== fix);
  }
  return out;
}

// ── Building one meal ─────────────────────────────────────────────────────────

const isWorkout = (role) => role === 'pre' || role === 'post';
const fitFor = (role) => (isWorkout(role) ? 'workout' : role);

/**
 * Which slots a meal has. With a meal shape (template), only the slots it lists can appear; `can(slot)` says
 * whether the shape has foods for that slot under your diet. Without one, the older role rules apply.
 */
function slotsFor(role, budget, chosen, tpl, can) {
  const has = (s) => !!chosen?.[s];
  const ok = (slot) => !tpl || can(slot);
  const want = new Set(['protein']);
  if (budget.c >= K.minCarbBudget || has('carb') || has('carb2')) want.add('carb');
  if ((budget.p >= K.secondProteinBudget && ok('protein2')) || has('protein2')) want.add('protein2');
  if ((budget.c >= K.secondCarbBudget && ok('carb2')) || has('carb2')) want.add('carb2');
  if ((role === 'breakfast' && budget.c >= K.minFruitBudget && ok('fruit')) || has('fruit')) want.add('fruit');
  if ((tpl ? can('veg') : role === 'main') || has('veg')) want.add('veg');
  if ((budget.f >= (isWorkout(role) ? K.minWorkoutFat : K.minFatBudget) && ok('fat')) || has('fat')) want.add('fat');
  return SLOT_ORDER.filter((s) => want.has(s));
}

function candidates(pool, slot, role) {
  const byRole = pool.filter((f) => f.role === roleOfSlot(slot));
  const fits = byRole.filter((f) => f.fits.includes(fitFor(role)));
  return (fits.length ? fits : byRole).sort((a, b) => (a.lib ? 1 : 0) - (b.lib ? 1 : 0) || (a.id < b.id ? -1 : 1));
}

/**
 * Prefer foods that can reach the meal's share of the macro they are sized for (at least 80% of it).
 * The share is rounded to 25 g first, so a small change in your targets keeps the same foods.
 */
function capable(list, slot, budget, has) {
  const key = DRIVES[slot];
  if (!key) return list;
  const frac = fracOf(slot, has);
  const need = Math.round((budget[key] * frac) / 25) * 25;
  const reach = list.filter((f) => (f.max * f.per100[key]) / 100 >= 0.8 * need);
  const can = reach.length ? reach : list;
  if (key !== 'p') return can;
  // A protein food that would carry more fat than the meal has room for is a poor pick (tofu in a low-fat meal).
  const protein = Math.round((budget.p * frac) / 5) * 5;
  const room = Math.round(budget.f / 5) * 5 + K.leanSlackG;
  const lean = can.filter((f) => Math.min(f.max, (protein * 100) / Math.max(1, f.per100.p)) * (f.per100.f / 100) <= room);
  return lean.length ? lean : can;
}

function pick(list, key, used) {
  const fresh = list.filter((f) => !used.has(f.id));
  const from = fresh.length ? fresh : list;
  return from.length ? from[hash(key) % from.length] : null;
}

/** Size the protein, carb and fat foods of one meal to its budget. Fixed foods (fruit, veg) keep their portion. */
function sizeMeal(items, budget) {
  const has = (slot) => items.some((x) => x.slot === slot);
  const sum = (key, skip) => items.reduce((a, x) => (skip.includes(x) ? a : a + macrosOf(x.food, x.g)[key]), 0);
  for (let pass = 0; pass < K.sizePasses; pass++) {
    for (const slot of ['protein', 'protein2', 'carb', 'carb2', 'fat']) {
      const item = items.find((x) => x.slot === slot);
      if (!item) continue;
      const key = DRIVES[slot];
      const per = item.food.per100[key] / 100;
      // A pair of foods for the same macro splits what is left after everything else.
      const skip = has(PARTNER[SIZED[key][0]] ?? '') ? items.filter((x) => SIZED[key].includes(x.slot)) : [item];
      item.g = per > 0.05 ? snap(item.food, ((budget[key] - sum(key, skip)) * fracOf(slot, has)) / per) : item.food.min;
    }
  }
}

const totalOf = (meals) => {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const m of meals)
    for (const it of m.items) {
      const x = macrosOf(it.food, it.g);
      t.kcal += x.kcal;
      t.p += x.p;
      t.c += x.c;
      t.f += x.f;
    }
  return t;
};

/**
 * How far a day is from its targets. Protein short counts three times as much as protein over.
 * Calories count too: fibre-rich foods carry fewer calories than their macros suggest.
 * A small extra term keeps each meal near its own share of carbs and protein, so the extra carbs around
 * training stay there instead of drifting to another meal.
 */
function score(meals, target) {
  const t = totalOf(meals);
  const pShort = Math.max(0, target.p - t.p);
  const pOver = Math.max(0, t.p - target.p);
  let spread = 0;
  for (const m of meals) {
    if (!m.budget) continue;
    const x = totalOf([m]);
    spread += (K.spreadCarbWeight * Math.abs(x.c - m.budget.c)) / Math.max(1, target.c) + (K.spreadProteinWeight * Math.abs(x.p - m.budget.p)) / Math.max(1, target.p);
  }
  return (
    (3 * pShort + pOver) / Math.max(1, target.p) +
    Math.abs(t.c - target.c) / Math.max(1, target.c) +
    Math.abs(t.f - target.f) / Math.max(1, target.f) +
    2 * Math.abs(t.kcal - target.kcal) / Math.max(1, target.kcal) +
    spread
  );
}

/** Spread what the day is missing across the meals that aren't locked, a few times over. Keeps the best pass. */
function nudge(meals, target) {
  const free = meals.filter((m) => !m.locked);
  const snapshot = () => free.map((m) => m.items.map((x) => x.g));
  const restore = (s) => free.forEach((m, i) => m.items.forEach((x, j) => (x.g = s[i][j])));
  let best = snapshot();
  let bestScore = score(meals, target);
  for (let pass = 0; pass < K.correctionPasses; pass++) {
    const t = totalOf(meals);
    const err = { p: target.p + K.proteinBias - t.p, c: target.c - t.c, f: target.f - t.f };
    let moved = false;
    for (const key of ['p', 'c', 'f']) {
      const drivers = free.filter((m) => m.items.some((x) => SIZED[key].includes(x.slot)));
      const wsum = drivers.reduce((a, m) => a + K.weights[m.role][key], 0);
      if (!(wsum > 0)) continue;
      for (const m of drivers) {
        const has = (slot) => m.items.some((x) => x.slot === slot);
        for (const it of m.items.filter((x) => SIZED[key].includes(x.slot))) {
          const per = it.food.per100[key] / 100;
          if (!(per > 0.05)) continue;
          const frac = fracOf(it.slot, has);
          const g = snap(it.food, it.g + (err[key] * (K.weights[m.role][key] / wsum) * frac) / per);
          if (g !== it.g) {
            it.g = g;
            moved = true;
          }
        }
      }
    }
    if (!moved) break;
    const now = score(meals, target);
    if (now < bestScore) {
      bestScore = now;
      best = snapshot();
    }
  }
  restore(best);
}

/** Final tune: take the single one-step change to any portion that helps most, until none helps. */
function refine(meals, target) {
  const items = meals.filter((m) => !m.locked).flatMap((m) => m.items.filter((x) => DRIVES[x.slot]));
  let best = score(meals, target);
  for (let i = 0; i < 80; i++) {
    let move = null;
    for (const it of items)
      for (const dir of [1, -1]) {
        const g = snap(it.food, it.g + dir * it.food.step);
        if (g === it.g) continue;
        const old = it.g;
        it.g = g;
        const sc = score(meals, target);
        it.g = old;
        if (sc < best - 1e-6 && (!move || sc < move.sc)) move = { it, g, sc };
      }
    if (!move) break;
    move.it.g = move.g;
    best = move.sc;
  }
}

const overBy = (t, target) => ({
  p: t.p - target.p - K.tol.proteinPct * target.p,
  c: t.c - target.c - Math.max(K.tol.macroPct * target.c, K.tol.macroMinG),
  f: t.f - target.f - Math.max(K.tol.macroPct * target.f, K.tol.macroMinG),
});

/**
 * Fix the whole day. Foods carry more than the one macro they are picked for (tofu has fat, oats have protein),
 * so a day can run over. Then the foods the builder added (never ones you chose) that are already at their
 * smallest portion are dropped, the worst offender first, and the day is tuned again.
 */
function correct(meals, target) {
  const free = meals.filter((m) => !m.locked);
  const tune = () => {
    nudge(meals, target);
    refine(meals, target);
  };
  tune();
  for (let round = 0; round < 8; round++) {
    const over = overBy(totalOf(meals), target);
    const key = ['p', 'c', 'f'].filter((k) => over[k] > 0).sort((a, b) => over[b] - over[a])[0];
    if (!key) break;
    let victim = null;
    for (const m of free) {
      if (m.items.length < 2) continue;
      for (const it of m.items) {
        if (!SIZED[key].includes(it.slot) || it.chosen || it.g > it.food.min) continue;
        const amount = macrosOf(it.food, it.g)[key];
        if (!victim || amount > victim.amount) victim = { m, it, amount };
      }
    }
    if (!victim) break;
    victim.m.items = victim.m.items.filter((x) => x !== victim.it);
    tune();
  }
}

// ── The day ───────────────────────────────────────────────────────────────────

/** How far a day is from its targets, and which numbers are outside the tolerance. */
export function checkDay(totals, target) {
  const T = K.tol;
  const issues = [];
  const add = (macro, diff) => issues.push({ macro, diff: Math.round(diff * 10) / 10 });
  if (Math.abs(totals.kcal - target.kcal) > Math.max(T.kcalPct * target.kcal, T.kcalMin)) add('kcal', totals.kcal - target.kcal);
  if (Math.abs(totals.p - target.p) > T.proteinPct * target.p || target.p - totals.p > T.proteinShort) add('p', totals.p - target.p);
  if (Math.abs(totals.c - target.c) > Math.max(T.macroPct * target.c, T.macroMinG)) add('c', totals.c - target.c);
  if (Math.abs(totals.f - target.f) > Math.max(T.macroPct * target.f, T.macroMinG)) add('f', totals.f - target.f);
  return { ok: issues.length === 0, issues };
}

const NAMES = { kcal: 'calories', p: 'protein', c: 'carbs', f: 'fat' };
/** Plain-words notes for the issues from checkDay. */
export function describeIssues(issues) {
  return issues.map(({ macro, diff }) => {
    const n = Math.round(Math.abs(diff));
    const unit = macro === 'kcal' ? ' kcal' : ' g';
    if (macro === 'p' && diff < 0) return `This plan is ${n} g short on protein. Add a protein food you like to Saved foods, or lock fewer meals.`;
    return `This plan is ${n}${unit} ${diff < 0 ? 'short' : 'over'} on ${NAMES[macro]}.`;
  });
}

const outItem = (slot, food, g) => {
  const m = macrosOf(food, g);
  return { slot, id: food.id, name: food.name, grams: g, label: amountLabel(food, g), kcal: Math.round(m.kcal), p: r1(m.p), c: r1(m.c), f: r1(m.f) };
};
const totalsOfItems = (items) => ({
  kcal: Math.round(items.reduce((a, x) => a + x.kcal, 0)),
  p: r1(items.reduce((a, x) => a + x.p, 0)),
  c: r1(items.reduce((a, x) => a + x.c, 0)),
  f: r1(items.reduce((a, x) => a + x.f, 0)),
});

/**
 * Build one day's meals.
 * @param {object} a
 * @param {object} a.settings   planner settings
 * @param {object} [a.plan]     { seeds, meals } from the store (edits to individual meals)
 * @param {'train'|'rest'} a.dayType
 * @param {'A'|'B'} [a.version]
 * @param {{kcal,p,c,f}} a.target  the day's targets
 * @param {object[]} [a.library]   Saved + Created foods
 */
export function buildDay({ settings, plan, dayType, version = 'A', target, library = [] }) {
  const S = normalizeSettings(settings);
  const P = plan ?? emptyPlan();
  const empty = { dayType, version, target, meals: [], totals: { kcal: 0, p: 0, c: 0, f: 0 }, ok: false, issues: [] };
  if (!target || !(target.kcal > 0)) return empty;

  const isTrain = dayType === 'train';
  const roles = assignRoles(S.hours, S.trainHour, isTrain);
  const everything = allFoods(library, S.useMyFoods);
  const byId = new Map(everything.map((f) => [f.id, f]));
  const pool = everything.filter(allowedBy(S));
  const seed = P.seeds?.[dayType]?.[version] ?? 0;

  // Automatic plans use the staples and your own protein foods. Your carb and fat foods (a protein bar, a spread)
  // are offered first when you swap, but are not dropped into a meal on their own.
  const autoPool = pool.filter((f) => !f.lib || f.role === 'protein');
  const libProteins = autoPool.filter((f) => f.lib);
  const allowedFood = allowedBy(S);
  const tplFoods = (tpl, slot) => [...(tpl.slots[slot] ?? []).map((id) => byId.get(id)).filter((f) => f && allowedFood(f)), ...(slot === 'protein' || slot === 'protein2' ? libProteins : [])];
  const usable = (tpl) => tplFoods(tpl, 'protein').length > 0 && tplFoods(tpl, 'carb').length > 0;
  const usedT = new Set();

  // Resolve each meal's saved edit. An edit that names a food that no longer exists falls back to automatic.
  const edits = S.hours.map((_, i) => {
    const e = P.meals?.[mealKey(dayType, version, i)];
    if (!e) return { state: 'auto', seed: 0 };
    const foods = {};
    for (const [slot, id] of Object.entries(e.foods ?? {})) if (byId.has(id)) foods[slot] = id;
    const complete = Object.keys(e.foods ?? {}).length > 0 && Object.keys(foods).length === Object.keys(e.foods).length;
    if (e.state === 'locked' && complete) return { state: 'locked', foods, grams: e.grams ?? {}, seed: e.seed ?? 0 };
    if (e.state === 'chosen' && Object.keys(foods).length) return { state: 'chosen', foods, seed: e.seed ?? 0 };
    return { state: 'auto', seed: e.seed ?? 0 };
  });

  const meals = S.hours.map((hour, index) => ({ index, hour, role: roles[index], state: edits[index].state, locked: edits[index].state === 'locked', items: [] }));

  // Locked meals first: they take their share of the day off the top.
  for (const m of meals.filter((x) => x.locked)) {
    const e = edits[m.index];
    m.items = SLOT_ORDER.filter((s) => e.foods[s]).map((slot) => {
      const food = byId.get(e.foods[slot]);
      return { slot, food, g: Number(e.grams[slot]) > 0 ? Number(e.grams[slot]) : fixedGrams(food, slot) };
    });
  }
  const locked = totalOf(meals.filter((m) => m.locked));
  const free = meals.filter((m) => !m.locked);
  const left = { p: Math.max(0, target.p - locked.p), c: Math.max(0, target.c - locked.c), f: Math.max(0, target.f - locked.f) };
  const share = (key, zero = () => false) =>
    allocate(
      left[key],
      free.map((m, k) => (zero(m, k) ? 0 : K.weights[m.role][key])),
      key === 'p' ? free.map((m) => K.proteinFloor[m.role]) : [],
      key === 'p' ? free.map((m) => K.proteinCap[m.role]) : key === 'c' ? free.map((m) => K.carbCap[m.role]) : [],
    );
  const bp = share('p');
  const bc = share('c');
  // A pre or post meal only holds fat when its share is big enough; otherwise its share goes to the other meals.
  const firstFat = share('f');
  const noFat = (m, k) => isWorkout(m.role) && !edits[m.index].foods?.fat && firstFat[k] < K.minWorkoutFat;
  const bf = free.some(noFat) ? share('f', noFat) : firstFat;

  // Proteins and carbs already chosen or locked anywhere in the day are kept out of the automatic picks.
  const usedP = new Set();
  const usedC = new Set();
  for (const e of edits) {
    for (const s of ['protein', 'protein2']) if (e.foods?.[s]) usedP.add(e.foods[s]);
    for (const s of ['carb', 'carb2']) if (e.foods?.[s]) usedC.add(e.foods[s]);
  }

  // Pick a meal shape for the meal, then a food for each of its slots from that shape's lists.
  const assemble = (m, budget, chosen, mealSeed) => {
    const shapes = TEMPLATES.filter((t) => t.role === templateRole(m.role, m.hour) && usable(t));
    // Prefer shapes that can reach the meal's carbs: a wrap tops out near 50 g, a plate of rice and potato near 125 g.
    // The share is rounded to 25 g so a small change in your targets keeps the same shape.
    const best = (t, slot) => Math.max(0, ...tplFoods(t, slot).map((f) => (f.max * f.per100.c) / 100));
    const carbCap = (t) => best(t, 'carb') + (budget.c >= K.secondCarbBudget ? best(t, 'carb2') : 0) + (m.role === 'breakfast' && budget.c >= K.minFruitBudget ? best(t, 'fruit') : 0);
    const need = Math.round(budget.c / 25) * 25;
    const bestP = (t, slot) => Math.max(0, ...tplFoods(t, slot).map((f) => (f.max * f.per100.p) / 100));
    const proteinCap = (t) => bestP(t, 'protein') + (budget.p >= K.secondProteinBudget ? bestP(t, 'protein2') : 0);
    const needP = Math.round(budget.p / 25) * 25;
    const reach = shapes.filter((t) => carbCap(t) >= 0.8 * need && proteinCap(t) >= 0.8 * needP);
    const tpl = shapes.length ? pick(reach.length ? reach : shapes, `${seed}|${dayType}|${version}|${m.index}|shape|${mealSeed}`, usedT) : null;
    const can = (slot) => !!tpl && tplFoods(tpl, slot).length > 0;
    const slots = slotsFor(m.role, budget, chosen, tpl, can);
    const has = (slot) => slots.includes(slot);
    const foods = {};
    for (const slot of slots) {
      if (chosen?.[slot]) {
        foods[slot] = byId.get(chosen[slot]);
        continue;
      }
      let list = tpl ? tplFoods(tpl, slot) : [];
      if (!list.length) list = candidates(autoPool, slot, m.role);
      list = list.filter((f) => !Object.values(foods).some((x) => x.id === f.id));
      if (!list.length) continue;
      list = capable(list, slot, budget, has);
      const used = DRIVES[slot] === 'p' ? usedP : DRIVES[slot] === 'c' ? usedC : new Set();
      const food = pick(list, `${seed}|${dayType}|${version}|${m.index}|${slot}|${mealSeed}`, used);
      if (food) {
        foods[slot] = food;
        if (DRIVES[slot] === 'p') usedP.add(food.id);
        if (DRIVES[slot] === 'c') usedC.add(food.id);
      }
    }
    if (tpl) usedT.add(tpl.id);
    return { tpl, slots, foods };
  };

  // Pass 1: every automatic meal gets its baseline shape and foods, so one meal's re-roll never moves another meal.
  const plans = free.map((m, k) => {
    const budget = { p: bp[k], c: bc[k], f: bf[k] };
    const e = edits[m.index];
    const chosen = e.state === 'chosen' ? e.foods : null;
    return { m, budget, e, chosen, ...assemble(m, budget, chosen, 0) };
  });
  // Pass 2: a re-rolled meal picks again (a new shape where there is one), avoiding every baseline pick.
  plans.forEach((pl, i) => {
    if (pl.chosen || !(pl.e.seed > 0)) return;
    plans[i] = { ...pl, ...assemble(pl.m, pl.budget, null, pl.e.seed) };
  });
  for (const { m, budget, chosen, slots, foods, tpl } of plans) {
    m.template = tpl?.id ?? null;
    m.budget = budget;
    m.items = slots.filter((s) => foods[s]).map((slot) => ({ slot, food: foods[slot], g: DRIVES[slot] ? foods[slot].min : fixedGrams(foods[slot], slot), chosen: !!chosen?.[slot] }));
    sizeMeal(m.items, budget);
  }

  correct(meals, target);

  const built = meals.map((m) => {
    const items = m.items.map((x) => outItem(x.slot, x.food, x.g));
    return { index: m.index, key: mealKey(dayType, version, m.index), hour: m.hour, role: m.role, title: roleLabel(m.role, m.hour), template: m.template ?? null, state: m.state, items, totals: totalsOfItems(items) };
  });
  // The day is checked on exact amounts; the rounded numbers are only for showing.
  const raw = totalOf(meals);
  const totals = { kcal: Math.round(raw.kcal), p: r1(raw.p), c: r1(raw.c), f: r1(raw.f) };
  const check = checkDay(raw, target);
  return { dayType, version, target, meals: built, totals, ok: check.ok, issues: check.issues };
}

// ── Swaps ─────────────────────────────────────────────────────────────────────

/**
 * Foods that can replace one item of a meal, closest first. Your own foods come before the staples.
 * @param {object} a
 * @param {object} a.settings
 * @param {object[]} [a.library]
 * @param {string} a.role     the meal's role
 * @param {string} a.slot     protein | carb | carb2 | fruit | veg | fat
 * @param {object} a.current  the item being replaced (from buildDay)
 * @param {string|null} [a.template]  the meal's shape; foods that belong in it rank ahead of those that don't
 */
export function alternatives({ settings, library = [], role, slot, current, template = null, limit = K.alternativesShown }) {
  const S = normalizeSettings(settings);
  const ok = allowedBy(S);
  const key = DRIVES[slot];
  const listed = TEMPLATES.find((t) => t.id === template)?.slots[slot] ?? null;
  const rows = allFoods(library, S.useMyFoods)
    .filter((f) => (f.role === roleOfSlot(slot) || listed?.includes(f.id)) && f.id !== current.id && ok(f))
    .map((f) => {
      const per = key ? f.per100[key] / 100 : 0;
      const g = key && per > 0.05 ? snap(f, current[key] / per) : key ? f.min : fixedGrams(f, slot);
      const m = macrosOf(f, g);
      const dist = Math.abs(m.kcal - current.kcal) + 2 * (Math.abs(m.p - current.p) + Math.abs(m.c - current.c) + Math.abs(m.f - current.f)) + (listed ? (f.lib || listed.includes(f.id) ? 0 : 400) : f.fits.includes(fitFor(role)) ? 0 : 60);
      return { id: f.id, name: f.name, grams: g, label: amountLabel(f, g), kcal: Math.round(m.kcal), p: r1(m.p), c: r1(m.c), f: r1(m.f), lib: !!f.lib, dist };
    });
  rows.sort((a, b) => (a.lib ? 0 : 1) - (b.lib ? 0 : 1) || a.dist - b.dist);
  return rows.slice(0, limit).map(({ dist, ...row }) => row);
}
