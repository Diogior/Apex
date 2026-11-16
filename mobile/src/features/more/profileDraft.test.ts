import { describe, expect, it } from 'vitest';

import { draftChanged, draftFromProfile, draftPatch, draftValid, heightLabel, initials } from './profileDraft';

describe('profile draft', () => {
  const web = { name: ' Dio ', sex: 'male', age: '30', height: '70', weight: '184', activity: 'very_active', goal: 'cut', level: 'advanced', extra: 'kept' } as const;

  it('reads the profile into editable fields with safe defaults', () => {
    expect(draftFromProfile(web)).toEqual({ name: 'Dio', sex: 'male', age: 30, heightIn: 70, activity: 'very_active', goal: 'cut', level: 'advanced', bodyFat: null });
    expect(draftFromProfile(null)).toEqual({ name: '', sex: 'male', age: 25, heightIn: 70, activity: 'moderately_active', goal: 'bulk', level: 'intermediate', bodyFat: null });
    expect(draftFromProfile({ bfPct: 10 }).bodyFat).toBe(10);
    expect(draftFromProfile({ bfPct: '12.3' }).bodyFat).toBe(12.5);
    expect(draftFromProfile({ bfPct: 99 }).bodyFat).toBeNull();
    expect(draftFromProfile({ sex: 'female', age: 'abc', height: 64.4 }).heightIn).toBe(64);
    expect(draftFromProfile({ sex: 'female' }).sex).toBe('female');
  });

  it('writes back only the edited fields, as the web profile stores them, never weight', () => {
    const patch = draftPatch({ ...draftFromProfile(web), name: '  New Name ', age: 31 });
    expect(patch).toEqual({ name: 'New Name', sex: 'male', age: '31', height: '70', activity: 'very_active', goal: 'cut', level: 'advanced', bfPct: null });
    expect(draftPatch({ ...draftFromProfile(web), bodyFat: 10 }).bfPct).toBe(10);
    expect('weight' in patch).toBe(false);
  });

  it('knows when something changed and when it can be saved', () => {
    const d = draftFromProfile(web);
    expect(draftChanged(d, { ...d })).toBe(false);
    expect(draftChanged(d, { ...d, goal: 'bulk' })).toBe(true);
    expect(draftChanged(d, { ...d, bodyFat: 11 })).toBe(true);
    expect(draftValid(d)).toBe(true);
    expect(draftValid({ ...d, name: '   ' })).toBe(false);
    expect(draftValid({ ...d, age: 10 })).toBe(false);
    expect(draftValid({ ...d, heightIn: 100 })).toBe(false);
  });

  it('writes initials and heights', () => {
    expect(initials('Dio Rosa')).toBe('DR');
    expect(initials('dio')).toBe('D');
    expect(initials('  ana  maria  lopez ')).toBe('AL');
    expect(initials('')).toBe('A');
    expect(initials(undefined)).toBe('A');
    expect(heightLabel(70)).toBe("5'10\"");
    expect(heightLabel(72)).toBe("6'0\"");
  });
});
