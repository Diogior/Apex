// Workout totals over the phone's records, plus the web app's older workouts read as light "legacy" records.
// Phone records keep set weights in kg ({ type, reps, weightKg }); the web app logged pounds.

const LB_PER_KG = 2.20462;

/** A set that counts: not a warm-up, with reps. */
export const isWorkingSet = (s) => s && s.type !== 'WRM' && Number(s.reps) > 0;

/**
 * Drop sets, rest-pause and myo-rep mini-sets. The plan's volume targets don't count them
 * (countsTowardVolume: false), so weekly volume leaves them out unless the user opts in.
 */
export const isIntensifier = (s) => !!s && (s.type === 'DRP' || s.type === 'RPS' || s.kind === 'dropSet' || s.kind === 'restPause' || s.kind === 'myoRep');

export function totalSets(records) {
  return records.reduce((n, r) => n + r.exercises.reduce((m, ex) => m + ex.sets.filter(isWorkingSet).length, 0), 0);
}

/** Total weight lifted over every working set, in kilograms. */
export function totalVolumeKg(records) {
  return records.reduce((v, r) => v + r.exercises.reduce((w, ex) => w + ex.sets.filter(isWorkingSet).reduce((a, s) => a + (Number(s.weightKg) || 0) * Number(s.reps), 0), 0), 0);
}

/** Working sets in one record. */
export const setsIn = (r) => r.exercises.reduce((m, ex) => m + ex.sets.filter(isWorkingSet).length, 0);

/**
 * The web app's training history (apex_training_v2.history) as records the Dashboard can count.
 * They are not used for the logger's next-load suggestions, which only use phone records.
 */
export function legacyWorkouts(history) {
  if (!Array.isArray(history)) return [];
  const out = [];
  for (const h of history) {
    const ts = Number(h?.ts);
    if (!Number.isFinite(ts) || ts <= 0) continue;
    const exercises = (h.completedExercises || []).map((ex) => ({
      exerciseId: String(ex.name ?? 'exercise'),
      name: String(ex.name ?? 'Exercise'),
      primary: '',
      role: 'compound',
      sets: (ex.loggedSets || [])
        .filter((s) => Number(s.reps) > 0)
        .map((s) => ({ type: 'WRK', reps: Number(s.reps), weightKg: Math.round(((Number(s.weight) || 0) / LB_PER_KG) * 100) / 100 })),
    }));
    out.push({
      id: `lg_${ts}`,
      ref: 'web',
      ts,
      title: String(h.dayKey ?? 'Workout').replace(/_/g, ' '),
      context: 'Web app',
      durationSec: Math.max(0, Math.round(Number(h.duration) || 0)),
      effort: Number.isFinite(Number(h.effort)) ? Number(h.effort) : null,
      exercises,
      legacy: true,
    });
  }
  return out;
}
