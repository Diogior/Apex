import { describe, expect, it } from 'vitest';

import {
  CHECKIN_LIMITS,
  ago,
  checkInEntry,
  checkInsFromV1,
  checkedInRecently,
  computeRings,
  dayOf,
  fromDisplay,
  lastCheckIn,
  latestWeight,
  legacyWorkouts,
  movingAverage,
  nextAction,
  plausibleWeight,
  rangeEntries,
  setsIn,
  toDisplay,
  totalSets,
  totalVolumeKg,
  weekChange,
  weighedToday,
  weightEntry,
  weightsFromV1,
} from './index.js';

const DAY = 86400000;
const noon = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const NOW = noon(2026, 11, 13);
const w = (daysAgo, lb) => weightEntry(lb, NOW - daysAgo * DAY, `w${daysAgo}`);

describe('units', () => {
  it('converts for display and back without drifting', () => {
    expect(toDisplay(180, 'lb')).toBe(180);
    expect(toDisplay(180, 'kg')).toBe(81.6);
    expect(fromDisplay(81.6, 'kg')).toBeCloseTo(179.9, 1);
    expect(toDisplay(fromDisplay(82.5, 'kg'), 'kg')).toBe(82.5);
    expect(toDisplay(fromDisplay(185.4, 'lb'), 'lb')).toBe(185.4);
  });

  it('rejects weights that are not believable', () => {
    expect(plausibleWeight(180, 'lb')).toBe(true);
    expect(plausibleWeight(82, 'kg')).toBe(true);
    expect(plausibleWeight(18, 'lb')).toBe(false);
    expect(plausibleWeight(900, 'lb')).toBe(false);
    expect(plausibleWeight(Number.NaN, 'kg')).toBe(false);
  });
});

describe('web weight log', () => {
  it('reads the web app log with stable ids and skips junk', () => {
    const list = weightsFromV1([{ ts: NOW, weight: '182.4' }, { ts: NOW - DAY, weight: 181 }, { ts: 0, weight: 180 }, { ts: NOW, weight: 'x' }, { weight: 180 }, null]);
    expect(list.map((e) => e.id)).toEqual([`w1_${NOW}`, `w1_${NOW - DAY}`]);
    expect(list[0]).toMatchObject({ lb: 182.4, date: '2026-11-13' });
    expect(weightsFromV1('nope')).toEqual([]);
  });
});

describe('weight ranges and averages', () => {
  const log = [w(40, 190), w(20, 188), w(8, 187), w(6, 186.5), w(3, 186), w(0, 185.5)];

  it('slices to a range ending now, oldest first', () => {
    expect(rangeEntries(log, '1W', NOW).map((e) => e.id)).toEqual(['w6', 'w3', 'w0']);
    expect(rangeEntries(log, '1M', NOW)).toHaveLength(5);
    expect(rangeEntries(log, 'All', NOW)).toHaveLength(6);
    expect(rangeEntries([], '3M', NOW)).toEqual([]);
    expect(rangeEntries([...log].reverse(), 'All', NOW)[0].id).toBe('w40');
  });

  it('averages the weigh-ins in the seven days up to each one, with gaps', () => {
    const avg = movingAverage(log);
    expect(avg[0].avg).toBe(190); // a lone first weigh-in
    expect(avg[1].avg).toBe(188); // 20 days later: the first is out of the window
    const last = avg[avg.length - 1];
    expect(last.avg).toBeCloseTo((186.5 + 186 + 185.5) / 3, 5); // days 6, 3 and 0; day 8 is out
    expect(movingAverage([])).toEqual([]);
  });

  it('finds the latest weigh-in, whether you weighed in today, and the week change', () => {
    expect(latestWeight(log).id).toBe('w0');
    expect(latestWeight([])).toBeNull();
    expect(weighedToday(log, NOW)).toBe(true);
    expect(weighedToday(log.slice(0, 5), NOW)).toBe(false);
    expect(weekChange(log)).toBe(-1); // 185.5 now vs 186.5 six days ago, the nearest weigh-in at least six days back
    expect(weekChange([w(0, 180), w(3, 181)])).toBeNull(); // nothing a week back
    expect(weekChange([])).toBeNull();
  });

  it('says how long ago, by calendar day', () => {
    expect(ago(NOW, NOW)).toBe('Today');
    expect(ago(NOW - DAY, NOW)).toBe('Yesterday');
    expect(ago(NOW - 5 * DAY, NOW)).toBe('5 days ago');
    expect(ago(new Date(2026, 10, 12, 23, 30).getTime(), new Date(2026, 10, 13, 0, 10).getTime())).toBe('Yesterday');
  });

  it('works across a year end', () => {
    const jan = noon(2027, 1, 2);
    const list = [weightEntry(180, noon(2026, 12, 30), 'a'), weightEntry(179, noon(2027, 1, 2), 'b')];
    expect(rangeEntries(list, '1W', jan)).toHaveLength(2);
    expect(dayOf(noon(2026, 12, 31))).toBe('2026-12-31');
  });
});

describe('check-ins', () => {
  it('clamps answers to the scales and keeps defaults for blanks', () => {
    const e = checkInEntry({ sleep: 20, stress: 0, energy: 'x' }, NOW, 'c');
    expect(e).toMatchObject({ id: 'c', ts: NOW, sleep: CHECKIN_LIMITS.sleep.max, stress: CHECKIN_LIMITS.stress.min, energy: CHECKIN_LIMITS.energy.default });
  });

  it('reads the web check-ins with stable ids and finds the latest', () => {
    const list = checkInsFromV1([{ ts: NOW - 9 * DAY, sleep: 6, stress: 6, energy: 5 }, { ts: NOW - 2 * DAY, sleep: 8, stress: 3, energy: 8 }, { sleep: 7 }]);
    expect(list.map((e) => e.id)).toEqual([`c1_${NOW - 9 * DAY}`, `c1_${NOW - 2 * DAY}`]);
    expect(lastCheckIn(list)).toBe(NOW - 2 * DAY);
    expect(lastCheckIn([])).toBeNull();
    expect(checkInsFromV1(null)).toEqual([]);
  });

  it('counts a check-in toward Track for seven days', () => {
    expect(checkedInRecently(NOW - 6 * DAY, NOW)).toBe(true);
    expect(checkedInRecently(NOW - 7 * DAY, NOW)).toBe(false);
    expect(checkedInRecently(null, NOW)).toBe(false);
    expect(checkedInRecently(NOW + 5 * DAY, NOW)).toBe(false);
  });
});

describe('rings', () => {
  const base = {
    train: { rest: false, plannedSets: 20, setsDone: 0, complete: false },
    fuel: { protein: 0, proteinTarget: 180, kcal: 0, kcalTarget: 2800 },
    track: { weighedIn: false, foodLogged: false, checkedIn: false },
  };
  const rings = (o = {}) => computeRings({ ...base, ...o });

  it('closes Train on a finished day or a rest day, and shows progress in between', () => {
    expect(rings().train).toMatchObject({ fraction: 0, closed: false });
    expect(rings({ train: { ...base.train, setsDone: 10 } }).train).toMatchObject({ fraction: 0.5, closed: false, label: '10 of 20 sets' });
    expect(rings({ train: { ...base.train, setsDone: 10, complete: true } }).train).toMatchObject({ fraction: 1, closed: true });
    expect(rings({ train: { rest: true } }).train).toMatchObject({ fraction: 1, closed: true, rest: true });
    expect(rings({ train: { ...base.train, setsDone: 40 } }).train.fraction).toBe(1);
  });

  it('closes Fuel only when protein is met and calories are within 10%', () => {
    expect(rings({ fuel: { ...base.fuel, protein: 190, kcal: 2900 } }).fuel.closed).toBe(true);
    expect(rings({ fuel: { ...base.fuel, protein: 190, kcal: 3400 } }).fuel).toMatchObject({ closed: false, fraction: 1, calOk: false });
    expect(rings({ fuel: { ...base.fuel, protein: 90, kcal: 1500 } }).fuel.fraction).toBeCloseTo(0.5);
    expect(rings({ fuel: { protein: 100, proteinTarget: 0, kcal: 0, kcalTarget: 0 } }).fuel).toMatchObject({ fraction: 0, closed: false });
  });

  it('splits Track into thirds', () => {
    expect(rings({ track: { weighedIn: true, foodLogged: false, checkedIn: false } }).track).toMatchObject({ fraction: 1 / 3, label: '1 of 3 logged' });
    expect(rings({ track: { weighedIn: true, foodLogged: true, checkedIn: true } }).track.closed).toBe(true);
  });

  it('reports when everything is closed', () => {
    const all = rings({ train: { rest: true }, fuel: { ...base.fuel, protein: 200, kcal: 2800 }, track: { weighedIn: true, foodLogged: true, checkedIn: true } });
    expect(all.allClosed).toBe(true);
    expect(rings().allClosed).toBe(false);
  });
});

describe('next action', () => {
  const day = { title: 'Push', rest: false };
  const closedTrack = { weighedIn: true, foodLogged: true, checkedIn: true };
  const go = (o = {}, r = {}) =>
    nextAction({
      rings: computeRings({ train: { rest: false, plannedSets: 20, setsDone: 0 }, fuel: { protein: 0, proteinTarget: 180, kcal: 0, kcalTarget: 2800 }, track: { weighedIn: true, foodLogged: true, checkedIn: true }, ...r }),
      liveSession: false,
      setUp: true,
      todayDay: day,
      lastCheckInTs: NOW - DAY,
      firstSeenTs: NOW - 90 * DAY,
      now: NOW,
      ...o,
    });

  it('goes in order: resume, set up, weigh in, train, check in, fuel, done', () => {
    expect(go({ liveSession: true, setUp: false }).kind).toBe('resume');
    expect(go({ setUp: false }).kind).toBe('setup');
    expect(go({}, { track: { weighedIn: false, foodLogged: true, checkedIn: true } }).kind).toBe('weigh');
    // When the Bodyweight card asks for the weigh-in, Next doesn't ask twice.
    expect(go({ weighOnCard: true }, { track: { weighedIn: false, foodLogged: true, checkedIn: true } }).kind).toBe('train');
    expect(go().kind).toBe('train');
    expect(go({ todayDay: { title: 'Rest', rest: true }, lastCheckInTs: NOW - 8 * DAY }, { train: { rest: true } }).kind).toBe('checkin');
    expect(go({ todayDay: { title: 'Rest', rest: true } }, { train: { rest: true } }).kind).toBe('fuel');
    const done = go({ todayDay: { title: 'Rest', rest: true } }, { train: { rest: true }, fuel: { protein: 190, proteinTarget: 180, kcal: 2800, kcalTarget: 2800 } });
    expect(done).toMatchObject({ kind: 'done', cta: null });
  });

  it('does not nag about a check-in in the first week, and says how much protein is left', () => {
    const newcomer = go({ firstSeenTs: NOW - 3 * DAY, lastCheckInTs: null, todayDay: { title: 'Rest', rest: true } }, { train: { rest: true } });
    expect(newcomer.kind).toBe('fuel');
    expect(newcomer.title).toBe('180 g protein to go');
    expect(closedTrack.weighedIn).toBe(true);
  });
});

describe('workout totals', () => {
  const rec = (sets) => ({ id: 'r', ref: 'x', ts: NOW, title: 't', context: 'c', durationSec: 0, effort: null, exercises: [{ exerciseId: 'a', name: 'A', primary: '', role: 'compound', sets }] });
  const s = (type, reps, weightKg) => ({ type, reps, weightKg });

  it('counts working sets and weight lifted, not warm-ups or empty sets', () => {
    const r = rec([s('WRM', 10, 20), s('WRK', 8, 100), s('WRK', 6, 100), s('WRK', 0, 100), s('DRP', 10, 60)]);
    expect(setsIn(r)).toBe(3);
    expect(totalSets([r, r])).toBe(6);
    expect(totalVolumeKg([r])).toBe(800 + 600 + 600);
    expect(totalVolumeKg([])).toBe(0);
  });
});

describe('legacy web workouts', () => {
  const web = [
    { dayKey: 'push_a', ts: NOW - DAY, duration: 3300, effort: 4, completedExercises: [{ name: 'Bench Press', loggedSets: [{ weight: '225', reps: '5' }, { weight: 225, reps: 4 }, { weight: 135, reps: '' }] }] },
    { dayKey: 'custom_1', ts: NOW, completedExercises: [] },
    { dayKey: 'bad' },
    null,
  ];

  it('converts web history into records the Dashboard can count, in kg', () => {
    const list = legacyWorkouts(web);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ id: `lg_${NOW - DAY}`, title: 'push a', durationSec: 3300, effort: 4, legacy: true });
    expect(setsIn(list[0])).toBe(2);
    expect(list[0].exercises[0].sets[0].weightKg).toBeCloseTo(102.06, 1);
    expect(totalVolumeKg(list)).toBeCloseTo((225 * 5 + 225 * 4) / 2.20462, 0);
    expect(legacyWorkouts(undefined)).toEqual([]);
  });
});
