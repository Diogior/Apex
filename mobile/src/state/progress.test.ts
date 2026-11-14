import { beforeEach, describe, expect, it, vi } from 'vitest';

import { weightEntry, type WeightEntry } from '@/domain';
import { useCheckInStore } from './checkins';
import { useProfileStore } from './profile';
import { useSessionStore } from './session';
import { deleteWeight, editWeight, logWeight, restoreWeight, useWeightStore } from './weight';

// Hoisted above the imports by vitest: the phone's SQLite store isn't available under Node.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));
// The program store imports a React Native component for feedback; the tests don't need it.
vi.mock('@/features/session/Feedback', () => ({ feedbackByExercise: () => ({}) }));

const DAY = 86400000;
const NOW = new Date(2026, 10, 13, 12).getTime();
const w = () => useWeightStore.getState();
const list = () => Object.values(w().entries).sort((a, b) => a.ts - b.ts);
const profileWeight = () => useProfileStore.getState().web?.weight;

beforeEach(() => {
  useWeightStore.getState().reset();
  useCheckInStore.getState().reset();
  useProfileStore.getState().reset();
  useProfileStore.getState().update({ weight: '180', name: 'Dio' });
});

describe('weight log', () => {
  it('keeps one weigh-in per day and remembers the one it replaced', () => {
    const a = w().log(181, NOW);
    const b = w().log(182.5, NOW + 3600000);
    expect(list().map((e) => e.id)).toEqual([b.id]);
    expect(w().deleted[a.id]).toBe(true);
    expect(w().dirty).toBe(true);
  });

  it('edits, removes and restores', () => {
    const a = w().log(181, NOW);
    w().update(a.id, 180.4);
    expect(w().entries[a.id].lb).toBe(180.4);
    const gone = w().remove(a.id);
    expect(list()).toEqual([]);
    expect(w().remove('nope')).toBeNull();
    w().restore(gone as WeightEntry);
    expect(list()).toHaveLength(1);
    expect(w().deleted[a.id]).toBeUndefined();
  });

  it('merges a pulled log: local wins on the same id, tombstones are respected, nothing is marked to push', () => {
    const local = weightEntry(181, NOW, 'a');
    w().addMany([local, weightEntry(182, NOW - DAY, 'b')]);
    w().clearDirty(w().rev);
    expect(w().dirty).toBe(false);
    w().merge([weightEntry(999, NOW, 'a'), weightEntry(175, NOW - 2 * DAY, 'c'), weightEntry(170, NOW - 3 * DAY, 'd')], ['b', 'd']);
    expect(w().entries.a.lb).toBe(181);
    expect(w().entries.c.lb).toBe(175);
    expect(w().entries.b).toBeUndefined(); // the cloud says it was deleted
    expect(w().entries.d).toBeUndefined();
    expect(w().deleted.b).toBe(true);
    expect(w().dirty).toBe(false);
  });

  it('does not bring back a weigh-in deleted here when the web app log is merged again', () => {
    const fromWeb = weightEntry(190, NOW - 5 * DAY, 'w1_123');
    w().merge([fromWeb], []);
    const removed = w().remove('w1_123');
    expect(removed).not.toBeNull();
    w().merge([fromWeb], []);
    expect(w().entries.w1_123).toBeUndefined();
  });

  it('adds the starting weight without overriding anything deleted', () => {
    w().addMany([weightEntry(180, NOW - DAY, 'w_start')]);
    expect(w().entries.w_start.lb).toBe(180);
    w().remove('w_start');
    w().addMany([weightEntry(180, NOW - DAY, 'w_start')]);
    expect(w().entries.w_start).toBeUndefined();
  });

  it('only clears the changed flag when nothing changed while a push was in flight', () => {
    w().log(180, NOW);
    const rev = w().rev;
    w().log(181, NOW + DAY);
    w().clearDirty(rev);
    expect(w().dirty).toBe(true);
    w().clearDirty(w().rev);
    expect(w().dirty).toBe(false);
  });
});

describe('profile weight follows the weigh-ins', () => {
  it('sets the profile weight to the newest weigh-in', () => {
    logWeight(185, NOW);
    expect(profileWeight()).toBe('185');
    logWeight(184.6, NOW + DAY);
    expect(profileWeight()).toBe('184.6');
  });

  it('leaves the profile weight alone when you log an older day', () => {
    logWeight(185, NOW);
    logWeight(190, NOW - 10 * DAY);
    expect(profileWeight()).toBe('185');
  });

  it('follows an edit to the newest weigh-in, and falls back when it is deleted', () => {
    logWeight(185, NOW - DAY);
    const latest = logWeight(186, NOW);
    editWeight(latest.id, 186.4);
    expect(profileWeight()).toBe('186.4');
    const removed = deleteWeight(latest.id);
    expect(profileWeight()).toBe('185');
    restoreWeight(removed as WeightEntry);
    expect(profileWeight()).toBe('186.4');
  });

  it('bumps the profile revision so the new weight is pushed', () => {
    const before = useProfileStore.getState().rev;
    logWeight(185, NOW);
    expect(useProfileStore.getState().rev).toBeGreaterThan(before);
    const again = useProfileStore.getState().rev;
    logWeight(185, NOW + 1000); // same weight again: nothing to change
    expect(useProfileStore.getState().rev).toBe(again);
  });
});

describe('check-ins', () => {
  it('adds a check-in with clamped answers', () => {
    const e = useCheckInStore.getState().add({ sleep: 7.5, stress: 15, energy: 6 }, NOW);
    expect(e).toMatchObject({ sleep: 7.5, stress: 10, energy: 6, ts: NOW });
    expect(useCheckInStore.getState().dirty).toBe(true);
  });

  it('merges like the weigh-ins do', () => {
    const s = useCheckInStore.getState();
    s.add({ sleep: 7, stress: 5, energy: 7 }, NOW);
    const mine = Object.keys(useCheckInStore.getState().entries)[0];
    useCheckInStore.getState().merge([{ id: 'c1_5', ts: NOW - 9 * DAY, sleep: 6, stress: 6, energy: 5 }, { id: mine, ts: NOW, sleep: 1, stress: 1, energy: 1 }, { id: 'c1_6', ts: NOW - 20 * DAY, sleep: 8, stress: 2, energy: 9 }], ['c1_6']);
    const e = useCheckInStore.getState().entries;
    expect(e.c1_5.sleep).toBe(6);
    expect(e[mine].sleep).toBe(7);
    expect(e.c1_6).toBeUndefined();
  });
});

describe('workout sync tracking', () => {
  const rec = (id: string, ts: number) => ({ id, ref: 'x', ts, title: 't', context: 'c', durationSec: 60, effort: null, exercises: [] });

  it('merges pulled workouts without marking them for pushing, and keeps order', () => {
    useSessionStore.setState({ history: [rec('b', NOW)], dirtyMonths: [] });
    useSessionStore.getState().mergeHistory([rec('a', NOW - 40 * DAY), rec('b', 1), rec('c', NOW + DAY)]);
    const h = useSessionStore.getState().history;
    expect(h.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(h.find((r) => r.id === 'b')?.ts).toBe(NOW);
    expect(useSessionStore.getState().dirtyMonths).toEqual([]);
  });

  it('marks and clears months to push', () => {
    useSessionStore.getState().markDirty(['2026-11', '2026-10', '2026-11']);
    expect(useSessionStore.getState().dirtyMonths).toEqual(['2026-11', '2026-10']);
    useSessionStore.getState().clearDirty(['2026-10']);
    expect(useSessionStore.getState().dirtyMonths).toEqual(['2026-11']);
  });
});

describe('finished programs', () => {
  it('counts a program as finished when every day of the last week is done', async () => {
    const { programFinished, dayId } = await import('./program');
    const weeks = [7, 7, 7];
    const lastWeekDone: Record<string, true> = Object.fromEntries(Array.from({ length: 7 }, (_, d) => [dayId(2, d), true as const]));
    expect(programFinished(weeks, {})).toBe(false);
    expect(programFinished(weeks, lastWeekDone)).toBe(true);
    const almost = { ...lastWeekDone };
    delete almost[dayId(2, 6)];
    expect(programFinished(weeks, almost)).toBe(false);
    // Earlier weeks done doesn't count.
    expect(programFinished(weeks, Object.fromEntries(Array.from({ length: 14 }, (_, i) => [dayId(Math.floor(i / 7), i % 7), true as const])))).toBe(false);
    expect(programFinished([], {})).toBe(false);
  });

  it('remembers a finished program once, and keeps it when the program is switched', async () => {
    const { useProgramStore } = await import('./program');
    useProgramStore.getState().markFinished('the_ascent', 100);
    useProgramStore.getState().markFinished('the_ascent', 200);
    expect(useProgramStore.getState().finished.the_ascent).toBe(100);
    useProgramStore.getState().setProgram('base_camp');
    expect(useProgramStore.getState().finished.the_ascent).toBe(100);
  });
});
