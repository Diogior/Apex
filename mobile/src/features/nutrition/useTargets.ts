import { useMemo } from 'react';

import { dayTargets, type DayTargets, type EngineUser } from '@/domain';
import { engineUser, useProfileStore } from '@/state/profile';
import { useWeightEntries } from '@/state/weight';

/**
 * Train and rest targets from the profile and the weigh-in log, the way the web app works them out:
 * the calorie engine uses your weight trend, not just the weight you entered once.
 */
export function useTargets(): DayTargets {
  const web = useProfileStore((s) => s.web);
  const weights = useWeightEntries();
  return useMemo(() => dayTargets(engineUser(web) as EngineUser, { weightLog: weights.map((e) => ({ ts: e.ts, weight: e.lb })) }), [web, weights]);
}
