import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { latestWeight, weightEntry, type WeightEntry } from '@/domain';
import { useProfileStore } from './profile';

// The weigh-in log, cached on the phone and synced as one Firestore doc (apex_weight_v2).
// Weights are stored in pounds, the unit the calorie engine and the web app use.
// Weigh-ins are the only way weight changes: each one also sets the profile weight (see logWeight).

type WeightState = {
  entries: Record<string, WeightEntry>;
  /** Ids removed on this phone, so a pull (or the web app's older log) doesn't bring them back. */
  deleted: Record<string, true>;
  dirty: boolean;
  /** Bumped on every local change so a push can tell whether anything moved while it was in flight. */
  rev: number;
  /** Add a weigh-in. One per day: it replaces any other weigh-in on the same day. */
  log: (lb: number, ts?: number) => WeightEntry;
  update: (id: string, lb: number) => void;
  remove: (id: string) => WeightEntry | null;
  /** Put back an entry removed a moment ago (undo). */
  restore: (e: WeightEntry) => void;
  /** Merge entries pulled from Firestore or the web app: local wins on the same id, tombstoned ids are dropped. No push-back. */
  merge: (remote: WeightEntry[], remoteDeleted: string[]) => void;
  /** Add entries that aren't in the cloud yet (the starting weight); marks the log changed. */
  addMany: (list: WeightEntry[]) => void;
  markDirty: () => void;
  clearDirty: (rev: number) => void;
  reset: () => void;
};

const EMPTY = { entries: {}, deleted: {}, dirty: false, rev: 0 };

export const useWeightStore = create<WeightState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      log: (lb, ts = Date.now()) => {
        const e = weightEntry(lb, ts);
        set((s) => {
          const entries = { ...s.entries };
          const deleted = { ...s.deleted };
          for (const old of Object.values(entries)) {
            if (old.date === e.date) {
              delete entries[old.id];
              deleted[old.id] = true;
            }
          }
          entries[e.id] = e;
          return { entries, deleted, dirty: true, rev: s.rev + 1 };
        });
        return e;
      },
      update: (id, lb) =>
        set((s) => {
          const old = s.entries[id];
          if (!old) return s;
          return { entries: { ...s.entries, [id]: { ...old, lb: Math.round(lb * 100) / 100 } }, dirty: true, rev: s.rev + 1 };
        }),
      remove: (id) => {
        const old = get().entries[id];
        if (!old) return null;
        set((s) => {
          const entries = { ...s.entries };
          delete entries[id];
          return { entries, deleted: { ...s.deleted, [id]: true }, dirty: true, rev: s.rev + 1 };
        });
        return old;
      },
      restore: (e) =>
        set((s) => {
          const deleted = { ...s.deleted };
          delete deleted[e.id];
          return { entries: { ...s.entries, [e.id]: e }, deleted, dirty: true, rev: s.rev + 1 };
        }),
      merge: (remote, remoteDeleted) =>
        set((s) => {
          const gone = new Set([...remoteDeleted, ...Object.keys(s.deleted)]);
          const entries: Record<string, WeightEntry> = {};
          for (const e of Object.values(s.entries)) if (!gone.has(e.id)) entries[e.id] = e;
          for (const e of remote) if (!(e.id in entries) && !gone.has(e.id)) entries[e.id] = e;
          const deleted = { ...s.deleted };
          for (const id of remoteDeleted) deleted[id] = true;
          return { entries, deleted };
        }),
      addMany: (list) =>
        set((s) => {
          const entries = { ...s.entries };
          for (const e of list) if (!s.deleted[e.id]) entries[e.id] = e;
          return { entries, dirty: true, rev: s.rev + 1 };
        }),
      markDirty: () => set((s) => ({ dirty: true, rev: s.rev + 1 })),
      clearDirty: (rev) => set((s) => (s.rev === rev ? { dirty: false } : s)),
      reset: () => set({ ...EMPTY }),
    }),
    {
      name: 'apex.weight.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ entries, deleted, dirty, rev }) => ({ entries, deleted, dirty, rev }),
    },
  ),
);

const sorted = (entries: Record<string, WeightEntry>) => Object.values(entries).sort((a, b) => a.ts - b.ts);

/** Every weigh-in, oldest first. */
export function useWeightEntries(): WeightEntry[] {
  const entries = useWeightStore((s) => s.entries);
  return useMemo(() => sorted(entries), [entries]);
}

/** The profile weight follows the newest weigh-in, so the Dashboard and the calorie engine use one history. */
export function syncProfileWeight() {
  const latest = latestWeight(sorted(useWeightStore.getState().entries));
  if (!latest) return;
  const profile = useProfileStore.getState();
  const next = String(Math.round(latest.lb * 10) / 10);
  if (profile.web && Number(profile.web.weight) !== Number(next)) profile.update({ weight: next });
}

/** Log a weigh-in in pounds and make it the profile weight if it is the newest. */
export function logWeight(lb: number, ts = Date.now()): WeightEntry {
  const e = useWeightStore.getState().log(lb, ts);
  syncProfileWeight();
  return e;
}
export function editWeight(id: string, lb: number) {
  useWeightStore.getState().update(id, lb);
  syncProfileWeight();
}
export function deleteWeight(id: string): WeightEntry | null {
  const e = useWeightStore.getState().remove(id);
  syncProfileWeight();
  return e;
}
export function restoreWeight(e: WeightEntry) {
  useWeightStore.getState().restore(e);
  syncProfileWeight();
}
