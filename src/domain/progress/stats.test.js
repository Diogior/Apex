import { describe, expect, it } from 'vitest';

import { findPRs } from '../programs/progression.js';
import { MEDAL_CONFIG } from './medalConfig.js';
import {
  computeMedals,
  computeXp,
  countPRs,
  dotGrid,
  heatmap,
  isStartWeight,
  levelFor,
  lifetimeStats,
  pastRings,
  phoneTrends,
  realWeighIns,
  streaks,
  thisWeek,
  topLift,
  weightEntry,
} from './index.js';

const DAY = 86400000;
const noon = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const NOW = noon(2026, 11, 13);
const TODAY = '2026-11-13';
const set = (...days) => new Set(days);

const rec = (ts, exercises = [], durationSec = 3600) => ({ id: `r${ts}`, ts, durationSec, exercises });
const lift = (exerciseId, ...sets) => ({ exerciseId, name: exerciseId.toUpperCase(), sets: sets.map(([weightKg, reps, extra]) => ({ type: 'WRK', weightKg, reps, ...extra })) });

describe('streaks', () => {
  it('counts back from today, or from yesterday before today is logged', () => {
    expect(streaks(set('2026-11-13', '2026-11-12', '2026-11-11'), TODAY)).toEqual({ current: 3, best: 3 });
    expect(streaks(set('2026-11-12', '2026-11-11'), TODAY)).toEqual({ current: 2, best: 2 });
    expect(streaks(set('2026-11-10'), TODAY)).toEqual({ current: 0, best: 1 });
    expect(streaks(set(), TODAY)).toEqual({ current: 0, best: 0 });
  });

  it('finds the best run anywhere, across a month and a year end', () => {
    const days = set('2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-05');
    expect(streaks(days, '2027-01-05')).toEqual({ current: 1, best: 4 });
  });

  it('ignores days after today', () => {
    expect(streaks(set('2026-11-13', '2026-11-14', '2026-11-15'), TODAY)).toEqual({ current: 1, best: 1 });
  });
});

describe('heatmap and dot grids', () => {
  it('lays a year out as week columns with today in the last one', () => {
    const h = heatmap(set('2026-11-13', '2026-11-02', '2025-11-10'), TODAY);
    expect(h.columns).toHaveLength(53);
    expect(h.columns.every((c) => c.length === 7)).toBe(true);
    // 2026-11-13 is a Friday: the last column is Mon 9 Nov to Sun 15 Nov.
    const last = h.columns[52];
    expect(last[0].date).toBe('2026-11-09');
    expect(last[4]).toMatchObject({ date: '2026-11-13', on: true, future: false });
    expect(last[5].future).toBe(true);
    expect(last[6].future).toBe(true);
    expect(h.columns[0][0].date).toBe('2025-11-10');
    expect(h.columns[0][0].on).toBe(true);
    expect(h.total).toBe(3);
  });

  it('labels months once, without crowding', () => {
    const h = heatmap(set(), TODAY);
    const labels = h.months.map((m) => m.label);
    expect(labels[labels.length - 1]).toBe('Nov');
    expect(labels).toContain('Jan');
    for (let i = 1; i < h.months.length; i++) expect(h.months[i].col - h.months[i - 1].col).toBeGreaterThanOrEqual(4);
  });

  it('builds a 30-day dot grid and counts the week', () => {
    const days = set('2026-11-13', '2026-11-11', '2026-11-05', '2026-10-20');
    const dots = dotGrid(days, TODAY, 30);
    expect(dots).toHaveLength(30);
    expect(dots[29]).toMatchObject({ date: TODAY, on: true, today: true });
    expect(dots[0].date).toBe('2026-10-15');
    expect(dots.filter((d) => d.on)).toHaveLength(4);
    expect(thisWeek(days, TODAY)).toBe(2); // the last seven days are 7 to 13 Nov: the 13th and the 11th
  });

  it('works across a year end', () => {
    const dots = dotGrid(set('2026-12-31', '2027-01-01'), '2027-01-02', 5);
    expect(dots.map((d) => d.date)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(dots.filter((d) => d.on)).toHaveLength(2);
  });
});

describe('lifetime stats', () => {
  it('totals workouts, time, volume and the weekly average', () => {
    const records = [rec(NOW - 27 * DAY, [lift('a', [100, 5])], 3600), rec(NOW - 13 * DAY, [lift('a', [100, 5])], 1800), rec(NOW, [lift('a', [50, 10])], 2700)];
    const s = lifetimeStats({ records, foodDays: 12, programsFinished: 1, now: NOW });
    expect(s).toMatchObject({ workouts: 3, foodDays: 12, programs: 1, timeSec: 8100, volumeKg: 1500 });
    expect(s.perWeek).toBeCloseTo(0.8, 1); // 3 workouts over 27 days
  });

  it('measures a short history over at least a week, and handles none', () => {
    expect(lifetimeStats({ records: [rec(NOW - DAY), rec(NOW)], now: NOW }).perWeek).toBe(2);
    expect(lifetimeStats({ records: [], now: NOW })).toMatchObject({ workouts: 0, perWeek: 0, timeSec: 0, volumeKg: 0 });
  });
});

describe('personal records', () => {
  const history = [
    rec(1, [lift('squat', [100, 5]), lift('bench', [60, 8])]),
    rec(2, [lift('squat', [100, 5]), lift('bench', [60, 8], [40, 20, { type: 'WRM' }])]), // same strength: nothing new, a warm-up never counts
    rec(3, [lift('squat', [110, 5]), lift('bench', [62.5, 8])]), // both beat the best
    rec(4, [lift('squat', [120, 5, { techniqueStandard: false }])]), // doesn't meet the standard
    rec(5, [lift('squat', [112.5, 5])]),
  ];

  it('counts sessions that beat every earlier estimated max, never a first lift', () => {
    expect(countPRs(history)).toBe(3);
    expect(countPRs([])).toBe(0);
    expect(countPRs([history[0]])).toBe(0);
  });

  it('agrees with the logger’s own PR check', () => {
    const asLoad = (r) => r.exercises.map((e) => ({ exerciseId: e.exerciseId, name: e.name, sets: e.sets.map((s) => ({ ...s, load: s.weightKg })) }));
    let total = 0;
    history.forEach((r, i) => {
      total += findPRs(asLoad(r), history.slice(0, i).map((p) => ({ exercises: asLoad(p) }))).length;
    });
    expect(countPRs(history)).toBe(total);
  });

  it('does not depend on the order the records come in', () => {
    expect(countPRs([...history].reverse())).toBe(3);
  });
});

describe('medals', () => {
  const base = { records: [], weighDays: set(), foodDays: set(), perfectDays: 0, checkIns: 0, programsFinished: 0, frequency: 4, today: TODAY };
  const ids = (m) => m.earned.map((x) => x.id);

  it('starts empty, with the first step of each line coming up', () => {
    const m = computeMedals(base);
    expect(m.earned).toEqual([]);
    expect(m.next.map((n) => n.id)).toEqual(['sessions-10', 'prs-1', 'weighStreak-7', 'foodStreak-7', 'perfectDays-1', 'programs-1', 'goals-1']);
    expect(m.xp.total).toBe(0);
    expect(m.level).toMatchObject({ level: 1, into: 0, need: 500 });
    expect(m.challenge).toMatchObject({ current: 0, earned: false });
  });

  it('earns a step when its value is reached, and shows progress to the next', () => {
    const records = Array.from({ length: 12 }, (_, i) => rec(NOW - i * DAY));
    const m = computeMedals({ ...base, records });
    expect(ids(m)).toEqual(expect.arrayContaining(['first-workout', 'sessions-10']));
    expect(ids(m)).not.toContain('sessions-25');
    const next = m.next.find((n) => n.id === 'sessions-25');
    expect(next).toMatchObject({ current: 12, progress: 12 / 25, tier: 'bronze' });
  });

  it('keeps a streak medal once earned, while progress follows the current streak', () => {
    const days = Array.from({ length: 8 }, (_, i) => `2026-10-${String(1 + i).padStart(2, '0')}`);
    const m = computeMedals({ ...base, weighDays: set(...days, '2026-11-13') });
    expect(ids(m)).toContain('weighStreak-7');
    expect(m.streaks.weigh).toEqual({ current: 1, best: 8 });
    expect(m.next.find((n) => n.id === 'weighStreak-30')).toMatchObject({ current: 1 });
  });

  it('earns food-streak, perfect-day and program medals', () => {
    const days = Array.from({ length: 7 }, (_, i) => `2026-11-${String(7 + i).padStart(2, '0')}`);
    const m = computeMedals({ ...base, foodDays: set(...days), perfectDays: 11, programsFinished: 1 });
    expect(ids(m)).toEqual(expect.arrayContaining(['foodStreak-7', 'perfectDays-1', 'perfectDays-10', 'programs-1']));
    expect(m.earned.find((x) => x.id === 'programs-1').tier).toBe('silver');
  });

  it('sizes the monthly challenge to the program and counts months met', () => {
    // 4 sessions a week in a 30-day month: round(4 * 30 / 7) = 17.
    const oct = Array.from({ length: 17 }, (_, i) => rec(noon(2026, 10, 1 + i)));
    const nov = Array.from({ length: 5 }, (_, i) => rec(noon(2026, 11, 1 + i)));
    const m = computeMedals({ ...base, records: [...oct, ...nov] });
    expect(m.challenge).toMatchObject({ id: 'month-2026-11', target: 17, current: 5, earned: false });
    expect(m.earned.filter((x) => x.group === 'challenge').map((x) => x.id)).toEqual([]); // October has 31 days: 18 needed
    const oct18 = [...oct, rec(noon(2026, 10, 20))];
    const again = computeMedals({ ...base, records: [...oct18, ...nov] });
    expect(again.earned.filter((x) => x.group === 'challenge').map((x) => x.id)).toEqual(['month-2026-10']);
    const full = computeMedals({ ...base, records: Array.from({ length: 17 }, (_, i) => rec(noon(2026, 11, 1 + i % 13))) });
    expect(full.challenge.earned).toBe(true);
  });

  it('ignores workouts dated after today in the challenge', () => {
    const m = computeMedals({ ...base, records: [rec(noon(2026, 12, 2))] });
    expect(m.challenge.current).toBe(0);
  });

  it('works out XP from the data plus a bonus per medal tier', () => {
    const x = computeXp({ workouts: 2, foodDays: 3, weighIns: 4, prs: 1, checkIns: 2, medals: [{ tier: 'bronze' }, { tier: 'gold' }] });
    const cfg = MEDAL_CONFIG;
    expect(x.total).toBe(2 * cfg.xp.workout + 3 * cfg.xp.foodDay + 4 * cfg.xp.weighIn + cfg.xp.pr + 2 * cfg.xp.checkIn + cfg.tierXp.bronze + cfg.tierXp.gold);
    expect(x.parts.map((p) => p.id)).toEqual(['workouts', 'food', 'weighIns', 'prs', 'checkIns', 'medals']);
  });

  it('puts XP, medals and level together', () => {
    const records = Array.from({ length: 10 }, (_, i) => rec(NOW - i * DAY));
    const m = computeMedals({ ...base, records, foodDays: set('2026-11-13'), weighDays: set('2026-11-13'), checkIns: 1 });
    // 10 workouts + 1 food day + 1 weigh-in + 1 check-in + medals: first workout (bronze) and 10 workouts (bronze)
    expect(m.xp.total).toBe(100 + 3 + 2 + 5 + 50 + 50);
    expect(m.level.level).toBe(1);
  });
});

describe('levels', () => {
  it('rises every 500 XP at first, then costs a little more, up to a cap', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, need: 500 });
    expect(levelFor(499)).toMatchObject({ level: 1, into: 499 });
    expect(levelFor(500)).toMatchObject({ level: 2, into: 0, need: 550 });
    expect(levelFor(1050)).toMatchObject({ level: 3, into: 0, need: 600 });
    const top = levelFor(1_000_000);
    expect(top.level).toBeGreaterThan(100);
    expect(top.need).toBe(MEDAL_CONFIG.level.maxCost);
  });

  it('handles odd input', () => {
    expect(levelFor(-5).level).toBe(1);
    expect(levelFor(250.9)).toMatchObject({ level: 1, into: 250 });
  });
});

describe('the starting weight', () => {
  it('is recognised and left out of real weigh-ins', () => {
    const start = weightEntry(180, NOW - DAY, 'w_start');
    const real = weightEntry(181, NOW, 'a');
    expect(isStartWeight(start)).toBe(true);
    expect(realWeighIns([start, real])).toEqual([real]);
  });
});

describe('rings for a day that is over', () => {
  const goal = { p: 160, kcal: 2500 };
  const base = { date: '2026-11-10', trained: true, food: { p: 165, kcal: 2450 }, weighed: true, checkInTimes: [noon(2026, 11, 8)], goal };

  it('closes all three when each part is met', () => {
    expect(pastRings(base).allClosed).toBe(true);
  });

  it('needs a workout that day, food within 10% and enough protein', () => {
    expect(pastRings({ ...base, trained: false }).train.closed).toBe(false);
    expect(pastRings({ ...base, food: { p: 165, kcal: 3200 } }).fuel.closed).toBe(false);
    expect(pastRings({ ...base, food: { p: 100, kcal: 2500 } }).fuel.closed).toBe(false);
    expect(pastRings({ ...base, food: undefined }).track.parts.foodLogged).toBe(false);
  });

  it('counts the check-in that covered that day, not only the latest one', () => {
    const times = [noon(2026, 11, 8), noon(2026, 11, 12)]; // the latest is after the day in question
    expect(pastRings({ ...base, checkInTimes: times }).track.parts.checkedIn).toBe(true);
    expect(pastRings({ ...base, date: '2026-11-20', checkInTimes: [noon(2026, 11, 8)] }).track.parts.checkedIn).toBe(false);
    expect(pastRings({ ...base, date: '2026-11-05', checkInTimes: [noon(2026, 11, 8)] }).track.parts.checkedIn).toBe(false);
  });
});

describe('trends', () => {
  const entry = (daysAgo, lb) => weightEntry(lb, NOW - daysAgo * DAY, `w${daysAgo}`);
  const gaining = [entry(60, 175), entry(45, 176), entry(30, 177), entry(20, 178), entry(13, 178.6), entry(6, 179.3), entry(0, 180)];

  it('judges weight change against the goal band', () => {
    const t = phoneTrends({ now: NOW, weights: gaining, goal: 'bulk' }).find((x) => x.id === 'weight');
    expect(t.value).toBeGreaterThan(0.4);
    expect(t.direction).toBe('up');
    expect(t.band).toBeTruthy();
    expect(t.good).toBe(t.value >= t.band.lo && t.value <= t.band.hi);
    expect(phoneTrends({ now: NOW, weights: gaining.slice(0, 2), goal: 'bulk' }).find((x) => x.id === 'weight')).toBeUndefined();
  });

  it('compares protein this week with the 90-day average', () => {
    const byLocal = {};
    for (let d = 60; d >= 0; d--) {
      const dt = new Date(NOW - d * DAY);
      byLocal[`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`] = d <= 6 ? 170 : 120;
    }
    const t = phoneTrends({ now: NOW, weights: gaining, proteinByDay: byLocal, proteinTarget: 160, records: [] }).find((x) => x.id === 'protein');
    expect(t.value).toBe(106);
    expect(t.baseline).toBeLessThan(t.value);
    expect(t.direction).toBe('up');
    expect(t.good).toBe(true);
  });

  it('has no protein trend without a target or any logged days', () => {
    expect(phoneTrends({ now: NOW, proteinTarget: 0, proteinByDay: { '2026-11-12': 100 } }).find((x) => x.id === 'protein')).toBeUndefined();
    expect(phoneTrends({ now: NOW, proteinTarget: 150, proteinByDay: {} }).find((x) => x.id === 'protein')).toBeUndefined();
  });

  it('counts sets, sessions and the top lift against the baseline', () => {
    const records = [];
    for (let w = 12; w >= 1; w--) records.push(rec(NOW - w * 7 * DAY - DAY, [lift('squat', [100, 5], [100, 5], [100, 5])]));
    records.push(rec(NOW - 2 * DAY, [lift('squat', [110, 5], [110, 5], [110, 5], [110, 5], [110, 5])]));
    records.push(rec(NOW - 4 * DAY, [lift('squat', [110, 5], [110, 5], [110, 5], [110, 5]), lift('bench', [60, 8])]));
    const t = phoneTrends({ now: NOW, records });
    const get = (id) => t.find((x) => x.id === id);
    expect(get('sets')).toMatchObject({ value: 10, direction: 'up', good: true });
    expect(get('sessions')).toMatchObject({ value: 2, direction: 'up' });
    expect(get('strength')).toMatchObject({ label: 'SQUAT', direction: 'up', good: true });
    expect(get('strength').value).toBe(128); // 110 kg for 5: 110 * (1 + 5/30)
  });

  it('gives no baseline while the history is under two weeks', () => {
    const t = phoneTrends({ now: NOW, records: [rec(NOW - 2 * DAY, [lift('a', [50, 5])])] });
    expect(t.find((x) => x.id === 'sets')).toMatchObject({ value: 1, baseline: null, direction: 'flat', good: null });
  });

  it('finds the top lift only when logged in at least two sessions', () => {
    expect(topLift([rec(1, [lift('a', [50, 5])])])).toBeNull();
    expect(topLift([rec(1, [lift('a', [50, 5])]), rec(2, [lift('a', [50, 5]), lift('b', [20, 5])])])).toEqual({ exerciseId: 'a', name: 'A' });
    expect(topLift([])).toBeNull();
  });

  it('copes with nothing at all', () => {
    expect(phoneTrends({ now: NOW })).toEqual([]);
  });
});
