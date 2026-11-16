import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { checkInEntry, lastCheckIn, type CheckInEntry } from '@/domain';

// Weekly check-ins (sleep, stress, energy), cached on the phone and synced as one Firestore doc (apex_checkins_v2).

type CheckInState = {
  entries: Record<string, CheckInEntry>;
  deleted: Record<string, true>;
  dirty: boolean;
  rev: number;
  add: (a: { sleep: number; stress: number; energy: number }, ts?: number) => CheckInEntry;
  /** Merge entries pulled from Firestore or the web app: local wins on the same id, tombstoned ids are dropped. No push-back. */
  merge: (remote: CheckInEntry[], remoteDeleted: string[]) => void;
  markDirty: () => void;
  clearDirty: (rev: number) => void;
  reset: () => void;
};

const EMPTY = { entries: {}, deleted: {}, dirty: false, rev: 0 };

export const useCheckInStore = create<CheckInState>()(
  persist(
    (set) => ({
      ...EMPTY,
      add: (a, ts = Date.now()) => {
        const e = checkInEntry(a, ts);
        set((s) => ({ entries: { ...s.entries, [e.id]: e }, dirty: true, rev: s.rev + 1 }));
        return e;
      },
      merge: (remote, remoteDeleted) =>
        set((s) => {
          const gone = new Set([...remoteDeleted, ...Object.keys(s.deleted)]);
          const entries: Record<string, CheckInEntry> = {};
          for (const e of Object.values(s.entries)) if (!gone.has(e.id)) entries[e.id] = e;
          for (const e of remote) if (!(e.id in entries) && !gone.has(e.id)) entries[e.id] = e;
          const deleted = { ...s.deleted };
          for (const id of remoteDeleted) deleted[id] = true;
          return { entries, deleted };
        }),
      markDirty: () => set((s) => ({ dirty: true, rev: s.rev + 1 })),
      clearDirty: (rev) => set((s) => (s.rev === rev ? { dirty: false } : s)),
      reset: () => set({ ...EMPTY }),
    }),
    {
      name: 'apex.checkins.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ entries, deleted, dirty, rev }) => ({ entries, deleted, dirty, rev }),
    },
  ),
);

/** The newest check-in, or null. */
export function useLatestCheckIn(): CheckInEntry | null {
  const entries = useCheckInStore((s) => s.entries);
  return useMemo(() => Object.values(entries).sort((a, b) => b.ts - a.ts)[0] ?? null, [entries]);
}

/** When the last check-in was, or null. */
export function useLastCheckIn(): number | null {
  const entries = useCheckInStore((s) => s.entries);
  return useMemo(() => lastCheckIn(Object.values(entries)), [entries]);
}
