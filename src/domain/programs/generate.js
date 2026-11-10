// Program generator v2. Turns a program template plus a user's level, goal,
// equipment, session length and lagging muscles into a full plan:
// phases → weeks → 7 days (training or rest) → series → exercises → prescribed sets.
//
// Deterministic: the same inputs always produce the same plan, so a plan can be
// regenerated on any device instead of stored. Within a phase every week uses the
// same exercises (so loads can progress); A/B days and later phases rotate variations.

import { EQUIPMENT_LABELS, EQUIPMENT_PRESETS, EXERCISES, EXERCISE_LIST, MUSCLE_LABELS, isAvailable } from "./exercises.js";
import { getProgramTemplate } from "./catalog.js";

/** Weekly direct working sets per muscle for an intermediate lifter. */
export const LANDMARKS = {
  chest: { mev: 8, mav: 14, mrv: 20 },
  back: { mev: 10, mav: 16, mrv: 22 },
  delts: { mev: 8, mav: 16, mrv: 22 },
  rear_delt: { mev: 6, mav: 10, mrv: 16 },
  traps: { mev: 2, mav: 4, mrv: 8 }, // rows and deadlifts already train them
  biceps: { mev: 6, mav: 12, mrv: 18 },
  triceps: { mev: 6, mav: 10, mrv: 16 },
  quads: { mev: 8, mav: 14, mrv: 20 },
  hams: { mev: 6, mav: 10, mrv: 16 },
  glutes: { mev: 4, mav: 8, mrv: 14 },
  calves: { mev: 6, mav: 10, mrv: 16 },
  abs: { mev: 4, mav: 8, mrv: 14 },
};

export const LEVEL_SCALE = { beginner: 0.7, intermediate: 1, advanced: 1.15, competitor: 1.25 };
/** Cutting or maintaining needs less volume to keep muscle than a surplus can use to build it. */
export const GOAL_SCALE = { bulk: 1, perform: 0.9, recomp: 0.95, maintain: 0.85, lifestyle: 0.8, cut: 0.8, contest: 0.85 };

/** Hard sets one muscle can use in one session; beyond this, extra sets are mostly fatigue. */
export const PER_SESSION_CAP = { chest: 10, back: 10, quads: 10, hams: 8, glutes: 8, delts: 8, rear_delt: 6, traps: 4, biceps: 6, triceps: 6, calves: 6, abs: 6 };
/** Working sets one session can hold before quality drops, by level. */
export const SESSION_SET_CAP = { beginner: 20, intermediate: 26, advanced: 30, competitor: 30 };
/** Rest-pause only where it pays off; never on abs, calves or traps. */
const RPS_MUSCLES = new Set(["chest", "back", "delts", "rear_delt", "biceps", "triceps", "quads", "hams", "glutes"]);
const BIG = new Set(["chest", "back", "quads", "hams", "glutes"]);
const SMALL_HIGH_REP = new Set(["calves", "abs"]);
const ANTAGONIST = { biceps: "triceps", triceps: "biceps", chest: "back", back: "chest", quads: "hams", hams: "quads", delts: "rear_delt", rear_delt: "delts", calves: "abs", abs: "calves" };
const MAIN_WAVE = [5, 4, 3]; // top-set reps across successive build weeks
/** Warm-up ramps by number of sets: lighter and higher-rep first, fewer reps as the load nears working weight. */
const WARMUPS = {
  2: [{ reps: 8, loadPct: 0.5 }, { reps: 4, loadPct: 0.75 }],
  3: [{ reps: 10, loadPct: 0.4 }, { reps: 6, loadPct: 0.6 }, { reps: 3, loadPct: 0.8 }],
  4: [{ reps: 10, loadPct: 0.4 }, { reps: 6, loadPct: 0.6 }, { reps: 4, loadPct: 0.75 }, { reps: 2, loadPct: 0.85 }],
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function resolveEquipment(equipment) {
  if (Array.isArray(equipment)) return equipment;
  return EQUIPMENT_PRESETS[equipment] || EQUIPMENT_PRESETS.full_gym;
}

/** Split n into k near-equal integer parts, larger parts first. */
function splitEvenly(n, k) {
  const base = Math.floor(n / k);
  return Array.from({ length: k }, (_, i) => base + (i < n % k ? 1 : 0));
}

/** "6–10", "8", "AMRAP" or "30s" for a prescribed set. */
export function formatReps(reps) {
  if (reps === "AMRAP") return "AMRAP";
  if (reps && typeof reps === "object" && "seconds" in reps) return `${reps.seconds}s`;
  if (reps && typeof reps === "object") return reps.min === reps.max ? `${reps.min}` : `${reps.min}–${reps.max}`;
  return String(reps ?? "");
}

/** Short line for an exercise row: "2 warm-up · 4 × 6–10". */
export function summarizeSets(sets) {
  const wrm = sets.filter((s) => s.type === "WRM").length;
  const wrk = sets.filter((s) => s.type === "WRK");
  const rps = sets.filter((s) => s.type === "RPS").length;
  const parts = [];
  if (wrm) parts.push(`${wrm} warm-up`);
  if (wrk.length && wrk[0].note === "Top set") {
    parts.push(`Top set ${formatReps(wrk[0].reps)}`);
    if (wrk.length > 1) parts.push(`${wrk.length - 1} back-off × ${formatReps(wrk[1].reps)}`);
  } else if (wrk.length) {
    const labels = [...new Set(wrk.map((s) => formatReps(s.reps)))];
    parts.push(labels.length === 1 ? `${wrk.length} × ${labels[0]}` : `${wrk.length} sets · ${labels.join(" / ")}`);
  }
  if (rps) parts.push(`+${rps} rest-pause`);
  return parts.join(" · ");
}

// ── Volume ───────────────────────────────────────────────────────────────────

/**
 * Weekly working sets per muscle for one build week. Ramps from about MEV in the
 * first week of a phase to about MAV in the last, scaled for level and goal.
 */
export function weeklyTargets({ muscles, level, goal, lagging, buildWeek, buildWeeks, taper = 1 }) {
  const lvl = LEVEL_SCALE[level] ?? 1;
  const g = GOAL_SCALE[goal] ?? 1;
  const t = buildWeeks > 1 ? buildWeek / (buildWeeks - 1) : 1;
  const out = {};
  for (const m of muscles) {
    const lm = LANDMARKS[m];
    if (!lm) continue;
    const cap = lm.mrv * lvl;
    let start = lm.mev * lvl * g * taper;
    let peak = Math.min(lm.mav * lvl * g * taper, cap);
    if (lagging.includes(m)) {
      start = Math.min(start + 2, cap);
      peak = Math.min(peak + 2, cap);
    }
    out[m] = Math.max(2, Math.round(start + (peak - start) * t));
  }
  return out;
}

const REGION = { chest: "upper", back: "upper", delts: "upper", rear_delt: "upper", traps: "upper", biceps: "upper", triceps: "upper", quads: "lower", hams: "lower", glutes: "lower", calves: "lower", abs: "any" };

/**
 * When a big or lagging muscle's weekly target won't fit in the days that list it
 * (because of the per-session cap), add it to other days in the same region until it
 * fits. Other small muscles simply stop at the cap; compound lifts train them indirectly.
 */
export function spillOver(days, targets, lagging = []) {
  const out = days.map((d) => ({ ...d, muscles: [...d.muscles] }));
  for (const [m, total] of Object.entries(targets)) {
    if (!BIG.has(m) && m !== "delts" && !lagging.includes(m)) continue;
    const cap = PER_SESSION_CAP[m] ?? 8;
    let count = out.filter((d) => d.muscles.includes(m)).length;
    for (const d of out) {
      if (count * cap >= total) break;
      if (d.muscles.includes(m)) continue;
      const fits = REGION[m] === "any" || d.muscles.some((x) => REGION[x] === REGION[m]);
      if (!fits) continue;
      d.muscles.push(m);
      count += 1;
    }
  }
  return out;
}

/** Spread each muscle's weekly sets over the days that train it, capped per session. */
function distribute(targets, days) {
  const perDay = days.map(() => ({}));
  for (const [m, total] of Object.entries(targets)) {
    const idx = days.map((d, i) => (d.muscles.includes(m) ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) continue;
    splitEvenly(total, idx.length).forEach((n, j) => {
      perDay[idx[j]][m] = Math.min(n, PER_SESSION_CAP[m] ?? 8);
    });
  }
  return perDay;
}

// ── Exercise selection ───────────────────────────────────────────────────────

function candidates(muscle, kind, ctx, used) {
  return EXERCISE_LIST.filter((e) => e.primary === muscle && e.kind === kind && !used.has(e.id) && !ctx.reserved.has(e.id) && isAvailable(e, ctx.equipment)).sort((a, b) => {
    const score = (e) => e.stim + (e.stretch && ctx.style !== "performance" ? 1 : 0);
    return score(b) - score(a) || a.id.localeCompare(b.id);
  });
}

/** Which kinds of exercise a muscle gets on a day, given how many exercises it needs. */
function kindsFor(muscle, count, ctx) {
  if (BIG.has(muscle)) return ["compound", ...Array(count - 1).fill("isolation")];
  if (muscle === "delts") return count >= 2 ? ["compound", ...Array(count - 1).fill("isolation")] : ["isolation"];
  return Array(count).fill("isolation");
}

function pick(muscle, kind, ctx, used, rotation) {
  let list = candidates(muscle, kind, ctx, used);
  if (!list.length) list = candidates(muscle, kind === "compound" ? "isolation" : "compound", ctx, used);
  if (!list.length) return null;
  return list[rotation % list.length];
}

/**
 * The exercises for one day with working-set counts, before sets are prescribed.
 * @returns {{ ex: object, role: "main"|"compound"|"isolation", workSets: number }[]}
 */
function planDay(dayT, daySets, ctx, occurrence) {
  const used = new Set();
  const items = [];
  const sets = { ...daySets };

  if (dayT.main && EXERCISES[dayT.main] && isAvailable(EXERCISES[dayT.main], ctx.equipment)) {
    const main = EXERCISES[dayT.main];
    const workSets = ctx.deload ? 3 : 4;
    items.push({ ex: main, role: "main", workSets });
    used.add(main.id);
    // The main lift's sets count toward its muscle; leftovers under 2 aren't worth another exercise.
    const left = (sets[main.primary] ?? 0) - workSets;
    sets[main.primary] = left >= 2 ? left : 0;
  }

  const order = [...dayT.muscles].sort((a, b) => Number(ctx.lagging.includes(b)) - Number(ctx.lagging.includes(a)));
  for (const m of order) {
    const n = sets[m] ?? 0;
    if (n <= 0) continue;
    const total = Math.max(2, n);
    const count = BIG.has(m) || m === "delts" ? (total <= 4 ? 1 : total <= 8 ? 2 : 3) : total <= 5 ? 1 : 2;
    const kinds = kindsFor(m, count, ctx);
    splitEvenly(total, count).forEach((workSets, slot) => {
      const ex = pick(m, kinds[slot], ctx, used, (occurrence[m] ?? 0) + ctx.phaseIndex + slot);
      if (!ex) return;
      used.add(ex.id);
      items.push({ ex, role: ex.kind === "compound" ? "compound" : "isolation", workSets: Math.max(2, workSets) });
    });
    occurrence[m] = (occurrence[m] ?? 0) + 1;
  }

  const rank = { main: 0, compound: 1, isolation: 2 };
  return items.map((it, i) => ({ ...it, i })).sort((a, b) => rank[a.role] - rank[b.role] || a.i - b.i).map(({ i, ...it }) => it);
}

// ── Series ───────────────────────────────────────────────────────────────────

/** Compounds run as straight sets; isolations pair into supersets (and a triset for advanced lifters). */
function groupSeries(items, ctx, forceSupersets) {
  const series = items.filter((it) => it.role !== "isolation").map((it) => [it]);
  const isos = items.filter((it) => it.role === "isolation");
  const allow = forceSupersets || (ctx.level !== "beginner" && ctx.style !== "performance");
  if (!allow) return [...series, ...isos.map((it) => [it])];

  const rest = [...isos];
  const tail = [];
  if ((ctx.level === "advanced" || ctx.level === "competitor") && rest.length >= 3) {
    const last3 = rest.slice(-3);
    if (new Set(last3.map((it) => it.ex.primary)).size === 3) {
      rest.splice(-3, 3);
      tail.push(last3);
    }
  }
  while (rest.length) {
    const a = rest.shift();
    let j = rest.findIndex((b) => ANTAGONIST[a.ex.primary] === b.ex.primary);
    if (j < 0) j = rest.findIndex((b) => b.ex.primary !== a.ex.primary);
    series.push(j >= 0 ? [a, ...rest.splice(j, 1)] : [a]);
  }
  return [...series, ...tail];
}

// ── Set prescription ─────────────────────────────────────────────────────────

function repRange(role, ex, style) {
  const small = SMALL_HIGH_REP.has(ex.primary);
  if (style === "performance") return role === "compound" ? [5, 8] : small ? [10, 15] : [8, 12];
  if (style === "showprep") return role === "compound" ? [8, 12] : small ? [15, 20] : [12, 15];
  if (role === "compound") return [6, 10];
  if (small) return [12, 20];
  return ex.stretch ? [8, 12] : [10, 15];
}

function restFor(role, style) {
  if (style === "performance") return role === "compound" ? 150 : 90;
  if (style === "showprep") return role === "compound" ? 90 : 60;
  return role === "compound" ? 120 : 75;
}

function tempoFor(role, ex, style) {
  if (role === "main") return "2/1/X/0";
  if (style === "performance" && role === "compound") return "2/0/1/0";
  if (role === "compound") return "3/1/1/0";
  return ex.stretch ? "3/2/1/0" : "2/0/1/1";
}

function prescribe(it, ctx, { warmup, inSuperset, lastInSeries, rps }) {
  const sets = [];
  if (warmup) {
    const n = it.role === "main" ? 4 : ctx.level === "advanced" || ctx.level === "competitor" ? 3 : 2;
    WARMUPS[n].forEach((w) => sets.push({ type: "WRM", reps: { min: w.reps, max: w.reps }, loadPct: w.loadPct, restSec: 60 }));
  }
  const transition = inSuperset && !lastInSeries;

  if (it.role === "main") {
    const r = ctx.deload ? 5 : MAIN_WAVE[ctx.buildWeek % MAIN_WAVE.length];
    sets.push({ type: "WRK", reps: { min: r, max: r }, rir: ctx.deload ? 4 : Math.max(1, ctx.rir.compound), loadPct: ctx.deload ? 0.7 : undefined, note: ctx.deload ? "Light" : "Top set", restSec: 180 });
    for (let i = 1; i < it.workSets; i++) {
      sets.push({ type: "WRK", reps: { min: r + 2, max: r + 2 }, rir: ctx.deload ? 4 : Math.max(2, ctx.rir.compound + 1), loadPct: ctx.deload ? 0.65 : 0.85, note: "Back-off", restSec: 150 });
    }
  } else {
    const [min, max] = repRange(it.role, it.ex, ctx.style);
    const rir = it.role === "isolation" ? ctx.rir.isolation : ctx.rir.compound;
    for (let i = 0; i < it.workSets; i++) sets.push({ type: "WRK", reps: { min, max }, rir, restSec: transition ? 10 : restFor(it.role, ctx.style) });
  }
  if (rps) for (let i = 0; i < 2; i++) sets.push({ type: "RPS", reps: "AMRAP", rir: 0, restSec: 15 });
  return sets;
}

const WORK_SECONDS = { WRM: 35, WRK: 45, RPS: 20 };

/** Minutes for a day: time under the bar plus rest, plus setup, rounded to 5. */
export function estimateMinutes(series) {
  let sec = 6 * 60;
  for (const s of series) for (const e of s.exercises) for (const set of e.sets) sec += WORK_SECONDS[set.type] + set.restSec;
  return Math.max(10, Math.round(sec / 60 / 5) * 5);
}

function materialize(dayT, items, ctx, forceSupersets) {
  const groups = groupSeries(items, ctx, forceSupersets);
  const firstLoaded = items.find((it) => it.role !== "isolation");
  const lastIso = [...items].reverse().find((it) => it.role === "isolation" && RPS_MUSCLES.has(it.ex.primary));
  const series = groups.map((group, gi) => {
    const label = String.fromCharCode(65 + gi);
    const kind = group.length === 1 ? "straight" : group.length === 2 ? "superset" : "triset";
    return {
      label,
      kind,
      exercises: group.map((it, k) => ({
        slot: group.length === 1 ? label : `${label}${k + 1}`,
        exerciseId: it.ex.id,
        name: it.ex.name,
        primary: it.ex.primary,
        role: it.role,
        tempo: tempoFor(it.role, it.ex, ctx.style),
        sets: prescribe(it, ctx, { warmup: it === firstLoaded, inSuperset: group.length > 1, lastInSeries: k === group.length - 1, rps: ctx.rps && it === lastIso }),
      })),
    };
  });
  // Tags follow exercise order, so the day's lead muscle comes first.
  const muscles = [...new Set(items.map((it) => it.ex.primary))].map((m) => MUSCLE_LABELS[m]);
  const equipment = [...new Set(items.flatMap((it) => it.ex.equipment))].filter((e) => e !== "bodyweight").map((e) => EQUIPMENT_LABELS[e]);
  const allSets = series.flatMap((s) => s.exercises.flatMap((e) => e.sets));
  return {
    key: dayT.key,
    title: dayT.title,
    rest: false,
    muscles,
    equipment,
    series,
    stats: { exercises: items.length, sets: allSets.filter((s) => s.type !== "WRM").length, minutes: estimateMinutes(series) },
  };
}

/** Build a day, then trim it until it fits the session budget. */
function buildDay(dayT, daySets, ctx, occurrence) {
  const items = planDay(dayT, daySets, ctx, occurrence);
  let force = false;
  for (let guard = 0; guard < 60; guard++) {
    const day = materialize(dayT, items, ctx, force);
    const working = items.reduce((n, it) => n + it.workSets, 0);
    const overTime = ctx.sessionMinutes && day.stats.minutes > ctx.sessionMinutes;
    const overSets = working > (SESSION_SET_CAP[ctx.level] ?? 26);
    if (!overTime && !overSets) return day;
    if (overTime && !force) {
      force = true; // supersets first: same work, less time
      continue;
    }
    const trimmable = (role) => items.filter((it) => it.role === role && it.workSets > 2).sort((a, b) => b.workSets - a.workSets)[0];
    const victim = trimmable("isolation") || trimmable("compound");
    if (victim) victim.workSets -= 1;
    else if (items.length > 3) {
      let last = -1;
      items.forEach((it, i) => {
        if (it.role === "isolation") last = i;
      });
      if (last < 0) items.forEach((it, i) => {
        if (it.role === "compound") last = i; // never the main lift
      });
      if (last < 0) return day;
      items.splice(last, 1);
    } else return day;
  }
  return materialize(dayT, items, ctx, force);
}

// ── Program ──────────────────────────────────────────────────────────────────

function rirFor(buildWeek, buildWeeks, level) {
  const t = buildWeeks > 1 ? buildWeek / (buildWeeks - 1) : 1;
  const compound = Math.round(3 - 2 * t);
  const floor = level === "beginner" ? { c: 2, i: 1 } : { c: 1, i: 0 };
  return { compound: Math.max(floor.c, compound), isolation: Math.max(floor.i, compound - 1) };
}

/**
 * @param {{ programId: string, level?: string, goal?: string, equipment?: string|string[],
 *           sessionMinutes?: number|null, lagging?: string[] }} options
 */
export function generatePlan(options) {
  const t = getProgramTemplate(options.programId);
  if (!t) throw new Error(`Unknown program: ${options.programId}`);
  const settings = {
    level: options.level || t.level,
    goal: options.goal || "maintain",
    equipment: options.equipment || t.equipment,
    sessionMinutes: options.sessionMinutes === undefined ? t.sessionMinutes : options.sessionMinutes,
    lagging: (options.lagging || []).filter((m) => LANDMARKS[m]),
  };
  const equipment = resolveEquipment(settings.equipment);
  const muscles = [...new Set(t.days.flatMap((d) => d.muscles))];

  let weekNumber = 0;
  const phases = t.phases.map((phaseT, phaseIndex) => {
    const buildWeeks = phaseT.weeks - 1; // the last week of every phase is a deload (or peak week)
    const taper = t.style === "showprep" ? 1 - 0.08 * phaseIndex : 1;
    const weeks = Array.from({ length: phaseT.weeks }, (_, w) => {
      const deload = w === phaseT.weeks - 1;
      const buildWeek = deload ? 0 : w;
      const base = weeklyTargets({ muscles, level: settings.level, goal: settings.goal, lagging: settings.lagging, buildWeek, buildWeeks, taper });
      const targets = deload ? Object.fromEntries(Object.entries(base).map(([m, n]) => [m, Math.max(2, Math.round(n * 0.5))])) : base;
      const rir = deload ? { compound: 4, isolation: 3 } : rirFor(w, buildWeeks, settings.level);
      const ctx = {
        style: t.style,
        level: settings.level,
        equipment,
        lagging: settings.lagging,
        sessionMinutes: settings.sessionMinutes,
        phaseIndex,
        buildWeek,
        deload,
        rir,
        reserved: new Set(t.days.map((d) => d.main).filter(Boolean)),
        rps: !deload && t.style !== "performance" && (settings.level === "advanced" || settings.level === "competitor") && rir.isolation === 0,
      };
      const dayTemplates = spillOver(t.days, targets, settings.lagging);
      const perDay = distribute(targets, dayTemplates);
      const occurrence = {};
      let trainIdx = 0;
      const days = t.layout.map((train, i) => {
        if (!train) return { key: `rest_${i + 1}`, title: "Rest day", rest: true, dayNumber: i + 1 };
        const dayT = dayTemplates[trainIdx];
        const day = buildDay(dayT, perDay[trainIdx], ctx, occurrence);
        trainIdx += 1;
        return { ...day, dayNumber: i + 1 };
      });
      weekNumber += 1;
      return {
        number: weekNumber,
        phaseIndex,
        weekInPhase: w + 1,
        type: deload ? phaseT.finalWeek || "deload" : "build",
        rir,
        targets,
        days,
      };
    });
    return { index: phaseIndex, name: phaseT.name, weeks };
  });

  return {
    id: t.id,
    name: t.name,
    style: t.style,
    level: t.level,
    tagline: t.tagline,
    description: t.description,
    whoFor: t.whoFor,
    daysPerWeek: t.days.length,
    totalWeeks: weekNumber,
    settings,
    phases,
  };
}

/** Flat list of weeks across phases. */
export function allWeeks(plan) {
  return plan.phases.flatMap((p) => p.weeks);
}
