import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { pushRecent, type LibraryFood, type Recipe, type SavedMeal } from '@/domain';

// The food library on the phone: foods you saved, foods you made, saved meals and recipes.
// One Firestore doc (apex_foods_v1) holds it all; `deleted` tombstones keep a pull from
// bringing back something removed here. `recent` stays on this phone.

export type FoodsSnapshot = { saved: LibraryFood[]; created: LibraryFood[]; meals: SavedMeal[]; recipes: Recipe[]; deleted: string[] };

type FoodsState = {
  saved: LibraryFood[];
  created: LibraryFood[];
  meals: SavedMeal[];
  recipes: Recipe[];
  recent: LibraryFood[];
  deleted: Record<string, true>;
  dirty: boolean;
  /** Save a food from search (or an entry) to the Saved tab. */
  save: (f: LibraryFood) => void;
  unsave: (id: string) => void;
  /** Add or replace one of your own foods. */
  upsertCreated: (f: LibraryFood) => void;
  removeCreated: (id: string) => void;
  upsertMeal: (m: SavedMeal) => void;
  removeMeal: (id: string) => void;
  upsertRecipe: (r: Recipe) => void;
  removeRecipe: (id: string) => void;
  addRecent: (f: LibraryFood) => void;
  /** Merge a pulled snapshot: local wins on the same id; tombstoned ids are dropped. No push-back. */
  merge: (remote: Partial<FoodsSnapshot>) => void;
  clearDirty: () => void;
  reset: () => void;
};

const upsert = <T extends { id: string }>(list: T[], item: T): T[] => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]);
const without = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((x) => x.id !== id);
const union = <T extends { id: string }>(local: T[], remote: T[] | undefined, gone: Set<string>): T[] => {
  const have = new Set(local.map((x) => x.id));
  const kept = local.filter((x) => !gone.has(x.id));
  return [...kept, ...(remote ?? []).filter((x) => !have.has(x.id) && !gone.has(x.id))];
};

const EMPTY = { saved: [], created: [], meals: [], recipes: [], recent: [], deleted: {}, dirty: false };

export const useFoodsStore = create<FoodsState>()(
  persist(
    (set) => ({
      ...EMPTY,
      save: (f) =>
        set((s) => {
          const deleted = { ...s.deleted };
          delete deleted[f.id];
          return { saved: upsert(s.saved, f), deleted, dirty: true };
        }),
      unsave: (id) => set((s) => ({ saved: without(s.saved, id), deleted: { ...s.deleted, [id]: true }, dirty: true })),
      upsertCreated: (f) => set((s) => ({ created: upsert(s.created, f), dirty: true })),
      removeCreated: (id) => set((s) => ({ created: without(s.created, id), deleted: { ...s.deleted, [id]: true }, dirty: true })),
      upsertMeal: (m) => set((s) => ({ meals: upsert(s.meals, m), dirty: true })),
      removeMeal: (id) => set((s) => ({ meals: without(s.meals, id), deleted: { ...s.deleted, [id]: true }, dirty: true })),
      upsertRecipe: (r) => set((s) => ({ recipes: upsert(s.recipes, r), dirty: true })),
      removeRecipe: (id) => set((s) => ({ recipes: without(s.recipes, id), deleted: { ...s.deleted, [id]: true }, dirty: true })),
      addRecent: (f) => set((s) => ({ recent: pushRecent(s.recent, f) })),
      merge: (remote) =>
        set((s) => {
          const gone = new Set([...(remote.deleted ?? []), ...Object.keys(s.deleted)]);
          return {
            saved: union(s.saved, remote.saved, gone),
            created: union(s.created, remote.created, gone),
            meals: union(s.meals, remote.meals, gone),
            recipes: union(s.recipes, remote.recipes, gone),
          };
        }),
      clearDirty: () => set({ dirty: false }),
      reset: () => set({ ...EMPTY }),
    }),
    {
      name: 'apex.foods.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ saved, created, meals, recipes, recent, deleted, dirty }) => ({ saved, created, meals, recipes, recent, deleted, dirty }),
    },
  ),
);

export const foodsSnapshot = (s: Pick<FoodsState, 'saved' | 'created' | 'meals' | 'recipes' | 'deleted'>): FoodsSnapshot => ({
  saved: s.saved,
  created: s.created,
  meals: s.meals,
  recipes: s.recipes,
  deleted: Object.keys(s.deleted),
});
