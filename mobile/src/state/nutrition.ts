import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { dateKey, monthKey, type NutritionEntry } from '@/domain';

// The food log, cached on the phone. Entries are keyed by id; Firestore holds one
// document per month (see data/nutritionSync.ts), so `dirty` lists the months to push.

export type MacroView = 'compact' | 'detailed' | 'protein';
export type DayType = 'train' | 'rest';

export type NutritionPrefs = {
  view: MacroView;
  /** First and last hour shown on the timeline. */
  from: number;
  to: number;
  hideEmpty: boolean;
};

export const DEFAULT_PREFS: NutritionPrefs = { view: 'compact', from: 6, to: 22, hideEmpty: false };

type NutritionState = {
  entries: Record<string, NutritionEntry>;
  /** Ids deleted on this phone, with their month, so a pull doesn't bring them back. */
  deleted: Record<string, string>;
  prefs: NutritionPrefs;
  /** Per-date train/rest choice that overrides the program schedule. */
  dayType: Record<string, DayType>;
  /** The web app's v1 logs have been converted once. */
  v1Done: boolean;
  /** Months with changes not yet pushed to Firestore. */
  dirty: string[];
  rev: number;
  add: (e: NutritionEntry) => void;
  addMany: (list: NutritionEntry[]) => void;
  update: (id: string, patch: Partial<NutritionEntry>) => void;
  remove: (id: string) => NutritionEntry | null;
  /** Put back an entry removed a moment ago (undo). */
  restore: (e: NutritionEntry) => void;
  setPrefs: (patch: Partial<NutritionPrefs>) => void;
  setDayType: (date: string, t: DayType | null) => void;
  /** Merge entries pulled from Firestore: local wins on the same id, tombstoned ids are dropped. No push-back. */
  merge: (remote: NutritionEntry[], remoteDeleted: string[]) => void;
  markV1Done: () => void;
  clearDirty: (months: string[]) => void;
  reset: () => void;
};

const addDirty = (dirty: string[], ...months: string[]) => [...new Set([...dirty, ...months])];

export const useNutritionStore = create<NutritionState>()(
  persist(
    (set, get) => ({
      entries: {},
      deleted: {},
      prefs: DEFAULT_PREFS,
      dayType: {},
      v1Done: false,
      dirty: [],
      rev: 0,
      add: (e) => get().addMany([e]),
      addMany: (list) =>
        set((s) => {
          const entries = { ...s.entries };
          const deleted = { ...s.deleted };
          for (const e of list) {
            entries[e.id] = e;
            delete deleted[e.id];
          }
          return { entries, deleted, dirty: addDirty(s.dirty, ...list.map((e) => monthKey(e.date))), rev: s.rev + 1 };
        }),
      update: (id, patch) =>
        set((s) => {
          const cur = s.entries[id];
          if (!cur) return s;
          const next = { ...cur, ...patch, id };
          // Moving to another day dirties both months.
          return { entries: { ...s.entries, [id]: next }, dirty: addDirty(s.dirty, monthKey(cur.date), monthKey(next.date)), rev: s.rev + 1 };
        }),
      remove: (id) => {
        const cur = get().entries[id];
        if (!cur) return null;
        set((s) => {
          const entries = { ...s.entries };
          delete entries[id];
          const month = monthKey(cur.date);
          return { entries, deleted: { ...s.deleted, [id]: month }, dirty: addDirty(s.dirty, month), rev: s.rev + 1 };
        });
        return cur;
      },
      restore: (e) => get().addMany([e]),
      setPrefs: (patch) => set((s) => ({ prefs: { ...s.prefs, ...patch } })),
      setDayType: (date, t) =>
        set((s) => {
          const dayType = { ...s.dayType };
          if (t) dayType[date] = t;
          else delete dayType[date];
          return { dayType };
        }),
      merge: (remote, remoteDeleted) =>
        set((s) => {
          const gone = new Set([...remoteDeleted, ...Object.keys(s.deleted)]);
          const entries = { ...s.entries };
          for (const e of remote) if (!entries[e.id] && !gone.has(e.id)) entries[e.id] = e;
          // Entries deleted elsewhere disappear here too.
          for (const id of remoteDeleted) delete entries[id];
          return { entries };
        }),
      markV1Done: () => set({ v1Done: true }),
      clearDirty: (months) => set((s) => ({ dirty: s.dirty.filter((m) => !months.includes(m)) })),
      reset: () => set({ entries: {}, deleted: {}, prefs: DEFAULT_PREFS, dayType: {}, v1Done: false, dirty: [], rev: 0 }),
    }),
    {
      name: 'apex.nutrition.v2',
      storage: createJSONStorage(() => kv),
      partialize: ({ entries, deleted, prefs, dayType, v1Done, dirty, rev }) => ({ entries, deleted, prefs, dayType, v1Done, dirty, rev }),
    },
  ),
);

/** Entries on one day, oldest first. */
export function entriesOn(entries: Record<string, NutritionEntry>, date: string): NutritionEntry[] {
  return Object.values(entries)
    .filter((e) => e.date === date)
    .sort((a, b) => a.ts - b.ts);
}

export const today = () => dateKey();
