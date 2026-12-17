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

/** A set whose reps-in-reserve the user picked (not the pre-filled target). */
const rated = (s) => s.rirRated === true && typeof s.rir === "number";
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const oneDp = (x) => Math.round(x * 10) / 10;

/** Average reps left on the rated sets, or null. */
export function ratedRir(sets) {
  return mean((sets || []).filter(rated).map((s) => s.rir));
}

/** Average of (reps left − target) on rated sets: positive means easier than planned. */
export function rirGap(sets, fallbackTarget) {
  return mean(
    (sets || [])
      .filter(rated)
      .map((s) => s.rir - (s.rirTarget ?? fallbackTarget))
      .filter(Number.isFinite),
  );
}

/** Finished workouts with at least one rated set: RIR steers targets once there are enough. */
export function ratedSessionCount(records) {
  return (records || []).filter((r) => (r.exercises || []).some((ex) => (ex.sets || []).some(rated))).length;
}

export const rirTrusted = (records) => ratedSessionCount(records) >= P.rir.minRatedSessions;

/** e1RM using reps to failure (reps + rated RIR) when the set was rated: a closer estimate for warm-ups. */
export function e1rmRir(load, reps, rir) {
  return e1rm(load, reps + (typeof rir === "number" ? rir : 0));
}

/**
 * Next-session target for one exercise (§8.1), with the reason behind it (roadmap G12).
 * - Top of range ≥ 8: double progression. Add reps at the same load until every
 *   working set reaches the top, then add the smallest jump and reset to the bottom.
 * - Top of range < 8 (strength work, top sets): add load once the rep target is hit.
 * - When the last two sessions show no rep or load gain, give a technique target.
 * Once the user's RIR ratings are trusted (`ex.rirTrusted`, G2):
 * - sets far easier than planned → a bigger jump, or a push for more reps;
 * - the reps hit but far closer to failure than planned → hold the load;
 * - reps falling at the same load while the sets felt harder → "fatigue", not technique.
 *
 * @param {{ repRange: [number, number], equipment: string, phase: string, unit: "kg"|"lbs", targetRir?: number, rirTrusted?: boolean }} ex
 * @param {{ reps: number, load: number, type?: string, kind?: string, rir?: number, rirRated?: boolean, rirTarget?: number }[]} sets this session's sets
 * @param {{ reps: number, load: number, rir?: number, rirRated?: boolean }[] | null} [previous] last session's sets, for stall detection
 * @returns {{ kind: "up"|"reps"|"hold"|"technique"|"fatigue", load: number, text: string, reason: string } | null}
 */
export function nextTarget(ex, sets, previous = null) {
  const done = sets.filter((s) => isStraight(s) && s.load > 0);
  if (!ex.repRange || !done.length) return null;
  const [lo, hi] = ex.repRange;
  const load = half(Math.max(...done.map((s) => s.load)));
  const atLoad = done.filter((s) => half(s.load) === load);
  const inc = loadIncrement(ex.equipment, ex.unit, ex.phase);
  const w = (x) => `${half(x)} ${ex.unit}`;
  const double = hi >= P.doubleProgressionMinTop;
  const R = P.rir;
  const gap = ex.rirTrusted ? rirGap(atLoad, ex.targetRir) : null;
  const left = ratedRir(atLoad);
  const target = mean(atLoad.filter(rated).map((s) => s.rirTarget ?? ex.targetRir).filter(Number.isFinite));
  const effort = left !== null && target !== null ? `about ${oneDp(left)} reps left against a target of ${oneDp(target)}` : "";
  const goal = double ? `${hi} reps on every set` : `${lo} reps on every set`;
  const jump = (n, reason) => ({
    kind: "up",
    load: load + inc * n,
    text: `+${inc * n} ${ex.unit} next time (${w(load + inc * n)})${double ? `, back to ${lo} reps` : ""}`,
    reason,
  });

  const hitTarget = double ? atLoad.every((s) => s.reps >= hi) : atLoad.every((s) => s.reps >= lo);
  if (hitTarget) {
    if (gap !== null && gap <= -R.hardBy) {
      return { kind: "hold", load, text: `Hold ${w(load)} and own those reps`, reason: `You hit ${goal}, but with ${effort}: closer to failure than planned. Make this weight feel easier before adding more.` };
    }
    if (gap !== null && gap >= R.easyBy && ex.phase !== "cut") return jump(R.bigJump, `You hit ${goal} with ${effort}, so a bigger jump.`);
    return jump(1, `You hit ${goal} at ${w(load)}.`);
  }

  // Stalled: same load as last time and no more total reps.
  const prev = (previous || []).filter((s) => isStraight(s) && s.load > 0);
  if (prev.length) {
    const prevLoad = half(Math.max(...prev.map((s) => s.load)));
    const prevAt = prev.filter((s) => half(s.load) === prevLoad);
    const prevReps = prevAt.reduce((n, s) => n + s.reps, 0);
    const reps = atLoad.reduce((n, s) => n + s.reps, 0);
    if (prevLoad === load && reps <= prevReps) {
      const prevLeft = ratedRir(prevAt);
      const harder = ex.rirTrusted && left !== null && ((prevLeft !== null && left < prevLeft) || (gap !== null && gap <= -1));
      if (reps < prevReps && harder) {
        return {
          kind: "fatigue",
          load,
          text: `Hold ${w(load)} and recover well`,
          reason: `Reps fell from ${prevReps} to ${reps} at the same weight and the sets felt harder. That's fatigue, not technique. If it happens again, this muscle needs fewer sets for a while.`,
        };
      }
      return { kind: "technique", load, text: `Hold ${w(load)}: lower over 3 seconds and pause 1 second in the stretch. Same weight, harder reps.`, reason: `No more reps than last time at ${w(load)}.` };
    }
  }
  if (atLoad.some((s) => s.reps < lo)) return { kind: "hold", load, text: `Hold ${w(load)} and build back to ${lo}+ reps`, reason: `Some sets fell below ${lo} reps.` };
  if (gap !== null && gap >= R.easyBy) {
    return { kind: "reps", load, text: double ? `Same weight, chase ${hi} reps and take sets closer to the target effort` : `Same weight, hit ${lo} on every set and push closer to the target effort`, reason: `Sets ended with ${effort}: there were more reps in there.` };
  }
  return { kind: "reps", load, text: double ? `Same weight, chase ${hi} reps` : `Same weight, hit ${lo} on every set`, reason: `Not every set reached ${double ? hi : lo} reps yet.` };
}

/**
 * How close an RIR guess was, from a calibration set taken to failure (G1): `beyond` is the
 * reps done past where the user would normally have stopped for `target` reps left.
 * @returns {{ verdict: "accurate"|"under"|"over", text: string }}
 */
export function calibrationVerdict(target, beyond) {
  const off = beyond - target;
  if (Math.abs(off) <= P.calibration.tolerance) return { verdict: "accurate", text: `Spot on: you aimed for ${target} left and had ${beyond}. Your ratings can be trusted.` };
  if (off > 0) return { verdict: "under", text: `You had ${beyond} reps left where you'd usually stop, not ${target}. Take your sets closer to failure.` };
  return { verdict: "over", text: `You had only ${beyond} left where you'd usually stop, not ${target}. You're closer to failure than you think: stop a rep or two earlier.` };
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
