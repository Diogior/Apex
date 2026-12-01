import { describe, expect, it } from 'vitest';

import { COACH_CONFIG, apiMessages, coachContext, coachSystem, recapText, trimMessages, weekKey, weeklyText } from './coach.js';

const NOW = new Date(2026, 10, 17, 12).getTime(); // Tue 17 Nov 2026
const DAY = 86400000;
const date = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const profile = { name: 'Dio', sex: 'male', age: 25, heightIn: 70, level: 'advanced', activity: 'very_active', daysPerWeek: 5, sessionMinutes: 75 };
const plan = { goal: 'bulk', average: 3229, train: { kcal: 3343, p: 196, c: 420, f: 72 }, rest: { kcal: 2943, p: 196, c: 320, f: 72 }, cycling: true, adjustment: 0, bodyFat: { pct: 10, estimated: false, leanLb: 157.5 } };
const goal = { goal: 'bulk', hold: false, start: { ts: NOW - 14 * DAY, weight: 175 }, current: 175.6, target: 181.4, custom: false, pace: 0.4, trend: { rate: 0.3, count: 6, spanDays: 14 }, status: 'on_track', eta: 15, targetBodyFat: 11.4, reached: false };
const workout = {
  ts: NOW - DAY,
  title: 'Push A',
  effort: 8,
  durationSec: 3720,
  exercises: [
    { name: 'Bench press', sets: [{ type: 'WRM', reps: 10, weightKg: 60 }, { type: 'WRK', reps: 8, weightKg: 95 }, { type: 'WRK', reps: 6, weightKg: 100 }] },
    { name: 'Dips', sets: [{ type: 'WRK', reps: 12, weightKg: 0 }] },
  ],
};

describe('coach context', () => {
  const ctx = coachContext({ now: NOW, unit: 'lbs', profile, plan, goal, program: { name: 'Ridgeline', phase: 'Foothills', week: 3, weeks: 12 }, workouts: [workout], foodDays: [{ date: date(NOW - DAY), kcal: 3100, p: 190 }, { date: date(NOW - 2 * DAY), kcal: 3300, p: 200 }], checkIn: { ts: NOW - 2 * DAY, sleep: 7.5, stress: 4, energy: 7 }, scan: { ts: NOW - 3 * DAY, bodyFatPct: 11, category: 'athletic', strengths: ['shoulders'], lagging: ['calves'] } });

  it('tells the coach the plan from onboarding, in the athlete’s unit', () => {
    expect(ctx).toContain('Athlete: Dio, male, 25 years old, 5\'10" (178 cm), advanced lifter.');
    expect(ctx).toContain('very active, trains 5 days a week, 75-minute sessions');
    expect(ctx).toContain('Goal: lean bulk');
    expect(ctx).toContain('Target 181.4 lb (suggested by the app), about 11.4% body fat there.');
    expect(ctx).not.toContain('at the planned pace');
    expect(ctx).toContain('planned +0.40 lb/week; actual trend +0.30 lb/week over 14 days (6 weigh-ins); on track.');
    expect(ctx).toContain('Body fat: 10% (entered by the athlete)');
    expect(ctx).toContain('training day 3343 kcal, 196 g protein, 420 g carbs, 72 g fat; rest day 2943 kcal');
  });

  it('tells the coach about a jump being watched and never calls a pending target done', () => {
    const check = {
      state: 'pending',
      eta: { weeksLo: 8, weeksHi: 12 },
      watching: { startTs: NOW - 2 * DAY, deviationPct: 2.6, baseline: 174.1 },
      jumps: [{ startTs: NOW - 2 * DAY, resolution: 'watching' }],
      confidence: { level: 'low', days: 14 },
      recomp: null,
    };
    const c = coachContext({ now: NOW, unit: 'lbs', profile, plan: { ...plan, adjustment: 0 }, goal: { ...goal, current: 173.8, recorded: 179, check, nudgeHeld: true } });
    expect(c).toContain('Now 173.8 lb (7-day trend weight; last weigh-in 179 lb).');
    expect(c).toContain('about 8–12 weeks to go');
    expect(c).toContain('Do not tell the athlete the goal is done.');
    expect(c).toContain('+2.6% against the earlier average of 174.1 lb) is still being watched');
    expect(c).toContain("Don't call it fat, muscle or water");
    expect(c).toContain('Confidence in the weight trend: low');
    expect(c).toContain('Calories are held as planned this week');
  });

  it('includes your logs: top sets, food average, check-in and scan', () => {
    expect(ctx).toContain('Push A, effort 8/10, 62 min: Bench press 220.5 lb × 6; Dips bodyweight × 12');
    expect(ctx).toContain('logged on 2 days, averaging 3200 kcal and 195 g protein');
    expect(ctx).toContain('7.5 h sleep, stress 4/10, energy 7/10');
    expect(ctx).toContain('11% body fat; athletic; strong: shoulders; lagging: calves');
    expect(ctx).toContain('Program: Ridgeline, Foothills phase, week 3 of 12.');
  });

  it('says plainly what is missing rather than leaving the coach to guess', () => {
    const bare = coachContext({ now: NOW, unit: 'kg', profile: {}, plan: { ...plan, bodyFat: { pct: 14, estimated: true, leanLb: 150 } }, workouts: [], foodDays: [] });
    expect(bare).toContain('Workouts: none logged yet.');
    expect(bare).toContain('Food: nothing logged in the last 7 days.');
    expect(bare).toContain('estimated from height, weight and age, not measured');
    expect(bare).toContain('lean mass 68 kg');
    expect(bare).not.toContain('Athlete:');
  });

  it('says when a rebound protocol is setting the targets, and shares the report only when given one', () => {
    const base = { now: NOW, unit: 'lbs', profile, plan, goal };
    expect(coachContext(base)).not.toContain('rebound');
    expect(coachContext(base)).not.toContain('weekly report');
    const withBoth = coachContext({ ...base, rebound: { week: 3, mode: 'reverse', phase: 'Reverse diet ramp', ceilingLb: 185, stageLb: 168 }, report: { ts: NOW - DAY, text: 'CURRENT STATE\nSteady.' } });
    expect(withBoth).toContain('Post-show rebound protocol running: week 3, Reverse diet ramp phase (reverse diet). Stage weight 168 lb, ceiling 185 lb.');
    expect(withBoth).toContain('The weekly report you wrote for them on Mon, Nov 16');
    expect(withBoth).toContain('CURRENT STATE\nSteady.');
  });

  it('puts the context into a prompt that keeps the coach on the app’s plan', () => {
    const sys = coachSystem(ctx);
    expect(sys).toContain('Don\'t invent different targets');
    expect(sys).toContain(ctx);
  });
});

describe('chat turns for the API', () => {
  it('starts with you, alternates, and joins the coach’s own notes', () => {
    const msgs = apiMessages(
      [
        { role: 'coach', text: 'Recap' },
        { role: 'user', text: 'Hi' },
        { role: 'coach', text: 'Hey' },
        { role: 'coach', text: 'Weekly update' },
      ],
      'How am I doing?',
    );
    expect(msgs.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(msgs[1].content).toBe('Hey\n\nWeekly update');
    expect(msgs[2].content).toBe('How am I doing?');
  });

  it('folds an unanswered question into the new one', () => {
    const msgs = apiMessages([{ role: 'user', text: 'First try' }], 'Second try');
    expect(msgs).toEqual([{ role: 'user', content: 'First try\n\nSecond try' }]);
    const withPhotos = apiMessages([{ role: 'user', text: 'Old' }], [{ type: 'image' }]);
    expect(withPhotos[0].content).toEqual([{ type: 'text', text: 'Old' }, { type: 'image' }]);
  });

  it('sends only the last messages', () => {
    const long = Array.from({ length: 50 }, (_, i) => ({ role: i % 2 ? 'coach' : 'user', text: `m${i}` }));
    const msgs = apiMessages(long, 'q', 10);
    expect(msgs.length).toBeLessThanOrEqual(11);
    expect(msgs[0].role).toBe('user');
  });

  it('keeps the newest messages on the phone', () => {
    const list = Array.from({ length: 130 }, (_, i) => i);
    expect(trimMessages(list)).toHaveLength(COACH_CONFIG.keep);
    expect(trimMessages(list)[0]).toBe(30);
  });
});

describe('coach notes', () => {
  it('writes a workout recap from the logger summary', () => {
    const text = recapText('Push A', { minutes: 62, sets: 14, volumeKg: 5000, prs: [{ name: 'Bench press', weightKg: 100, reps: 6 }], next: [{ name: 'Bench press', text: 'Add 2.5 kg' }], effort: 9 }, 'kg');
    expect(text).toContain('Push A done: 14 working sets in 62 min, 5,000 kg moved, effort 9/10.');
    expect(text).toContain('New best: Bench press 100 kg × 6.');
    expect(text).toContain('- Bench press: Add 2.5 kg');
    expect(text).toContain('close to all-out');
  });

  it('keys the weekly update to the Monday of the week', () => {
    expect(weekKey(NOW)).toBe('2026-11-16');
    expect(weekKey(new Date(2026, 10, 22, 20).getTime())).toBe('2026-11-16'); // Sunday
    expect(weekKey(new Date(2026, 10, 23, 1).getTime())).toBe('2026-11-23');
  });

  it('writes the weekly update from training, food and weight', () => {
    const text = weeklyText({ now: NOW, unit: 'lbs', planned: 5, workouts: [{ ts: NOW - DAY }, { ts: NOW - 3 * DAY }], foodDays: [{ date: date(NOW - DAY), kcal: 3000, p: 150 }], targets: { kcal: 3229, p: 196 }, goal });
    expect(text).toContain('- Training: 2 of 5 planned sessions.');
    expect(text).toContain('logged 1 of 7 days, averaging 3,000 kcal and 150 g protein (targets about 3,229 kcal and 196 g)');
    expect(text).toContain('on track');
    expect(text).toContain('Get all 5 sessions in this week.');
  });

  it('stays quiet when the week has nothing in it', () => {
    expect(weeklyText({ now: NOW, planned: 5, workouts: [{ ts: NOW - 30 * DAY }], foodDays: [], goal })).toBeNull();
  });
});
