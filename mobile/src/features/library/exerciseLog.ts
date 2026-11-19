import { e1rm, type FeedbackEntry } from '@/domain';
import type { HistorySet, WorkoutRecord } from '@/features/session/logic';

export type ExerciseLogEntry = { ts: number; sets: HistorySet[]; bestE1rmKg: number; note?: string; feedback?: FeedbackEntry };

/** Your logged sets, notes and feedback for one exercise, newest first (the Exercise library's history). */
export function exerciseLog(history: WorkoutRecord[], exerciseId: string, limit = 10): ExerciseLogEntry[] {
  return [...history]
    .sort((a, b) => b.ts - a.ts)
    .map((r) => {
      const ex = r.exercises.find((e) => e.exerciseId === exerciseId);
      if (!ex || !ex.sets.length) return null;
      const work = ex.sets.filter((s) => s.type !== 'WRM' && s.weightKg > 0 && s.reps > 0);
      const bestE1rmKg = Math.max(0, ...work.map((s) => e1rm(s.weightKg, s.reps)));
      return { ts: r.ts, sets: ex.sets, bestE1rmKg, note: ex.note, feedback: ex.feedback };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, limit);
}
