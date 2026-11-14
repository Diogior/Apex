import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { allWeeks, generatePlan, type EffortModel, type GenerateOptions, type Level, type Plan } from '@/domain';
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
  /** Programs finished (every day of the last week done): program id → when it was first noticed. Kept when you switch programs. */
  finished: Record<string, number>;
  markFinished: (programId: string, ts: number) => void;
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
      markFinished: (programId, ts) => set((s) => (s.finished[programId] ? s : { finished: { ...s.finished, [programId]: ts } })),
      weakPoints: [],
      targetLook: 'classic',
      effortModel: 'perSet',
      // A new program restarts progress; the user's profile settings carry over.
      setProgram: (programId) => set({ programId, weekIndex: 0, dayIndex: 0, completed: {}, swaps: {} }),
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
      partialize: ({ programId, level, goal, equipment, sessionMinutes, weakPoints, targetLook, effortModel, weekIndex, dayIndex, completed, swaps, finished }) => ({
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
  const history = useSessionStore((s) => s.history);
  return useMemo(() => {
    const opts: GenerateOptions = { programId, goal, weakPoints, targetLook, effortModel, feedback: feedbackByExercise(history) };
    if (level) opts.level = level;
    if (equipment) opts.equipment = equipment;
    if (sessionMinutes !== undefined) opts.sessionMinutes = sessionMinutes;
    const plan = generatePlan(opts);
    return { plan, weeks: allWeeks(plan) };
  }, [programId, level, goal, equipment, sessionMinutes, weakPoints, targetLook, effortModel, history]);
}
