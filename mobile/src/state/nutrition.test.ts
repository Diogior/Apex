import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NutritionEntry } from '@/domain';
import { DEFAULT_PREFS, entriesOn, useNutritionStore } from './nutrition';

// Hoisted above the imports by vitest: the phone's SQLite store isn't available under Node.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const entry = (id: string, date: string, over: Partial<NutritionEntry> = {}): NutritionEntry => ({
  id,
  date,
  hour: 12,
  name: id,
  source: 'quick',
  servings: 1,
  per: { kcal: 100, p: 5, c: 10, f: 2 },
  ts: Number(id.replace(/\D/g, '')) || 1,
  ...over,
});

const s = () => useNutritionStore.getState();

beforeEach(() => s().reset());

describe('nutrition store', () => {
  it('adds entries, marks their month dirty and bumps rev', () => {
    s().add(entry('a1', '2026-11-11'));
    s().add(entry('a2', '2026-10-31'));
    expect(Object.keys(s().entries)).toHaveLength(2);
    expect(s().dirty.sort()).toEqual(['2026-10', '2026-11']);
    expect(s().rev).toBe(2);
  });

  it('lists a day oldest first', () => {
    s().addMany([entry('b2', '2026-11-11', { ts: 20 }), entry('b1', '2026-11-11', { ts: 10 }), entry('b3', '2026-11-12')]);
    expect(entriesOn(s().entries, '2026-11-11').map((e) => e.id)).toEqual(['b1', 'b2']);
  });

  it('dirties both months when an entry moves to another day', () => {
    s().add(entry('c1', '2026-10-31'));
    s().clearDirty(['2026-10']);
    s().update('c1', { date: '2026-11-01' });
    expect(s().dirty.sort()).toEqual(['2026-10', '2026-11']);
    expect(s().entries.c1.date).toBe('2026-11-01');
  });

  it('ignores an update for an unknown id', () => {
    const rev = s().rev;
    s().update('missing', { servings: 2 });
    expect(s().rev).toBe(rev);
  });

  it('removes with a tombstone and restores on undo', () => {
    s().add(entry('d1', '2026-11-11'));
    const removed = s().remove('d1');
    expect(removed?.id).toBe('d1');
    expect(s().entries.d1).toBeUndefined();
    expect(s().deleted.d1).toBe('2026-11');
    s().restore(removed!);
    expect(s().entries.d1).toBeDefined();
    expect(s().deleted.d1).toBeUndefined();
    expect(s().remove('nope')).toBeNull();
  });

  it('merges cloud entries without overwriting local ones or pushing back', () => {
    s().add(entry('e1', '2026-11-11', { servings: 2 }));
    s().clearDirty(['2026-11']);
    const rev = s().rev;
    s().merge([entry('e1', '2026-11-11', { servings: 1 }), entry('e2', '2026-11-10')], []);
    expect(s().entries.e1.servings).toBe(2); // local wins
    expect(s().entries.e2).toBeDefined();
    expect(s().dirty).toEqual([]);
    expect(s().rev).toBe(rev);
  });

  it('keeps deleted entries gone when the cloud still has them, and drops ones deleted elsewhere', () => {
    s().add(entry('f1', '2026-11-11'));
    s().remove('f1');
    s().add(entry('f2', '2026-11-11'));
    s().merge([entry('f1', '2026-11-11')], ['f2']);
    expect(s().entries.f1).toBeUndefined();
    expect(s().entries.f2).toBeUndefined();
  });

  it('stores a day-type override and clears it', () => {
    s().setDayType('2026-11-11', 'rest');
    expect(s().dayType['2026-11-11']).toBe('rest');
    s().setDayType('2026-11-11', null);
    expect(s().dayType['2026-11-11']).toBeUndefined();
  });

  it('merges preference changes', () => {
    s().setPrefs({ view: 'detailed', hideEmpty: true });
    expect(s().prefs).toEqual({ ...DEFAULT_PREFS, view: 'detailed', hideEmpty: true });
  });
});
