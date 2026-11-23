import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { cleanWorkout, makeCustomExercise, setCustomExercises, type CatalogExercise, type CustomWorkout } from '@/domain';

// Your own exercises and saved workouts (step 7f-2). Two synced docs: `apex_custom_exercises_v2` and
// `apex_custom_workouts_v1`. Each item carries `updatedAt`; deletions are kept as `deleted[id] = time`, so a
// delete on one phone beats an older copy on another. The exercises are also handed to the shared registry
// (`setCustomExercises`), which is how the library, swap sheet, volume and logger find them by id.

export type Doc<T> = { v: number; items: T[]; deleted: Record<string, number> };
type Item = { id: string; updatedAt?: number };

type State = {
  exercises: CatalogExercise[];
  workouts: CustomWorkout[];
  /** id -> time it was deleted, for both lists. */
  deleted: Record<string, number>;
  /** The web app's saved exercises are brought over once. */
  webImported: boolean;
  dirtyExercises: boolean;
  dirtyWorkouts: boolean;
  /** Add or change a custom exercise. Returns the saved exercise, or null when it has no name or muscle. */
  saveExercise: (raw: { id?: string; name: string; primary: string[]; secondary?: string[]; equipment?: string; isCompound?: boolean }) => CatalogExercise | null;
  removeExercise: (id: string) => void;
  /** Add or change a workout (a new one gets an id). Returns it, or null when it has no name or exercises. */
  saveWorkout: (w: Omit<CustomWorkout, 'id'> & { id?: string }) => CustomWorkout | null;
  removeWorkout: (id: string) => void;
  /** One-time import of the web app's exercises. */
  importWeb: (list: CatalogExercise[]) => void;
  mergeExercises: (remote: Doc<CatalogExercise>) => void;
  mergeWorkouts: (remote: Doc<CustomWorkout>) => void;
  clearDirty: (which: 'exercises' | 'workouts') => void;
  clear: () => void;
};

const EMPTY = { exercises: [], workouts: [], deleted: {}, webImported: false, dirtyExercises: false, dirtyWorkouts: false };
const rand = () => Math.random().toString(36).slice(2, 8);
export const workoutId = (now: number) => `${now.toString(36)}${rand()}`;

/** Union by id; the newer `updatedAt` wins, and a deletion newer than the item removes it. */
export function mergeById<T extends Item>(local: T[], remote: T[], deleted: Record<string, number>): T[] {
  const map = new Map<string, T>();
  for (const x of [...local, ...remote]) {
    const have = map.get(x.id);
    if (!have || (x.updatedAt ?? 0) > (have.updatedAt ?? 0)) map.set(x.id, x);
  }
  return [...map.values()].filter((x) => (deleted[x.id] ?? 0) <= (x.updatedAt ?? 0)).sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0));
}

const mergeDeleted = (a: Record<string, number>, b: Record<string, number>) => {
  const out = { ...a };
  for (const [id, t] of Object.entries(b ?? {})) out[id] = Math.max(out[id] ?? 0, Number(t) || 0);
  return out;
};

export const useCustomStore = create<State>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      saveExercise: (raw) => {
        const now = Date.now();
        const taken = get().exercises.filter((e) => e.id !== raw.id).map((e) => e.id);
        const old = get().exercises.find((e) => e.id === raw.id);
        const made = makeCustomExercise({ ...raw, createdAt: old?.createdAt ?? now }, taken);
        if (!made) return null;
        const ex = { ...made, updatedAt: now };
        set((s) => ({ exercises: [...s.exercises.filter((e) => e.id !== ex.id), ex], dirtyExercises: true }));
        return ex;
      },
      removeExercise: (id) => set((s) => ({ exercises: s.exercises.filter((e) => e.id !== id), deleted: { ...s.deleted, [id]: Date.now() }, dirtyExercises: true })),
      saveWorkout: (w) => {
        const now = Date.now();
        const id = w.id ?? workoutId(now);
        const old = get().workouts.find((x) => x.id === id);
        const clean = cleanWorkout({ ...w, id, createdAt: old?.createdAt ?? now, updatedAt: now });
        if (!clean) return null;
        set((s) => ({ workouts: [...s.workouts.filter((x) => x.id !== id), clean], dirtyWorkouts: true }));
        return clean;
      },
      removeWorkout: (id) => set((s) => ({ workouts: s.workouts.filter((x) => x.id !== id), deleted: { ...s.deleted, [id]: Date.now() }, dirtyWorkouts: true })),
      importWeb: (list) =>
        set((s) => {
          const have = new Set(s.exercises.map((e) => e.id));
          const add = list.filter((e) => !have.has(e.id) && !(s.deleted[e.id] > 0)).map((e) => ({ ...e, updatedAt: e.updatedAt ?? e.createdAt ?? 0 }));
          return { exercises: [...s.exercises, ...add], webImported: true, dirtyExercises: s.dirtyExercises || add.length > 0 };
        }),
      mergeExercises: (remote) =>
        set((s) => {
          const deleted = mergeDeleted(s.deleted, remote.deleted);
          return { deleted, exercises: mergeById(s.exercises, remote.items, deleted) };
        }),
      mergeWorkouts: (remote) =>
        set((s) => {
          const deleted = mergeDeleted(s.deleted, remote.deleted);
          const items = remote.items.map((w) => cleanWorkout(w)).filter((w): w is CustomWorkout => !!w);
          return { deleted, workouts: mergeById(s.workouts, items, deleted) };
        }),
      clearDirty: (which) => set(which === 'exercises' ? { dirtyExercises: false } : { dirtyWorkouts: false }),
      clear: () => set({ ...EMPTY }),
    }),
    {
      name: 'apex.custom.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ exercises, workouts, deleted, webImported, dirtyExercises, dirtyWorkouts }) => ({ exercises, workouts, deleted, webImported, dirtyExercises, dirtyWorkouts }),
      onRehydrateStorage: () => (state) => {
        if (state) setCustomExercises(state.exercises);
      },
    },
  ),
);

// Keep the shared registry in step with the store, so any screen can look a custom exercise up by id.
useCustomStore.subscribe((s) => setCustomExercises(s.exercises));
