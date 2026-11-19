import { describe, expect, it } from 'vitest';
import { GUIDE_CONFIG, buildRebound, guideWeekAt, liftBaselines, liftProgress, liftsSince, offseasonVolume, reboundGuide, trackWeight } from './index.js';

const DAY = 86400000;
const WEEK = 7 * DAY;
const NOW = Date.UTC(2026, 10, 18, 12);
const inputs = { stageLb: 175, stageKcal: 1750, prepWeeks: 16, mode: 'reverse' };
const reverse = buildRebound(inputs, 'male');
const maintenance = buildRebound({ ...inputs, mode: 'maintenance' }, 'male');

const rec = (daysAgo, exerciseId, sets) => ({ id: `r${daysAgo}${exerciseId}`, ts: NOW - daysAgo * DAY, exercises: [{ exerciseId, name: exerciseId, sets }] });
const set = (weightKg, reps, type = 'WRK') => ({ type, weightKg, reps });
const bench = (daysAgo, kg, reps) => rec(daysAgo, 'barbell_bench_press', [set(40, 8, 'WRM'), set(kg, reps), set(kg, reps)]);

describe('offseasonVolume', () => {
  const opts = { programId: 'the_ascent', level: 'intermediate', goal: 'contest' };

  it('builds weekly sets per muscle from your own program, as a bulking block', () => {
    const v = offseasonVolume(opts);
    expect(v.total).toBeGreaterThan(40);
    expect(v.sessions).toBeGreaterThanOrEqual(3);
    expect(Object.values(v.byMuscle).every((n) => Number.isInteger(n) && n >= 1)).toBe(true);
  });
  it('ignores a cutting goal: the volume is what you would do with food behind you', () => {
    const cutting = offseasonVolume({ ...opts, goal: 'cut' });
    const bulking = offseasonVolume({ ...opts, goal: 'bulk' });
    expect(cutting.total).toBe(bulking.total);
  });
  it('swaps a show-prep program for a physique one', () => {
    const v = offseasonVolume({ programId: 'final_ascent', level: 'advanced', goal: 'contest' });
    expect(v).not.toBeNull();
    expect(v.total).toBeGreaterThan(40);
  });
  it('falls back to the stand-in program when yours is not one it knows', () => {
    expect(offseasonVolume({ programId: 'nope' }).total).toBe(offseasonVolume({ programId: 'the_ascent' }).total);
  });
});

describe('liftBaselines', () => {
  it('takes the best estimated max of each compound lift in the weeks before the start', () => {
    const l = liftBaselines([bench(10, 100, 5), bench(20, 105, 5), bench(40, 90, 8)], NOW);
    expect(l).toHaveLength(1);
    expect(l[0].exerciseId).toBe('barbell_bench_press');
    expect(l[0].sessions).toBe(3);
    // 105 kg for 5 reps is the best: 105 × (1 + 5/30)
    expect(l[0].e1rmKg).toBeCloseTo(122.5, 1);
  });
  it('ignores warm-ups, old sessions, sessions after the start and isolation lifts', () => {
    const records = [
      rec(5, 'barbell_bench_press', [set(200, 5, 'WRM')]),
      bench(90, 150, 5),
      { ...bench(-3, 130, 5) },
      rec(8, 'db_curl', [set(20, 10)]),
    ];
    expect(liftBaselines(records, NOW)).toEqual([]);
  });
  it('does not trust a high-rep set for a max, and keeps the lifts you do most', () => {
    const records = [rec(4, 'barbell_bench_press', [set(60, 20)]), bench(6, 100, 5), bench(13, 100, 5), rec(7, 'pull_up', [set(10, 8)])];
    const l = liftBaselines(records, NOW);
    expect(l.map((x) => x.exerciseId)).toEqual(['barbell_bench_press', 'pull_up']);
    expect(l[0].e1rmKg).toBeCloseTo(116.7, 1);
  });
  it('keeps no more than the configured number of lifts', () => {
    const ids = ['barbell_bench_press', 'incline_barbell_press', 'incline_db_press', 'db_bench_press', 'machine_chest_press', 'pull_up'];
    expect(liftBaselines(ids.map((id, i) => rec(3 + i, id, [set(50, 8)])), NOW)).toHaveLength(GUIDE_CONFIG.lifts.max);
  });
  it('copes with nothing logged', () => {
    expect(liftBaselines([], NOW)).toEqual([]);
    expect(liftBaselines(undefined, NOW)).toEqual([]);
  });
});

describe('liftsSince and liftProgress', () => {
  it('finds your best since the start and shows it as a share of where you began', () => {
    const base = liftBaselines([bench(30, 100, 5)], NOW - 10 * DAY);
    const since = liftsSince([bench(2, 105, 5), bench(5, 102, 5), bench(30, 100, 5)], ['barbell_bench_press'], NOW - 10 * DAY);
    expect(liftProgress(base, since)[0].pct).toBe(105);
    expect(liftProgress(base, {})[0].pct).toBeNull();
  });
});

describe('reboundGuide', () => {
  const volume = offseasonVolume({ programId: 'the_ascent', level: 'intermediate' });
  const lifts = liftBaselines([bench(10, 100, 5)], NOW);
  const guide = (mode, over = {}) => reboundGuide({ mode, protocol: mode === 'reverse' ? reverse : maintenance, volume, lifts, unit: 'lbs', ...over });

  it('covers twelve weeks and picks the phase from the week', () => {
    const g = guide('reverse');
    expect(g.weeks).toHaveLength(12);
    expect(g.weeks.map((w) => w.phaseIndex)).toEqual([0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]);
    expect(guide('maintenance').weeks.map((w) => w.phaseIndex)).toEqual([0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2]);
  });

  it('cuts volume at first on a reverse diet and builds back to the full offseason number', () => {
    const w = guide('reverse').weeks;
    expect(w[0].volume.total).toBeLessThan(volume.total * 0.7);
    expect(w[0].volume.total).toBeGreaterThan(volume.total * 0.5);
    for (let i = 1; i < 12; i++) expect(w[i].volume.total).toBeGreaterThanOrEqual(w[i - 1].volume.total);
    expect(w[11].volume.total).toBeGreaterThanOrEqual(volume.total);
    expect(w[0].volume.perSession).toBeCloseTo(w[0].volume.total / volume.sessions, 1);
  });

  it('starts closer to full volume when going straight to maintenance', () => {
    expect(guide('maintenance').weeks[0].volume.total).toBeGreaterThan(guide('reverse').weeks[0].volume.total);
  });

  it('lists the muscles, most sets first', () => {
    const m = guide('reverse').weeks[5].volume.muscles;
    expect(m.length).toBeGreaterThan(8);
    for (let i = 1; i < m.length; i++) expect(m[i].sets).toBeLessThanOrEqual(m[i - 1].sets);
    expect(m.every((x) => x.label && x.sets >= 1)).toBe(true);
  });

  it('works out target weights from your own lift: lighter when more reps are left in the tank, heavier as strength returns', () => {
    const w = guide('reverse').weeks;
    const first = w[0].strength.lifts[0];
    const last = w[11].strength.lifts[0];
    expect(first.exerciseId).toBe('barbell_bench_press');
    expect(first.equipment).toBe('barbell');
    expect(first.unit).toBe('lbs');
    // a 5 lb jump is the smallest step for a barbell, so every load sits on it
    expect(first.load % 5).toBe(0);
    expect(last.load).toBeGreaterThan(first.load);
    // 3 reps left in the tank at 100% of your best is well under your best set (105 kg × 2.20462 = 231 lb)
    expect(first.load).toBeLessThan(231);
    expect(first.sets).toBeGreaterThanOrEqual(2);
    expect(first.reps).toBeGreaterThanOrEqual(5);
  });

  it('uses kilograms when asked', () => {
    const l = guide('reverse', { unit: 'kg' }).weeks[0].strength.lifts[0];
    expect(l.unit).toBe('kg');
    expect(l.load % 2.5).toBe(0);
  });

  it('shows the strength you should be at as a share of your starting best', () => {
    const w = guide('reverse').weeks;
    expect(w[0].strength.pct).toBe(1);
    expect(w[11].strength.pct).toBeGreaterThan(1.05);
    expect(guide('maintenance').weeks[3].strength.pct).toBeGreaterThan(w[3].strength.pct);
  });

  it('leaves the weights out, not invented, when nothing is logged', () => {
    const g = guide('reverse', { lifts: [] });
    expect(g.hasLifts).toBe(false);
    expect(g.weeks.every((w) => w.strength.lifts.length === 0)).toBe(true);
  });

  it('leaves the sets out when the program can not be built', () => {
    const g = guide('reverse', { volume: null });
    expect(g.hasVolume).toBe(false);
    expect(g.weeks[0].volume.total).toBe(0);
  });

  it('keeps the expected weight rising from stage weight and under the ceiling', () => {
    for (const mode of ['reverse', 'maintenance']) {
      const p = mode === 'reverse' ? reverse : maintenance;
      const w = guide(mode).weeks;
      expect(w[0].body.startLb).toBe(175);
      for (let i = 1; i < 12; i++) expect(w[i].body.endLb).toBeGreaterThanOrEqual(w[i - 1].body.endLb);
      expect(w.every((x) => x.body.hi <= p.ceiling && x.body.lo < x.body.hi)).toBe(true);
      expect(w[0].body.endLb).toBeGreaterThan(175);
    }
  });

  it('reaches the target weight at week 12 on a reverse diet and in week 4 on maintenance', () => {
    expect(guide('reverse').weeks[11].body.endLb).toBeCloseTo(reverse.target, 0);
    expect(guide('maintenance').weeks[3].body.endLb).toBeCloseTo(maintenance.target, 0);
    expect(guide('maintenance').weeks[11].body.endLb).toBeGreaterThan(maintenance.target);
  });

  it('puts body fat above stage and below a sensible offseason level', () => {
    const w = guide('reverse').weeks;
    expect(w[0].body.fatLo).toBeGreaterThanOrEqual(5);
    expect(w[11].body.fatHi).toBeLessThan(14);
    expect(w[11].body.fatHi).toBeGreaterThanOrEqual(w[0].body.fatHi);
    expect(reboundGuide({ mode: 'reverse', protocol: buildRebound({ ...inputs, stageLb: 135 }, 'female'), sex: 'female' }).weeks[0].body.fatLo).toBeGreaterThanOrEqual(11);
  });

  it('asks for a physique check-in every four weeks', () => {
    expect(guide('reverse').weeks.filter((w) => w.checkIn).map((w) => w.week)).toEqual([4, 8, 12]);
  });

  it('has words for training, strength and body in every week', () => {
    for (const mode of ['reverse', 'maintenance']) for (const w of guide(mode).weeks) expect(w.notes.training && w.notes.strength && w.notes.body).toBeTruthy();
  });
});

describe('trackWeight', () => {
  const g = reboundGuide({ mode: 'reverse', protocol: reverse });
  const at = (avgLb, elapsedDays = 3) => trackWeight(g, { weekIndex: 3, elapsedMs: elapsedDays * DAY, avgLb });

  it('says on track when your average sits near the guide', () => {
    const expected = g.weeks[3].body.startLb + (g.weeks[3].body.endLb - g.weeks[3].body.startLb) * (3 / 7);
    const t = at(expected);
    expect(t.state).toBe('on');
    expect(t.expectedLb).toBeCloseTo(expected, 0);
  });
  it('says ahead when you are gaining faster, and what to do', () => {
    const t = at(g.weeks[3].body.endLb + 5);
    expect(t.state).toBe('ahead');
    expect(t.diffLb).toBeGreaterThan(0);
    expect(t.text).toMatch(/hold this week/i);
  });
  it('says behind when you are gaining slower, and what to do', () => {
    const t = at(g.weeks[3].body.startLb - 5);
    expect(t.state).toBe('behind');
    expect(t.text).toMatch(/add about 100 kcal/i);
  });
  it('moves the expected weight through the week', () => {
    expect(at(180, 0).expectedLb).toBeLessThan(at(180, 7).expectedLb);
  });
  it('compares with the last week of the guide once the twelve weeks are over', () => {
    const t = trackWeight(g, { weekIndex: 20, elapsedMs: 0, avgLb: 190 });
    expect(t.expectedLb).toBeCloseTo(g.weeks[11].body.endLb, 0);
  });
  it('gives nothing without a weight', () => {
    expect(trackWeight(g, { weekIndex: 3, elapsedMs: WEEK / 2, avgLb: NaN })).toBeNull();
  });
});

describe('guideWeekAt', () => {
  it('clamps to the twelve weeks and says when they are over', () => {
    expect(guideWeekAt(0)).toEqual({ index: 0, over: false });
    expect(guideWeekAt(11)).toEqual({ index: 11, over: false });
    expect(guideWeekAt(12)).toEqual({ index: 11, over: true });
    expect(guideWeekAt(-2)).toEqual({ index: 0, over: false });
  });
});
