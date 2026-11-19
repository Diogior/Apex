import { useEffect, useMemo } from 'react';

import { COACH_CONFIG, coachContext, coachSystem, reportForChat, reportSystem, sumMacros, weekKey, weeklyText, type CoachFoodDay, type CoachWorkout, type NutritionEntry } from '@/domain';
import { useNow } from '@/features/dashboard/useNow';
import { useGoalView, usePlanTargets } from '@/features/plan/usePlan';
import { useRebound } from '@/features/rebound/useRebound';
import { useLatestCheckIn } from '@/state/checkins';
import { postWeekly, useCoachStore } from '@/state/coach';
import { useLegacyStore } from '@/state/legacy';
import { useNutritionStore } from '@/state/nutrition';
import { useScans } from '@/state/physique';
import { useProfileStore } from '@/state/profile';
import { usePlan, useProgramStore } from '@/state/program';
import { useReportStore } from '@/state/report';
import { useSessionStore } from '@/state/session';

const DAY = 86400000;

/** Your workouts, this phone's and the web app's, newest first. */
function useWorkouts(): CoachWorkout[] {
  const history = useSessionStore((s) => s.history);
  const legacy = useLegacyStore((s) => s.records);
  return useMemo(() => [...history, ...legacy].sort((a, b) => b.ts - a.ts), [history, legacy]);
}

/** Food totals for each of the last days with food logged. */
function useFoodDays(now: number): CoachFoodDay[] {
  const entries = useNutritionStore((s) => s.entries);
  return useMemo(() => {
    const from = now - (COACH_CONFIG.foodDays + 1) * DAY;
    const byDay = new Map<string, NutritionEntry[]>();
    for (const e of Object.values(entries)) if (e.ts > from || new Date(`${e.date}T12:00:00`).getTime() > from) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
    return [...byDay].map(([date, list]) => {
      const m = sumMacros(list);
      return { date, kcal: m.kcal, p: m.p };
    });
  }, [entries, now]);
}

/** What the app knows about you, as plain lines, rebuilt from your plan and logs whenever they change. */
function useAthleteContext(withReport: boolean): string {
  const now = useNow();
  const web = useProfileStore((s) => s.web);
  const training = useProfileStore((s) => s.training);
  const unit = useSessionStore((s) => s.unit);
  const plan = usePlanTargets();
  const goal = useGoalView();
  const { plan: program, weeks } = usePlan();
  const weekIndex = useProgramStore((s) => s.weekIndex);
  const dayIndex = useProgramStore((s) => s.dayIndex);
  const workouts = useWorkouts();
  const foodDays = useFoodDays(now);
  const checkIn = useLatestCheckIn();
  const scan = useScans()[0] ?? null;
  const rebound = useRebound();
  const report = useReportStore((s) => s.report);

  return useMemo(() => {
    const w = Math.min(weekIndex, weeks.length - 1);
    const week = weeks[w];
    const day = week?.days[dayIndex];
    return coachContext({
      now,
      unit,
      profile: { name: web?.name, sex: web?.sex, age: web?.age, heightIn: web?.height, level: web?.level, activity: web?.activity, daysPerWeek: training.daysPerWeek, sessionMinutes: training.sessionMinutes },
      plan,
      goal: plan ? goal : null,
      program: week ? { name: program.name, phase: program.phases[week.phaseIndex]?.name ?? '', week: w + 1, weeks: weeks.length, today: day ? (day.rest ? 'rest day' : day.title) : undefined } : null,
      workouts: workouts.slice(0, COACH_CONFIG.workouts),
      foodDays,
      checkIn,
      scan,
      rebound: rebound ? { week: rebound.week, mode: rebound.protocol.mode, phase: rebound.phase.name, ceilingLb: rebound.protocol.ceiling, stageLb: rebound.protocol.stageWeight } : null,
      report: withReport ? reportForChat(report, now) : null,
    });
  }, [now, unit, web, training, plan, goal, program, weeks, weekIndex, dayIndex, workouts, foodDays, checkIn, scan, rebound, report, withReport]);
}

/** The coach's system prompt. It can bring up your latest weekly report while that is recent. */
export function useCoachSystem(): string {
  const context = useAthleteContext(true);
  return useMemo(() => coachSystem(context), [context]);
}

/** The weekly report's prompt: the same data, without the previous report. */
export function useReportSystem(): string {
  const context = useAthleteContext(false);
  return useMemo(() => reportSystem(context), [context]);
}

/** Posts the weekly update the first time the chat is opened in a new week, when the week had something in it. */
export function useWeeklyUpdate() {
  const now = useNow();
  const unit = useSessionStore((s) => s.unit);
  const days = useProfileStore((s) => s.training.daysPerWeek);
  const plan = usePlanTargets();
  const goal = useGoalView();
  const rebound = useRebound();
  const workouts = useWorkouts();
  const foodDays = useFoodDays(now);
  const posted = useCoachStore((s) => s.weekKey);
  const key = weekKey(now);
  useEffect(() => {
    if (posted === key) return;
    // A rebound is meant to gain weight, so the goal's pace isn't the yardstick while it runs.
    const text = weeklyText({ now, unit, planned: days, workouts, foodDays, targets: plan ? { kcal: plan.average, p: plan.train.p } : null, goal: plan && !rebound ? goal : null });
    if (text) postWeekly(text, key);
  }, [posted, key, now, unit, days, workouts, foodDays, plan, goal, rebound]);
}
