import { getOnDemand, workoutToDay, type TrainingDay, type TrainingPhase, type Week } from '@/domain';
import type { SessionSource } from '@/features/session/logic';
import { useCustomStore } from '@/state/custom';
import { usePlan, useProgramStore } from '@/state/program';
import { LEVEL_LABEL, effortLine } from './format';
import { applySwaps } from './swaps';

export type WorkoutRef = {
  day: TrainingDay;
  context: string;
  /** This week's effort guidance (program days only). */
  effort: string | null;
  /** Week and day index, for Mark off (program days only). */
  markKey: [number, number] | null;
  source: SessionSource;
  week: Week | null;
  /** Cut / maintain / bulk, for progression. */
  phase: TrainingPhase;
};

/** Resolve `plan-<week>-<day>`, `od-<id>` or `cw-<id>` (a workout you built) to a workout, with the user's swaps applied. */
export function useWorkoutDay(id: string | undefined): WorkoutRef | null {
  const { plan, weeks } = usePlan();
  const swaps = useProgramStore((s) => s.swaps);
  const workouts = useCustomStore((s) => s.workouts);
  // Your own exercises feed the registry the day is built from, so rebuild when they change.
  useCustomStore((s) => s.exercises);
  const m = /^plan-(\d+)-(\d+)$/.exec(id ?? '');
  if (m) {
    const [w, d] = [Number(m[1]), Number(m[2])];
    const week = weeks[w];
    const day = week?.days[d];
    if (!day || day.rest) return null;
    return {
      day: applySwaps(day, swaps),
      context: `${plan.name} · Week ${week.number} · Day ${day.dayNumber}`,
      effort: effortLine(week.rir, week.type, week.effortModel),
      markKey: [w, d],
      source: { kind: 'plan', programId: plan.id, week: w, day: d },
      week,
      phase: plan.settings.phase,
    };
  }
  if (id?.startsWith('od-')) {
    const day = getOnDemand(id.slice(3));
    if (!day) return null;
    return { day, context: `On Demand · ${LEVEL_LABEL[day.level ?? 'beginner']}`, effort: null, markKey: null, source: { kind: 'od', id: day.key }, week: null, phase: plan.settings.phase };
  }
  if (id?.startsWith('cw-')) {
    const w = workouts.find((x) => x.id === id.slice(3));
    const day = w ? workoutToDay(w) : null;
    if (!w || !day) return null;
    return { day, context: 'My workout', effort: null, markKey: null, source: { kind: 'cw', id: w.id }, week: null, phase: plan.settings.phase };
  }
  return null;
}
