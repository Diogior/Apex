import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { acceptOutcome, changeGoal, dismissReached, newGoal, setGoalTarget, type GoalDoc } from '@/domain';

// Your goal: when it started, at what weight, your own target if you set one, and the goals before it.
// The goal itself (lean bulk, cut…) is the one you picked in onboarding; this only remembers the journey.
// Synced as one document, apex_goal_v2 (see data/goalSync.ts). The web app's old goal documents are not used.

type GoalState = {
  doc: GoalDoc | null;
  dirty: boolean;
  /** The account's copy has been read this session, so a first goal is never made over the top of one that's there. */
  pulled: boolean;
  set: (doc: GoalDoc) => void;
  /** Take the account's copy: nothing is marked to push. */
  adopt: (doc: GoalDoc | null) => void;
  markDirty: () => void;
  /** Clears the flag only if the goal hasn't changed since it was pushed. */
  clearDirty: (pushed: GoalDoc) => void;
  markPulled: (pulled: boolean) => void;
  reset: () => void;
};

export const useGoalStore = create<GoalState>()(
  persist(
    (set) => ({
      doc: null,
      dirty: false,
      pulled: false,
      set: (doc) => set({ doc, dirty: true }),
      adopt: (doc) => set({ doc }),
      markDirty: () => set({ dirty: true }),
      clearDirty: (pushed) => set((s) => (s.doc === pushed ? { dirty: false } : s)),
      markPulled: (pulled) => set({ pulled }),
      reset: () => set({ doc: null, dirty: false, pulled: false }),
    }),
    { name: 'apex.goal.v2', storage: createJSONStorage(() => kv), partialize: ({ doc, dirty }) => ({ doc, dirty }) },
  ),
);

// ── Actions on your goal (they read the clock, so they live here rather than in a component) ──

/** Start a goal: a new one, or the next one after the current, which is closed with `outcome`. */
export function startGoal(goal: string, weightLb: number, outcome: 'completed' | 'revised' = 'revised') {
  const doc = useGoalStore.getState().doc;
  useGoalStore.getState().set(doc ? changeGoal(doc, goal, weightLb, outcome, Date.now()) : newGoal(goal, weightLb, Date.now()));
}

/** Your own target in pounds, or null for the suggested one. Only for the goal that is stored. */
export function setTarget(lb: number | null) {
  const doc = useGoalStore.getState().doc;
  if (doc) useGoalStore.getState().set(setGoalTarget(doc, lb, Date.now()));
}

/** Put the "target reached" card away for this target. */
export function putReachedAway() {
  const doc = useGoalStore.getState().doc;
  if (doc) useGoalStore.getState().set(dismissReached(doc, Date.now()));
}

/** You reviewed the physique outcome and accept it: the goal is completed. */
export function acceptGoalOutcome() {
  const doc = useGoalStore.getState().doc;
  if (doc) useGoalStore.getState().set(acceptOutcome(doc, Date.now()));
}
