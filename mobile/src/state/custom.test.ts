import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getExercise, workoutToDay, type CatalogExercise, type CustomWorkout } from '@/domain';
import { mergeById, useCustomStore } from './custom';

// Hoisted above the imports by vitest: the phone's SQLite store isn't available under Node.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const s = () => useCustomStore.getState();
const curl = { name: 'Spider curl', primary: ['biceps'], secondary: ['forearms'], equipment: 'dumbbell', isCompound: false };
const plan = (id: string, updatedAt: number, title = 'W') => ({ id, title, createdAt: 1, updatedAt, series: [{ exercises: [{ exerciseId: 'db_lateral_raise', sets: 3, reps: { min: 12, max: 15 } }] }] }) as CustomWorkout;

beforeEach(() => s().clear());

describe('custom exercises', () => {
  it('saves one, marks it changed and makes it findable by id', () => {
    const ex = s().saveExercise(curl)!;
    expect(ex.id).toBe('cx_spider_curl');
    expect(s().dirtyExercises).toBe(true);
    expect(getExercise(ex.id)?.name).toBe('Spider curl');
  });
  it('rejects an exercise with no muscle', () => {
    expect(s().saveExercise({ ...curl, primary: [] })).toBeNull();
    expect(s().exercises).toHaveLength(0);
  });
  it('edits in place (same id) and keeps when it was created', () => {
    const a = s().saveExercise(curl)!;
    const b = s().saveExercise({ ...curl, id: a.id, name: 'Spider curl (bench)' })!;
    expect(s().exercises).toHaveLength(1);
    expect(b.id).toBe(a.id);
    expect(b.createdAt).toBe(a.createdAt);
    expect(getExercise(a.id)?.name).toBe('Spider curl (bench)');
  });
  it('deleting removes it from the registry and leaves a tombstone', () => {
    const a = s().saveExercise(curl)!;
    s().removeExercise(a.id);
    expect(getExercise(a.id)).toBeUndefined();
    expect(s().deleted[a.id]).toBeGreaterThan(0);
  });
  it('a saved workout using it builds, and skips it once deleted', () => {
    const a = s().saveExercise(curl)!;
    const w = s().saveWorkout({ title: 'Arms', createdAt: 0, updatedAt: 0, series: [{ exercises: [{ exerciseId: a.id, sets: 3, reps: { min: 10, max: 12 } }] }, { exercises: [{ exerciseId: 'db_lateral_raise', sets: 3, reps: { min: 12, max: 15 } }] }] })!;
    expect(workoutToDay(w)?.stats.exercises).toBe(2);
    s().removeExercise(a.id);
    expect(workoutToDay(w)?.stats.exercises).toBe(1);
  });
});

describe('custom workouts', () => {
  it('gets an id on first save and keeps it when edited', () => {
    const a = s().saveWorkout({ title: 'Delts', createdAt: 0, updatedAt: 0, series: plan('x', 1).series })!;
    expect(a.id).toBeTruthy();
    const b = s().saveWorkout({ ...a, title: 'Delts v2' })!;
    expect(b.id).toBe(a.id);
    expect(s().workouts).toHaveLength(1);
    expect(s().workouts[0].title).toBe('Delts v2');
  });
  it('needs a name and an exercise', () => {
    expect(s().saveWorkout({ title: '', createdAt: 0, updatedAt: 0, series: plan('x', 1).series })).toBeNull();
    expect(s().saveWorkout({ title: 'Empty', createdAt: 0, updatedAt: 0, series: [] })).toBeNull();
  });
  it('delete leaves a tombstone', () => {
    const a = s().saveWorkout({ title: 'Delts', createdAt: 0, updatedAt: 0, series: plan('x', 1).series })!;
    s().removeWorkout(a.id);
    expect(s().workouts).toHaveLength(0);
    expect(s().deleted[a.id]).toBeGreaterThan(0);
  });
});

describe('merging', () => {
  it('the newer copy wins', () => {
    expect(mergeById([plan('a', 5, 'old')], [plan('a', 9, 'new')], {})[0].title).toBe('new');
    expect(mergeById([plan('a', 9, 'mine')], [plan('a', 5, 'theirs')], {})[0].title).toBe('mine');
  });
  it('a newer deletion removes the item; an older one does not', () => {
    expect(mergeById([plan('a', 5)], [], { a: 9 })).toHaveLength(0);
    expect(mergeById([plan('a', 9)], [], { a: 5 })).toHaveLength(1);
  });
  it('merges a pulled workouts doc and drops malformed items', () => {
    s().saveWorkout({ title: 'Mine', createdAt: 0, updatedAt: 0, series: plan('x', 1).series });
    s().mergeWorkouts({ v: 1, items: [plan('remote', 50, 'Theirs'), { id: 'bad', title: '', series: [] } as unknown as CustomWorkout], deleted: {} });
    expect(s().workouts.map((w) => w.title).sort()).toEqual(['Mine', 'Theirs']);
  });
  it('a pulled exercises doc adds exercises to the registry', () => {
    const remote = { id: 'cx_remote', name: 'Remote move', primary: ['abs'], secondary: [], equipment: 'bodyweight', needs: ['bodyweight'], isCompound: false, kind: 'isolation', custom: true, updatedAt: 7 } as unknown as CatalogExercise;
    s().mergeExercises({ v: 2, items: [remote], deleted: {} });
    expect(getExercise('cx_remote')?.name).toBe('Remote move');
  });
});

describe('web import', () => {
  it('adds once and skips ones you deleted', () => {
    const one = { id: 'cx_web_one', name: 'Web one', primary: ['chest'], secondary: [], equipment: 'dumbbell', createdAt: 3 } as unknown as CatalogExercise;
    s().importWeb([one]);
    expect(s().webImported).toBe(true);
    expect(s().exercises).toHaveLength(1);
    s().removeExercise('cx_web_one');
    s().importWeb([one]);
    expect(s().exercises).toHaveLength(0);
  });
});
