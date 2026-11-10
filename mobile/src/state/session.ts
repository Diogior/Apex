import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { convertWeights, summarize, toRecord, type Session, type Summary, type Unit, type WorkoutRecord } from '@/features/session/logic';

// The workout in progress and the log of finished workouts, cached on the phone
// so a session survives the app being closed. Firebase sync arrives in step 7.

type SessionState = {
  active: Session | null;
  history: WorkoutRecord[];
  unit: Unit;
  autoRest: boolean;
  start: (s: Session) => void;
  update: (fn: (s: Session) => Session) => void;
  discard: () => void;
  /** Save the workout to history and return its summary. */
  finish: (effort: number | null, now: number) => { record: WorkoutRecord; summary: Summary } | null;
  setUnit: (u: Unit) => void;
  setAutoRest: (on: boolean) => void;
};

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      active: null,
      history: [],
      unit: 'kg',
      autoRest: true,
      start: (active) => set({ active }),
      update: (fn) => {
        const { active } = get();
        if (active) set({ active: fn(active) });
      },
      discard: () => set({ active: null }),
      finish: (effort, now) => {
        const { active, history, unit } = get();
        if (!active) return null;
        const record = toRecord(active, now, effort, unit);
        const summary = summarize(active, record, history, unit);
        set({ active: null, history: [...history, record] });
        return { record, summary };
      },
      setUnit: (unit) => {
        const { active, unit: from } = get();
        set({ unit, active: active ? convertWeights(active, from, unit) : null });
      },
      setAutoRest: (autoRest) => set({ autoRest }),
    }),
    {
      name: 'apex.session.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ active, history, unit, autoRest }) => ({ active, history, unit, autoRest }),
    },
  ),
);
