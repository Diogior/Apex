// Workout logs (step 7e): your finished workouts, from your own phone records and the web app's
// older ones (read-only, tagged "Web"). Pure helpers; the screens live in app/workout/logs*.
import { getExercise, setsIn, totalVolumeKg, type FeedbackEntry, type RecordLike } from '@/domain';
import type { LegacyRecord } from '@/state/legacy';
import type { WorkoutRecord } from '@/features/session/logic';

export type LogExercise = {
  exerciseId: string;
  name?: string;
  /** Superset partner rows: the exercise they were nested under. */
  pairedWith?: string;
  note?: string;
  feedback?: FeedbackEntry;
  sets: { type?: string; kind?: string; reps: number; weightKg: number; techniqueStandard?: boolean; rir?: number; rirRated?: boolean; partialReps?: number }[];
};
/** Either kind of finished workout, read the same way for display. */
export type LogRecord = { id: string; ts: number; title: string; context?: string; durationSec: number; effort?: number | null; legacy?: boolean; exercises: LogExercise[] };

/** Phone records and the web app's older ones are both shaped for this read; only the fields below are used. */
export const asLogRecord = (r: WorkoutRecord | LegacyRecord): LogRecord => r as unknown as LogRecord;

export function findLogRecord(history: WorkoutRecord[], legacy: LegacyRecord[], id: string): LogRecord | null {
  const r = history.find((x) => x.id === id) ?? legacy.find((x) => x.id === id);
  return r ? asLogRecord(r) : null;
}

/** All records, newest first, optionally only the ones matching a program day's title. */
export function sortedLogs(history: WorkoutRecord[], legacy: LegacyRecord[], title?: string): LogRecord[] {
  const all = [...history.map(asLogRecord), ...legacy.map(asLogRecord)];
  const list = title ? all.filter((r) => r.title === title) : all;
  return list.sort((a, b) => b.ts - a.ts);
}

export type LogGroup = { label: string; ts: number; records: LogRecord[] };

const dayLabel = (ts: number) => new Date(ts).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

/** Logs grouped by calendar day, newest first. */
export function groupLogsByDay(records: LogRecord[]): LogGroup[] {
  const byDay = new Map<string, LogGroup>();
  for (const r of records) {
    const key = dayLabel(r.ts);
    const g = byDay.get(key);
    if (g) g.records.push(r);
    else byDay.set(key, { label: key, ts: r.ts, records: [r] });
  }
  return [...byDay.values()].sort((a, b) => b.ts - a.ts);
}

/** Sets and volume for one logged record (kg). */
export function logStats(r: LogRecord) {
  const asRecord = r as unknown as RecordLike;
  return { sets: setsIn(asRecord), volumeKg: totalVolumeKg([asRecord]) };
}

export type LoggedExercise = { exerciseId: string; name: string; lastTs: number; sessions: number };

/**
 * Catalog exercises you've logged at least once, newest first. Only catalog matches are listed
 * (the web app's older entries have no catalog id, so they can't open the Exercise library).
 */
export function loggedExercises(history: WorkoutRecord[]): LoggedExercise[] {
  const byId = new Map<string, LoggedExercise>();
  for (const r of [...history].sort((a, b) => a.ts - b.ts)) {
    for (const ex of r.exercises) {
      const cat = getExercise(ex.exerciseId);
      if (!cat) continue;
      const have = byId.get(ex.exerciseId);
      byId.set(ex.exerciseId, { exerciseId: ex.exerciseId, name: cat.name, lastTs: r.ts, sessions: (have?.sessions ?? 0) + 1 });
    }
  }
  return [...byId.values()].sort((a, b) => b.lastTs - a.lastTs);
}
