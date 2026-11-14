import { useMemo } from 'react';

import { nutritionFeedback, progress, sumMacros, targetFor, type Macros, type NutritionEntry, type Nudge, type Progress } from '@/domain';
import { usePlan, useProgramStore } from '@/state/program';
import { entriesOn, today, useNutritionStore, type DayType } from '@/state/nutrition';
import { useTargets } from './useTargets';

export type DayView = {
  date: string;
  entries: NutritionEntry[];
  isTrainDay: boolean;
  /** The program schedule says rest, train, or the user has overridden it. */
  dayType: DayType;
  cycling: boolean;
  goal: Macros;
  progress: Progress;
  /** Nudges for the day so far (shown after a log). */
  nudges: Nudge[];
};

/** Today's targets, entries and progress for a date. Past and future days default to a training day. */
export function useDay(date: string): DayView {
  const entries = useNutritionStore((s) => s.entries);
  const override = useNutritionStore((s) => s.dayType[date]);
  const { weeks } = usePlan();
  const weekIndex = useProgramStore((s) => s.weekIndex);
  const dayIndex = useProgramStore((s) => s.dayIndex);

  const targets = useTargets();
  const scheduled = date === today() ? !weeks[weekIndex]?.days[dayIndex]?.rest : true;
  const dayType: DayType = override ?? (scheduled ? 'train' : 'rest');
  const isTrainDay = dayType === 'train';
  const goal = targetFor(targets, isTrainDay);
  const list = useMemo(() => entriesOn(entries, date), [entries, date]);
  const eaten = useMemo(() => sumMacros(list), [list]);
  const prog = useMemo(() => progress(eaten, goal), [eaten, goal]);
  const nudges = useMemo(() => nutritionFeedback(eaten, goal), [eaten, goal]);
  return { date, entries: list, isTrainDay, dayType, cycling: targets.cycling, goal, progress: prog, nudges };
}
