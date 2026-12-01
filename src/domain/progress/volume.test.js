import { describe, expect, it } from 'vitest';
import { loggedVolume, volumeRange, weeklyVolumeStatus } from './volume.js';

const DAY = 86400000;
const NOW = 1700000000000;

function record(ts, exercises) {
  return { ts, exercises };
}

describe('volumeRange', () => {
  it('uses the muscle override for the phase when there is one', () => {
    expect(volumeRange('biceps', 'bulk')).toEqual([6, 10]);
  });

  it('falls back to the phase range for a muscle with no override', () => {
    expect(volumeRange('chest', 'bulk')).toEqual([10, 20]);
  });
});

describe('loggedVolume', () => {
  it('counts 1 set per primary muscle and 0.5 per secondary, warm-ups excluded', () => {
    // bench_press: primary chest, secondary [triceps, frontDelts] (catalog data)
    const records = [
      record(NOW, [
        {
          exerciseId: 'barbell_bench_press',
          sets: [
            { type: 'WRM', reps: 8, weightKg: 40 },
            { type: 'WRK', reps: 8, weightKg: 80 },
            { type: 'WRK', reps: 8, weightKg: 80 },
          ],
        },
      ]),
    ];
    const vol = loggedVolume(records, NOW, 7);
    expect(vol.chest).toBe(2);
    expect(vol.triceps).toBe(1);
    expect(vol.frontDelts).toBe(1);
  });

  it('counts drop sets and rest-pause/myo-rep sets only when the user opts in', () => {
    const records = [
      record(NOW, [
        {
          exerciseId: 'barbell_bench_press',
          sets: [
            { type: 'WRK', reps: 8, weightKg: 80 },
            { type: 'DRP', kind: 'dropSet', reps: 8, weightKg: 56 },
            { type: 'RPS', kind: 'restPause', reps: 4, weightKg: 80 },
            { type: 'RPS', kind: 'myoRep', reps: 4, weightKg: 80 },
            { type: 'WRK', kind: 'superset', reps: 12, weightKg: 10 },
          ],
        },
      ]),
    ];
    expect(loggedVolume(records, NOW, 7).chest).toBe(2);
    expect(loggedVolume(records, NOW, 7, { countIntensifiers: true }).chest).toBe(5);
  });

  it('skips records with no matching catalog exercise (the web app\'s older workouts)', () => {
    const records = [record(NOW, [{ exerciseId: 'Some Web Exercise Name', sets: [{ type: 'WRK', reps: 8, weightKg: 40 }] }])];
    expect(loggedVolume(records, NOW, 7)).toEqual({});
  });

  it('skips sets with no reps logged', () => {
    const records = [record(NOW, [{ exerciseId: 'barbell_bench_press', sets: [{ type: 'WRK', reps: 0, weightKg: 80 }] }])];
    expect(loggedVolume(records, NOW, 7)).toEqual({});
  });

  it('only counts records inside the window', () => {
    const records = [record(NOW - 10 * DAY, [{ exerciseId: 'barbell_bench_press', sets: [{ type: 'WRK', reps: 8, weightKg: 80 }] }])];
    expect(loggedVolume(records, NOW, 7)).toEqual({});
  });
});

describe('weeklyVolumeStatus', () => {
  it('flags a trained muscle with no sets logged as "none"', () => {
    const rows = weeklyVolumeStatus({ logged: {}, targets: { chest: 12 }, phase: 'bulk' });
    expect(rows[0]).toMatchObject({ muscle: 'chest', status: 'none', sets: 0 });
  });

  it('flags under the low landmark', () => {
    const rows = weeklyVolumeStatus({ logged: { biceps: 2 }, targets: { biceps: 8 }, phase: 'bulk' });
    expect(rows[0]).toMatchObject({ muscle: 'biceps', status: 'under', lo: 6, hi: 10 });
  });

  it('flags over the high landmark', () => {
    const rows = weeklyVolumeStatus({ logged: { biceps: 14 }, targets: { biceps: 8 }, phase: 'bulk' });
    expect(rows[0]).toMatchObject({ muscle: 'biceps', status: 'over' });
  });

  it('is "ok" within the landmarks', () => {
    const rows = weeklyVolumeStatus({ logged: { biceps: 8 }, targets: { biceps: 8 }, phase: 'bulk' });
    expect(rows[0]).toMatchObject({ muscle: 'biceps', status: 'ok' });
  });

  it('includes a logged muscle the plan has no target for this week', () => {
    const rows = weeklyVolumeStatus({ logged: { calves: 10 }, targets: {}, phase: 'bulk' });
    expect(rows.map((r) => r.muscle)).toContain('calves');
  });

  it('sorts most-concerning first: none, under, over, then ok', () => {
    const rows = weeklyVolumeStatus({
      logged: { chest: 0, biceps: 2, triceps: 14, calves: 10 },
      targets: { chest: 12, biceps: 8, triceps: 8, calves: 10 },
      phase: 'bulk',
    });
    expect(rows.map((r) => r.status)).toEqual(['none', 'under', 'over', 'ok']);
  });
});
