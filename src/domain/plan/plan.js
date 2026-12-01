// Your plan: daily calories and macros, and your goal (target, pace, ETA, body fat at the target), built only from
// what onboarding asked and your weigh-ins. One set of rules for every screen: plan-ready, the macro bar, the meal
// planner and the Dashboard all read the numbers from here. The numbers live in planConfig.js. Pure functions.
import { computeBodyComp } from '../engine.js';
import { realWeighIns } from '../progress/weight.js';
import { goalCheck, isConfirmed } from './goalCheck.js';
import { PLAN_CONFIG as C } from './planConfig.js';

const DAY = 86400000;
const LB_PER_KG = 2.20462;
const r1 = (n) => Math.round(n * 10) / 10;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** The goal ids the plan knows; anything else is treated as a lean bulk. */
export const goalOf = (goal) => (goal in C.dailyDelta ? goal : 'bulk');

/** Weekly pace for a goal, lb a week. Zero means "hold your weight". */
export const paceOf = (goal) => C.weeklyPace[goalOf(goal)];

// ── Body fat and maintenance ─────────────────────────────────────────────────

/**
 * Your body fat: the number you entered, or an estimate from height, weight, age and level when you haven't.
 * @returns {{ pct: number, estimated: boolean, leanLb: number }}
 */
export function bodyFat(profile, weightLb) {
  const measured = parseFloat(profile?.bfPct);
  const pct = measured >= 3 && measured <= 60 ? r1(measured) : computeBodyComp({ ...profile, weight: String(weightLb) }).bfPct;
  return { pct, estimated: !(measured >= 3 && measured <= 60), leanLb: r1(weightLb * (1 - pct / 100)) };
}

/** Maintenance calories: Mifflin-St Jeor resting burn × your daily activity. */
export function maintenance(profile, weightLb) {
  const kg = weightLb / LB_PER_KG;
  const cm = (parseFloat(profile.height) || 70) * 2.54;
  const age = parseFloat(profile.age) || 25;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (profile.sex === 'female' ? -161 : 5);
  const factor = C.activity[profile.activity] ?? C.activity.moderately_active;
  return { bmr: Math.round(bmr), factor, kcal: Math.round((bmr * factor) / 10) * 10 };
}

/** Protein and fat first; carbs are what is left. If the calories can't cover both, fat comes down to its floor. */
function macrosFor(kcal, protein, fat) {
  let f = fat;
  let c = Math.round((kcal - 4 * protein - 9 * f) / 4);
  if (c < 0) {
    f = Math.max(C.fatMin, Math.round((kcal - 4 * protein) / 9));
    c = Math.max(0, Math.round((kcal - 4 * protein - 9 * f) / 4));
  }
  return { kcal: 4 * protein + 4 * c + 9 * f, p: protein, c, f };
}

/**
 * Daily targets for a training day and a rest day.
 * The average day is maintenance + your goal's calories + this week's nudge; training days get extra carbs and rest
 * days give them back, so the week still averages out. The gap between the two is capped.
 * @param {object} profile  the onboarding answers (apex_user_v1 shape)
 * @param {{ weightLb?: number, daysPerWeek?: number, adjustment?: number }} [opts]
 * @returns {null | { goal, maintenance, delta, adjustment, average, train, rest, cycling, trainingDays, bodyFat, proteinPerKgLean }}
 *   null when the profile is missing height, age or weight
 */
export function planTargets(profile, { weightLb, daysPerWeek = 4, adjustment = 0 } = {}) {
  const w = Number(weightLb) || parseFloat(profile?.weight);
  if (!(w > 0) || !parseFloat(profile?.height) || !parseFloat(profile?.age)) return null;
  const goal = goalOf(profile.goal);
  const m = maintenance(profile, w);
  const delta = C.dailyDelta[goal];
  const floor = C.calorieFloor[profile.sex === 'female' ? 'female' : 'male'];
  const average = Math.max(floor, m.kcal + delta + adjustment);
  const T = clamp(Math.round(Number(daysPerWeek) || 0), 0, 7);
  const R = 7 - T;
  const cycling = T > 0 && R > 0;
  const bonus = cycling ? Math.min(C.trainBonus, (C.maxDayGap * R) / 7) : 0;
  const trainKcal = Math.round(average + bonus);
  const restKcal = cycling ? Math.max(floor, Math.round(average - (bonus * T) / R)) : trainKcal;
  const bf = bodyFat(profile, w);
  const protein = Math.round((bf.leanLb / LB_PER_KG) * C.proteinPerKgLean[goal]);
  const fat = Math.max(C.fatMin, Math.round((w / LB_PER_KG) * C.fatPerKg));
  return {
    goal,
    maintenance: m,
    delta,
    adjustment,
    average,
    train: macrosFor(trainKcal, protein, fat),
    rest: macrosFor(restKcal, protein, fat),
    cycling,
    trainingDays: T,
    bodyFat: bf,
    proteinPerKgLean: C.proteinPerKgLean[goal],
  };
}

// ── Your trend, and whether it matches the pace ─────────────────────────────

/**
 * Your weight trend from the weigh-ins since `since` (the goal's start), at most the last `trendDays` days.
 * A least-squares line, so one heavy morning doesn't swing it.
 */
export function weightTrend(entries, { since = 0, now }) {
  const from = Math.max(since, now - C.trendDays * DAY);
  const pts = realWeighIns(entries)
    .filter((e) => e.ts >= from && e.ts <= now + DAY)
    .sort((a, b) => a.ts - b.ts);
  const count = pts.length;
  const spanDays = count >= 2 ? (pts[count - 1].ts - pts[0].ts) / DAY : 0;
  let rate = null;
  if (count >= 2 && spanDays > 0) {
    const xs = pts.map((p) => (p.ts - pts[0].ts) / DAY);
    const mx = xs.reduce((a, b) => a + b, 0) / count;
    const my = pts.reduce((a, p) => a + p.lb, 0) / count;
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    const sxy = xs.reduce((a, x, i) => a + (x - mx) * (pts[i].lb - my), 0);
    rate = sxx > 0 ? Math.round((sxy / sxx) * 7 * 100) / 100 : 0;
  }
  return {
    rate,
    count,
    spanDays: r1(spanDays),
    paceReady: rate !== null && count >= C.paceMinWeighIns && spanDays >= C.paceMinSpanDays,
    adjustReady: rate !== null && count >= C.adjustMinWeighIns && spanDays >= C.adjustMinSpanDays,
  };
}

/** The band around a pace that counts as on track. */
export const paceBand = (pace) => Math.max(C.bandMin, Math.abs(pace) * C.bandShare);

/**
 * How your trend compares with the goal's pace:
 * on_track, too_slow, too_fast, wrong_way; for a hold goal drifting_up or drifting_down; or not_enough_data.
 */
export function paceStatus(pace, trend) {
  if (!trend.paceReady) return 'not_enough_data';
  const diff = trend.rate - pace;
  if (Math.abs(diff) <= paceBand(pace)) return 'on_track';
  if (pace === 0) return diff > 0 ? 'drifting_up' : 'drifting_down';
  if (Math.sign(trend.rate) !== Math.sign(pace) && Math.abs(trend.rate) > 0.1) return 'wrong_way';
  return Math.abs(trend.rate) < Math.abs(pace) ? 'too_slow' : 'too_fast';
}

/**
 * This week's calorie nudge: none while you are on pace or there isn't enough data; otherwise calories move toward the
 * pace, in steps, never more than `maxAdjust` a day.
 * @returns {{ kcal: number, status: string }}
 */
export function calorieNudge(pace, trend) {
  const status = paceStatus(pace, trend);
  if (!trend.adjustReady || status === 'on_track' || status === 'not_enough_data') return { kcal: 0, status };
  const raw = (pace - trend.rate) * C.kcalPerLbWeek;
  const kcal = clamp(Math.round(raw / C.adjustStep) * C.adjustStep, -C.maxAdjust, C.maxAdjust);
  return { kcal: kcal === 0 ? 0 : kcal, status };
}

// ── The goal: start, target, phases ──────────────────────────────────────────

/** Start weight + the goal's pace × its phase length. For a hold goal, the start weight. */
export const suggestedTarget = (goal, startWeight) => r1(startWeight + paceOf(goal) * C.phaseWeeks[goalOf(goal)]);

/** The target in use: yours if you set one, otherwise the suggested one. */
export const targetOf = (doc) => (doc.targetWeight != null ? doc.targetWeight : suggestedTarget(doc.goal, doc.startWeight));

export const MIN_TARGET_LB = 80;
export const MAX_TARGET_LB = 400;
export const validTarget = (lb) => Number.isFinite(lb) && lb >= MIN_TARGET_LB && lb <= MAX_TARGET_LB;

/** A fresh goal starting now, at your current weight. Stored as `apex_goal_v2`. */
export const newGoal = (goal, weightLb, now) => ({ v: 2, goal: goalOf(goal), startTs: now, startWeight: r1(weightLb), targetWeight: null, dismissedReached: null, history: [], updatedAt: now });

/** Close the current goal into the history and start the next one. `outcome`: 'completed' or 'revised'. */
export function changeGoal(doc, goal, weightLb, outcome, now) {
  const closed = { goal: doc.goal, startTs: doc.startTs, startWeight: doc.startWeight, targetWeight: targetOf(doc), endTs: now, endWeight: r1(weightLb), outcome };
  return { ...newGoal(goal, weightLb, now), history: [...(doc.history || []), closed] };
}

/** Your own target, or null to go back to the suggested one. */
export const setTarget = (doc, lb, now) => ({ ...doc, targetWeight: lb == null ? null : r1(lb), dismissedReached: null, updatedAt: now });

/**
 * You reviewed the physique outcome and accept it: the goal is completed. Kept for this goal and target only, so a new
 * target or goal needs its own review.
 */
export const acceptOutcome = (doc, now) => ({ ...doc, accepted: { target: targetOf(doc), startTs: doc.startTs, ts: now }, updatedAt: now });

/** Put the "target reached" card away for this target. */
export const dismissReached = (doc, now) => ({ ...doc, dismissedReached: targetOf(doc), updatedAt: now });

/** Goals that ended because the target was reached. */
export const goalsReached = (doc) => (doc?.history || []).filter((p) => p.outcome === 'completed').length;

/** The newer of two copies wins (one small document that only you edit). */
export const mergeGoalDoc = (local, remote) => (!remote ? local : !local ? remote : (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local);

/** Body fat at a weight, from where you are now: a gain is part lean mass, a loss is mostly fat. */
export function projectBodyFat(bfPct, fromLb, toLb) {
  const fat = (fromLb * bfPct) / 100;
  const change = toLb - fromLb;
  const fatThen = fat + (change > 0 ? change * (1 - C.leanShareOfGain) : change * C.fatShareOfLoss);
  return r1(Math.max(3, (fatThen / toLb) * 100));
}

/**
 * Everything the Goal card shows. Built from the profile's goal, your weigh-ins and the stored goal (start and target),
 * and judged by the one validation engine (goalCheck.js): progress, ETA, the calorie nudge, body fat and the coach
 * all read the trend weight, never a single morning, and a jump still being watched moves none of them.
 * When the stored goal is for a different goal than your profile's (or there is none yet), it reads as a goal that
 * starts today, so nothing from an old goal leaks in.
 * @param {object} a
 * @param {object} a.profile  onboarding answers, with the current weight
 * @param {object|null} a.doc the stored goal (apex_goal_v2)
 * @param {object[]} a.weights weigh-in entries ({ id, ts, lb })
 * @param {object[]} [a.scans] physique scans ({ id, ts, bodyFatPct, leanLb })
 * @param {object[]} [a.records] workouts, for a recomp's strength trend
 * @param {number} a.now
 */
export function goalView({ profile, doc, weights, scans = [], records = [], now }) {
  const goal = goalOf(profile.goal);
  const real = realWeighIns(weights).sort((a, b) => a.ts - b.ts);
  const latest = real.length ? real[real.length - 1].lb : parseFloat(profile.weight) || 0;
  const fits = !!doc && doc.goal === goal;
  const startTs = fits ? doc.startTs : now;
  const startWeight = fits ? doc.startWeight : r1(latest);
  const target = fits ? targetOf(doc) : suggestedTarget(goal, latest);
  const pace = paceOf(goal);
  const hold = pace === 0;
  const check = goalCheck({ goal, startTs, startWeight, target, hold, weights, scans, records, accepted: fits ? (doc.accepted ?? null) : null, now });
  // Where you are: the trend weight (7-day average of settled weigh-ins), not the last reading.
  const current = check.trendWeight ?? latest;
  const trend = weightTrend(check.cleanEntries, { since: startTs, now });
  const raw = calorieNudge(pace, trend);
  // While a jump is being watched, calories stay as planned.
  const nudgeHeld = !!check.watching && raw.kcal !== 0;
  const total = target - startWeight;
  const change = r1(current - startWeight);
  const remaining = r1(target - current);
  const reached = !hold && isConfirmed(check.state);
  const bf = bodyFat(profile, current);
  return {
    goal,
    hold,
    start: { ts: startTs, weight: startWeight },
    current: r1(current),
    recorded: check.recorded ? r1(check.recorded.lb) : null,
    target,
    suggested: suggestedTarget(goal, startWeight),
    custom: fits && doc.targetWeight != null,
    pace,
    band: paceBand(pace),
    trend,
    status: raw.status,
    nudge: nudgeHeld ? 0 : raw.kcal,
    nudgeHeld,
    progress: hold || total === 0 || check.kind === 'recomp' ? null : Math.round(clamp(change / total, 0, 1) * 100),
    change,
    remaining,
    eta: check.eta ? Math.round((check.eta.weeksLo + check.eta.weeksHi) / 2) : null,
    weeksIn: Math.max(0, Math.floor((now - startTs) / (7 * DAY))),
    bodyFat: bf,
    targetBodyFat: projectBodyFat(bf.pct, current, target),
    state: check.state,
    check,
    reached,
    showReached: reached && (!fits || doc.dismissedReached !== target),
    phase: { number: (doc?.history?.length ?? 0) + 1, completed: goalsReached(doc) },
  };
}
