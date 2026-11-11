// Warm-up engine (APEX_TRAINING_SPEC §4). Replaces the old fixed 2–4 sets.
// The count scales with how heavy the first working set is relative to the lifter's
// max: isolations get 0–1, moderate compounds 1–2, and only near-max top sets get 4.
// Shared by the plan generator (estimated intensity) and the phone logger (real e1RM).

import { TRAINING_CONFIG } from "./trainingConfig.js";

const W = TRAINING_CONFIG.warmup;

/** %1RM for a set with `repsToFailure` reps in the tank (reps done + RIR). */
export function rmPercent(repsToFailure) {
  const table = TRAINING_CONFIG.rmPercent;
  const n = Math.max(1, Math.round(repsToFailure));
  if (table[n] !== undefined) return table[n];
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  const below = keys.filter((k) => k <= n).pop();
  return table[below];
}

/**
 * Intensity of a planned working set when no e1RM is known: the middle of its rep
 * range plus its RIR gives the reps to failure, which maps to a %1RM.
 */
export function estimateIntensity(firstWorkingSet) {
  if (!firstWorkingSet) return 0.7;
  const reps = firstWorkingSet.reps;
  if (!reps || reps === "AMRAP" || typeof reps !== "object" || !("min" in reps)) return 0.7;
  const mid = Math.round((reps.min + reps.max) / 2);
  return rmPercent(mid + (firstWorkingSet.rir ?? 2));
}

/** Number of warm-up sets for one exercise (§4.2). */
export function warmupCount(ex, intensity, warm) {
  if (!ex || ex.defaultWarmupStyle === "none") return 0;
  if (!ex.isCompound) return warm ? 0 : 1;
  if (intensity >= W.nearMax) return 4;
  if (intensity >= W.heavy) return warm ? 1 : 3;
  return warm ? 1 : 2;
}

/** True when every primary muscle of `ex` was already trained this session. */
export function isWarm(ex, musclesAlreadyWarm) {
  return ex.primary.every((m) => musclesAlreadyWarm.has(m));
}

/** Add an exercise's muscles to the session's warm set. */
export function markWarm(ex, musclesAlreadyWarm) {
  for (const m of ex.primary) musclesAlreadyWarm.add(m);
  if (W.warmIncludesSecondary) for (const m of ex.secondary) musclesAlreadyWarm.add(m);
}

/**
 * Warm-up sets for one exercise.
 * @param {object} ex exercise from the catalogue
 * @param {{ firstWorkingSet?: object, firstWorkingLoad?: number, e1RM?: number }} work
 * @param {Set<string>} musclesAlreadyWarm
 * @returns {object[]} prescribed sets: type WRM, countsTowardVolume false, `loadPct` of the first working load
 */
export function warmupSets(ex, work, musclesAlreadyWarm) {
  const intensity = work.e1RM && work.firstWorkingLoad ? work.firstWorkingLoad / work.e1RM : estimateIntensity(work.firstWorkingSet);
  const count = warmupCount(ex, intensity, isWarm(ex, musclesAlreadyWarm));
  if (!count) return [];
  return W.ramps[count].map((r) => ({
    type: "WRM",
    kind: "warmup",
    reps: { min: r.reps[0], max: r.reps[1] },
    loadPct: r.pct,
    restSec: W.restSec,
    countsTowardVolume: false,
  }));
}

/**
 * Feeder sets (§4.3): 3 climbing sets of 10 that don't count, before the working
 * sets; the working sets then follow as normal. Only when enabled in the config.
 */
export function feederSets() {
  const f = TRAINING_CONFIG.feeder;
  return f.rpe.map((rpe) => ({
    type: "WRM",
    kind: "feeder",
    reps: { min: f.reps, max: f.reps },
    restSec: f.restSec,
    note: `Feeder · RPE ${rpe}`,
    countsTowardVolume: false,
  }));
}

const JOINTS = {
  chest: "shoulders",
  frontDelts: "shoulders",
  sideDelts: "shoulders",
  rearDelts: "shoulders",
  lats: "shoulders",
  upperBack: "upper back",
  traps: "upper back",
  biceps: "elbows",
  triceps: "elbows",
  forearms: "wrists",
  quads: "knees",
  hamstrings: "hips",
  glutes: "hips",
  adductors: "hips",
  calves: "ankles",
  erectors: "lower back",
};

/** The once-per-session general warm-up (§4.1): one checklist item, not sets. */
export function generalWarmup(muscles) {
  const joints = [...new Set(muscles.map((m) => JOINTS[m]).filter(Boolean))];
  const { cardioMin, mobilityMin } = W.general;
  return {
    cardioMin,
    mobilityMin,
    joints,
    text: `${cardioMin[0]}–${cardioMin[1]} min easy cardio, then ${mobilityMin[0]}–${mobilityMin[1]} min mobility${joints.length ? ` for your ${joints.join(", ")}` : ""}.`,
  };
}
