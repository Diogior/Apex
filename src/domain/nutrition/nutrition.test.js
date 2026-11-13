import { describe, expect, it } from 'vitest';

import {
  addDays,
  byHour,
  convertV1,
  dateKey,
  dayTargets,
  entryFromParsed,
  entryMacros,
  nutritionFeedback,
  parseAIJson,
  parseLocalFallback,
  progress,
  quickEntry,
  rescaleItem,
  sumMacros,
  targetFor,
  visibleHours,
  weekOf,
} from './index.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('dates', () => {
  it('formats local days and steps across month and year ends', () => {
    expect(dateKey(at(2026, 11, 11))).toBe('2026-11-11');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('builds a Monday-to-Sunday week', () => {
    const w = weekOf('2026-11-11'); // a Wednesday
    expect(w[0]).toBe('2026-11-09');
    expect(w[6]).toBe('2026-11-15');
    expect(weekOf('2026-11-15')[0]).toBe('2026-11-09'); // Sunday belongs to the week before
  });
});

describe('totals', () => {
  const eggs = { id: 'a', date: '2026-11-11', hour: 8, name: 'Eggs', servings: 2, per: { kcal: 78, p: 6, c: 0.6, f: 5 }, ts: 1 };
  const rice = { id: 'b', date: '2026-11-11', hour: 8, name: 'Rice', servings: 1, per: { kcal: 200, p: 4, c: 44, f: 0 }, ts: 2 };

  it('scales an entry by servings and sums a day', () => {
    expect(entryMacros(eggs)).toEqual({ kcal: 156, p: 12, c: 1, f: 10 });
    expect(sumMacros([eggs, rice])).toEqual({ kcal: 356, p: 16, c: 45, f: 10 });
  });

  it('reports eaten, left, goal and fraction, with left negative when over', () => {
    const p = progress({ kcal: 2200, p: 100, c: 200, f: 50 }, { kcal: 2000, p: 150, c: 250, f: 60 });
    expect(p.left.kcal).toBe(-200);
    expect(p.pct.p).toBeCloseTo(0.667, 2);
    expect(progress({ kcal: 5, p: 0, c: 0, f: 0 }, { kcal: 0, p: 0, c: 0, f: 0 }).pct.kcal).toBe(0);
  });

  it('groups by hour and keeps hours that have entries even when hidden', () => {
    expect(Object.keys(byHour([eggs, rice]))).toEqual(['8']);
    const hours = visibleHours([{ hour: 3 }], { from: 6, to: 9 });
    expect(hours).toEqual([3, 6, 7, 8, 9]);
    expect(visibleHours([{ hour: 3 }], { hideEmpty: true })).toEqual([3]);
  });

  it('builds entries from parsed AI output and from Quick Cals', () => {
    const parsed = { items: [{ food: 'rice', qty_g: 150, calories: 195, protein_g: 4, carbs_g: 42, fat_g: 0 }], totals: { calories: 195, protein_g: 4, carbs_g: 42, fat_g: 0 }, confidence: 'high', notes: '' };
    const e = entryFromParsed(parsed, { date: '2026-11-11', hour: 13, meal: 'Lunch', source: 'ai', rawInput: '150g rice', now: 5 });
    expect(e).toMatchObject({ name: 'Lunch', hour: 13, source: 'ai', servings: 1, per: { kcal: 195, p: 4, c: 42, f: 0 } });
    expect(quickEntry({ kcal: 300 }, { date: '2026-11-11', hour: 9, now: 6 }).per).toEqual({ kcal: 300, p: 0, c: 0, f: 0 });
  });
});

describe('local parser', () => {
  it('reads weights and counts, with a sensible weight for a piece', () => {
    const r = parseLocalFallback('200g chicken breast, 2 eggs');
    expect(r.items[0]).toMatchObject({ food: 'chicken breast', qty_g: 200, protein_g: 62 });
    expect(r.items[1].qty_g).toBe(100); // two eggs at about 50 g each
    expect(r.totals.calories).toBe(r.items[0].calories + r.items[1].calories);
  });

  it('falls back to a generic estimate for unknown foods', () => {
    expect(parseLocalFallback('mystery stew').items[0].calories).toBeGreaterThan(0);
  });
});

describe('AI reply reader', () => {
  const reply = { items: [{ food: 'oats', qty: 80, unit: 'g', qty_g: 80, protein_g: 14, carbs_g: 53, fat_g: 6, calories: 311 }], totals: { protein_g: 999, carbs_g: 0, fat_g: 0, calories: 9999 }, confidence: 'high', notes: 'dry weight' };

  it('reads fenced or wrapped JSON and trusts the items over the totals', () => {
    const r = parseAIJson('Here you go:\n```json\n' + JSON.stringify(reply) + '\n```');
    expect(r.totals.calories).toBe(311);
    expect(r.confidence).toBe('high');
  });

  it('returns null for junk and for an empty result', () => {
    expect(parseAIJson('sorry, I cannot')).toBeNull();
    expect(parseAIJson('{"items":[],"totals":{}}')).toBeNull();
  });

  it('tolerates missing or wrong fields', () => {
    const r = parseAIJson('{"items":[{"food":"x","calories":"120"}],"confidence":"sure"}');
    expect(r.items[0].calories).toBe(120);
    expect(r.confidence).toBe('medium');
  });

  it('rescales an item to a new weight', () => {
    const item = parseAIJson(JSON.stringify(reply)).items[0];
    expect(rescaleItem(item, 40)).toMatchObject({ qty_g: 40, qty: 40, calories: 156, protein_g: 7 });
  });
});

describe('targets', () => {
  const user = { weight: '180', height: '70', age: '30', sex: 'male', goal: 'bulk', level: 'intermediate', activity: 'moderately_active' };

  it('gives train and rest goals from the engine', () => {
    const t = dayTargets(user);
    expect(t.train.kcal).toBeGreaterThan(t.rest.kcal - 1);
    expect(t.train.p).toBeGreaterThan(100);
    expect(t.source).not.toBe('fallback');
  });

  it('uses the train numbers on both days when cycling is off', () => {
    const t = { train: { kcal: 3000 }, rest: { kcal: 2600 }, cycling: false };
    expect(targetFor(t, false).kcal).toBe(3000);
    expect(targetFor({ ...t, cycling: true }, false).kcal).toBe(2600);
  });

  it('falls back to a weight-based estimate for an incomplete profile', () => {
    expect(dayTargets({ weight: '200', goal: 'cut' }).source).toBe('fallback');
  });

  it('keeps calories and macros consistent, in the fallback as in the engine', () => {
    const sums = (x) => 4 * x.p + 4 * x.c + 9 * x.f;
    for (const t of [dayTargets({ weight: '180' }), dayTargets({ weight: '200', goal: 'cut' }), dayTargets(user)]) {
      for (const day of [t.train, t.rest]) expect(Math.abs(sums(day) - day.kcal)).toBeLessThanOrEqual(6);
    }
    const f = dayTargets({ weight: '180' });
    expect(f.rest.kcal).toBeLessThan(f.train.kcal);
    expect(f.rest.c).toBeLessThan(f.train.c);
  });
});

describe('feedback', () => {
  const goal = { kcal: 2800, p: 200, c: 300, f: 75 };

  it('flags low protein and a large overshoot', () => {
    expect(nutritionFeedback({ kcal: 800, p: 40, c: 90, f: 20 }, goal).some((m) => /Protein .*below/.test(m.text))).toBe(true);
    expect(nutritionFeedback({ kcal: 3400, p: 200, c: 300, f: 75 }, goal)[0].text).toMatch(/above target/);
  });

  it('says on track when nothing is off, and nothing when nothing is logged', () => {
    expect(nutritionFeedback({ kcal: 2700, p: 195, c: 290, f: 72 }, goal)[0].text).toMatch(/on track/);
    expect(nutritionFeedback({ kcal: 0, p: 0, c: 0, f: 0 }, goal).every((m) => m.type !== 'good' || !/on track/.test(m.text))).toBe(true);
  });
});

describe('v1 conversion', () => {
  const log = (id, ts, mealName = 'Lunch') => ({ id, ts, date: 'Nov 11', time: '01:00 PM', mealName, rawInput: 'rice', items: [{ food: 'rice', qty_g: 150, calories: 195, protein_g: 4, carbs_g: 42, fat_g: 0 }], totals: { calories: 195, protein_g: 4, carbs_g: 42, fat_g: 0 }, confidence: 'high', notes: '' });

  it('takes the real day and hour from the timestamp, so New Year works', () => {
    const [a, b] = convertV1({ logs: [log('m1', at(2026, 12, 31, 23)), log('m2', at(2027, 1, 1, 0))] });
    expect(a).toMatchObject({ date: '2026-12-31', hour: 23, source: 'v1', per: { kcal: 195, p: 4, c: 42, f: 0 } });
    expect(b).toMatchObject({ date: '2027-01-01', hour: 0 });
  });

  it('keeps known meal names, skips unreadable rows and ids already converted', () => {
    const out = convertV1({ logs: [log('m1', at(2026, 11, 11), 'Dinner'), { id: 'bad' }, null, log('m3', at(2026, 11, 11), 'Pre-Workout')] }, new Set(['m3']));
    expect(out).toHaveLength(1);
    expect(out[0].meal).toBe('Dinner');
  });

  it('copes with a missing state', () => {
    expect(convertV1(null)).toEqual([]);
    expect(convertV1({})).toEqual([]);
  });
});
