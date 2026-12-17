import { describe, expect, it } from 'vitest';

import type { TrainingDay } from '@/domain';
import { createSession, exerciseHistory, getSet, lighten, logSet, setBeyond, setField, setRir, summarize, toRecord, type WorkoutRecord } from './logic';

const W = (rir = 2) => ({ type: 'WRK' as const, reps: { min: 8, max: 12 }, rir, restSec: 90 });
const DAY_MS = 86400000;
const NOW = 100 * DAY_MS;
const META = { id: 'plan-0-0', context: 'Test', source: { kind: 'plan' as const, programId: 'x', week: 0, day: 0 } };

const day = (rir = 2): TrainingDay => ({
  key: 'd1',
  title: 'Chest',
  rest: false,
  muscles: ['Chest'],
  equipment: [],
  stats: { exercises: 1, sets: 2, minutes: 20 },
  series: [{ label: 'A', kind: 'straight', exercises: [{ slot: 'A', exerciseId: 'cable_fly', name: 'Cable Fly', primary: 'chest', role: 'isolation', tempo: '2/1/1/0', sets: [W(rir), W(rir)] }] }],
});

const fly = (sets: { reps: number; weightKg: number; rir?: number; rirRated?: boolean; rirTarget?: number; calibration?: { target: number; beyond: number } }[], daysAgo: number): WorkoutRecord => ({
  id: `w${daysAgo}`,
  ref: 'x',
  ts: NOW - daysAgo * DAY_MS,
  title: 'Chest',
  context: '',
  durationSec: 60,
  effort: null,
  exercises: [{ exerciseId: 'cable_fly', name: 'Cable Fly', primary: 'chest', role: 'isolation', sets: sets.map((x) => ({ type: 'WRK' as const, ...x })) }],
});

describe('calibration set (G1)', () => {
  it('makes the last working set of a safe isolation lift a to-failure check', () => {
    const s = createSession(day(), META, NOW, { history: [] });
    const set = getSet(s, { uid: 'e0', set: 1 });
    expect(set?.calibrate).toEqual({ target: 2 });
    expect(set?.rir).toBe(0);
    expect(getSet(s, { uid: 'e0', set: 0 })?.calibrate).toBeUndefined();
  });

  it('waits two weeks between checks and skips low-effort weeks', () => {
    const recent = fly([{ reps: 10, weightKg: 20, calibration: { target: 2, beyond: 3 } }], 5);
    expect(getSet(createSession(day(), META, NOW, { history: [recent] }), { uid: 'e0', set: 1 })?.calibrate).toBeUndefined();
    expect(getSet(createSession(day(3), META, NOW, { history: [] }), { uid: 'e0', set: 1 })?.calibrate).toBeUndefined();
  });

  it('records the guess and reports how close it was', () => {
    const ref = { uid: 'e0', set: 1 };
    let s = createSession(day(), META, NOW, { history: [] });
    s = logSet(s, { uid: 'e0', set: 0 }, NOW, { suggestedWeight: '20' });
    s = logSet(s, ref, NOW, { suggestedWeight: '20' });
    expect(getSet(s, ref)?.log).toMatchObject({ rir: 0, rirRated: true });
    s = setBeyond(s, ref, 5);
    const record = toRecord(s, NOW + 1, null, 'kg');
    expect(record.exercises[0].sets[1]).toMatchObject({ rir: 0, rirTarget: 0, calibration: { target: 2, beyond: 5 } });
    expect(summarize(s, record, [], 'kg').calibration).toMatch(/closer to failure/);
  });

  it('is cancelled by a lighter session', () => {
    const s = lighten(createSession(day(), META, NOW, { history: [] }));
    expect(s.series[0].exercises[0].sets.some((x) => x.calibrate)).toBe(false);
  });
});

describe('RIR in progression (G2)', () => {
  const rated = (n: number) => Array.from({ length: n }, (_, i) => fly([{ reps: 10, weightKg: 20, rir: 2, rirRated: true, rirTarget: 2 }], 30 + i));

  it('stores the prescribed RIR beside the logged one', () => {
    let s = createSession(day(3), META, NOW, { history: [] });
    s = setRir(logSet(s, { uid: 'e0', set: 0 }, NOW, { suggestedWeight: '20' }), { uid: 'e0', set: 0 }, 1);
    expect(toRecord(s, NOW + 1, null, 'kg').exercises[0].sets[0]).toMatchObject({ rir: 1, rirRated: true, rirTarget: 3 });
  });

  it('only lets ratings steer the target once enough sessions are rated, and explains it', () => {
    // A recent calibration (unrated) keeps today's sets plain.
    const cal = fly([{ reps: 10, weightKg: 20, calibration: { target: 2, beyond: 2 } }], 3);
    const play = (history: WorkoutRecord[]) => {
      history = [...history, cal];
      let s = createSession(day(2), META, NOW, { history });
      for (const i of [0, 1]) {
        const ref = { uid: 'e0', set: i };
        s = setField(s, ref, 'reps', '12');
        s = setRir(logSet(s, ref, NOW, { suggestedWeight: '20' }), ref, 4);
      }
      return summarize(s, toRecord(s, NOW + 1, null, 'kg'), history, 'kg').next[0];
    };
    // Equipment step for cables is 2.5 kg; easier by 2+ with trust → double jump.
    const fresh = play([]);
    expect(fresh.text).toMatch(/\+2\.5 kg/);
    expect(fresh.reason).toMatch(/You hit/);
    const trusted = play(rated(3));
    expect(trusted.text).toMatch(/\+5 kg/);
    expect(trusted.reason).toMatch(/bigger jump/);
  });

  it('sizes warm-ups from reps to failure when sets were rated', () => {
    const h = exerciseHistory([fly([{ reps: 10, weightKg: 100, rir: 2, rirRated: true }], 1)], 'cable_fly', 1)[0];
    expect(h.warmE1rmKg).toBeGreaterThan(h.bestE1rmKg);
  });
});
