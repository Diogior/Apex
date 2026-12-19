import { describe, expect, it } from 'vitest';

import type { TrainingDay } from '@/domain';
import {
  createSession,
  getSet,
  lighten,
  logSet,
  openRating,
  readinessAt,
  setPartials,
  setField,
  setReadiness,
  setRir,
  setSoreness,
  skipSoreness,
  sorenessMuscles,
  toRecord,
  toggleSkip,
  unlogSet,
  type WorkoutRecord,
} from './logic';

const W = (rir = 2, kind?: 'lengthenedPartial' | 'topSet') => ({ type: 'WRK' as const, kind, reps: { min: 8, max: 12 }, rir, restSec: 90 });
const WRM = { type: 'WRM' as const, reps: { min: 8, max: 8 }, restSec: 60, loadPct: 0.5 };

const DAY: TrainingDay = {
  key: 'd1',
  title: 'Upper',
  rest: false,
  muscles: ['Chest'],
  equipment: [],
  stats: { exercises: 3, sets: 9, minutes: 40 },
  series: [
    {
      label: 'A',
      kind: 'straight',
      exercises: [
        { slot: 'A', exerciseId: 'barbell_bench_press', name: 'Bench Press', primary: 'chest', role: 'compound', tempo: '3/1/1/0', sets: [WRM, WRM, W(2), W(2), W(1)] },
      ],
    },
    {
      label: 'B',
      kind: 'straight',
      exercises: [{ slot: 'B', exerciseId: 'cable_fly', name: 'Cable Fly', primary: 'chest', role: 'isolation', tempo: '2/1/1/0', sets: [W(1), W(0, 'lengthenedPartial')] }],
    },
    {
      label: 'C',
      kind: 'straight',
      exercises: [{ slot: 'C', exerciseId: 'lateral_raise', name: 'Lateral Raise', primary: 'sideDelts', role: 'isolation', tempo: '2/0/1/0', sets: [{ type: 'WRK', reps: { seconds: 30 }, restSec: 60 }, W(2)] }],
    },
  ],
};

const META = { id: 'plan-0-0', context: 'Test', source: { kind: 'plan' as const, programId: 'x', week: 0, day: 0 } };
const DAY_MS = 86400000;
const NOW = 100 * DAY_MS;
const past = (daysAgo: number, primary: string): WorkoutRecord => ({
  id: `w${daysAgo}`,
  ref: 'x',
  ts: NOW - daysAgo * DAY_MS,
  title: 'Old',
  context: '',
  durationSec: 60,
  effort: null,
  exercises: [{ exerciseId: 'x', name: 'X', primary, role: 'isolation', sets: [{ type: 'WRK', reps: 10, weightKg: 20 }] }],
});
const fresh = (history: WorkoutRecord[] = []) => createSession(DAY, META, NOW, { history });

describe('reps in reserve (G1)', () => {
  it('pre-fills the prescribed RIR on a logged working set and opens the chips', () => {
    let s = fresh();
    s = logSet(s, { uid: 'e0', set: 2 }, NOW);
    expect(getSet(s, { uid: 'e0', set: 2 })?.log.rir).toBe(2);
    expect(getSet(s, { uid: 'e0', set: 2 })?.log.rirRated).toBeUndefined();
    expect(s.rating).toEqual({ uid: 'e0', set: 2 });
  });

  it('does not rate warm-ups or timed holds', () => {
    let s = fresh();
    s = logSet(s, { uid: 'e0', set: 0 }, NOW);
    expect(s.rating).toBeNull();
    expect(getSet(s, { uid: 'e0', set: 0 })?.log.rir).toBeUndefined();
    s = logSet(s, { uid: 'e2', set: 0 }, NOW);
    expect(s.rating).toBeNull();
  });

  it('records a tapped RIR, closes the chips, and saves it to history', () => {
    let s = fresh();
    const ref = { uid: 'e0', set: 2 };
    s = setRir(logSet(s, ref, NOW), ref, 0);
    expect(s.rating).toBeNull();
    const set = toRecord(s, NOW + 1, null, 'kg').exercises[0].sets.find((x) => x.type === 'WRK');
    expect(set).toMatchObject({ rir: 0, rirRated: true });
  });

  it('keeps an untouched pre-fill without the rated flag', () => {
    const s = logSet(fresh(), { uid: 'e0', set: 2 }, NOW);
    const set = toRecord(s, NOW + 1, null, 'kg').exercises[0].sets[0];
    expect(set.rir).toBe(2);
    expect(set.rirRated).toBeUndefined();
  });

  it('can reopen the chips on any logged set, and unlogging closes them', () => {
    const ref = { uid: 'e0', set: 2 };
    let s = setRir(logSet(fresh(), ref, NOW), ref, 3);
    s = openRating(s, ref);
    expect(s.rating).toEqual(ref);
    s = unlogSet(s, ref);
    expect(s.rating).toBeNull();
  });
});

describe('partial reps (G8)', () => {
  it('keeps the chips open on a partial-rep set and saves the partials', () => {
    const ref = { uid: 'e1', set: 1 };
    let s = logSet(fresh(), ref, NOW);
    s = setRir(s, ref, 0);
    expect(s.rating).toEqual(ref);
    s = setPartials(s, ref, 4);
    expect(toRecord(s, NOW + 1, null, 'kg').exercises.find((e) => e.exerciseId === 'cable_fly')?.sets[0]).toMatchObject({ partialReps: 4, rir: 0 });
  });

  it('clamps partials and leaves zero out of history', () => {
    const ref = { uid: 'e1', set: 1 };
    let s = setPartials(logSet(fresh(), ref, NOW), ref, -3);
    expect(getSet(s, ref)?.log.partials).toBe(0);
    expect(toRecord(s, NOW + 1, null, 'kg').exercises[0].sets[0].partialReps).toBeUndefined();
    s = setPartials(s, ref, 99);
    expect(getSet(s, ref)?.log.partials).toBe(20);
  });
});

describe('soreness (G5)', () => {
  it('asks only about today’s muscles trained within the look-back window', () => {
    const s = fresh([past(2, 'chest'), past(3, 'quads'), past(20, 'sideDelts')]);
    expect(s.soreAsk).toEqual(['chest']);
    expect(sorenessMuscles(s.series, [], NOW)).toEqual([]);
  });

  it('closes the card once every muscle is answered, and saves the answers', () => {
    let s = fresh([past(2, 'chest'), past(1, 'sideDelts')]);
    expect(s.soreAsk).toEqual(['chest', 'sideDelts']);
    s = setSoreness(s, 'chest', 1);
    expect(s.soreDone).toBeFalsy();
    s = setSoreness(s, 'sideDelts', 0);
    expect(s.soreDone).toBe(true);
    s = logSet(s, { uid: 'e0', set: 2 }, NOW);
    expect(toRecord(s, NOW + 1, null, 'kg').soreness).toEqual({ chest: 1, sideDelts: 0 });
  });

  it('can be skipped, leaving nothing in history', () => {
    let s = skipSoreness(fresh([past(2, 'chest')]));
    expect(s.soreDone).toBe(true);
    s = logSet(s, { uid: 'e0', set: 2 }, NOW);
    expect(toRecord(s, NOW + 1, null, 'kg').soreness).toBeUndefined();
  });
});

describe('readiness (G5)', () => {
  it('asks under the last warm-up once the warm-ups are done', () => {
    let s = fresh();
    expect(readinessAt(s)).toBeNull();
    s = logSet(s, { uid: 'e0', set: 0 }, NOW);
    expect(readinessAt(s)).toBeNull();
    s = logSet(s, { uid: 'e0', set: 1 }, NOW);
    expect(readinessAt(s)).toEqual({ uid: 'e0', set: 1 });
    s = setReadiness(s, 'normal');
    expect(readinessAt(s)).toBeNull();
    expect(toRecord(logSet(s, { uid: 'e0', set: 2 }, NOW), NOW + 1, null, 'kg').readiness).toBe('normal');
  });

  it('asks under the last warm-up done when a later one is skipped', () => {
    let s = logSet(fresh(), { uid: 'e0', set: 0 }, NOW);
    s = toggleSkip(s, { uid: 'e0', set: 1 });
    expect(readinessAt(s)).toEqual({ uid: 'e0', set: 0 });
  });

  it('does not ask when every warm-up was skipped', () => {
    let s = toggleSkip(fresh(), { uid: 'e0', set: 0 });
    s = toggleSkip(s, { uid: 'e0', set: 1 });
    expect(readinessAt(s)).toBeNull();
  });
});

describe('lighter session', () => {
  it('drops one working set per exercise with two or more, keeps partial sets, and adds one RIR', () => {
    let s = logSet(fresh(), { uid: 'e0', set: 0 }, NOW);
    s = logSet(s, { uid: 'e0', set: 1 }, NOW);
    s = lighten(setReadiness(s, 'heavy'));
    const bench = s.series[0].exercises[0].sets;
    expect(bench.filter((x) => x.type === 'WRK').map((x) => x.rir)).toEqual([3, 3]);
    const fly = s.series[1].exercises[0].sets;
    expect(fly.map((x) => x.kind)).toEqual(['lengthenedPartial']);
    expect(fly[0].rir).toBe(1);
    expect(s.lighter).toBe(true);
    expect(s.cursor).toEqual({ uid: 'e0', set: 2 });
    expect(s.rest?.after).toEqual({ uid: 'e0', set: 1 });
    expect(toRecord(logSet(s, { uid: 'e0', set: 2 }, NOW), NOW + 1, null, 'kg').lighter).toBe(true);
  });

  it('never drops an exercise’s only working set or a logged one', () => {
    let s = fresh();
    s = logSet(s, { uid: 'e2', set: 1 }, NOW);
    s = lighten(s);
    // Lateral raise: the timed hold (still to do) goes, the logged set stays.
    expect(s.series[2].exercises[0].sets.length).toBe(1);
    expect(getSet(s, { uid: 'e2', set: 0 })?.log.done).toBe(true);
    // Fly keeps its only plain set plus the partial set: two working sets, the partial one protected.
    expect(lighten(s).series[1].exercises[0].sets.length).toBe(1);
  });
});

describe('local deload (G4)', () => {
  it('offers to drop the rest when a set falls well short, and drops only open working sets', async () => {
    const { dropRest, dismissDrop } = await import('./logic');
    const ref = { uid: 'e0', set: 2 };
    let s = setField(fresh(), ref, 'reps', '4'); // range 8–12, 4 short
    s = logSet(s, ref, NOW, { suggestedWeight: '60' });
    expect(s.dropOffer).toEqual(ref);
    expect(dismissDrop(s).dropOffer).toBeNull();
    s = dropRest(s, 'e0');
    const bench = s.series[0].exercises[0];
    expect(bench.sets.filter((x) => x.type === 'WRK')).toHaveLength(1);
    expect(bench.dropped).toBe(true);
    expect(s.dropOffer).toBeNull();
    // The cursor leaves the removed sets (back to the warm-ups still open).
    expect(s.cursor).toEqual({ uid: 'e0', set: 0 });
  });

  it('does not offer when the set was close to the range, or was the last one', () => {
    let s = setField(fresh(), { uid: 'e0', set: 2 }, 'reps', '7');
    s = logSet(s, { uid: 'e0', set: 2 }, NOW);
    expect(s.dropOffer).toBeNull();
    s = logSet(s, { uid: 'e0', set: 3 }, NOW);
    s = setField(s, { uid: 'e0', set: 4 }, 'reps', '2');
    s = logSet(s, { uid: 'e0', set: 4 }, NOW);
    expect(s.dropOffer).toBeNull();
  });

  it('tags plan workouts with their program and week', () => {
    const s = logSet(fresh(), { uid: 'e0', set: 2 }, NOW);
    expect(toRecord(s, NOW + 1, null, 'kg').plan).toEqual({ programId: 'x', week: 0, day: 0 });
  });
});
