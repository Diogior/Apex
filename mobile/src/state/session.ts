import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { dateKey, monthKey } from '@/domain';
import { convertWeights, summarize, toRecord, type Session, type Summary, type Unit, type WorkoutRecord } from '@/features/session/logic';

// The workout in progress and the log of finished workouts, cached on the phone
// so a session survives the app being closed. Finished workouts sync to Firestore one doc per month
// (apex_workouts_v2_YYYY-MM, see data/progressSync.ts); `dirtyMonths` lists the months to push.

type SessionState = {
  active: Session | null;
  history: WorkoutRecord[];
  /** Months (YYYY-MM) with workouts not yet pushed to Firestore. */
  dirtyMonths: string[];
  unit: Unit;
  autoRest: boolean;
  /** Count drop sets and rest-pause/myo-rep sets toward weekly sets per muscle (off: the coach spec's rule). */
  countIntensifiers: boolean;
  start: (s: Session) => void;
  update: (fn: (s: Session) => Session) => void;
  discard: () => void;
  /** Save the workout to history and return its summary. */
  finish: (effort: number | null, now: number) => { record: WorkoutRecord; summary: Summary } | null;
  /** Add workouts pulled from Firestore: records already here are kept, nothing is marked for pushing. */
  mergeHistory: (records: WorkoutRecord[]) => void;
  markDirty: (months: string[]) => void;
  clearDirty: (months: string[]) => void;
  setUnit: (u: Unit) => void;
  setAutoRest: (on: boolean) => void;
  setCountIntensifiers: (on: boolean) => void;
};

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      active: null,
      history: [],
      dirtyMonths: [],
      unit: 'lbs',
      autoRest: true,
      countIntensifiers: false,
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
        set((s) => ({ active: null, history: [...history, record], dirtyMonths: [...new Set([...s.dirtyMonths, monthKey(dateKey(record.ts))])] }));
        return { record, summary };
      },
      mergeHistory: (records) =>
        set((s) => {
          const have = new Set(s.history.map((r) => r.id));
          const added = records.filter((r) => !have.has(r.id));
          return added.length ? { history: [...s.history, ...added].sort((a, b) => a.ts - b.ts) } : s;
        }),
      markDirty: (months) => set((s) => ({ dirtyMonths: [...new Set([...s.dirtyMonths, ...months])] })),
      clearDirty: (months) => set((s) => ({ dirtyMonths: s.dirtyMonths.filter((m) => !months.includes(m)) })),
      setUnit: (unit) => {
        const { active, unit: from } = get();
        set({ unit, active: active ? convertWeights(active, from, unit) : null });
      },
      setAutoRest: (autoRest) => set({ autoRest }),
      setCountIntensifiers: (countIntensifiers) => set({ countIntensifiers }),
    }),
    {
      name: 'apex.session.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ active, history, dirtyMonths, unit, autoRest, countIntensifiers }) => ({ active, history, dirtyMonths, unit, autoRest, countIntensifiers }),
    },
  ),
);
