import { useMemo } from 'react';

import {
  addDays,
  computeMedals,
  goalsReached,
  dotGrid,
  heatmap,
  lifetimeStats,
  pastRings,
  phoneTrends,
  realWeighIns,
  type Dot,
  type Heatmap,
  type Lifetime,
  type MedalsResult,
  type Trend,
} from '@/domain';
import { useCheckInStore } from '@/state/checkins';
import { useGoalStore } from '@/state/goal';
import { today } from '@/state/nutrition';
import { useProfileStore } from '@/state/profile';
import { useProgramStore } from '@/state/program';
import { useWeightEntries } from '@/state/weight';
import { useDashboard, type DashboardData } from './useDashboard';
import { useNow } from './useNow';
import { useRecordFinished } from './useRecordFinished';

export type ProgressData = DashboardData & {
  stats: {
    heat: Heatmap;
    weighStreak: MedalsResult['streaks']['weigh'];
    foodDots: Dot[];
    workoutDots: Dot[];
    foodThisWeek: number;
    workoutsThisWeek: number;
    trends: Trend[];
    lifetime: Lifetime;
    medals: MedalsResult;
  };
};

/** The Dashboard's data plus everything 6b adds: heatmap, habits, trends, lifetime stats, medals and XP. */
export function useProgress(): ProgressData {
  const dash = useDashboard();
  useRecordFinished();
  const now = useNow();
  const todayKey = today();
  const weights = useWeightEntries();
  const goal = useProfileStore((s) => s.web?.goal);
  const frequency = useProfileStore((s) => s.training.daysPerWeek);
  const finished = useProgramStore((s) => s.finished);
  const goalDoc = useGoalStore((s) => s.doc);
  const checkIns = useCheckInStore((s) => s.entries);
  const { records, index, trainGoal, rings } = dash;

  const stats = useMemo(() => {
    const foodDays = new Set(index.food.keys());
    const workoutDays = new Set(index.workouts.keys());
    const real = realWeighIns(weights);
    const programsFinished = Object.keys(finished).length;

    // A perfect day closed all three rings. A closed Train ring needs a workout, so only days with both food and a workout can qualify.
    let perfectDays = rings.allClosed ? 1 : 0;
    for (const date of foodDays) {
      if (date >= todayKey || !workoutDays.has(date)) continue;
      const r = pastRings({ date, trained: true, food: index.food.get(date), weighed: index.weighDays.has(date), checkInTimes: index.checkInTimes, goal: trainGoal });
      if (r.allClosed) perfectDays++;
    }

    const medals = computeMedals({ records, weighDays: index.weighDays, foodDays, perfectDays, checkIns: Object.keys(checkIns).length, programsFinished, goalsReached: goalsReached(goalDoc), frequency, today: todayKey });
    const weekAgo = addDays(todayKey, -6);
    return {
      heat: heatmap(index.weighDays, todayKey),
      weighStreak: medals.streaks.weigh,
      foodDots: dotGrid(foodDays, todayKey, 30),
      workoutDots: dotGrid(workoutDays, todayKey, 30),
      foodThisWeek: [...foodDays].filter((d) => d >= weekAgo && d <= todayKey).length,
      workoutsThisWeek: [...workoutDays].filter((d) => d >= weekAgo && d <= todayKey).length,
      trends: phoneTrends({
        now,
        weights: real,
        proteinByDay: Object.fromEntries([...index.food].map(([d, f]) => [d, f.p])),
        proteinTarget: trainGoal.p,
        records,
        goal,
      }),
      lifetime: lifetimeStats({ records, foodDays: foodDays.size, programsFinished, now }),
      medals,
    };
  }, [index, weights, finished, goalDoc, rings.allClosed, trainGoal, records, checkIns, frequency, todayKey, now, goal]);

  return { ...dash, stats };
}
