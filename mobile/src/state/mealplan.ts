import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import {
  emptyMealPlan,
  normalizePlanSettings,
  planChooseFood,
  planLockMeal,
  planNewDay,
  planRerollMeal,
  planResetMeal,
  planUnlockMeal,
  type MealPlan,
  type PlanDayType,
  type PlanMeal,
  type PlanSettings,
  type PlanSlot,
  type PlanVersion,
} from '@/domain';

// The meal plan on the phone: your planner settings and the edits you made to meals (swaps, locks, re-rolls).
// Only edits are stored; the foods and portions are rebuilt from the day's targets each time.
// One Firestore doc (apex_mealplan_v1) holds it; the newest `updatedAt` wins as a whole.

export type MealPlanDoc = { v: 1; settings: PlanSettings; plan: MealPlan; updatedAt: number };

type State = {
  /** null until the planner has been set up. */
  settings: PlanSettings | null;
  /** Show the plan's meals on the Nutrition timeline. A view setting for this phone: it is not synced. */
  showPlan: boolean;
  setShowPlan: (on: boolean) => void;
  plan: MealPlan;
  updatedAt: number;
  dirty: boolean;
  /** First setup, or saving the settings sheet. Changing the meal count or times clears your meal edits. */
  saveSettings: (s: Partial<PlanSettings>) => void;
  chooseFood: (key: string, built: PlanMeal, slot: PlanSlot, foodId: string) => void;
  lock: (key: string, built: PlanMeal) => void;
  unlock: (key: string) => void;
  reroll: (key: string) => void;
  reset: (key: string) => void;
  /** New foods for one day plan; locked meals stay. */
  newDay: (dayType: PlanDayType, version: PlanVersion) => void;
  /** Take a pulled doc as the whole state, without pushing it back. */
  adopt: (doc: MealPlanDoc) => void;
  clearDirty: () => void;
  clear: () => void;
};

const EMPTY = { settings: null, showPlan: false, plan: emptyMealPlan(), updatedAt: 0, dirty: false };
const stamp = () => ({ updatedAt: Date.now(), dirty: true });

export const useMealPlanStore = create<State>()(
  persist(
    (set) => ({
      ...EMPTY,
      setShowPlan: (on) => set({ showPlan: on }),
      saveSettings: (patch) =>
        set((s) => {
          const next = normalizePlanSettings({ ...(s.settings ?? {}), ...patch });
          const shape = (x: PlanSettings | null) => JSON.stringify(x && [x.meals, x.hours]);
          return { settings: next, plan: s.settings && shape(s.settings) !== shape(next) ? { ...s.plan, meals: {} } : s.plan, ...stamp() };
        }),
      chooseFood: (key, built, slot, foodId) => set((s) => ({ plan: planChooseFood(s.plan, key, built, slot, foodId), ...stamp() })),
      lock: (key, built) => set((s) => ({ plan: planLockMeal(s.plan, key, built), ...stamp() })),
      unlock: (key) => set((s) => ({ plan: planUnlockMeal(s.plan, key), ...stamp() })),
      reroll: (key) => set((s) => ({ plan: planRerollMeal(s.plan, key), ...stamp() })),
      reset: (key) => set((s) => ({ plan: planResetMeal(s.plan, key), ...stamp() })),
      newDay: (dayType, version) => set((s) => ({ plan: planNewDay(s.plan, dayType, version), ...stamp() })),
      adopt: (doc) => set({ settings: normalizePlanSettings(doc.settings), plan: { ...emptyMealPlan(), ...doc.plan }, updatedAt: doc.updatedAt, dirty: false }),
      clearDirty: () => set({ dirty: false }),
      clear: () => set({ ...EMPTY, plan: emptyMealPlan() }),
    }),
    {
      name: 'apex.mealplan.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ settings, showPlan, plan, updatedAt, dirty }) => ({ settings, showPlan, plan, updatedAt, dirty }),
    },
  ),
);

export const mealPlanDoc = (s: Pick<State, 'settings' | 'plan' | 'updatedAt'>): MealPlanDoc | null => (s.settings ? { v: 1, settings: s.settings, plan: s.plan, updatedAt: s.updatedAt } : null);
