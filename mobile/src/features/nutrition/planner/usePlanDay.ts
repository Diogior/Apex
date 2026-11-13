import { useMemo } from 'react';

import { buildPlanDay, pendingPlanMeals, planVersionFor, type LibraryFood, type PlanDay, type PlanMeal, type PlanSettings } from '@/domain';
import { useFoodsStore } from '@/state/foods';
import { useMealPlanStore } from '@/state/mealplan';
import { today } from '@/state/nutrition';
import type { DayView } from '../useDay';

export type PlanForDay = {
  settings: PlanSettings | null;
  library: LibraryFood[];
  /** The day's whole plan, or null when the plan is off, not set up, or the day is in the past. */
  built: PlanDay | null;
  /** The planned meals not yet logged. */
  pending: PlanMeal[];
};

/**
 * The plan for the day on the Nutrition timeline. It uses the same day type and goals as the macro bar,
 * so the plan and the bar always agree. Past days show no plan: it is for what is still ahead.
 */
export function usePlanDay(date: string, day: DayView): PlanForDay {
  const settings = useMealPlanStore((s) => s.settings);
  const plan = useMealPlanStore((s) => s.plan);
  const showPlan = useMealPlanStore((s) => s.showPlan);
  const saved = useFoodsStore((s) => s.saved);
  const created = useFoodsStore((s) => s.created);
  const library = useMemo(() => [...saved, ...created], [saved, created]);

  const live = !!settings && showPlan && date >= today();
  const built = useMemo(
    () => (live && settings ? buildPlanDay({ settings, plan, dayType: day.dayType, version: planVersionFor(date, settings.rotate), target: day.goal, library }) : null),
    [live, settings, plan, day.dayType, day.goal, date, library],
  );
  const pending = useMemo(() => (built ? pendingPlanMeals(built.meals, day.entries, date) : []), [built, day.entries, date]);
  return { settings, library, built, pending };
}
