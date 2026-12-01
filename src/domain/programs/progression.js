// Progression, PRs and per-exercise feedback (APEX_TRAINING_SPEC §8).
// Loads are in the unit the caller passes; history sets carry { type, reps, load }.

import { TRAINING_CONFIG } from "./trainingConfig.js";

const P = TRAINING_CONFIG.progression;
const half = (w) => Math.round(w * 2) / 2;
const isWorking = (s) => s.type !== "WRM" && s.kind !== "warmup" && s.kind !== "feeder" && s.reps > 0;
/** Drop sets and rest-pause/myo-rep mini-sets: extra reps after the real sets, so they never drive the next target. */
const isIntensifier = (s) => s.type === "DRP" || s.type === "RPS" || s.kind === "dropSet" || s.kind === "restPause" || s.kind === "myoRep";
const isStraight = (s) => isWorking(s) && !isIntensifier(s);

/** Epley e1RM, as the web app computes it. */
export function e1rm(load, reps) {
  if (!load || !reps) return 0;
  return Math.round(load * (1 + reps / 30));
}

/**
 * Smallest load jump for an exercise (§8.2). In a cut it never exceeds the weekly cap.
 * @param {string} equipment spec Equipment
 * @param {"kg"|"lbs"} unit
 * @param {"cut"|"maintain"|"bulk"} phase
 */
export function loadIncrement(equipment, unit, phase) {
  const inc = P.increment[unit][equipment] ?? P.increment[unit].barbell;
  return phase === "cut" ? Math.min(inc, P.cutCap[unit]) : inc;
}

/**
 * Next-session target for one exercise (§8.1).
 * - Top of range ≥ 8: double progression. Add reps at the same load until every
 *   working set reaches the top, then add the smallest jump and reset to the bottom.
 * - Top of range < 8 (strength work, top sets): add load once the rep target is hit.
 * - When the last two sessions show no rep or load gain, give a technique target.
 *
 * @param {{ repRange: [number, number], equipment: string, phase: string, unit: "kg"|"lbs" }} ex
 * @param {{ reps: number, load: number, type?: string, kind?: string }[]} sets this session's sets
 * @param {{ reps: number, load: number }[] | null} [previous] last session's sets, for stall detection
 * @returns {{ kind: "up"|"reps"|"hold"|"technique", load: number, text: string } | null}
 */
export function nextTarget(ex, sets, previous = null) {
  const done = sets.filter((s) => isStraight(s) && s.load > 0);
  if (!ex.repRange || !done.length) return null;
  const [lo, hi] = ex.repRange;
  const load = half(Math.max(...done.map((s) => s.load)));
  const atLoad = done.filter((s) => half(s.load) === load);
  const inc = loadIncrement(ex.equipment, ex.unit, ex.phase);
  const w = (x) => `${half(x)} ${ex.unit}`;
  const up = { kind: "up", load: load + inc, text: `+${inc} ${ex.unit} next time (${w(load + inc)})${hi >= P.doubleProgressionMinTop ? `, back to ${lo} reps` : ""}` };

  if (hi < P.doubleProgressionMinTop) {
    // Fixed rep target: hit the bottom of the range on every set at this load, then add load.
    if (atLoad.every((s) => s.reps >= lo)) return up;
  } else if (atLoad.every((s) => s.reps >= hi)) {
    return up;
  }

  // Stalled: same load as last time and no more total reps.
  const prev = (previous || []).filter((s) => isStraight(s) && s.load > 0);
  if (prev.length) {
    const prevLoad = half(Math.max(...prev.map((s) => s.load)));
    const prevReps = prev.filter((s) => half(s.load) === prevLoad).reduce((n, s) => n + s.reps, 0);
    const reps = atLoad.reduce((n, s) => n + s.reps, 0);
    if (prevLoad === load && reps <= prevReps) {
      return { kind: "technique", load, text: `Hold ${w(load)}: lower over 3 seconds and pause 1 second in the stretch. Same weight, harder reps.` };
    }
  }
  if (atLoad.some((s) => s.reps < lo)) return { kind: "hold", load, text: `Hold ${w(load)} and build back to ${lo}+ reps` };
  return { kind: "reps", load, text: hi < P.doubleProgressionMinTop ? `Same weight, hit ${lo} on every set` : `Same weight, chase ${hi} reps` };
}

/**
 * Exercises where this session beat every earlier e1RM (§8.3). A PR only counts when
 * the set met the technique standard; a first-ever lift sets a baseline, not a record.
 * @param {{ exerciseId: string, name: string, sets: { reps: number, load: number, type?: string, techniqueStandard?: boolean }[] }[]} exercises
 * @param {{ exercises: { exerciseId: string, name: string, sets: object[] }[] }[]} prior earlier sessions
 */
export function findPRs(exercises, prior) {
  const qualifies = (s) => isWorking(s) && s.load > 0 && s.techniqueStandard !== false;
  const best = {};
  for (const r of prior) for (const ex of r.exercises) for (const s of ex.sets.filter(qualifies)) best[ex.exerciseId] = Math.max(best[ex.exerciseId] ?? 0, e1rm(s.load, s.reps));
  const prs = [];
  for (const ex of exercises) {
    const sets = ex.sets.filter(qualifies);
    if (!sets.length || !(ex.exerciseId in best)) continue;
    const top = sets.reduce((a, s) => (e1rm(s.load, s.reps) > e1rm(a.load, a.reps) ? s : a));
    const value = e1rm(top.load, top.reps);
    if (value > best[ex.exerciseId]) prs.push({ exerciseId: ex.exerciseId, name: ex.name, e1rm: value, previous: best[ex.exerciseId], load: top.load, reps: top.reps });
  }
  return prs;
}

// ── Per-exercise feedback (§8.4) ─────────────────────────────────────────────
// feedback: { tension: 1|2|3, pump: 1|2|3, jointPain: 0|1|2 }, newest last.

/** Selection bonus from how an exercise has felt: target tension and pump up, low tension down. */
export function feedbackScore(entries) {
  const recent = (entries || []).slice(-4);
  if (!recent.length) return 0;
  const avg = (k) => recent.reduce((n, f) => n + (f[k] ?? 2), 0) / recent.length;
  return Math.round(((avg("tension") - 2) * 1.5 + (avg("pump") - 2) * 0.5) * 10) / 10;
}

/** Joint-pain flags in the recent entries (each costs `jointPainPenalty` in selection). */
export function jointPainFlags(entries) {
  return (entries || []).slice(-3).filter((f) => (f.jointPain ?? 0) > 0).length;
}

/** Two sessions in a row of low tension or joint pain → suggest a substitute. */
export function shouldSuggestSwap(entries) {
  const last = (entries || []).slice(-P.swapAfter);
  if (last.length < P.swapAfter) return null;
  if (last.every((f) => (f.jointPain ?? 0) > 0)) return "joint";
  if (last.every((f) => f.tension === 1)) return "tension";
  return null;
}

/**
 * A muscle that's never pumped or sore and hasn't progressed for 2+ weeks needs more:
 * +1–2 sets or harder effort. Soreness itself is never the target. [MI][JN]
 * @param {{ pump: number, soreNextDay?: number }[]} entries this muscle's recent feedback
 * @param {boolean} progressing whether loads or reps went up in the last 2 weeks
 */
export function needsMoreStimulus(entries, progressing) {
  const recent = (entries || []).slice(-4);
  if (recent.length < 2 || progressing) return false;
  return recent.every((f) => f.pump === 1 && !(f.soreNextDay > 0));
}
