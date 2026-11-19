import { describe, expect, it } from 'vitest';

import type { WorkoutRecord } from '@/features/session/logic';
import type { LegacyRecord } from '@/state/legacy';
import { findLogRecord, groupLogsByDay, loggedExercises, logStats, sortedLogs } from './logs';

const DAY = 86400000;
const NOW = 1700000000000;

function workout(over: Partial<WorkoutRecord> = {}): WorkoutRecord {
  return {
    id: 'w1',
    ref: 'plan-0-0',
    ts: NOW,
    title: 'Push Day A',
    context: 'The Ascent · Week 1',
    durationSec: 3000,
    effort: 7,
    exercises: [{ exerciseId: 'barbell_bench_press', name: 'Barbell Bench Press', primary: 'chest', role: 'main', sets: [{ type: 'WRK', reps: 8, weightKg: 80 }] }],
    ...over,
  };
}

function legacy(over: Partial<LegacyRecord> = {}): LegacyRecord {
  return {
    id: 'lg_1',
    ts: NOW - DAY,
    durationSec: 2400,
    title: 'Push Day',
    legacy: true,
    exercises: [{ exerciseId: 'Bench Press', sets: [{ type: 'WRK', reps: 8, weightKg: 70 }] }],
    ...over,
  };
}

describe('sortedLogs', () => {
  it('merges phone and web records, newest first', () => {
    const w = workout();
    const l = legacy();
    const out = sortedLogs([w], [l]);
    expect(out.map((r) => r.id)).toEqual(['w1', 'lg_1']);
  });

  it('filters to one program day title', () => {
    const w = workout({ id: 'w1', title: 'Push Day A' });
    const w2 = workout({ id: 'w2', title: 'Pull Day A', ts: NOW + DAY });
    const out = sortedLogs([w, w2], [], 'Push Day A');
    expect(out.map((r) => r.id)).toEqual(['w1']);
  });
});

describe('findLogRecord', () => {
  it('finds a phone record by id', () => {
    const w = workout();
    expect(findLogRecord([w], [], 'w1')?.title).toBe('Push Day A');
  });

  it('finds a legacy record by id', () => {
    const l = legacy();
    expect(findLogRecord([], [l], 'lg_1')?.legacy).toBe(true);
  });

  it('returns null for an unknown id', () => {
    expect(findLogRecord([], [], 'nope')).toBeNull();
  });
});

describe('groupLogsByDay', () => {
  it('groups records from the same calendar day together, newest day first', () => {
    const sameDay1 = workout({ id: 'a', ts: NOW });
    const sameDay2 = workout({ id: 'b', ts: NOW + 60000 });
    const otherDay = workout({ id: 'c', ts: NOW - 5 * DAY });
    const groups = groupLogsByDay(sortedLogs([sameDay1, sameDay2, otherDay], []));
    expect(groups).toHaveLength(2);
    expect(groups[0].records.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });
});

describe('logStats', () => {
  it('counts working sets and volume, excluding warm-ups', () => {
    const w = workout({
      exercises: [
        {
          exerciseId: 'barbell_bench_press',
          name: 'Barbell Bench Press',
          primary: 'chest',
          role: 'main',
          sets: [
            { type: 'WRM', reps: 8, weightKg: 40 },
            { type: 'WRK', reps: 8, weightKg: 80 },
          ],
        },
      ],
    });
    const stats = logStats(findLogRecord([w], [], 'w1')!);
    expect(stats.sets).toBe(1);
    expect(stats.volumeKg).toBe(640);
  });
});

describe('loggedExercises', () => {
  it('lists catalog exercises you have logged, newest first, with a session count', () => {
    const w1 = workout({ id: 'w1', ts: NOW - DAY, exercises: [{ exerciseId: 'barbell_bench_press', name: 'Barbell Bench Press', primary: 'chest', role: 'main', sets: [{ type: 'WRK', reps: 8, weightKg: 80 }] }] });
    const w2 = workout({ id: 'w2', ts: NOW, exercises: [{ exerciseId: 'barbell_bench_press', name: 'Barbell Bench Press', primary: 'chest', role: 'main', sets: [{ type: 'WRK', reps: 8, weightKg: 85 }] }] });
    const out = loggedExercises([w1, w2]);
    expect(out).toEqual([{ exerciseId: 'barbell_bench_press', name: 'Barbell Bench Press', lastTs: NOW, sessions: 2 }]);
  });

  it('skips exercises with no catalog match (the web app\'s older entries)', () => {
    const w = workout({ exercises: [{ exerciseId: 'Some Web Name', name: 'Some Web Name', primary: '', role: 'main', sets: [{ type: 'WRK', reps: 8, weightKg: 80 }] }] });
    expect(loggedExercises([w])).toEqual([]);
  });
});
