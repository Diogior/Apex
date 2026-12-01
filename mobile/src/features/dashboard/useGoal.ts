import { router } from 'expo-router';
import { useEffect } from 'react';

import type { GoalView } from '@/domain';
import { useGoalView } from '@/features/plan/usePlan';
import { useAuthStore } from '@/state/auth';
import { acceptGoalOutcome, putReachedAway, setTarget, startGoal, useGoalStore } from '@/state/goal';
import { useProfileStore } from '@/state/profile';

export type GoalData = {
  view: GoalView;
  /** The goal is stored (so a target you set can be saved). */
  saved: boolean;
  setTarget: (lb: number) => void;
  useSuggested: () => void;
  /** Target reached: move to maintenance, closing this goal as completed. */
  goMaintain: () => void;
  /** Target reached and you want to keep going: put the card away (then set a new target). */
  keepGoing: () => void;
  changeGoal: () => void;
  /** You reviewed the new physique scan and accept the outcome: the goal is completed. */
  acceptOutcome: () => void;
};

/**
 * The Goal card's data and actions. Makes the first goal, and starts a new one whenever the goal in your profile
 * changes (on this phone, the web, or another phone), so the card always follows what you picked.
 */
export function useGoal(): GoalData | null {
  const web = useProfileStore((s) => s.web);
  const onboarded = useProfileStore((s) => s.onboarded);
  const status = useAuthStore((s) => s.status);
  const doc = useGoalStore((s) => s.doc);
  const pulled = useGoalStore((s) => s.pulled);
  const view = useGoalView();
  const goal = view.goal;
  const current = view.current;

  useEffect(() => {
    if (!onboarded || !web) return;
    if (doc) {
      if (doc.goal !== goal) startGoal(goal, current, 'revised');
      return;
    }
    // Signed out there is nothing to wait for; signed in, wait until the account's copy has been read.
    if (status === 'out' || (status === 'in' && pulled)) startGoal(goal, current);
  }, [onboarded, web, status, pulled, doc, goal, current]);

  if (!onboarded || !web) return null;
  return {
    view,
    saved: !!doc && doc.goal === goal,
    setTarget: (lb) => setTarget(lb),
    useSuggested: () => setTarget(null),
    goMaintain: () => {
      useProfileStore.getState().update({ goal: 'maintain' });
      startGoal('maintain', current, 'completed');
    },
    keepGoing: () => putReachedAway(),
    changeGoal: () => router.push('/more/profile'),
    acceptOutcome: () => acceptGoalOutcome(),
  };
}
