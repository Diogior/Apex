// Weekly working sets per muscle, for the Dashboard's volume card (step 7e).
//
// Counts come only from the user's own logged workouts — never the web engine's muscle-detection
// or its fixed MEV/MRV table (judged under step 7e and rejected: see docs/step7-kept-features.md).
// The landmarks and this week's target instead come from trainingConfig.js, the same file the
// program generator itself reads, so the card always agrees with the program.
import { getExercise } from '../programs/custom.js';
import { MUSCLE_LABELS } from '../programs/exercises.js';
import { TRAINING_CONFIG as C } from '../programs/trainingConfig.js';
import { isIntensifier, isWorkingSet } from './workouts.js';

/** This phase's low/high weekly-set landmarks for a muscle (trainingConfig.js §5, the generator's own numbers). */
export function volumeRange(muscle, phase) {
  const V = C.volume;
  return V.muscleRange[muscle]?.[phase] ?? V.phaseRange[phase] ?? V.phaseRange.maintain;
}

/**
 * Working sets per muscle logged in the window before `now`: 1 for each primary muscle, 0.5 for
 * each secondary (the same weighting the generator uses), warm-ups excluded. Records with no
 * catalog exercise id (the web app's older workouts) are skipped rather than guessed at.
 * Drop sets and rest-pause/myo-rep mini-sets count only with `countIntensifiers` (a user setting).
 * @param {{ countIntensifiers?: boolean }} [opts]
 */
export function loggedVolume(records, now, windowDays = 7, opts = {}) {
  const counts = (s) => isWorkingSet(s) && (opts.countIntensifiers || !isIntensifier(s));
  const cutoff = now - windowDays * 86400000;
  const out = {};
  for (const r of records) {
    if (r.ts < cutoff || r.ts > now) continue;
    for (const ex of r.exercises) {
      const cat = getExercise(ex.exerciseId);
      if (!cat) continue;
      const n = ex.sets.filter(counts).length;
      if (!n) continue;
      for (const m of cat.primary) out[m] = (out[m] ?? 0) + n;
      for (const m of cat.secondary) out[m] = (out[m] ?? 0) + n * C.volume.secondaryWeight;
    }
  }
  return out;
}

/**
 * Weekly volume per muscle against the plan. Only muscles this week trains, or that have logged
 * sets, are included, sorted most-concerning first: no sets logged for a trained muscle, then
 * under the low landmark, then over the high one, then on target.
 */
export function weeklyVolumeStatus({ logged, targets, phase }) {
  const muscles = new Set([...Object.keys(targets || {}), ...Object.keys(logged || {})]);
  const rank = { none: 0, under: 1, over: 2, ok: 3 };
  const rows = [...muscles].map((m) => {
    const sets = Math.round((logged?.[m] ?? 0) * 10) / 10;
    const target = Math.round(targets?.[m] ?? 0);
    const [lo, hi] = volumeRange(m, phase);
    let status = 'ok';
    if (target > 0 && sets === 0) status = 'none';
    else if (sets < lo) status = 'under';
    else if (sets > hi) status = 'over';
    return { muscle: m, label: MUSCLE_LABELS[m] ?? m, sets, target, lo, hi, status };
  });
  return rows.sort((a, b) => rank[a.status] - rank[b.status] || b.sets - a.sets);
}
