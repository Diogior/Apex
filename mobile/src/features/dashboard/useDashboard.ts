import { useMemo } from 'react';

import {
  addDays,
  checkedInWithin,
  computeRings,
  nextAction,
  pastRings,
  realWeighIns,
  setsIn,
  sumMacros,
  targetFor,
  totalSets,
  totalVolumeKg,
  type NextAction,
  type NutritionEntry,
  type RecordLike,
  type Rings,
} from '@/domain';
import { useDay } from '@/features/nutrition/useDay';
import { useNow } from './useNow';
import { useTargets } from '@/features/nutrition/useTargets';
import { useCheckInStore, useLastCheckIn } from '@/state/checkins';
import { useLegacyStore } from '@/state/legacy';
import { today, useNutritionStore } from '@/state/nutrition';
import { useProfileStore } from '@/state/profile';
import { dayId, usePlan, useProgramStore } from '@/state/program';
import { useSessionStore } from '@/state/session';
import { useWeightEntries } from '@/state/weight';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const noonOf = (date: string) => new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8)), 12).getTime();
export const dateOfTs = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The days things happened on, built once so the Dashboard can look any day up quickly. */
export type DayIndex = {
  /** Food totals for each day with food logged. */
  food: Map<string, { p: number; kcal: number }>;
  /** Workouts by day. */
  workouts: Map<string, RecordLike[]>;
  /** Days with a weigh-in you made (the starting weight doesn't count). */
  weighDays: Set<string>;
  checkInTimes: number[];
};

export type WeekDot = { date: string; letter: string; rings: Rings; isToday: boolean };

export type DashboardData = {
  rings: Rings;
  week: WeekDot[];
  next: NextAction;
  program: {
    name: string;
    phase: string;
    weekNumber: number;
    weekCount: number;
    days: { title: string; rest: boolean; done: boolean; today: boolean }[];
  };
  totals: { volumeKg: number; sets: number };
  /** Every workout the Dashboard counts: this phone's and the web app's. */
  records: RecordLike[];
  index: DayIndex;
  /** The train-day goal, used to judge past days. */
  trainGoal: { p: number; kcal: number };
};

/** Everything the Dashboard shows, worked out from the stores. */
export function useDashboard(): DashboardData {
  const now = useNow();
  const todayKey = today();
  const day = useDay(todayKey);
  const targets = useTargets();
  const { plan, weeks } = usePlan();
  const { weekIndex, dayIndex, completed } = useProgramStore();
  const history = useSessionStore((s) => s.history);
  const active = useSessionStore((s) => s.active);
  const legacy = useLegacyStore((s) => s.records);
  const weights = useWeightEntries();
  const lastCheckIn = useLastCheckIn();
  const checkIns = useCheckInStore((s) => s.entries);
  const entries = useNutritionStore((s) => s.entries);
  const onboarded = useProfileStore((s) => s.onboarded);

  const records = useMemo<RecordLike[]>(() => [...history, ...legacy], [history, legacy]);
  const index = useMemo<DayIndex>(() => {
    const byDay = new Map<string, NutritionEntry[]>();
    for (const e of Object.values(entries)) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
    const food = new Map<string, { p: number; kcal: number }>();
    for (const [date, list] of byDay) {
      const m = sumMacros(list);
      food.set(date, { p: m.p, kcal: m.kcal });
    }
    const workouts = new Map<string, RecordLike[]>();
    for (const r of records) {
      const d = dateOfTs(r.ts);
      workouts.set(d, [...(workouts.get(d) ?? []), r]);
    }
    return { food, workouts, weighDays: new Set(realWeighIns(weights).map((w) => w.date)), checkInTimes: Object.values(checkIns).map((c) => c.ts) };
  }, [entries, records, weights, checkIns]);

  return useMemo(() => {
    const week = weeks[Math.min(weekIndex, weeks.length - 1)];
    const todayDay = week?.days[dayIndex];
    const trainGoal = targetFor(targets, true);

    const ringsFor = (date: string, isToday: boolean): Rings => {
      const trainedThatDay = index.workouts.get(date) ?? [];
      const food = index.food.get(date);
      if (!isToday) return pastRings({ date, trained: trainedThatDay.length > 0, food, weighed: index.weighDays.has(date), checkInTimes: index.checkInTimes, goal: trainGoal });
      return computeRings({
        train: {
          rest: !!todayDay?.rest,
          plannedSets: todayDay && !todayDay.rest ? todayDay.stats.sets : 0,
          setsDone: trainedThatDay.reduce((n, r) => n + setsIn(r), 0),
          complete: !!completed[dayId(weekIndex, dayIndex)],
        },
        fuel: { protein: food?.p ?? 0, proteinTarget: day.goal.p, kcal: food?.kcal ?? 0, kcalTarget: day.goal.kcal },
        track: { weighedIn: index.weighDays.has(date), foodLogged: !!food, checkedIn: checkedInWithin(index.checkInTimes, noonOf(date)) },
      });
    };

    const rings = ringsFor(todayKey, true);
    const weekDots: WeekDot[] = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(todayKey, i - 6);
      return { date, letter: LETTERS[new Date(noonOf(date)).getDay()], rings: i === 6 ? rings : ringsFor(date, false), isToday: i === 6 };
    });

    const first = Math.min(now, ...weights.map((w) => w.ts), ...records.map((r) => r.ts), ...Object.values(checkIns).map((c) => c.ts));
    const next = nextAction({
      rings,
      liveSession: !!active,
      setUp: onboarded,
      todayDay: todayDay ? { title: todayDay.title, rest: todayDay.rest } : null,
      lastCheckInTs: lastCheckIn,
      firstSeenTs: first,
      now,
      // The Bodyweight card asks for today's weigh-in; Next shouldn't ask too.
      weighOnCard: true,
    });

    return {
      rings,
      week: weekDots,
      next,
      program: {
        name: plan.name,
        phase: plan.phases[week?.phaseIndex ?? 0]?.name ?? '',
        weekNumber: Math.min(weekIndex, weeks.length - 1) + 1,
        weekCount: weeks.length,
        days: (week?.days ?? []).map((d, i) => ({ title: d.title, rest: d.rest, done: !!completed[dayId(weekIndex, i)], today: i === dayIndex })),
      },
      totals: { volumeKg: totalVolumeKg(records), sets: totalSets(records) },
      records,
      index,
      trainGoal,
    };
  }, [now, todayKey, day.goal, targets, plan, weeks, weekIndex, dayIndex, completed, records, index, active, weights, lastCheckIn, checkIns, onboarded]);
}
