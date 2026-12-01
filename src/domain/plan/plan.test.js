import { describe, expect, it } from 'vitest';

import { weightEntry } from '../progress/weight.js';
import {
  PLAN_CONFIG,
  bodyFat,
  calorieNudge,
  changeGoal,
  acceptOutcome,
  dismissReached,
  goalView,
  goalsReached,
  maintenance,
  mergeGoalDoc,
  newGoal,
  paceStatus,
  planTargets,
  projectBodyFat,
  setTarget,
  suggestedTarget,
  targetOf,
  validTarget,
  weightTrend,
} from './index.js';

const DAY = 86400000;
const NOW = new Date(2026, 10, 14, 12).getTime();
// Dio: 175 lb at 10% body fat, lean bulk, training 5 days a week.
const DIO = { name: 'Dio', weight: '175', height: '70', age: '25', sex: 'male', level: 'advanced', goal: 'bulk', activity: 'very_active', bfPct: 10 };
const r = (n) => Math.round(n * 100) / 100;
const daily = (n, start, perDay, endDaysAgo = 0) => Array.from({ length: n }, (_, i) => weightEntry(Math.round((start + perDay * i) * 100) / 100, NOW - (endDaysAgo + n - 1 - i) * DAY, `w${i}`));

describe('maintenance and body fat', () => {
  it('works out maintenance from Mifflin-St Jeor and your activity', () => {
    const m = maintenance(DIO, 175);
    // 10 × 79.4 kg + 6.25 × 177.8 cm − 5 × 25 + 5 = 1785; × 1.7 = 3034
    expect(m.bmr).toBe(1785);
    expect(m.factor).toBe(1.7);
    expect(m.kcal).toBe(3030);
    expect(maintenance({ ...DIO, sex: 'female' }, 175).bmr).toBe(1785 - 166);
  });

  it('uses the body fat you entered, and estimates it only when you haven’t', () => {
    expect(bodyFat(DIO, 175)).toEqual({ pct: 10, estimated: false, leanLb: 157.5 });
    const est = bodyFat({ ...DIO, bfPct: undefined }, 175);
    expect(est.estimated).toBe(true);
    expect(est.pct).toBeGreaterThan(3);
    expect(bodyFat({ ...DIO, bfPct: 99 }, 175).estimated).toBe(true); // nonsense is ignored
    expect(bodyFat({ ...DIO, bfPct: '12.5' }, 175).pct).toBe(12.5);
  });
});

describe('daily targets', () => {
  it('adds exactly the goal slider’s calories to maintenance', () => {
    const t = planTargets(DIO, { daysPerWeek: 5 });
    expect(t.delta).toBe(200);
    expect(t.average).toBe(3030 + 200);
    expect(planTargets({ ...DIO, goal: 'cut' }, { daysPerWeek: 5 }).average).toBe(3030 - 500);
    expect(planTargets({ ...DIO, goal: 'maintain' }, { daysPerWeek: 5 }).average).toBe(3030);
  });

  it('splits by the training days you chose, keeping the week’s average and a small gap', () => {
    for (const days of [1, 3, 4, 5, 6]) {
      const t = planTargets(DIO, { daysPerWeek: days });
      const weekly = days * t.train.kcal + (7 - days) * t.rest.kcal;
      expect(Math.abs(weekly / 7 - t.average)).toBeLessThan(6); // macro rounding only
      expect(t.train.kcal - t.rest.kcal).toBeLessThanOrEqual(PLAN_CONFIG.maxDayGap + 6);
      expect(t.train.kcal).toBeGreaterThan(t.rest.kcal);
    }
    // Six training days used to leave one rest day ~1,000 kcal lower. Now the gap is capped.
    const six = planTargets(DIO, { daysPerWeek: 6 });
    expect(six.train.kcal - six.rest.kcal).toBeLessThanOrEqual(406);
  });

  it('uses one number every day when you train every day or not at all', () => {
    for (const days of [0, 7]) {
      const t = planTargets(DIO, { daysPerWeek: days });
      expect(t.cycling).toBe(false);
      expect(t.train).toEqual(t.rest);
    }
  });

  it('sets protein from lean mass and keeps the macros adding up to the calories', () => {
    const t = planTargets(DIO, { daysPerWeek: 5 });
    expect(t.train.p).toBe(Math.round((157.5 / 2.20462) * PLAN_CONFIG.proteinPerKgLean.bulk));
    for (const d of [t.train, t.rest]) expect(4 * d.p + 4 * d.c + 9 * d.f).toBe(d.kcal);
    expect(t.train.f).toBe(t.rest.f);
    expect(t.train.c).toBeGreaterThan(t.rest.c);
  });

  it('applies this week’s nudge to the average', () => {
    const base = planTargets(DIO, { daysPerWeek: 5 });
    const nudged = planTargets(DIO, { daysPerWeek: 5, adjustment: 150 });
    expect(nudged.average - base.average).toBe(150);
  });

  it('never goes under the calorie floor, and lowers fat before carbs go negative', () => {
    const small = { ...DIO, weight: '110', height: '60', age: '50', sex: 'female', activity: 'sedentary', goal: 'cut', bfPct: 30 };
    const t = planTargets(small, { daysPerWeek: 3 });
    expect(t.rest.kcal).toBeGreaterThanOrEqual(PLAN_CONFIG.calorieFloor.female - 6);
    expect(t.rest.c).toBeGreaterThanOrEqual(0);
  });

  it('needs height, age and weight', () => {
    expect(planTargets({ weight: '180', goal: 'bulk' })).toBeNull();
  });
});

describe('the goal', () => {
  it('suggests a target from your start weight, the goal’s pace and its phase length', () => {
    expect(suggestedTarget('bulk', 175)).toBe(181.4); // +0.4 lb a week for 16 weeks
    expect(suggestedTarget('cut', 190)).toBe(178); // −1 lb a week for 12 weeks
    expect(suggestedTarget('maintain', 175)).toBe(175);
  });

  it('never suggests a bulk target below where you are, whatever your body fat', () => {
    for (const bfPct of [5, 10, 15, 25, undefined]) {
      const v = goalView({ profile: { ...DIO, bfPct }, doc: newGoal('bulk', 175, NOW), weights: [], now: NOW });
      expect(v.target).toBeGreaterThan(175);
    }
  });

  it('shows Dio’s lean bulk the way he set it up', () => {
    const v = goalView({ profile: DIO, doc: newGoal('bulk', 175, NOW), weights: [weightEntry(175, NOW, 'a')], now: NOW });
    // One weigh-in: no trend yet, so no ETA (it comes from your trend, not the planned pace).
    expect(v).toMatchObject({ goal: 'bulk', hold: false, current: 175, recorded: 175, target: 181.4, pace: 0.4, eta: null, progress: 0, reached: false, weeksIn: 0, status: 'not_enough_data', nudge: 0, state: 'in_progress' });
    expect(v.bodyFat).toMatchObject({ pct: 10, estimated: false });
    expect(v.targetBodyFat).toBe(11.4); // 17.5 lb fat + half of 6.4 lb, over 181.4 lb
  });

  it('ignores a stored goal that is for a different goal, so nothing from an old one leaks in', () => {
    const old = { ...newGoal('cut', 150, NOW - 300 * DAY), targetWeight: 140 };
    const v = goalView({ profile: DIO, doc: old, weights: [weightEntry(175, NOW, 'a')], now: NOW });
    expect(v.start.weight).toBe(175);
    expect(v.target).toBe(181.4);
    expect(v.custom).toBe(false);
  });

  it('tracks progress and an ETA range from the trend', () => {
    const doc = newGoal('bulk', 175, NOW - 56 * DAY);
    const mid = goalView({ profile: DIO, doc, weights: [weightEntry(178.2, NOW, 'a')], now: NOW });
    expect(mid).toMatchObject({ progress: 50, change: 3.2, remaining: 3.2, weeksIn: 8, reached: false });
    const trending = goalView({ profile: DIO, doc, weights: daily(28, 175.6, 0.08), now: NOW }); // ~0.56 lb a week
    expect(trending.check.eta.weeksLo).toBeLessThanOrEqual(trending.eta);
    expect(trending.check.eta.weeksHi).toBeGreaterThanOrEqual(trending.eta);
  });

  it('only reaches the target when the trend holds there, not on one weigh-in', () => {
    const doc = newGoal('bulk', 175, NOW - 56 * DAY);
    const one = goalView({ profile: DIO, doc, weights: [weightEntry(181.6, NOW, 'a')], now: NOW });
    expect(one).toMatchObject({ state: 'pending', reached: false, showReached: false });
    const held = daily(16, 181.5, 0.02);
    const done = goalView({ profile: DIO, doc, weights: held, now: NOW });
    expect(done).toMatchObject({ state: 'weight_confirmed', reached: true, showReached: true, eta: null });
    const put = goalView({ profile: DIO, doc: dismissReached(doc, NOW), weights: held, now: NOW });
    expect(put.showReached).toBe(false);
  });

  it('completes only after a new physique scan and your review', () => {
    const doc = newGoal('bulk', 175, NOW - 56 * DAY);
    const held = daily(16, 181.5, 0.02);
    const scans = [{ id: 's', ts: NOW - DAY, bodyFatPct: 12, leanLb: 160 }];
    expect(goalView({ profile: DIO, doc, weights: held, scans, now: NOW }).state).toBe('physique_review');
    const accepted = acceptOutcome(doc, NOW);
    expect(accepted.accepted).toEqual({ target: 181.4, startTs: doc.startTs, ts: NOW });
    expect(goalView({ profile: DIO, doc: accepted, weights: held, scans, now: NOW }).state).toBe('completed');
  });

  it('holiday jump: trend weight, no reached, calories held (Dio, 2026-11)', () => {
    const doc = setTarget(newGoal('bulk', 171, NOW - 60 * DAY), 178, NOW - 60 * DAY);
    const before = Array.from({ length: 40 }, (_, i) => weightEntry(r(171 + (60 - (42 - i)) * 0.05), NOW - (42 - i) * DAY, `s${i}`));
    const weights = [...before, weightEntry(176.5, NOW - 2 * DAY, 'h1'), weightEntry(178.6, NOW - DAY, 'h2'), weightEntry(179, NOW, 'h3')];
    const v = goalView({ profile: { ...DIO, weight: '179' }, doc, weights, now: NOW });
    expect(v.recorded).toBe(179);
    expect(v.current).toBeLessThan(175);
    expect(v).toMatchObject({ state: 'pending', reached: false, showReached: false, nudge: 0 });
    expect(v.check.watching).not.toBeNull();
  });

  it('has no target to reach for a hold goal', () => {
    const v = goalView({ profile: { ...DIO, goal: 'maintain' }, doc: newGoal('maintain', 175, NOW), weights: [weightEntry(175, NOW, 'a')], now: NOW });
    expect(v).toMatchObject({ hold: true, target: 175, progress: null, eta: null, reached: false });
  });

  it('works for a cut, where the target is below the start', () => {
    const doc = newGoal('cut', 190, NOW - 28 * DAY);
    const v = goalView({ profile: { ...DIO, goal: 'cut', weight: '186' }, doc, weights: [weightEntry(186, NOW, 'a')], now: NOW });
    expect(v).toMatchObject({ target: 178, change: -4, progress: 33, eta: null });
    expect(v.targetBodyFat).toBeLessThan(v.bodyFat.pct);
  });
});

describe('pace and the weekly nudge', () => {
  it('needs enough weigh-ins before judging the pace, and more before moving calories', () => {
    const few = weightTrend(daily(3, 175, 0.05), { now: NOW });
    expect(few.paceReady).toBe(false);
    const week = weightTrend(daily(8, 175, 0.05), { now: NOW });
    expect(week.paceReady).toBe(true);
    expect(week.adjustReady).toBe(false); // 7 days isn't long enough to move calories
    const fortnight = weightTrend(daily(12, 175, 0.05), { now: NOW });
    expect(fortnight.adjustReady).toBe(true);
    expect(fortnight.rate).toBeCloseTo(0.35, 2);
  });

  it('reads only the weigh-ins since the goal started', () => {
    const t = weightTrend(daily(14, 175, 0.2), { since: NOW - 3 * DAY, now: NOW });
    expect(t.count).toBe(4);
    expect(t.paceReady).toBe(false);
  });

  it('ignores the starting weight added from the profile', () => {
    const t = weightTrend([weightEntry(150, NOW - 5 * DAY, 'w_start'), ...daily(2, 175, 0)], { now: NOW });
    expect(t.count).toBe(2);
  });

  it('judges the pace against a band around the goal’s pace', () => {
    const t = (rate) => ({ rate, paceReady: true, adjustReady: true });
    expect(paceStatus(0.4, t(0.3))).toBe('on_track');
    expect(paceStatus(0.4, t(0.1))).toBe('too_slow');
    expect(paceStatus(0.4, t(0.9))).toBe('too_fast');
    expect(paceStatus(0.4, t(-0.4))).toBe('wrong_way');
    expect(paceStatus(-1, t(-0.2))).toBe('too_slow');
    expect(paceStatus(-1, t(0.3))).toBe('wrong_way');
    expect(paceStatus(0, t(0.4))).toBe('drifting_up');
    expect(paceStatus(0, t(-0.1))).toBe('on_track');
    expect(paceStatus(0.4, { rate: 0, paceReady: false })).toBe('not_enough_data');
  });

  it('moves calories toward the pace, in steps, never more than the cap, and in the right direction', () => {
    const t = (rate) => ({ rate, paceReady: true, adjustReady: true });
    expect(calorieNudge(0.4, t(0.3))).toEqual({ kcal: 0, status: 'on_track' });
    expect(calorieNudge(0.4, t(0.1)).kcal).toBe(150); // bulk gaining too slowly: eat more
    expect(calorieNudge(0.4, t(1.2)).kcal).toBe(-250); // bulk gaining too fast: eat less, capped
    expect(calorieNudge(-1, t(-0.2)).kcal).toBe(-250); // cut stalled: eat less
    expect(calorieNudge(-1, t(-2)).kcal).toBe(250); // cut dropping too fast: eat more
    expect(calorieNudge(0.4, { rate: 0, paceReady: true, adjustReady: false }).kcal).toBe(0);
  });

  it('nudges a real stalled bulk on the card', () => {
    const doc = newGoal('bulk', 175, NOW - 20 * DAY);
    const v = goalView({ profile: DIO, doc, weights: daily(14, 175, 0), now: NOW });
    expect(v.status).toBe('too_slow');
    expect(v.nudge).toBe(200);
  });
});

describe('changing the goal', () => {
  it('closes the current goal into the history and starts the next one', () => {
    const doc = setTarget(newGoal('bulk', 175, NOW - 100 * DAY), 182, NOW - 90 * DAY);
    const next = changeGoal(doc, 'maintain', 182.4, 'completed', NOW);
    expect(next).toMatchObject({ goal: 'maintain', startTs: NOW, startWeight: 182.4, targetWeight: null, updatedAt: NOW });
    expect(next.history).toEqual([{ goal: 'bulk', startTs: NOW - 100 * DAY, startWeight: 175, targetWeight: 182, endTs: NOW, endWeight: 182.4, outcome: 'completed' }]);
    expect(goalsReached(next)).toBe(1);
    expect(goalsReached(changeGoal(next, 'cut', 182, 'revised', NOW + 1))).toBe(1);
    expect(goalsReached(null)).toBe(0);
  });

  it('sets your own target and goes back to the suggested one', () => {
    const doc = newGoal('bulk', 175, NOW);
    expect(targetOf(setTarget(doc, 185, NOW))).toBe(185);
    expect(targetOf(setTarget(setTarget(doc, 185, NOW), null, NOW))).toBe(181.4);
    expect([79, 80, 400, 401, NaN].map(validTarget)).toEqual([false, true, true, false, false]);
  });

  it('keeps the newer copy when merging', () => {
    const a = { ...newGoal('bulk', 175, 1), updatedAt: 5 };
    const b = { ...newGoal('cut', 175, 1), updatedAt: 9 };
    expect(mergeGoalDoc(a, b)).toBe(b);
    expect(mergeGoalDoc(b, a)).toBe(b);
    expect(mergeGoalDoc(a, null)).toBe(a);
    expect(mergeGoalDoc(null, null)).toBeNull();
  });

  it('projects body fat at another weight', () => {
    expect(projectBodyFat(10, 175, 181.4)).toBe(11.4);
    expect(projectBodyFat(20, 200, 180)).toBe(12.8); // 40 lb fat − 17 lb, over 180 lb
  });
});
