import { useMemo } from 'react';
import { create } from 'zustand';

import { allWeeks, generatePlan, type GenerateOptions, type Level, type Plan } from '@/domain';

// Which program the user follows and where they are in it. Kept in memory for now;
// persistence and sync arrive with sign-in in build step 4.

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
  setProgram: (programId: string) => void;
  setWeek: (weekIndex: number) => void;
  setDay: (dayIndex: number) => void;
  toggleComplete: (weekIndex: number, dayIndex: number) => void;
};

export const dayId = (weekIndex: number, dayIndex: number) => `${weekIndex}-${dayIndex}`;

export const useProgramStore = create<ProgramState>((set) => ({
  programId: 'the_ascent',
  goal: 'bulk',
  weekIndex: 0,
  dayIndex: 0,
  completed: {},
  setProgram: (programId) => set({ programId, weekIndex: 0, dayIndex: 0, completed: {}, level: undefined, equipment: undefined, sessionMinutes: undefined }),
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
}));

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
