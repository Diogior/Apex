import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import type { RecordLike } from '@/domain';

// Workouts logged in the web app, read once per sign-in and kept here only so the Dashboard can count them
// (lifetime stats, habits, medals). They are never written back, and the logger's next-load suggestions
// don't use them.

export type LegacyRecord = RecordLike & { title: string; legacy: true };

type LegacyState = {
  records: LegacyRecord[];
  set: (records: LegacyRecord[]) => void;
  reset: () => void;
};

export const useLegacyStore = create<LegacyState>()(
  persist(
    (set) => ({
      records: [],
      set: (records) => set({ records }),
      reset: () => set({ records: [] }),
    }),
    { name: 'apex.legacy.v1', storage: createJSONStorage(() => kv), partialize: ({ records }) => ({ records }) },
  ),
);
