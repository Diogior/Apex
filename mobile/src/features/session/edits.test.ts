import { describe, expect, it } from 'vitest';

import type { TrainingDay } from '@/domain';
import {
  addSet,
  createSession,
  cursorPosition,
  getSet,
  isModified,
  logSet,
  nextOpen,
  partnerFor,
  removeSet,
  screenOrder,
  setField,
  setLabel,
  suggestFor,
  toCustomWorkout,
  toRecord,
  toggleSkip,
  totals,
  type Session,
} from './logic';

// Changing a workout mid-session: skipping warm-ups, adding sets of any type, superset rows.

const WRM = (loadPct: number) => ({ type: 'WRM' as const, kind: 'warmup' as const, reps: { min: 5, max: 5 }, restSec: 60, loadPct });
const WRK = { type: 'WRK' as const, kind: 'working' as const, reps: { min: 8, max: 10 }, rir: 2, restSec: 150, countsTowardVolume: true };

const DAY: TrainingDay = {
  key: 'd1',
  title: 'Push',
  rest: false,
  muscles: ['Chest'],
  equipment: [],
  stats: { exercises: 2, sets: 7, minutes: 30 },
  series: [
    {
      label: 'A',
      kind: 'straight',
      exercises: [
        { slot: 'A', exerciseId: 'barbell_bench_press', name: 'Barbell Bench Press', primary: 'chest', role: 'main', tempo: '3/1/1/0', sets: [WRM(0.4), WRM(0.6), WRM(0.8), WRK, WRK] },
      ],
    },
    {
      label: 'B',
      kind: 'straight',
      exercises: [{ slot: 'B', exerciseId: 'cable_fly', name: 'Cable Fly', primary: 'chest', role: 'isolation', tempo: '2/1/1/0', sets: [WRK, WRK] }],
    },
  ],
};

const META = { id: 'plan-0-0', context: 'Test', source: { kind: 'plan' as const, programId: 'x', week: 0, day: 0 } };
const fresh = () => createSession(DAY, META, 1_000);
const A = (set: number) => ({ uid: 'e0', set });
const labels = (s: Session, uid = 'e0') => s.series.flatMap((x) => x.exercises).find((e) => e.uid === uid)!.sets.map(setLabel);
const log = (s: Session, set: number, reps: string, weight: string) => logSet(setField(setField(s, A(set), 'reps', reps), A(set), 'weight', weight), A(set), 5_000, { autoRest: true });

describe('skipping warm-ups', () => {
  it('crosses a warm-up out without lowering completion, and moves the cursor past it', () => {
    const s = toggleSkip(fresh(), A(0));
    expect(getSet(s, A(0))?.log.skipped).toBe(true);
    expect(totals(s)).toEqual({ total: 6, done: 0 });
    expect(s.cursor).toEqual(A(1));
    expect(cursorPosition(s)).toBe(1);
    expect(nextOpen(s, null)).toEqual(A(1));
    expect(screenOrder(s)[0]).toEqual(A(1));
  });

  it('restores a skipped warm-up', () => {
    const s = toggleSkip(toggleSkip(fresh(), A(2)), A(2));
    expect(getSet(s, A(2))?.log.skipped).toBe(false);
    expect(totals(s).total).toBe(7);
  });

  it('only skips warm-ups that are not logged', () => {
    const s = fresh();
    expect(toggleSkip(s, A(3))).toBe(s);
    const logged = log(s, 0, '5', '40');
    expect(toggleSkip(logged, A(0))).toBe(logged);
  });

  it('leaves skipped warm-ups out of history', () => {
    let s = toggleSkip(fresh(), A(2));
    s = log(log(s, 0, '5', '40'), 3, '8', '100');
    const rec = toRecord(s, 9_000, null, 'kg');
    expect(rec.exercises[0].sets.map((x) => x.type)).toEqual(['WRM', 'WRK']);
  });

  it('logging a skipped warm-up counts it as done', () => {
    const s = logSet(toggleSkip(fresh(), A(0)), A(0), 5_000);
    expect(getSet(s, A(0))?.log.done).toBe(true);
    expect(getSet(s, A(0))?.log.skipped).toBeFalsy();
  });
});

describe('adding sets', () => {
  it('puts warm-ups after the last warm-up and working/back-off sets after the last working set', () => {
    let s = addSet(fresh(), 'e0', 'WRM');
    expect(labels(s)).toEqual(['WRM', 'WRM', 'WRM', 'WRM', 'WRK', 'WRK']);
    expect(getSet(s, A(3))).toMatchObject({ added: true, loadPct: 0.9, countsTowardVolume: false });
    s = addSet(s, 'e0', 'BO');
    expect(labels(s)).toEqual(['WRM', 'WRM', 'WRM', 'WRM', 'WRK', 'WRK', 'BO']);
    expect(getSet(s, A(6))).toMatchObject({ type: 'WRK', kind: 'backOff', loadPct: 0.75, countsTowardVolume: true });
    expect(s.cursor).toEqual(A(6));
  });

  it('nests drop sets, rest-pause and supersets under the last set logged', () => {
    let s = log(fresh(), 3, '8', '100');
    s = addSet(s, 'e0', 'DS');
    expect(labels(s)).toEqual(['WRM', 'WRM', 'WRM', 'WRK', 'DS', 'WRK']);
    s = log(s, 4, '6', '70');
    s = addSet(s, 'e0', 'SS', partnerFor('cable_lateral_raise')!);
    expect(labels(s)).toEqual(['WRM', 'WRM', 'WRM', 'WRK', 'DS', 'SS', 'WRK']);
    expect(getSet(s, A(5))?.partner?.exerciseId).toBe('cable_lateral_raise');
    s = addSet(s, 'e0', 'RP');
    // Under the drop set, after its nested superset row.
    expect(labels(s)).toEqual(['WRM', 'WRM', 'WRM', 'WRK', 'DS', 'SS', 'RP', 'WRK']);
  });

  it('re-points the rest timer when rows move down', () => {
    const s = log(fresh(), 3, '8', '100');
    expect(s.rest?.after).toEqual(A(3));
    const next = addSet(s, 'e0', 'WRM');
    expect(next.rest?.after).toEqual(A(4));
    expect(getSet(next, next.rest!.after)?.log.done).toBe(true);
  });

  it('needs a partner exercise for a superset', () => {
    const s = fresh();
    expect(addSet(s, 'e0', 'SS')).toBe(s);
  });

  it('pre-fills added sets from the set just done', () => {
    let s = log(fresh(), 3, '8', '100');
    s = addSet(s, 'e0', 'DS');
    s = addSet(s, 'e0', 'RP');
    const ex = s.series[0].exercises[0];
    expect(suggestFor(ex, 4, [], 'kg')).toBe('70');
    expect(suggestFor(ex, 5, [], 'kg')).toBe('100');
  });

  it('removes an added set that is not logged, and never a planned one', () => {
    const s = addSet(log(fresh(), 3, '8', '100'), 'e0', 'DS');
    const removed = removeSet(s, A(4));
    expect(labels(removed)).toEqual(['WRM', 'WRM', 'WRM', 'WRK', 'WRK']);
    expect(removeSet(s, A(3))).toBe(s);
  });
});

describe('saving a modified session', () => {
  it('saves superset rows under the partner exercise so its muscles get the volume', () => {
    let s = log(fresh(), 3, '8', '100');
    s = addSet(s, 'e0', 'SS', partnerFor('cable_lateral_raise')!);
    s = log(s, 4, '15', '10');
    const rec = toRecord(s, 9_000, null, 'kg');
    expect(rec.exercises.map((e) => e.exerciseId)).toEqual(['barbell_bench_press', 'cable_lateral_raise']);
    expect(rec.exercises[0].sets).toHaveLength(1);
    expect(rec.exercises[1]).toMatchObject({ pairedWith: 'barbell_bench_press', sets: [{ type: 'WRK', kind: 'superset', reps: 15, weightKg: 10 }] });
  });

  it('knows when the session differs from its workout', () => {
    expect(isModified(fresh())).toBe(false);
    expect(isModified(toggleSkip(fresh(), A(0)))).toBe(true);
    expect(isModified(addSet(fresh(), 'e1', 'WRK'))).toBe(true);
  });

  it('turns today’s version into a custom workout with the superset partner alongside', () => {
    let s = toggleSkip(fresh(), A(0));
    s = addSet(s, 'e0', 'WRK');
    s = addSet(s, 'e0', 'SS', partnerFor('cable_lateral_raise')!);
    const w = toCustomWorkout(s);
    expect(w.series[0].exercises).toEqual([
      { exerciseId: 'barbell_bench_press', sets: 3, reps: { min: 8, max: 10 } },
      { exerciseId: 'cable_lateral_raise', sets: 1, reps: expect.any(Object) },
    ]);
    expect(w.series[1].exercises).toEqual([{ exerciseId: 'cable_fly', sets: 2, reps: { min: 8, max: 10 } }]);
  });
});
