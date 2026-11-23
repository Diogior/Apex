import { getExercise, type TrainingDay } from '@/domain';

/** Apply the user's "Swap all" choices to a generated day (the plan itself is regenerated, never stored). */
export function applySwaps(day: TrainingDay, swaps: Record<string, string>): TrainingDay {
  if (!Object.keys(swaps).length) return day;
  return {
    ...day,
    series: day.series.map((s) => ({
      ...s,
      exercises: s.exercises.map((ex) => {
        const to = getExercise(swaps[ex.exerciseId]);
        return to ? { ...ex, exerciseId: to.id, name: to.name, primary: to.primary[0], primaryMuscles: to.primary, secondary: to.secondary, equipmentType: to.equipment, cues: to.cues } : ex;
      }),
    })),
  };
}
