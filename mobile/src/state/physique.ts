import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { physiqueEntry, scansNewestFirst, type PhysiqueEntry } from '@/domain';

// Physique scans (the AI's reading of your photos; never the photos), cached on the phone and synced as one Firestore
// doc (apex_physique_v2). The web app's scans (apex_physique_v1) are read in on sign-in. A scan only suggests a body
// fat: the one the plan uses is on your profile.

type PhysiqueState = {
  entries: Record<string, PhysiqueEntry>;
  deleted: Record<string, true>;
  dirty: boolean;
  rev: number;
  add: (e: PhysiqueEntry) => void;
  remove: (id: string) => void;
  /** Merge scans pulled from Firestore or the web app: local wins on the same id, deleted ids stay deleted. No push-back. */
  merge: (remote: PhysiqueEntry[], remoteDeleted: string[]) => void;
  markDirty: () => void;
  clearDirty: (rev: number) => void;
  reset: () => void;
};

const EMPTY = { entries: {}, deleted: {}, dirty: false, rev: 0 };

export const usePhysiqueStore = create<PhysiqueState>()(
  persist(
    (set) => ({
      ...EMPTY,
      add: (e) => set((s) => ({ entries: { ...s.entries, [e.id]: e }, dirty: true, rev: s.rev + 1 })),
      remove: (id) =>
        set((s) => {
          if (!s.entries[id]) return s;
          const entries = { ...s.entries };
          delete entries[id];
          return { entries, deleted: { ...s.deleted, [id]: true }, dirty: true, rev: s.rev + 1 };
        }),
      merge: (remote, remoteDeleted) =>
        set((s) => {
          const gone = new Set([...remoteDeleted, ...Object.keys(s.deleted)]);
          const entries: Record<string, PhysiqueEntry> = {};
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
    { name: 'apex.physique.v1', storage: createJSONStorage(() => kv), partialize: ({ entries, deleted, dirty, rev }) => ({ entries, deleted, dirty, rev }) },
  ),
);

/** Every scan, newest first. */
export function useScans(): PhysiqueEntry[] {
  const entries = usePhysiqueStore((s) => s.entries);
  return useMemo(() => scansNewestFirst(Object.values(entries)), [entries]);
}

/** Keep a new scan (reads the clock, so it lives here rather than in a component). */
export function saveScan(result: Parameters<typeof physiqueEntry>[0], weightLb: number): PhysiqueEntry {
  const e = physiqueEntry(result, { weightLb, ts: Date.now() });
  usePhysiqueStore.getState().add(e);
  return e;
}
