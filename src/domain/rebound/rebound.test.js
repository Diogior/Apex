import { describe, expect, it } from 'vitest';
import { REBOUND_CONFIG, REBOUND_MODES, buildRebound, endRebound, mergeReboundDoc, phaseIndexAt, reboundDoc, reboundFromWeb, reboundRules, reboundStatus, validInputs } from './index.js';

const WEEK = 7 * 86400000;
const START = Date.UTC(2026, 10, 2, 12);
const inputs = { stageLb: 168, stageKcal: 1750, prepWeeks: 16, mode: 'reverse' };

describe('inputs', () => {
  it('accepts sensible numbers and rejects the rest', () => {
    expect(validInputs(inputs)).toBe(true);
    expect(validInputs({ ...inputs, stageLb: 40 })).toBe(false);
    expect(validInputs({ ...inputs, stageKcal: 300 })).toBe(false);
    expect(validInputs({ ...inputs, prepWeeks: 4 })).toBe(false);
    expect(validInputs({ ...inputs, mode: 'other' })).toBe(false);
    expect(validInputs(null)).toBe(false);
  });
  it('accepts numbers typed as text', () => {
    expect(validInputs({ stageLb: '168', stageKcal: '1750', prepWeeks: '16', mode: 'maintenance' })).toBe(true);
  });
});

describe('the plan', () => {
  it('builds the ceiling, target and four phases for each approach', () => {
    for (const mode of Object.keys(REBOUND_MODES)) {
      const p = buildRebound({ ...inputs, mode }, 'male');
      expect(p.phases).toHaveLength(4);
      expect(p.ceiling).toBe(185);
      expect(p.target).toBeLessThan(p.ceiling);
      expect(p.target).toBeGreaterThan(168);
    }
  });
  it('starts a reverse diet just above prep calories and climbs', () => {
    const p = buildRebound(inputs, 'male');
    expect(p.baselineCals).toBe(1925);
    const kcal = p.phases.map((x) => x.cals);
    expect(kcal).toEqual([...kcal].sort((a, b) => a - b));
  });
  it('lands straight on maintenance in the other approach', () => {
    const p = buildRebound({ ...inputs, mode: 'maintenance' }, 'male');
    expect(p.baselineCals).toBe(p.mainCals);
    expect(p.phases[2].cals).toBe(p.surplusCals);
  });
  it('gives women a lower ceiling', () => {
    expect(buildRebound(inputs, 'female').ceiling).toBeLessThan(buildRebound(inputs, 'male').ceiling);
  });
  it('macros add back up to each phase’s calories', () => {
    for (const ph of buildRebound(inputs, 'male').phases) expect(Math.abs(ph.p * 4 + ph.c * 4 + ph.f * 9 - ph.cals)).toBeLessThan(14);
  });
});

describe('which phase is running', () => {
  it('moves on by weeks since the start, as the phase labels say', () => {
    const at = (mode, weeks) => phaseIndexAt(mode, weeks);
    expect([0, 1, 2, 5, 6, 11, 12, 30].map((w) => at('reverse', w))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect([0, 1, 3, 4, 11, 12].map((w) => at('maintenance', w))).toEqual([0, 1, 1, 2, 2, 3]);
  });
  it('the phase starts match the labels calcProtocol writes', () => {
    for (const mode of Object.keys(REBOUND_MODES)) {
      const phases = buildRebound({ ...inputs, mode }, 'male').phases;
      phases.forEach((ph, i) => {
        const first = Number(/\d+/.exec(ph.label)[0]);
        expect(REBOUND_CONFIG.phaseStartWeek[mode][i] + 1).toBe(first);
      });
    }
  });
  it('reads week and targets from the start date', () => {
    const doc = reboundDoc(inputs, START, START);
    const week1 = reboundStatus(doc, 'male', START + 3 * 86400000);
    expect(week1.week).toBe(1);
    expect(week1.phase.name).toBe('Metabolic reset');
    expect(week1.targets.kcal).toBe(1925);
    const week8 = reboundStatus(doc, 'male', START + 7 * WEEK + 100);
    expect(week8.week).toBe(8);
    expect(week8.phaseIndex).toBe(2);
    expect(week8.targets.kcal).toBeGreaterThan(week1.targets.kcal);
  });
  it('is null before it is started, after it ends, or with no document', () => {
    expect(reboundStatus(null, 'male', START)).toBeNull();
    expect(reboundStatus(reboundDoc(inputs, null, START), 'male', START)).toBeNull();
    expect(reboundStatus(endRebound(reboundDoc(inputs, START, START), START + WEEK), 'male', START + WEEK)).toBeNull();
  });
  it('is null when the saved inputs are no longer usable', () => {
    expect(reboundStatus({ v: 4, inputs: { ...inputs, stageLb: 5 }, startTs: START, updatedAt: START }, 'male', START)).toBeNull();
  });
});

describe('the document', () => {
  it('ending keeps the inputs and clears the start', () => {
    const ended = endRebound(reboundDoc(inputs, START, START), START + 5);
    expect(ended.startTs).toBeNull();
    expect(ended.inputs).toEqual(inputs);
    expect(ended.updatedAt).toBe(START + 5);
  });
  it('the newer copy wins', () => {
    const a = reboundDoc(inputs, START, 10);
    const b = reboundDoc(inputs, null, 20);
    expect(mergeReboundDoc(a, b)).toBe(b);
    expect(mergeReboundDoc(b, a)).toBe(b);
    expect(mergeReboundDoc(a, null)).toBe(a);
    expect(mergeReboundDoc(null, b)).toBe(b);
  });
  it('turns the web’s saved protocol into a draft that is never running', () => {
    const doc = reboundFromWeb({ inputs: { stageWeight: '168', stageCalories: '1750', prepWeeks: '16', mode: 'maintenance' }, protocol: {}, savedAt: 'Nov 1, 2026' });
    expect(doc.inputs).toEqual({ stageLb: 168, stageKcal: 1750, prepWeeks: 16, mode: 'maintenance' });
    expect(doc.startTs).toBeNull();
    expect(reboundFromWeb({ inputs: { stageWeight: '', stageCalories: '', prepWeeks: '16', mode: 'reverse' } })).toBeNull();
    expect(reboundFromWeb({})).toBeNull();
  });
});

describe('the rules', () => {
  it('quote the plan’s own numbers', () => {
    const p = buildRebound({ ...inputs, mode: 'maintenance' }, 'male');
    const text = reboundRules('maintenance', p).map((r) => r.text).join(' ');
    expect(text).toContain(`${p.mainCals} kcal`);
    expect(text).toContain(`${p.surplusCals} kcal`);
    expect(text).toContain(`${p.ceiling} lb`);
    expect(reboundRules('reverse', null).length).toBe(7);
  });
});
