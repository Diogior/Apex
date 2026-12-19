// Finished workouts grouped by the plan week they belong to, for adaptive volume and
// reactive deloads (roadmap T3). New records carry `plan`; older ones are matched by their
// `plan-W-D` route id and the program's name at the start of their context line.
import type { WorkoutRecord } from '@/features/session/logic';

export type PlanRun = {
  programId: string;
  programName: string;
  /** When the user started this program (records before it belong to an earlier run). */
  startedAt?: number;
  /** The last "restart from week N": records for week N on, from before it, no longer count. */
  restart?: { fromWeek: number; ts: number } | null;
};

const ROUTE = /^plan-(\d+)-(\d+)$/;

/** The plan week and day a record was, or null when it wasn't a day of this program. */
export function planSlot(r: WorkoutRecord, run: PlanRun): { week: number; day: number } | null {
  if (r.plan) return r.plan.programId === run.programId ? { week: r.plan.week, day: r.plan.day } : null;
  const m = ROUTE.exec(r.ref ?? '');
  if (!m || !r.context?.startsWith(`${run.programName} ·`)) return null;
  return { week: Number(m[1]), day: Number(m[2]) };
}

/** Records per plan week (`weekCount` entries); for a repeated day only the latest counts. */
export function planRecords(history: WorkoutRecord[], run: PlanRun, weekCount: number): WorkoutRecord[][] {
  const latest = new Map<string, { week: number; r: WorkoutRecord }>();
  for (const r of history) {
    const slot = planSlot(r, run);
    if (!slot || slot.week >= weekCount) continue;
    if (r.ts < (run.startedAt ?? 0)) continue;
    if (run.restart && slot.week >= run.restart.fromWeek && r.ts < run.restart.ts) continue;
    const key = `${slot.week}-${slot.day}`;
    const have = latest.get(key);
    if (!have || have.r.ts < r.ts) latest.set(key, { week: slot.week, r });
  }
  const out: WorkoutRecord[][] = Array.from({ length: weekCount }, () => []);
  for (const { week, r } of latest.values()) out[week].push(r);
  for (const list of out) list.sort((a, b) => a.ts - b.ts);
  return out;
}
