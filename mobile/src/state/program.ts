import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { PROGRAMS, allWeeks, generatePlan, rirTrusted, type EffortModel, type GenerateOptions, type Level, type Plan } from '@/domain';
import { planRecords } from '@/features/program/planRecords';
import { applyOrder, identityOrder, isIdentity, remapKeyed, validOrder } from '@/features/program/order';
import { feedbackByExercise } from '@/features/session/Feedback';
import { useSessionStore } from './session';

// Which program the user follows and where they are in it. Cached on the phone;
// Firebase sync arrives with sign-in in build step 4.

type ProgramState = {
  programId: string;
  level?: Level;
  goal: string;
  equipment?: string;
  sessionMinutes?: number | null;
  /** Muscles the user says lag; the top two become priority muscles (§5.4). */
  weakPoints: string[];
  targetLook: string;
  effortModel: EffortModel;
  weekIndex: number;
  dayIndex: number;
  /** Completed training or rest days, keyed `${weekIndex}-${dayIndex}`. */
  completed: Record<string, true>;
  /** "Swap all" choices: original exercise id → replacement id, for this program. */
  swaps: Record<string, string>;
  /** The order of the week's days: `dayOrder[p]` is the original day shown at position p. Null = the program's own order. */
  dayOrder: number[] | null;
  /** Days pinned to a date, keyed `${weekIndex}-${dayIndex}`: `YYYY-MM-DD`. */
  scheduled: Record<string, string>;
  /** When this program was started; earlier workouts don't feed its weekly adjustments. */
  startedAt?: number;
  /** The last restart: workouts from before it, for week `fromWeek` on, no longer count. */
  restart?: { fromWeek: number; ts: number } | null;
  /** Programs finished (every day of the last week done): program id → when it was first noticed. Kept when you switch programs. */
  finished: Record<string, number>;
  markFinished: (programId: string, ts: number) => void;
  /** Reorder the week's days. Done ticks, pinned dates and the selected day move with their workouts. */
  setDayOrder: (order: number[]) => void;
  /** Go back to the first day of `weekIndex` and clear the done ticks from there on. History is untouched. */
  restartFrom: (weekIndex: number) => void;
  /** Pin a day to a date, or clear its pin with null. */
  schedule: (weekIndex: number, dayIndex: number, date: string | null) => void;
  setProgram: (programId: string) => void;
  /** Generator settings (level, goal, equipment, session minutes) without resetting progress. */
  setSettings: (s: Partial<Pick<ProgramState, 'level' | 'goal' | 'equipment' | 'sessionMinutes' | 'weakPoints' | 'targetLook' | 'effortModel'>>) => void;
  setWeek: (weekIndex: number) => void;
  setDay: (dayIndex: number) => void;
  toggleComplete: (weekIndex: number, dayIndex: number) => void;
  markComplete: (weekIndex: number, dayIndex: number) => void;
  setSwap: (fromId: string, toId: string) => void;
};

export const dayId = (weekIndex: number, dayIndex: number) => `${weekIndex}-${dayIndex}`;

/** A program is finished when every day of its last week is done. */
export function programFinished(weekDayCounts: number[], completed: Record<string, true>): boolean {
  const last = weekDayCounts.length - 1;
  if (last < 0 || weekDayCounts[last] === 0) return false;
  return Array.from({ length: weekDayCounts[last] }, (_, d) => d).every((d) => completed[dayId(last, d)]);
}

export const useProgramStore = create<ProgramState>()(
  persist(
    (set) => ({
      programId: 'the_ascent',
      goal: 'bulk',
      weekIndex: 0,
      dayIndex: 0,
      completed: {},
      swaps: {},
      finished: {},
      dayOrder: null,
      scheduled: {},
      setDayOrder: (order) =>
        set((s) => {
          if (!validOrder(order)) return s;
          const from = s.dayOrder && validOrder(s.dayOrder) ? s.dayOrder : identityOrder();
          return {
            dayOrder: isIdentity(order) ? null : order,
            completed: remapKeyed(s.completed, from, order),
            scheduled: remapKeyed(s.scheduled, from, order),
            dayIndex: order.indexOf(from[s.dayIndex]),
          };
        }),
      restartFrom: (weekIndex) =>
        set((s) => ({
          weekIndex,
          restart: { fromWeek: weekIndex, ts: Date.now() },
          dayIndex: 0,
          completed: Object.fromEntries(Object.entries(s.completed).filter(([k]) => Number(k.split('-')[0]) < weekIndex)) as Record<string, true>,
        })),
      schedule: (w, d, date) =>
        set((s) => {
          const next = { ...s.scheduled };
          if (date) next[dayId(w, d)] = date;
          else delete next[dayId(w, d)];
          return { scheduled: next };
        }),
      markFinished: (programId, ts) => set((s) => (s.finished[programId] ? s : { finished: { ...s.finished, [programId]: ts } })),
      weakPoints: [],
      targetLook: 'classic',
      effortModel: 'perSet',
      // A new program restarts progress; the user's profile settings carry over.
      setProgram: (programId) => set({ programId, weekIndex: 0, dayIndex: 0, completed: {}, swaps: {}, dayOrder: null, scheduled: {}, startedAt: Date.now(), restart: null }),
      setSettings: (patch) => set(patch),
      setWeek: (weekIndex) => set({ weekIndex }),
      setDay: (dayIndex) => set({ dayIndex }),
      toggleComplete: (w, d) =>
        set((s) => {
          const next = { ...s.completed };
          const id = dayId(w, d);
          if (next[id]) delete next[id];
          else next[id] = true;
          return { completed: next };
        }),
      markComplete: (w, d) => set((s) => ({ completed: { ...s.completed, [dayId(w, d)]: true } })),
      setSwap: (currentId, toId) =>
        set((s) => {
          // Keys are the generator's original ids, so a second swap replaces the first.
          const original = Object.keys(s.swaps).find((k) => s.swaps[k] === currentId) ?? currentId;
          const swaps = { ...s.swaps, [original]: toId };
          if (original === toId) delete swaps[original];
          return { swaps };
        }),
    }),
    {
      name: 'apex.program.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ programId, level, goal, equipment, sessionMinutes, weakPoints, targetLook, effortModel, weekIndex, dayIndex, completed, swaps, finished, dayOrder, scheduled, startedAt, restart }) => ({
        startedAt,
        restart,
        programId,
        level,
        goal,
        equipment,
        sessionMinutes,
        weakPoints,
        targetLook,
        effortModel,
        weekIndex,
        dayIndex,
        completed,
        swaps,
        finished,
        dayOrder,
        scheduled,
      }),
    },
  ),
);

/** The generated plan for the current settings (regenerated only when settings change). */
export function usePlan(): { plan: Plan; weeks: Plan['phases'][number]['weeks'] } {
  const programId = useProgramStore((s) => s.programId);
  const level = useProgramStore((s) => s.level);
  const goal = useProgramStore((s) => s.goal);
  const equipment = useProgramStore((s) => s.equipment);
  const sessionMinutes = useProgramStore((s) => s.sessionMinutes);
  const weakPoints = useProgramStore((s) => s.weakPoints);
  const targetLook = useProgramStore((s) => s.targetLook);
  const effortModel = useProgramStore((s) => s.effortModel);
  const dayOrder = useProgramStore((s) => s.dayOrder);
  const startedAt = useProgramStore((s) => s.startedAt);
  const restart = useProgramStore((s) => s.restart);
  const history = useSessionStore((s) => s.history);
  return useMemo(() => {
    // Each plan week's workouts drive next week's per-muscle sets and reactive deloads (roadmap T3).
    const template = PROGRAMS.find((p) => p.id === programId);
    const weekCount = template ? template.phases.reduce((n, p) => n + p.weeks, 0) : 0;
    const records = template ? planRecords(history, { programId, programName: template.name, startedAt, restart }, weekCount) : [];
    const opts: GenerateOptions = { programId, goal, weakPoints, targetLook, effortModel, feedback: feedbackByExercise(history), adaptation: { records, trusted: rirTrusted(history) } };
    if (level) opts.level = level;
    if (equipment) opts.equipment = equipment;
    if (sessionMinutes !== undefined) opts.sessionMinutes = sessionMinutes;
    const plan = generatePlan(opts);
    // The user's day order applies to every week; days are renumbered by position so "Day 3" is the third one shown.
    const weeks = allWeeks(plan).map((w) => ({ ...w, days: applyOrder(w.days, dayOrder).map((d, i) => ({ ...d, dayNumber: i + 1 })) }));
    return { plan, weeks };
  }, [programId, level, goal, equipment, sessionMinutes, weakPoints, targetLook, effortModel, history, dayOrder, startedAt, restart]);
}
