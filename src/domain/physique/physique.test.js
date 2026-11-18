import { describe, expect, it } from 'vitest';

import { CATEGORY_LABEL, POSES, parsePhysiqueJson, physiqueEntry, physiqueFromV1, physiquePrompt, scansNewestFirst } from './index.js';

describe('physique check-in', () => {
  it('asks for front, side and back', () => {
    expect(POSES.map((p) => p.key)).toEqual(['front', 'side', 'back']);
    expect(Object.keys(CATEGORY_LABEL)).toHaveLength(6);
  });

  it('gives the AI your stats and your goal', () => {
    const p = physiquePrompt({ sex: 'male', age: 25, heightIn: 70, weightLb: 175.4, goal: 'bulk', level: 'advanced' });
    expect(p).toMatch(/male, 25 years old, 175 lb, 178 cm tall, advanced lifter/);
    expect(p).toMatch(/a lean bulk/);
    expect(p).toMatch(/Respond with ONLY valid JSON/);
    expect(physiquePrompt({ weightLb: 150 })).not.toMatch(/cm tall/);
  });

  it('reads a good reply, cleaning up the lists', () => {
    const r = parsePhysiqueJson('```json\n{"usable":true,"bodyFatPct":11.4,"category":"Advanced","strengths":["Shoulders"," Arms ","", "Back","Chest"],"lagging":["calves"],"goalFit":"Lean enough to bulk.","summary":"Good base."}\n```');
    expect(r).toEqual({ bodyFatPct: 11, category: 'advanced', strengths: ['shoulders', 'arms', 'back'], lagging: ['calves'], goalFit: 'Lean enough to bulk.', summary: 'Good base.' });
  });

  it('turns down replies it can’t trust', () => {
    expect(parsePhysiqueJson('{"usable":false}')).toBeNull();
    expect(parsePhysiqueJson('{"usable":true,"bodyFatPct":80}')).toBeNull();
    expect(parsePhysiqueJson('{"usable":true,"bodyFatPct":"lots"}')).toBeNull();
    expect(parsePhysiqueJson('not json')).toBeNull();
    expect(parsePhysiqueJson('{"usable":true,"bodyFatPct":14,"category":"godlike"}').category).toBe('intermediate');
  });

  it('keeps a scan with the lean mass its body fat means', () => {
    const r = parsePhysiqueJson('{"usable":true,"bodyFatPct":10,"category":"athletic","strengths":[],"lagging":[],"goalFit":"","summary":""}');
    expect(physiqueEntry(r, { weightLb: 175, ts: 5, id: 'x' })).toMatchObject({ id: 'x', ts: 5, weightLb: 175, bodyFatPct: 10, leanLb: 157.5, category: 'athletic' });
  });

  it('reads the web app’s scans once, with stable ids, skipping broken ones', () => {
    const list = physiqueFromV1([
      { id: '17', ts: 100, weight: 180, estimatedBfPct: 14, physiqueCategory: 'athletic', primaryStrengths: ['Arms'], primaryWeaknesses: ['Calves'], coachAssessment: 'Solid.' },
      { id: '18', ts: 200, weight: 'x', estimatedBfPct: 13 },
      { ts: 300, estimatedBfPct: 99 },
      null,
    ]);
    expect(list.map((e) => e.id)).toEqual(['p1_17', 'p1_18']);
    expect(list[0]).toMatchObject({ bodyFatPct: 14, leanLb: 154.8, strengths: ['arms'], lagging: ['calves'], summary: 'Solid.' });
    expect(list[1]).toMatchObject({ weightLb: 0, leanLb: 0 });
    expect(physiqueFromV1('nope')).toEqual([]);
  });

  it('lists scans newest first', () => {
    expect(scansNewestFirst([{ ts: 1 }, { ts: 3 }, { ts: 2 }]).map((e) => e.ts)).toEqual([3, 2, 1]);
  });
});
