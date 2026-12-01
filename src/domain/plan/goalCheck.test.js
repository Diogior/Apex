import { describe, expect, it } from 'vitest';

import { weightEntry } from '../progress/weight.js';
import { changeLevel, dailyWeighIns, goalCheck, markJumps, recompVerdict } from './goalCheck.js';

const D = 86400000;
const NOW = new Date(2026, 11, 1, 7, 30).getTime();
const at = (daysAgo, hour = 0) => NOW - daysAgo * D + hour * 3600000;
/** Daily weigh-ins from `from` days ago to `to` days ago, weight from f(daysAgo). */
const series = (from, to, f, step = 1) => {
  const out = [];
  for (let d = from; d >= to; d -= step) out.push(weightEntry(f(d), at(d), `w${d}`));
  return out;
};
const bulk = (weights, extra = {}) => goalCheck({ goal: 'bulk', startTs: at(60), startWeight: 171, target: 178, hold: false, weights, now: NOW, ...extra });

// Steady lean bulk, 0.35 lb a week from 171, sitting at about 173.9 three days ago.
const steady = (d) => Math.round((171 + (60 - d) * 0.05) * 10) / 10;

describe('daily weigh-ins and change levels', () => {
  it('keeps the earliest weigh-in of a day and never touches the raw entries', () => {
    const raw = [weightEntry(181, at(0, 12), 'pm'), weightEntry(179, at(0), 'am')];
    expect(dailyWeighIns(raw, NOW)).toEqual([expect.objectContaining({ id: 'am', lb: 179 })]);
    expect(raw[0].lb).toBe(181);
  });
  it('skips the profile start weight', () => {
    expect(dailyWeighIns([weightEntry(175, at(3), 'w_start')], NOW)).toEqual([]);
  });
  it('grades a 24-hour change by % of body weight', () => {
    expect(changeLevel(0.5)).toBe('normal');
    expect(changeLevel(-1.4)).toBe('elevated');
    expect(changeLevel(2.3)).toBe('significant');
  });
});

describe('holiday spike (Dio, 2026-11)', () => {
  const weights = [...series(60, 3, steady), weightEntry(176.5, at(2), 'h1'), weightEntry(178.6, at(1), 'h2'), weightEntry(179, at(0), 'h3')];
  const v = bulk(weights);

  it('reaches the number but only as pending, and the jump is watched', () => {
    expect(v.state).toBe('pending');
    expect(v.watching).toMatchObject({ direction: 'up', resolution: 'watching', baseline: expect.any(Number) });
    expect(v.checks.settled).toBe(false);
    expect(v.checks.average7).toBe(false);
  });
  it('keeps recorded weight apart from trend weight, and the trend ignores the jump', () => {
    expect(v.recorded.lb).toBe(179);
    expect(v.trendWeight).toBeLessThan(175);
    expect(v.cleanEntries.map((e) => e.id)).not.toContain('h2');
    expect(v.cleanEntries.map((e) => e.id)).not.toContain('h3');
  });
  it('takes the first day of the climb into the jump, so the trend rate is not inflated', () => {
    expect(v.cleanEntries.map((e) => e.id)).not.toContain('h1');
    expect(v.watching.day).toBe(weights.find((e) => e.id === 'h1').date);
    expect(v.rate.lbWeek).toBeLessThan(0.6);
    expect(v.rate.tooFast).toBe(false);
  });
  it('has low confidence while a jump is watched', () => {
    expect(v.confidence.level).toBe('low');
    expect(v.confidence.reasons).toContain('watching');
  });
  it('still gives an ETA from the settled trend', () => {
    expect(v.eta).not.toBeNull();
    expect(v.eta.weeksLo).toBeLessThanOrEqual(v.eta.weeksHi);
  });
});

describe('a jump that goes back down (refeed)', () => {
  const weights = [...series(60, 7, steady), weightEntry(176.5, at(6), 'h1'), weightEntry(178.6, at(5), 'h2'), weightEntry(179, at(4), 'h3'), weightEntry(176, at(3), 'b1'), weightEntry(174.5, at(2), 'b2'), weightEntry(174.2, at(1), 'b3'), weightEntry(174.3, at(0), 'b4')];
  const v = bulk(weights);

  it('is resolved as returned after 72 hours and three more weigh-ins', () => {
    expect(v.jumps[0]).toMatchObject({ resolution: 'returned' });
    expect(v.watching).toBeNull();
  });
  it('leaves the jump out of the trend and drops the pending state', () => {
    const ids = v.cleanEntries.map((e) => e.id);
    expect(ids).not.toContain('h2');
    expect(ids).not.toContain('h3');
    expect(ids).toContain('b2');
    expect(v.state).toBe('in_progress');
  });
  it('is still watched before 72 hours have passed', () => {
    const early = bulk(weights.filter((e) => !['b2', 'b3', 'b4'].includes(e.id)), { now: at(3) });
    expect(early.watching).not.toBeNull();
  });
  it('re-reads from the log: editing the spike weigh-ins away removes the jump', () => {
    const edited = weights.map((e) => (e.id === 'h2' || e.id === 'h3' ? { ...e, lb: 174.1 } : e));
    expect(bulk(edited).jumps).toEqual([]);
  });
});

describe('a jump that stays (sustained change)', () => {
  const weights = [...series(60, 10, steady), ...series(9, 0, (d) => (d % 2 ? 178.5 : 179))];
  const v = bulk(weights);

  it('is a sustained change after 7 days, with no muscle, fat or water label', () => {
    expect(v.jumps[0].resolution).toBe('sustained');
    expect(Object.keys(v.jumps[0])).not.toContain('cause');
  });
  it('counts in the trend from then on, but the 14-day average still has to get there', () => {
    expect(v.cleanEntries.length).toBeGreaterThan(50);
    expect(v.checks.average7).toBe(true);
    expect(v.checks.average14).toBe(false);
    expect(v.state).toBe('pending');
  });
  it('flags gaining faster than the range', () => {
    expect(v.rate.tooFast).toBe(true);
  });
});

describe('dehydration on a cut', () => {
  const cutSteady = (d) => Math.round((190 - (60 - d) * 0.15) * 10) / 10; // about 1 lb a week, 181 now
  const weights = [...series(60, 1, cutSteady), weightEntry(176.5, at(0), 'dry')];
  const v = goalCheck({ goal: 'cut', startTs: at(60), startWeight: 190, target: 178, hold: false, weights, now: NOW });

  it('watches a sudden drop instead of calling the target', () => {
    expect(v.watching).toMatchObject({ direction: 'down' });
    expect(v.state).toBe('pending');
    expect(v.trendWeight).toBeGreaterThan(178);
  });
});

describe('plateau', () => {
  const v = bulk(series(28, 0, (d) => (d % 2 ? 175.2 : 174.8)), { startTs: at(28), startWeight: 175 });
  it('stays in progress with no ETA', () => {
    expect(v.state).toBe('in_progress');
    expect(v.eta).toBeNull();
    expect(v.etaReason).toBe('stalled');
  });
});

describe('genuine progress that holds', () => {
  const gain = (d) => Math.round((171 + (120 - d) * 0.07) * 100) / 100; // ~0.49 lb a week, 178 at 20 days ago
  const weights = series(120, 0, gain);
  const base = { goal: 'bulk', startTs: at(120), startWeight: 171, target: 178, hold: false, weights, now: NOW };
  const v = goalCheck(base);

  it('confirms the weight target once both averages hold with steady weigh-ins', () => {
    expect(v.state).toBe('weight_confirmed');
    expect(v.checks).toMatchObject({ average7: true, average14: true, logging: true, settled: true, pace: true });
    expect(v.confidence.level).toBe('high');
    expect(v.physique.outcome).toBe('unverified');
  });
  it('dates the confirmation to when the 14-day average got there', () => {
    const daysAgo = (NOW - v.confirmedSince) / D;
    expect(daysAgo).toBeGreaterThanOrEqual(12);
    expect(daysAgo).toBeLessThanOrEqual(14);
  });
  it('needs a physique scan after confirmation, then your review', () => {
    const old = goalCheck({ ...base, scans: [{ id: 'old', ts: at(20), bodyFatPct: 15, leanLb: 150 }] });
    expect(old.state).toBe('weight_confirmed');
    const scans = [{ id: 'new', ts: at(2), bodyFatPct: 15, leanLb: 151 }];
    const review = goalCheck({ ...base, scans });
    expect(review.state).toBe('physique_review');
    expect(review.physique.scan.id).toBe('new');
    const done = goalCheck({ ...base, scans, accepted: { target: 178, startTs: at(120), ts: at(1) } });
    expect(done.state).toBe('completed');
    expect(done.physique.outcome).toBe('verified');
  });
  it('does not complete on a review of a different target', () => {
    const scans = [{ id: 'new', ts: at(2), bodyFatPct: 15, leanLb: 151 }];
    expect(goalCheck({ ...base, target: 176, scans, accepted: { target: 178, startTs: at(120), ts: at(1) } }).state).toBe('physique_review');
  });
  it('is back to in progress after the target is raised', () => {
    expect(goalCheck({ ...base, target: 182 }).state).toBe('in_progress');
  });
  it('stays pending without enough weigh-ins', () => {
    const sparse = goalCheck({ ...base, weights: series(120, 0, gain, 3) });
    expect(sparse.state).toBe('pending');
    expect(sparse.checks.logging).toBe(false);
  });
});

describe('maintenance', () => {
  const hold = (days) => goalCheck({ goal: 'maintain', startTs: at(days + 0.5), startWeight: 175, target: 175, hold: true, weights: series(days, 0, (d) => (d % 2 ? 175.4 : 174.7)), now: NOW });
  it('is confirmed after 28 days inside the band', () => {
    const v = hold(40);
    expect(v.state).toBe('weight_confirmed');
    expect(v.holdDays).toMatchObject({ days: 28, steady: true });
  });
  it('is still building before then', () => {
    const v = hold(20);
    expect(v.state).toBe('in_progress');
    expect(v.holdDays.days).toBeLessThan(28);
  });
});

describe('recomp', () => {
  const lift = (ts, kg) => ({ id: `r${ts}`, ts, durationSec: 3600, exercises: [{ exerciseId: 'bench', sets: [{ type: 'WRK', reps: 8, weightKg: kg }] }, { exerciseId: 'squat', sets: [{ type: 'WRK', reps: 6, weightKg: kg + 40 }] }] });
  const weights = series(60, 0, (d) => 180 - (60 - d) * 0.02);
  const base = { goal: 'recomp', startTs: at(60), startWeight: 180, target: 177, hold: false, weights, now: NOW };

  it('is judged by scans and lifts: both improving is ready for review', () => {
    const scans = [{ id: 's1', ts: at(62), bodyFatPct: 18, leanLb: 147.6 }, { id: 's2', ts: at(3), bodyFatPct: 16.5, leanLb: 150 }];
    const records = [lift(at(55), 100), lift(at(50), 100), lift(at(10), 105), lift(at(5), 106)];
    const v = goalCheck({ ...base, scans, records });
    expect(v.kind).toBe('recomp');
    expect(v.recomp.verdict).toBe('improving');
    expect(v.recomp.strength.changePct).toBeGreaterThan(2.5);
    expect(v.state).toBe('physique_review');
    expect(goalCheck({ ...base, scans, records, accepted: { target: 177, startTs: at(60), ts: at(1) } }).state).toBe('completed');
  });
  it('does not count weight loss alone as progress', () => {
    const v = goalCheck({ ...base, weights: series(60, 0, (d) => 180 - (60 - d) * 0.06) });
    expect(v.recomp.verdict).toBe('not_enough_data');
    expect(v.state).toBe('in_progress');
  });
  it('treats small scan changes as noise', () => {
    expect(recompVerdict({ bodyFatChange: -0.5, leanChangeLb: 0.5 }, null)).toBe('unclear');
    expect(recompVerdict({ bodyFatChange: 1.5, leanChangeLb: -1 }, { changePct: 0 })).toBe('not_improving');
  });
});

describe('confidence', () => {
  it('is moderate with a weigh-in every third day', () => {
    expect(bulk(series(60, 0, steady, 3)).confidence.level).toBe('moderate');
  });
  it('is low with two weigh-ins', () => {
    expect(bulk([weightEntry(174, at(9)), weightEntry(174.2, at(2))]).confidence.level).toBe('low');
  });
  it('suggests weighing in at the same time when times wander', () => {
    const wander = series(14, 0, steady).map((e, i) => ({ ...e, ts: e.ts + (i % 2 ? 11 : 0) * 3600000 }));
    expect(bulk(wander).confidence.tip).toBe('same_time');
  });
});

describe('ETA', () => {
  it('is a range from the trend, not the planned pace', () => {
    const v = bulk(series(30, 0, (d) => 172 + (30 - d) * (0.4 / 7)), { startTs: at(30), startWeight: 172 });
    expect(v.eta.weeksLo).toBeLessThanOrEqual(11);
    expect(v.eta.weeksHi).toBeGreaterThanOrEqual(11);
    expect(v.eta.toTs).toBeGreaterThan(v.eta.fromTs);
  });
  it('is not given when the trend moves away from the target', () => {
    const v = bulk(series(30, 0, (d) => 176 - (30 - d) * 0.05), { startTs: at(30), startWeight: 176 });
    expect(v.eta).toBeNull();
    expect(v.etaReason).toBe('moving_away');
  });
  it('waits for weigh-ins on the new goal after a phase change', () => {
    const cut = series(40, 0, (d) => 185 - (40 - d) * 0.1);
    const v = bulk(cut, { startTs: at(2), startWeight: 181 });
    expect(v.rate).toBeNull();
    expect(v.etaReason).toBe('not_enough_data');
  });
});

describe('markJumps', () => {
  it('needs an earlier average or yesterday to compare against', () => {
    expect(markJumps([{ id: 'a', day: 'x', ts: 0, lb: 180 }]).events).toEqual([]);
  });
});
