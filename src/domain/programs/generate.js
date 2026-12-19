// Program generator v3 (APEX_TRAINING_SPEC §4–§9). Turns a split template plus the
// user's training profile into phases (mesocycles) → weeks → 7 days → series →
// exercises → prescribed sets.
//
// Deterministic: the same inputs always produce the same plan, so it is regenerated
// on any device instead of stored. Within a mesocycle every week uses the same
// exercises so loads can progress; A/B days and later mesocycles rotate variations.
// Every number lives in trainingConfig.js.

import { EQUIPMENT_LABELS, EQUIPMENT_PRESETS, EXERCISES, EXERCISE_LIST, MUSCLES, MUSCLE_LABELS, isAvailable } from "./exercises.js";
import { MUSCLE_PATTERNS, getProgramTemplate } from "./catalog.js";
import { DEFAULT_EMPHASIS, EXPERIENCE_FOR_LEVEL, PHASE_FOR_GOAL, TRAINING_CONFIG as C } from "./trainingConfig.js";
import { feederSets, generalWarmup, markWarm, warmupSets } from "./warmup.js";
import { feedbackScore, jointPainFlags } from "./progression.js";
import { adaptWeeks } from "./adapt.js";

const MACHINE_LIKE = new Set(["machine", "cable", "smith", "plateLoaded"]);
const SMALL = new Set(["calves", "abs", "forearms", "neck"]);
const ARMS_DELTS = new Set(["biceps", "triceps", "sideDelts", "forearms"]);
const TECHNIQUE_PATTERNS = new Set(["horizontalPull", "lunge", "hinge", "squat"]);
const ANTAGONIST = { biceps: "triceps", triceps: "biceps", chest: "upperBack", upperBack: "chest", quads: "hamstrings", hamstrings: "quads", sideDelts: "rearDelts", rearDelts: "sideDelts", calves: "abs", abs: "calves", forearms: "forearms" };
/** Old muscle ids (profiles saved before v3) → spec muscles. */
const LEGACY_MUSCLE = { back: "lats", delts: "sideDelts", rear_delt: "rearDelts", hams: "hamstrings" };
const EXP_RANK = { beginner: 0, intermediate: 1, advanced: 2 };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lead = (ex) => ex.primary[0];
const isFree = (ex) => !MACHINE_LIKE.has(ex.equipment);

/** Split n into k near-equal integer parts, larger parts first. */
function splitEvenly(n, k) {
  const base = Math.floor(n / k);
  return Array.from({ length: k }, (_, i) => base + (i < n % k ? 1 : 0));
}

function resolveEquipment(equipment) {
  if (Array.isArray(equipment)) return equipment;
  return EQUIPMENT_PRESETS[equipment] || EQUIPMENT_PRESETS.full_gym;
}

const normalizeMuscles = (list) => [...new Set((list || []).map((m) => LEGACY_MUSCLE[m] || m).filter((m) => MUSCLES.includes(m)))];

// ── Display helpers ──────────────────────────────────────────────────────────

/** "6–10", "8", "AMRAP" or "30s" for a prescribed set. */
export function formatReps(reps) {
  if (reps === "AMRAP") return "AMRAP";
  if (reps && typeof reps === "object" && "seconds" in reps) return `${reps.seconds}s`;
  if (reps && typeof reps === "object") return reps.min === reps.max ? `${reps.min}` : `${reps.min}–${reps.max}`;
  return String(reps ?? "");
}

/** Short line for an exercise row: "2 warm-up · 3 × 8–12 · + myo-reps". */
export function summarizeSets(sets) {
  const wrm = sets.filter((s) => s.type === "WRM").length;
  const wrk = sets.filter((s) => s.type === "WRK");
  const parts = [];
  if (wrm) parts.push(`${wrm} warm-up`);
  const top = wrk.find((s) => s.kind === "topSet");
  if (top) {
    parts.push(`Top set ${formatReps(top.reps)}`);
    const backs = wrk.filter((s) => s.kind === "backOff");
    if (backs.length) parts.push(`${backs.length} back-off × ${formatReps(backs[0].reps)}`);
  } else if (wrk.length) {
    const labels = [...new Set(wrk.map((s) => formatReps(s.reps)))];
    parts.push(labels.length === 1 ? `${wrk.length} × ${labels[0]}` : `${wrk.length} sets · ${labels.join(" / ")}`);
  }
  if (sets.some((s) => s.kind === "myoRep")) parts.push("+ myo-reps");
  if (sets.some((s) => s.kind === "dropSet")) parts.push("+ drop set");
  if (sets.some((s) => s.kind === "lengthenedPartial")) parts.push("+ stretch partials");
  return parts.join(" · ");
}

// ── Volume (§5) ──────────────────────────────────────────────────────────────

/**
 * Weekly direct sets for one muscle in accumulation week `w` of `weeks`.
 * Standard muscles climb across their phase range by experience; priority muscles
 * use the mesocycle blocks; specialization holds everything else at maintenance.
 */
export function weeklyTarget(m, { phase, experience, priority, emphasis, specialization, mesoIndex, light }, w, weeks) {
  const V = C.volume;
  const t = weeks > 1 ? w / (weeks - 1) : 1;
  if (specialization && !priority.includes(m)) return V.maintenance;
  const [lo, hi] = V.muscleRange[m]?.[phase] ?? V.phaseRange[phase];
  let start;
  let end;
  if (priority.includes(m)) {
    if (phase === "bulk") {
      [start, end] = V.priorityBlocks[Math.min(mesoIndex, V.priorityBlocks.length - 1)];
      if (m === "sideDelts") end = Math.min(V.sideDeltPriorityMax[experience], end);
    } else {
      [start, end] = [Math.round(hi * 0.8), hi];
    }
  } else {
    const [a, b] = V.experienceSpan[experience];
    start = lo + (hi - lo) * a;
    end = lo + (hi - lo) * b;
    if (light) [start, end] = [Math.max(V.maintenance, lo), Math.max(V.maintenance, lo)];
    if (emphasis.includes(m)) {
      start += V.emphasisBonus;
      end += V.emphasisBonus;
    }
  }
  return Math.max(1, Math.round(start + (end - start) * t));
}

/** Effective weekly sets per muscle: 1 per primary, 0.5 per secondary, warm-ups excluded (§5.1). */
export function weeklyVolume(week) {
  const out = {};
  for (const day of week.days) {
    if (day.rest) continue;
    for (const s of day.series) for (const e of s.exercises) {
      const ex = EXERCISES[e.exerciseId];
      const n = e.sets.filter((x) => x.countsTowardVolume).length;
      if (!ex || !n) continue;
      for (const m of ex.primary) out[m] = (out[m] ?? 0) + n;
      for (const m of ex.secondary) out[m] = (out[m] ?? 0) + n * C.volume.secondaryWeight;
    }
  }
  return out;
}

/** Days a week each muscle gets at least one effective set (primary or secondary). */
export function weeklyFrequency(week) {
  const out = {};
  for (const day of week.days) {
    if (day.rest) continue;
    const hit = new Set();
    for (const s of day.series) for (const e of s.exercises) {
      const ex = EXERCISES[e.exerciseId];
      if (!ex || !e.sets.some((x) => x.countsTowardVolume)) continue;
      for (const m of [...ex.primary, ...ex.secondary]) hit.add(m);
    }
    for (const m of hit) out[m] = (out[m] ?? 0) + 1;
  }
  return out;
}

// ── Exercise selection (§6.5) ────────────────────────────────────────────────

function score(ex, ctx, { patternIndex, extraSlot }) {
  const S = C.selection;
  let s = ex.tier ? (S.tierBase - ex.tier) / S.tierDivisor : 0;
  if (ex.stretchBiased && ctx.style !== "performance") s += S.stretchBonus;
  const fb = ctx.feedback[ex.id];
  s += feedbackScore(fb);
  let fw = ctx.phase === "cut" ? S.fatigueWeight.cut : S.fatigueWeight.base;
  if (ctx.daysPerWeek >= C.highFrequencyDays) fw += S.fatigueWeight.highFrequency;
  s -= fw * ex.fatigueCost;
  s -= S.jointPainPenalty * jointPainFlags(fb);
  if (extraSlot && MACHINE_LIKE.has(ex.equipment)) s += S.machineVolumeBonus;
  s -= 0.5 * patternIndex; // the template lists preferred patterns first (e.g. incline for upper chest)
  return s + ex.stim / 100;
}

function pickExercise(m, patterns, ctx, used, usedPatterns, rotation, extraSlot) {
  const allowed = patterns.filter((p) => !usedPatterns[m]?.has(p));
  const list = EXERCISE_LIST.filter(
    (e) =>
      e.kind !== "mobility" &&
      lead(e) === m &&
      allowed.includes(e.pattern) &&
      !used.has(e.id) &&
      !ctx.reserved.has(e.id) &&
      isAvailable(e, ctx.equipment) &&
      // §6.2: no two exercises for the same muscle share a pattern
      e.primary.every((pm) => !usedPatterns[pm]?.has(e.pattern)),
  )
    .map((e) => ({ e, s: score(e, ctx, { patternIndex: allowed.indexOf(e.pattern), extraSlot }) }))
    .sort((a, b) => b.s - a.s || a.e.id.localeCompare(b.e.id));
  if (!list.length) return null;
  const pool = list.slice(0, C.selection.rotationPool);
  return pool[rotation % pool.length].e;
}

function claim(ex, used, usedPatterns) {
  used.add(ex.id);
  for (const m of ex.primary) (usedPatterns[m] ??= new Set()).add(ex.pattern);
}

// ── Day planning (§6) ────────────────────────────────────────────────────────

/** Replace `$priority` slots with one slot per priority muscle and pattern. */
function expandDay(dayT, priority) {
  const slots = dayT.slots.flatMap((s) => (s.m === "$priority" ? priority.flatMap((m) => MUSCLE_PATTERNS[m].map((p) => ({ m, p: [p], priority: true }))) : [s]));
  return { ...dayT, slots };
}

/**
 * The exercises for one session with working-set counts, before sets are prescribed.
 * @returns {{ ex, role: "main"|"compound"|"isolation", workSets: number, required: boolean, m: string }[]}
 */
function planDay(dayT, budget, ctx, occurrence) {
  const used = new Set();
  const usedPatterns = {};
  const items = [];
  const left = { ...budget };
  const L = C.session;
  const maxEx = L.maxSetsPerExercise[ctx.phase];
  const minEx = L.minSetsPerExercise[ctx.phase];

  // Pinned main lifts: a top set and back-offs, taken from that muscle's budget first.
  for (const slot of dayT.slots.filter((s) => s.top)) {
    const ex = EXERCISES[slot.ex];
    if (!ex || !isAvailable(ex, ctx.equipment)) continue;
    const workSets = ctx.deload ? 2 : clamp(left[slot.m] ?? 2, 2, ctx.phase === "cut" ? 2 : 4);
    items.push({ ex, role: "main", workSets, required: true, m: slot.m });
    claim(ex, used, usedPatterns);
    left[slot.m] = Math.max(0, (left[slot.m] ?? 0) - workSets);
  }

  const muscleOrder = [...new Set(dayT.slots.filter((s) => !s.top).map((s) => s.m))];
  for (const m of muscleOrder) {
    const slots = dayT.slots.filter((s) => s.m === m && !s.top);
    const required = slots.filter((s) => s.req).length;
    let sets = left[m] ?? 0;
    if (sets <= 0 && !required) continue;
    sets = Math.max(sets, required * minEx);
    const highFreq = (ctx.frequency[m] ?? 0) >= 3;
    let count = Math.max(highFreq ? L.exercisesByFrequency.high : L.exercisesByFrequency.low, Math.ceil(sets / maxEx));
    count = Math.min(count, Math.max(1, Math.floor(sets / minEx)), L.maxExercisesPerMuscle);
    count = Math.max(count, required);
    // Slot patterns first, then any other pattern for this muscle (§6.2 keeps them distinct).
    const extra = MUSCLE_PATTERNS[m].filter((p) => !slots.some((s) => s.p?.includes(p)));
    const plan = [...slots.map((s) => ({ p: s.p, req: !!s.req })), ...extra.map((p) => ({ p: [p], req: false }))];
    const chosen = [];
    for (let k = 0; k < plan.length && chosen.length < count; k++) {
      const occ = occurrence[m] ?? 0;
      const ex = pickExercise(m, plan[k].p, ctx, used, usedPatterns, occ + ctx.mesoIndex + k, chosen.length > 0);
      if (!ex) continue;
      claim(ex, used, usedPatterns);
      chosen.push({ ex, req: plan[k].req });
    }
    occurrence[m] = (occurrence[m] ?? 0) + 1;
    if (!chosen.length) continue;
    const cap = ctx.priority.includes(m) ? L.maxSetsPerMusclePriority : L.maxSetsPerMuscle;
    const total = Math.min(sets, cap, chosen.length * maxEx);
    splitEvenly(total, chosen.length).forEach((n, i) => {
      const { ex, req } = chosen[i];
      items.push({ ex, role: ex.isCompound ? "compound" : "isolation", workSets: clamp(n, minEx, maxEx), required: req, m, priority: ctx.priority.includes(m) });
    });
  }
  return orderItems(items, dayT, ctx);
}

/** Session order (§6.4): priority first, heaviest compound, other compounds, machines, isolations, small muscles. */
function orderItems(items, dayT, ctx) {
  const rank = (it) => {
    if (it.role === "main") return 0;
    if (SMALL.has(it.m)) return it.m === "calves" && C.session.calvesMidSession ? 2.5 : 5;
    if (it.role === "compound") return isFree(it.ex) ? 1 + (5 - it.ex.fatigueCost) * 0.1 : 2;
    return MACHINE_LIKE.has(it.ex.equipment) ? 3 : 4;
  };
  const first = (it) => (ctx.style !== "performance" && ctx.priority.includes(it.m) ? 0 : 1);
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => first(a.it) - first(b.it) || rank(a.it) - rank(b.it) || a.i - b.i)
    .map(({ it }) => it);
}

// ── Series ───────────────────────────────────────────────────────────────────

/** Compounds run as straight sets; antagonist isolations pair into supersets (any isolations when short of time). */
function groupSeries(items, ctx, force) {
  const allow = force || (ctx.experience !== "beginner" && ctx.style !== "performance");
  const out = [];
  const pool = [...items];
  while (pool.length) {
    const a = pool.shift();
    if (!allow || a.role !== "isolation") {
      out.push([a]);
      continue;
    }
    let j = pool.findIndex((b) => b.role === "isolation" && ANTAGONIST[a.m] === b.m);
    if (j < 0 && force) j = pool.findIndex((b) => b.role === "isolation" && b.m !== a.m);
    out.push(j >= 0 ? [a, ...pool.splice(j, 1)] : [a]);
  }
  return out;
}

// ── Set prescription (§6.6, §7, §11) ─────────────────────────────────────────

function repRangeFor(it, dayT, ctx) {
  if (dayT.repRange && it.priority) return dayT.repRange;
  const style = C.styleReps[ctx.style];
  if (style) return it.role === "isolation" ? style.isolation : style.compound;
  return it.ex.repRange;
}

function restFor(it, transition) {
  const R = C.rest;
  if (transition) return R.supersetTransition;
  if (it.role === "main") return R.topSet;
  if (it.ex.isCompound) return it.ex.noFailure || it.ex.fatigueCost >= 4 ? R.heavyCompound : R.compound;
  return ARMS_DELTS.has(it.m) ? R.armsDelts : R.isolation;
}

function tempoFor(it) {
  if (it.role === "main") return "2/1/X/0";
  if (it.ex.isCompound) return "3/1/1/0";
  return it.ex.stretchBiased ? "3/2/1/0" : "2/0/1/1";
}

/** Meso-ramp RIR for accumulation week w of W: start at 3–4, reach 0 in the last week. [MI] */
export function mesoRampRIR(w, weeks) {
  const start = Math.min(C.effort.mesoRampStart, Math.max(1, weeks - 1));
  if (weeks <= 1) return 0;
  return Math.round(start * (1 - w / (weeks - 1)));
}

/** RIR for working set i of n on an exercise (§7.1, §7.2). */
function rirFor(ex, i, n, ctx) {
  const E = C.effort;
  if (ctx.deload) return E.deload.rir;
  const last = i === n - 1;
  const hf = ctx.daysPerWeek >= E.noFailureHighFrequency.daysPerWeek;
  const technique = !ex.noFailure && ex.isCompound && isFree(ex) && TECHNIQUE_PATTERNS.has(ex.pattern);
  // Floors that apply under either model.
  const floor = ex.noFailure ? (hf ? E.noFailureHighFrequency.last : E.noFailureMinRIR) : technique ? E.techniqueDependent.last : ex.isCompound && isFree(ex) ? E.perSet.last.freeCompound : 0;
  if (ctx.effortModel === "mesoRamp") return Math.max(floor, ctx.rampRIR);
  if (ex.noFailure) return hf ? (last ? E.noFailureHighFrequency.last : E.noFailureHighFrequency.earlier) : last ? E.perSet.last.freeCompound : E.perSet.earlier.freeCompound;
  if (technique) return last ? E.techniqueDependent.last : E.techniqueDependent.earlier;
  const kind = !ex.isCompound ? "isolation" : isFree(ex) ? "freeCompound" : "machineCompound";
  return last ? E.perSet.last[kind] : E.perSet.earlier[kind];
}

function prescribeWork(it, dayT, ctx, transition) {
  const E = C.effort;
  const sets = [];
  if (it.role === "main") {
    const r = ctx.deload ? 5 : C.topSetWave[ctx.buildWeek % C.topSetWave.length];
    if (ctx.deload) {
      for (let i = 0; i < it.workSets; i++) sets.push({ type: "WRK", kind: "working", reps: { min: r, max: r }, rir: E.deload.rir, loadPct: 0.7, note: "Light", restSec: C.rest.compound, countsTowardVolume: true });
      return sets;
    }
    const topRIR = ctx.effortModel === "mesoRamp" ? Math.max(E.topSetRIR, ctx.rampRIR) : E.topSetRIR;
    sets.push({ type: "WRK", kind: "topSet", reps: { min: r, max: r }, rir: topRIR, note: "Top set", restSec: C.rest.topSet, countsTowardVolume: true });
    const [a, b] = E.backOffRepsAdd;
    for (let i = 1; i < it.workSets; i++) {
      sets.push({ type: "WRK", kind: "backOff", reps: { min: r + a, max: r + b }, rir: Math.max(E.backOffRIR, topRIR), loadPct: E.backOffLoadPct, note: "Back-off", restSec: C.rest.compound, countsTowardVolume: true });
    }
    return sets;
  }
  const [min, max] = repRangeFor(it, dayT, ctx);
  for (let i = 0; i < it.workSets; i++) {
    sets.push({ type: "WRK", kind: "working", reps: { min, max }, rir: rirFor(it.ex, i, it.workSets, ctx), restSec: restFor(it, transition), countsTowardVolume: true });
  }
  return sets;
}

/** Advanced set types (§11): each on its own exercise, never on noFailure lifts or for beginners. */
function assignTechniques(items, ctx) {
  const T = C.techniques;
  const out = new Map();
  if (ctx.deload || EXP_RANK[ctx.experience] < EXP_RANK[T.minExperience]) return out;
  const eligible = (it, type) => it.role !== "main" && !it.ex.noFailure && it.ex.allowedSetTypes.includes(type) && !out.has(it);
  // Long-length partials: one per session, on back, hamstrings, rows or flies.
  const llp = items.find((it) => eligible(it, "lengthenedPartial"));
  if (llp) out.set(llp, "lengthenedPartial");
  // Myo-reps: more in a cut; advanced only outside a cut.
  const myoCap = ctx.phase !== "cut" && T.myoRep.advancedOnlyOutsideCut && ctx.experience !== "advanced" ? 0 : T.myoRep.maxPerSession[ctx.phase];
  [...items].reverse().filter((it) => it.role === "isolation" && eligible(it, "myoRep")).slice(0, myoCap).forEach((it) => out.set(it, "myoRep"));
  // Drop set: advanced, last set of one machine or cable isolation.
  if (EXP_RANK[ctx.experience] >= EXP_RANK[T.dropSet.minExperience]) {
    const drop = [...items].reverse().find((it) => it.role === "isolation" && MACHINE_LIKE.has(it.ex.equipment) && eligible(it, "dropSet"));
    if (drop) out.set(drop, "dropSet");
  }
  return out;
}

function applyTechnique(sets, technique) {
  const T = C.techniques;
  const last = sets[sets.length - 1];
  if (!technique || !last) return sets;
  if (technique === "lengthenedPartial") {
    return [...sets.slice(0, -1), { ...last, kind: "lengthenedPartial", rir: 0, note: `Then ${T.lengthenedPartial.reps[0]}–${T.lengthenedPartial.reps[1]} stretched-half reps` }];
  }
  if (technique === "myoRep") {
    const mini = Array.from({ length: T.myoRep.miniSets }, () => ({
      type: "RPS",
      kind: "myoRep",
      reps: { min: T.myoRep.miniReps[0], max: T.myoRep.miniReps[1] },
      rir: 0,
      restSec: C.rest.myoRep,
      note: "3–5 breaths, then a mini-set",
      countsTowardVolume: false, // COACH DECISION: only the activation set counts toward volume
    }));
    return [...sets.slice(0, -1), { ...last, rir: 0, note: "Activation set", restSec: C.rest.myoRep }, ...mini];
  }
  if (technique === "dropSet") {
    return [
      ...sets.slice(0, -1),
      { ...last, rir: 0, restSec: C.rest.dropSet },
      { type: "DRP", kind: "dropSet", reps: "AMRAP", rir: 0, loadPct: 1 - T.dropSet.loadDrop, restSec: last.restSec, note: `Drop ${Math.round(T.dropSet.loadDrop * 100)}%, then to failure`, countsTowardVolume: false },
    ];
  }
  return sets;
}

/** Minutes for a day: time under load plus rest, plus setup, rounded to 5. */
export function estimateMinutes(series) {
  const S = C.session;
  let sec = S.setupSeconds;
  for (const s of series) for (const e of s.exercises) for (const set of e.sets) {
    const kind = set.kind || (set.type === "WRM" ? "warmup" : set.type === "RPS" ? "myoRep" : set.type === "DRP" ? "dropSet" : "working");
    sec += (S.workSeconds[kind] ?? S.workSeconds.working) + set.restSec;
  }
  return Math.max(10, Math.round(sec / 60 / 5) * 5);
}

function materialize(dayT, items, ctx, force) {
  const groups = groupSeries(items, ctx, force);
  const techniques = assignTechniques(items, ctx);
  const warm = new Set();
  let feederUsed = 0;
  const series = groups.map((group, gi) => {
    const label = String.fromCharCode(65 + gi);
    const kind = group.length === 1 ? "straight" : group.length === 2 ? "superset" : "triset";
    return {
      label,
      kind,
      exercises: group.map((it, k) => {
        const transition = group.length > 1 && k < group.length - 1;
        const work = applyTechnique(prescribeWork(it, dayT, ctx, transition), techniques.get(it));
        let warmups;
        if (C.feeder.enabled && it.ex.defaultWarmupStyle === "feeder" && feederUsed < C.feeder.maxPerSession) {
          warmups = feederSets();
          feederUsed += 1;
        } else {
          warmups = warmupSets(it.ex, { firstWorkingSet: work[0] }, warm);
        }
        markWarm(it.ex, warm);
        const stretch = !group[1] && C.interSetStretch.muscles.includes(it.m) ? C.interSetStretch.sec : undefined;
        return {
          slot: group.length === 1 ? label : `${label}${k + 1}`,
          exerciseId: it.ex.id,
          name: it.ex.name,
          primary: lead(it.ex),
          primaryMuscles: it.ex.primary,
          secondary: it.ex.secondary,
          equipmentType: it.ex.equipment,
          role: it.role,
          tempo: tempoFor(it),
          cues: it.ex.cues,
          ...(stretch ? { interSetStretchSec: stretch } : {}),
          sets: [...warmups, ...work],
        };
      }),
    };
  });
  const lead_ = [...new Set(items.map((it) => lead(it.ex)))];
  const muscles = lead_.map((m) => MUSCLE_LABELS[m]);
  const equipment = [...new Set(items.flatMap((it) => it.ex.needs))].filter((e) => e !== "bodyweight").map((e) => EQUIPMENT_LABELS[e]);
  const allSets = series.flatMap((s) => s.exercises.flatMap((e) => e.sets));
  return {
    key: dayT.key,
    title: dayT.title,
    kind: dayT.kind,
    rest: false,
    muscles,
    equipment,
    warmup: generalWarmup(lead_),
    series,
    stats: { exercises: items.length, sets: allSets.filter((s) => s.countsTowardVolume).length, minutes: estimateMinutes(series) },
  };
}

/**
 * Which exercise loses a set when a session runs long. Front-delt pressing goes first
 * (pressing already covers front delts, §5.4), then the biggest non-priority isolation,
 * then compounds. Side delts never drop below their share of direct shoulder work.
 */
function trimVictim(items, ctx, minEx) {
  const sets = (m) => items.filter((it) => it.m === m).reduce((n, it) => n + it.workSets, 0);
  const share = C.volume.sideDeltShare;
  const front = items.find((it) => it.m === "frontDelts" && it.role !== "main" && it.workSets > 1);
  if (front && sets("frontDelts") > 1) return front;
  const ok = (it) => {
    if (it.m !== "sideDelts") return true;
    const side = sets("sideDelts") - 1;
    return side / Math.max(1, side + sets("frontDelts")) >= share;
  };
  const pick = (role, allowPriority) =>
    items.filter((it) => it.role === role && it.workSets > minEx && ok(it) && (allowPriority || !ctx.priority.includes(it.m))).sort((a, b) => b.workSets - a.workSets)[0];
  return pick("isolation", false) || pick("compound", false) || pick("isolation", true) || pick("compound", true);
}

/** Build a day, then trim it until it fits the session length (§5.3). */
function buildDay(dayT, budget, ctx, occurrence) {
  const items = planDay(dayT, budget, ctx, occurrence);
  const minEx = C.session.minSetsPerExercise[ctx.phase];
  let force = false;
  for (let guard = 0; guard < 80; guard++) {
    const day = materialize(dayT, items, ctx, force);
    if (!ctx.sessionMinutes || day.stats.minutes <= ctx.sessionMinutes) return day;
    if (!force) {
      force = true; // supersets first: same work, less time
      continue;
    }
    const victim = trimVictim(items, ctx, minEx);
    if (victim) {
      victim.workSets -= 1;
      continue;
    }
    // Drop an isolation only when its muscle has another exercise today, so no muscle
    // loses a session (§5.4). The template's minutes are a target; 90 is the hard cap (§5.3).
    const perMuscle = (m) => items.filter((x) => x.m === m).length;
    let drop = -1;
    items.forEach((it, i) => {
      if (it.role === "isolation" && !it.required && perMuscle(it.m) > 1) drop = i;
    });
    if (drop < 0 || items.length <= 3) {
      if (day.stats.minutes <= C.session.minutesCap) return day;
      items.forEach((it, i) => {
        if (it.role === "isolation" && !it.required) drop = i;
      });
      if (drop < 0 || items.length <= 3) return day;
    }
    items.splice(drop, 1);
  }
  return materialize(dayT, items, ctx, force);
}

// ── Program ──────────────────────────────────────────────────────────────────

/**
 * @param {{ programId: string, level?: string, goal?: string, phase?: "cut"|"maintain"|"bulk",
 *           equipment?: string|string[], sessionMinutes?: number|null, lagging?: string[],
 *           weakPoints?: string[], priorityMuscles?: string[], targetLook?: string,
 *           effortModel?: "perSet"|"mesoRamp", feedback?: Record<string, object[]>,
 *           adaptation?: { records: object[][], trusted?: boolean } }} options
 */
export function generatePlan(options) {
  const t = getProgramTemplate(options.programId);
  if (!t) throw new Error(`Unknown program: ${options.programId}`);
  const level = options.level || t.level;
  const goal = options.goal || "maintain";
  const phase = options.phase || PHASE_FOR_GOAL[goal] || "maintain";
  const experience = EXPERIENCE_FOR_LEVEL[level] || "intermediate";
  const weakPoints = normalizeMuscles(options.weakPoints || options.lagging);
  let priority = normalizeMuscles(options.priorityMuscles).slice(0, 2);
  if (!priority.length) priority = weakPoints.slice(0, 2);
  const targetLook = options.targetLook || "classic";
  // Specialization needs a priority; fall back to the look's aesthetic emphasis, then side delts.
  if (t.specialization && !priority.length) priority = (DEFAULT_EMPHASIS[targetLook] || []).slice(0, 2).length ? DEFAULT_EMPHASIS[targetLook].slice(0, 2) : ["sideDelts"];
  const emphasis = priority.length || t.style !== "physique" ? [] : DEFAULT_EMPHASIS[targetLook] || [];
  let sessionMinutes = options.sessionMinutes === undefined ? t.sessionMinutes : options.sessionMinutes;
  if (sessionMinutes) sessionMinutes = Math.min(sessionMinutes, C.session.minutesCap);
  const settings = {
    level,
    goal,
    phase,
    experience,
    equipment: options.equipment || t.equipment,
    sessionMinutes,
    lagging: weakPoints,
    priorityMuscles: priority,
    targetLook,
    effortModel: options.effortModel || C.effort.defaultModel,
  };
  const equipment = resolveEquipment(settings.equipment);
  const days = t.days.map((d) => expandDay(d, priority));
  const trainingDaysPerWeek = t.layout.filter(Boolean).length;

  // Adaptive volume and reactive deloads (roadmap T3): from the workouts logged in each plan week.
  const structure = t.phases.flatMap((phaseT) => Array.from({ length: phaseT.weeks }, (_, w) => ({ deload: w === phaseT.weeks - 1, phaseStart: w === 0 })));
  const adaptation = options.adaptation ? adaptWeeks(structure, options.adaptation.records || [], !!options.adaptation.trusted) : null;

  let weekNumber = 0;
  let sessionCursor = 0; // floating splits continue across weeks
  const phases = t.phases.map((phaseT, mesoIndex) => {
    const weeks = phaseT.weeks - 1; // accumulation weeks; the last week is a deload or peak
    const out = Array.from({ length: phaseT.weeks }, (_, w) => {
      const planned = w === phaseT.weeks - 1;
      const adapt = adaptation ? adaptation[weekNumber] : null;
      const deload = planned || !!adapt?.earlyDeload;
      const buildWeek = planned ? weeks - 1 : w;
      // Sessions this week, in order.
      const sessions = t.layout.filter(Boolean).map((_, i) => days[(t.floating ? sessionCursor + i : i) % days.length]);
      if (t.floating) sessionCursor += trainingDaysPerWeek;
      const frequency = {};
      for (const d of sessions) for (const m of new Set(d.slots.map((s) => s.m))) frequency[m] = (frequency[m] ?? 0) + 1;
      const light = new Set(Object.keys(frequency).filter((m) => sessions.every((d) => d.slots.filter((s) => s.m === m).every((s) => s.light))));
      const targets = {};
      for (const m of Object.keys(frequency)) {
        const base = weeklyTarget(m, { phase, experience, priority, emphasis, specialization: !!t.specialization, mesoIndex, light: light.has(m) }, buildWeek, weeks);
        // The weekly adjuster moves the plan's number, never below a floor (or the plan's own, if lower).
        const n = Math.max(Math.min(base, C.adapt.floor), base + (adapt?.offsets[m] ?? 0));
        targets[m] = deload || adapt?.muscleDeload[m] ? Math.max(1, Math.round(n * C.effort.deload.setFraction)) : n;
      }
      // No target bigger than its sessions can hold: per-muscle session cap, and at most
      // one exercise per pattern (§6.2), each within the per-exercise cap.
      for (const m of Object.keys(targets)) {
        const perSession = Math.min(
          priority.includes(m) ? C.session.maxSetsPerMusclePriority : C.session.maxSetsPerMuscle,
          Math.min(MUSCLE_PATTERNS[m].length, C.session.maxExercisesPerMuscle) * C.session.maxSetsPerExercise[phase],
        );
        targets[m] = Math.min(targets[m], frequency[m] * perSession);
      }
      // Side delts carry most direct shoulder work (§5.4).
      if (targets.frontDelts && targets.sideDelts) {
        const share = C.volume.sideDeltShare;
        targets.frontDelts = Math.min(targets.frontDelts, Math.max(1, Math.floor((targets.sideDelts * (1 - share)) / share)));
      }
      const ctx = {
        style: t.style,
        phase,
        experience,
        equipment,
        priority,
        sessionMinutes,
        mesoIndex,
        buildWeek,
        deload,
        frequency,
        daysPerWeek: trainingDaysPerWeek,
        effortModel: settings.effortModel,
        rampRIR: mesoRampRIR(buildWeek, weeks),
        feedback: options.feedback || {},
        reserved: new Set(t.days.flatMap((d) => d.slots.filter((s) => s.top).map((s) => s.ex))),
      };
      // Each muscle's weekly sets split across the sessions that train it.
      const budgets = sessions.map(() => ({}));
      for (const [m, total] of Object.entries(targets)) {
        const idx = sessions.map((d, i) => (d.slots.some((s) => s.m === m) ? i : -1)).filter((i) => i >= 0);
        splitEvenly(total, idx.length).forEach((n, j) => (budgets[idx[j]][m] = n));
      }
      const occurrence = {};
      let trainIdx = 0;
      const weekDays = t.layout.map((train, i) => {
        if (!train) return { key: `rest_${i + 1}`, title: "Rest day", rest: true, dayNumber: i + 1 };
        const day = buildDay(sessions[trainIdx], budgets[trainIdx], ctx, occurrence);
        trainIdx += 1;
        return { ...day, dayNumber: i + 1 };
      });
      weekNumber += 1;
      const rir = deload
        ? { compound: C.effort.deload.rir, isolation: C.effort.deload.rir }
        : settings.effortModel === "mesoRamp"
          ? { compound: Math.max(C.effort.noFailureMinRIR, ctx.rampRIR), isolation: ctx.rampRIR }
          : { compound: C.effort.perSet.last.freeCompound, isolation: C.effort.perSet.last.isolation };
      const type = planned ? phaseT.finalWeek || "deload" : deload ? "deload" : "build";
      const adaptOut = adapt && (Object.keys(adapt.changes).length || Object.keys(adapt.muscleDeload).length || adapt.earlyDeload) ? { changes: adapt.changes, muscleDeload: adapt.muscleDeload, earlyDeload: adapt.earlyDeload } : undefined;
      return { number: weekNumber, phaseIndex: mesoIndex, weekInPhase: w + 1, type, effortModel: settings.effortModel, rir, targets, days: weekDays, ...(adaptOut && { adapt: adaptOut }) };
    });
    return { index: mesoIndex, name: phaseT.name, weeks: out };
  });

  return {
    id: t.id,
    name: t.name,
    style: t.style,
    level: t.level,
    tagline: t.tagline,
    description: t.description,
    whoFor: t.whoFor,
    daysPerWeek: trainingDaysPerWeek,
    floating: !!t.floating,
    specialization: !!t.specialization,
    totalWeeks: weekNumber,
    settings,
    phases,
  };
}

/** Flat list of weeks across phases. */
export function allWeeks(plan) {
  return plan.phases.flatMap((p) => p.weeks);
}
