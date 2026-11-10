import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { allWeeks, generatePlan, type GenerateOptions, type Level, type Plan } from '@/domain';

// Which program the user follows and where they are in it. Cached on the phone;
// Firebase sync arrives with sign-in in build step 4.

type ProgramState = {
  programId: string;
  level?: Level;
  goal: string;
  equipment?: string;
  sessionMinutes?: number | null;
  weekIndex: number;
  dayIndex: number;
  /** Completed training or rest days, keyed `${weekIndex}-${dayIndex}`. */
  completed: Record<string, true>;
  /** "Swap all" choices: original exercise id → replacement id, for this program. */
  swaps: Record<string, string>;
  setProgram: (programId: string) => void;
  setWeek: (weekIndex: number) => void;
  setDay: (dayIndex: number) => void;
  toggleComplete: (weekIndex: number, dayIndex: number) => void;
  markComplete: (weekIndex: number, dayIndex: number) => void;
  setSwap: (fromId: string, toId: string) => void;
};

export const dayId = (weekIndex: number, dayIndex: number) => `${weekIndex}-${dayIndex}`;

export const useProgramStore = create<ProgramState>()(
  persist(
    (set) => ({
      programId: 'the_ascent',
      goal: 'bulk',
      weekIndex: 0,
      dayIndex: 0,
      completed: {},
      swaps: {},
      setProgram: (programId) =>
        set({ programId, weekIndex: 0, dayIndex: 0, completed: {}, swaps: {}, level: undefined, equipment: undefined, sessionMinutes: undefined }),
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
      partialize: ({ programId, level, goal, equipment, sessionMinutes, weekIndex, dayIndex, completed, swaps }) => ({
        programId,
        level,
        goal,
        equipment,
        sessionMinutes,
        weekIndex,
        dayIndex,
        completed,
        swaps,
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
  return useMemo(() => {
    const opts: GenerateOptions = { programId, goal };
    if (level) opts.level = level;
    if (equipment) opts.equipment = equipment;
    if (sessionMinutes !== undefined) opts.sessionMinutes = sessionMinutes;
    const plan = generatePlan(opts);
    return { plan, weeks: allWeeks(plan) };
  }, [programId, level, goal, equipment, sessionMinutes]);
}
