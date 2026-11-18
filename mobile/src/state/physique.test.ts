import { beforeEach, describe, expect, it, vi } from 'vitest';

import { physiqueEntry, type PhysiqueResult } from '@/domain';
import { saveScan, usePhysiqueStore } from './physique';

// The phone's SQLite store isn't available under Node. Hoisted above the imports by vitest.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const result: PhysiqueResult = { bodyFatPct: 11, category: 'athletic', strengths: ['shoulders'], lagging: ['calves'], goalFit: 'Fits.', summary: 'Good.' };
const p = () => usePhysiqueStore.getState();

beforeEach(() => p().reset());

describe('physique scans', () => {
  it('keeps a new scan with your weight then, and marks it to push', () => {
    const e = saveScan(result, 175);
    expect(p().entries[e.id]).toMatchObject({ bodyFatPct: 11, weightLb: 175, leanLb: 155.8 });
    expect(p().dirty).toBe(true);
  });

  it('deletes a scan and remembers it was deleted', () => {
    const e = saveScan(result, 175);
    p().remove(e.id);
    expect(p().entries[e.id]).toBeUndefined();
    expect(p().deleted[e.id]).toBe(true);
    p().remove('nope'); // nothing happens
  });

  it('merges pulled scans: local wins on the same id, deleted stays deleted, nothing is marked to push', () => {
    const mine = physiqueEntry(result, { weightLb: 175, ts: 10, id: 'a' });
    p().add(mine);
    p().clearDirty(p().rev);
    p().merge([{ ...mine, bodyFatPct: 30 }, physiqueEntry(result, { weightLb: 180, ts: 5, id: 'b' }), physiqueEntry(result, { weightLb: 170, ts: 1, id: 'c' })], ['c']);
    expect(p().entries.a.bodyFatPct).toBe(11);
    expect(p().entries.b).toBeDefined();
    expect(p().entries.c).toBeUndefined();
    expect(p().dirty).toBe(false);
  });

  it('does not bring back a web scan deleted here', () => {
    const web = physiqueEntry(result, { weightLb: 175, ts: 3, id: 'p1_17' });
    p().merge([web], []);
    p().remove('p1_17');
    p().merge([web], []);
    expect(p().entries.p1_17).toBeUndefined();
  });
});
