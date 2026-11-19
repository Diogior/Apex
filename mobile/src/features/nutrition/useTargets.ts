import { useMemo } from 'react';

import { dayTargets, type DayTargets, type EngineUser } from '@/domain';
import { usePlanTargets } from '@/features/plan/usePlan';
import { useRebound } from '@/features/rebound/useRebound';
import { engineUser, useProfileStore } from '@/state/profile';

/**
 * Training-day and rest-day targets from your plan (src/domain/plan): maintenance + your goal's calories + this week's
 * nudge, split by your training days. Falls back to a weight-based estimate while the profile is incomplete.
 */
export function useTargets(): DayTargets {
  const plan = usePlanTargets();
  const rebound = useRebound();
  const web = useProfileStore((s) => s.web);
  return useMemo(() => {
    if (plan) {
      const day = ({ kcal, p, c, f }: DayTargets['train']) => ({ kcal, p, c, f });
      return { train: day(plan.train), rest: day(plan.rest), cycling: plan.cycling, source: rebound ? 'rebound' : 'plan' };
    }
    return dayTargets(engineUser(web) as EngineUser);
  }, [plan, rebound, web]);
}
