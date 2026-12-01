import { useMemo } from 'react';

import { goalView, planTargets, type EngineUser, type GoalView, type PlanTargets } from '@/domain';
import { useNow } from '@/features/dashboard/useNow';
import { useRebound } from '@/features/rebound/useRebound';
import { useGoalStore } from '@/state/goal';
import { useLegacyStore } from '@/state/legacy';
import { useScans } from '@/state/physique';
import { engineUser, useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';
import { useWeightEntries } from '@/state/weight';

// Your plan on the phone: one place that turns your onboarding answers and weigh-ins into the goal and the daily
// targets, so plan-ready, the macro bar, the meal planner, the Dashboard and Profile always show the same numbers.

/**
 * The goal as the Dashboard shows it: target, trend weight, state, ETA, body fat, and this week's calorie nudge. Judged
 * by the one validation engine from your weigh-ins, physique scans and (for a recomp) your lifts.
 */
export function useGoalView(): GoalView {
  const web = useProfileStore((s) => s.web);
  const doc = useGoalStore((s) => s.doc);
  const weights = useWeightEntries();
  const scans = useScans();
  const history = useSessionStore((s) => s.history);
  const legacy = useLegacyStore((s) => s.records);
  const now = useNow();
  return useMemo(
    () => goalView({ profile: engineUser(web) as EngineUser, doc, weights, scans, records: [...history, ...legacy], now }),
    [web, doc, weights, scans, history, legacy, now],
  );
}

/**
 * Today's training-day and rest-day targets, with this week's nudge. Null when the profile isn't complete.
 * While a rebound protocol is running, its phase sets the calories and macros instead (the same on every day, no
 * nudge), so every screen follows it.
 */
export function usePlanTargets(): PlanTargets | null {
  const web = useProfileStore((s) => s.web);
  const days = useProfileStore((s) => s.training.daysPerWeek);
  const { current, nudge } = useGoalView();
  const rebound = useRebound();
  return useMemo(() => {
    const plan = planTargets(engineUser(web) as EngineUser, { weightLb: current, daysPerWeek: days, adjustment: nudge });
    return plan && rebound ? { ...plan, adjustment: 0, average: rebound.targets.kcal, train: rebound.targets, rest: rebound.targets, cycling: false } : plan;
  }, [web, days, current, nudge, rebound]);
}
