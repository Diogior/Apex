import { describe, expect, it } from 'vitest';

import type { TrainingDay } from '@/domain';
import {
  adjustRest,
  createSession,
  cursorPosition,
  elapsedSec,
  findPRs,
  logSet,
  moveCursor,
  realWarmups,
  setFeedback,
  targetFor,
  pause,
  reorderSeries,
  restLeftSec,
  resume,
  setField,
  setOrder,
  suggestWeight,
  summarize,
  swapExercise,
  toRecord,
  totals,
  unlogSet,
  type WorkoutRecord,
} from './logic';

const W = (reps: { min: number; max: number } | 'AMRAP', restSec = 90, rir = 2) => ({ type: 'WRK' as const, reps, rir, restSec });

const DAY: TrainingDay = {
  key: 'd1',
  title: 'Upper',
  rest: false,
  muscles: ['Chest'],
  equipment: [],
  stats: { exercises: 3, sets: 7, minutes: 30 },
  series: [
    {
      label: 'A',
      kind: 'straight',
      exercises: [
        {
          slot: 'A',
          exerciseId: 'barbell_bench_press',
          name: 'Bench Press',
          primary: 'chest',
          role: 'compound',
          tempo: '3/1/1/0',
          sets: [{ type: 'WRM', reps: { min: 8, max: 8 }, restSec: 60, loadPct: 0.5 }, W({ min: 6, max: 10 }, 150), W({ min: 6, max: 10 }, 150)],
        },
      ],
    },
    {
      label: 'B',
      kind: 'superset',
      exercises: [
        { slot: 'B1', exerciseId: 'cable_fly', name: 'Cable Fly', primary: 'chest', role: 'isolation', tempo: '2/1/1/0', sets: [W({ min: 10, max: 15 }, 10), W({ min: 10, max: 15 }, 10)] },
        { slot: 'B2', exerciseId: 'lateral_raise', name: 'Lateral Raise', primary: 'delts', role: 'isolation', tempo: '2/0/1/0', sets: [W({ min: 12, max: 20 }), W('AMRAP')] },
      ],
    },
  ],
};

const META = { id: 'plan-0-0', context: 'Test', source: { kind: 'plan' as const, programId: 'x', week: 0, day: 0 } };
const fresh = () => createSession(DAY, META, 1_000);

describe('session order', () => {
  it('runs straight series set by set and supersets round by round', () => {
    expect(setOrder(fresh()).map((r) => `${r.uid}:${r.set}`)).toEqual(['e0:0', 'e0:1', 'e0:2', 'e1:0', 'e2:0', 'e1:1', 'e2:1']);
  });

  it('starts on the first set and counts every set', () => {
    const s = fresh();
    expect(s.cursor).toEqual({ uid: 'e0', set: 0 });
    expect(totals(s)).toEqual({ total: 7, done: 0 });
    expect(cursorPosition(s)).toBe(1);
  });

  it('moves the cursor with previous/next and clamps at the ends', () => {
    let s = moveCursor(fresh(), -1);
    expect(cursorPosition(s)).toBe(1);
    s = moveCursor(s, 4);
    expect(s.cursor).toEqual({ uid: 'e2', set: 0 });
    expect(cursorPosition(moveCursor(s, 99))).toBe(7);
  });
});

describe('logging', () => {
  it('fills blank reps from the bottom of the range and the weight from the suggestion', () => {
    const s = logSet(fresh(), { uid: 'e0', set: 1 }, 2_000, { suggestedWeight: '60' });
    const set = s.series[0].exercises[0].sets[1];
    expect(set.log).toEqual({ done: true, reps: '6', weight: '60', rir: 2 });
  });

  it('keeps typed values and starts the set’s rest, then moves to the next open set', () => {
    let s = setField(fresh(), { uid: 'e0', set: 0 }, 'reps', '10');
    s = logSet(s, { uid: 'e0', set: 0 }, 5_000);
    expect(s.series[0].exercises[0].sets[0].log.reps).toBe('10');
    expect(s.rest).toEqual({ after: { uid: 'e0', set: 0 }, endsAt: 65_000, total: 60 });
    expect(s.cursor).toEqual({ uid: 'e0', set: 1 });
    expect(totals(s).done).toBe(1);
  });

  it('wraps round to a skipped set', () => {
    let s = fresh();
    for (const r of setOrder(s).slice(1)) s = setField(s, r, 'reps', '1');
    for (const r of setOrder(s).slice(1, -1)) s = logSet(s, r, 0);
    s = setField(s, { uid: 'e2', set: 1 }, 'reps', '12');
    s = logSet(s, { uid: 'e2', set: 1 }, 0);
    expect(s.cursor).toEqual({ uid: 'e0', set: 0 });
  });

  it('will not log an AMRAP set until reps are typed', () => {
    const ref = { uid: 'e2', set: 1 };
    const s = logSet(fresh(), ref, 0);
    expect(s.series[1].exercises[1].sets[1].log.done).toBe(false);
    expect(logSet(setField(s, ref, 'reps', '14'), ref, 0).series[1].exercises[1].sets[1].log.done).toBe(true);
  });

  it('skips the timer when auto rest is off, and undoing a set clears its timer', () => {
    const ref = { uid: 'e0', set: 0 };
    expect(logSet(fresh(), ref, 0, { autoRest: false }).rest).toBeNull();
    const undone = unlogSet(logSet(fresh(), ref, 0), ref);
    expect(undone.rest).toBeNull();
    expect(undone.cursor).toEqual(ref);
    expect(totals(undone).done).toBe(0);
  });
});

describe('timers', () => {
  it('adjusts rest by ±15 s and ends it at zero', () => {
    let s = logSet(fresh(), { uid: 'e0', set: 0 }, 0); // 60 s rest
    expect(restLeftSec(s, 10_000)).toBe(50);
    s = adjustRest(s, 15, 10_000);
    expect(restLeftSec(s, 10_000)).toBe(65);
    expect(s.rest?.total).toBe(65);
    expect(adjustRest(s, -90, 10_000).rest).toBeNull();
  });

  it('pausing freezes the clock and the rest timer', () => {
    let s = logSet(fresh(), { uid: 'e0', set: 0 }, 11_000); // started at 1 s, 60 s rest
    s = pause(s, 21_000);
    expect(elapsedSec(s, 99_000)).toBe(20);
    expect(restLeftSec(s, 99_000)).toBe(50);
    s = resume(s, 121_000);
    expect(elapsedSec(s, 131_000)).toBe(30);
    expect(restLeftSec(s, 131_000)).toBe(40);
  });
});

describe('editing', () => {
  it('swaps an exercise but keeps what was logged', () => {
    let s = setField(fresh(), { uid: 'e0', set: 2 }, 'weight', '80');
    s = logSet(s, { uid: 'e0', set: 1 }, 0, { suggestedWeight: '70' });
    s = swapExercise(s, 'e0', { id: 'db_bench_press', name: 'Dumbbell Bench Press', primary: 'chest' });
    const ex = s.series[0].exercises[0];
    expect(ex.name).toBe('Dumbbell Bench Press');
    expect(ex.swappedFrom).toBe('barbell_bench_press');
    expect(ex.sets[1].log.weight).toBe('70');
    expect(ex.sets[2].log.weight).toBe('');
  });

  it('reorders series and reletters them', () => {
    const s = reorderSeries(fresh(), [1, 0]);
    expect(s.series.map((x) => x.label)).toEqual(['A', 'B']);
    expect(s.series[0].exercises.map((e) => e.slot)).toEqual(['A1', 'A2']);
    expect(s.series[1].exercises[0].slot).toBe('B');
    expect(s.series[1].exercises[0].uid).toBe('e0');
  });
});

describe('progression and records', () => {
  const set = (reps: number, weightKg: number) => ({ type: 'WRK' as const, reps, weightKg });

  it('progresses with the shared rules: smallest jump, smaller still in a cut, fixed reps below 8', () => {
    const bench = { sets: [W({ min: 6, max: 10 })], equipmentType: 'barbell', exerciseId: 'barbell_bench_press' };
    expect(targetFor(bench, [set(10, 100), set(10, 100)], 'kg', 'bulk')).toMatchObject({ kind: 'up', load: 102.5 });
    expect(targetFor(bench, [set(10, 100), set(10, 100)], 'kg', 'cut')).toMatchObject({ kind: 'up', load: 101 });
    expect(targetFor(bench, [set(10, 100), set(8, 100)], 'kg', 'bulk')?.kind).toBe('reps');
    expect(targetFor(bench, [set(10, 100), set(4, 100)], 'kg', 'bulk')?.kind).toBe('hold');
    expect(targetFor(bench, [set(10, 100)], 'lbs', 'bulk')).toMatchObject({ kind: 'up', load: 225.5 });
    const top = { sets: [W({ min: 5, max: 5 })], equipmentType: 'barbell', exerciseId: 'back_squat' };
    expect(targetFor(top, [set(5, 140)], 'kg', 'bulk')).toMatchObject({ kind: 'up', load: 142.5 });
    expect(targetFor(bench, [set(8, 100)], 'kg', 'bulk', [set(8, 100)])?.kind).toBe('technique');
  });

  const record = (ts: number, reps: number, weightKg: number): WorkoutRecord => ({
    id: `w${ts}`,
    ref: 'plan-0-0',
    ts,
    title: 'Upper',
    context: '',
    durationSec: 600,
    effort: 7,
    exercises: [{ exerciseId: 'barbell_bench_press', name: 'Bench Press', primary: 'chest', role: 'compound', sets: [{ type: 'WRM', reps: 8, weightKg: 40 }, set(reps, weightKg)] }],
  });

  it('suggests last time’s target, with warm-ups as a loadable percentage of it', () => {
    const s = fresh();
    const benchEx = s.series[0].exercises[0];
    const history = [record(1, 10, 80)];
    expect(suggestWeight(benchEx, 1, history, 'kg')).toBe('82.5');
    expect(suggestWeight(benchEx, 0, history, 'kg')).toBe('42.5'); // 82.5 × 50% = 41.25 → nearest 2.5 kg
    expect(suggestWeight(benchEx, 1, [], 'kg')).toBeNull();
  });

  it('counts a PR only when an earlier e1RM exists and is beaten', () => {
    expect(findPRs(record(2, 8, 100), [])).toEqual([]);
    expect(findPRs(record(2, 8, 100), [record(1, 8, 95)])).toHaveLength(1);
    expect(findPRs(record(2, 8, 90), [record(1, 8, 95)])).toEqual([]);
  });

  it('sizes warm-ups from the real e1RM once there is history', () => {
    // Last time 10 × 80 kg → target 82.5 kg; e1RM 107 → 77% → 3 warm-ups for a cold compound.
    const s = realWarmups(fresh(), [record(1, 10, 80)], 'kg');
    expect(s.series[0].exercises[0].sets.filter((x) => x.type === 'WRM')).toHaveLength(3);
    // No history for the flies: the plan's sets stay as they were.
    expect(s.series[1].exercises[0].sets).toHaveLength(2);
  });

  it('stores per-exercise feedback in the record', () => {
    let s = setFeedback(fresh(), 'e0', { tension: 3, pump: 2, jointPain: 0 });
    s = logSet(s, { uid: 'e0', set: 1 }, 0, { suggestedWeight: '60' });
    expect(toRecord(s, 1000, null, 'kg').exercises[0].feedback).toEqual({ tension: 3, pump: 2, jointPain: 0 });
  });

  it('records logged sets in kg and summarises the workout', () => {
    let s = fresh();
    s = setField(s, { uid: 'e0', set: 1 }, 'weight', '220');
    s = setField(s, { uid: 'e0', set: 1 }, 'reps', '10');
    s = logSet(s, { uid: 'e0', set: 1 }, 2_000);
    const r = toRecord(s, 301_000, 8, 'lbs');
    expect(r.durationSec).toBe(300);
    expect(r.exercises).toHaveLength(1);
    expect(r.exercises[0].sets[0]).toMatchObject({ type: 'WRK', reps: 10, weightKg: 99.79, techniqueStandard: true });
    const sum = summarize(s, r, [], 'lbs');
    expect(sum).toMatchObject({ minutes: 5, sets: 1, volumeKg: 998, effort: 8 });
    expect(sum.next[0].text).toMatch(/^\+5 lbs next time/);
  });
});
