import { describe, expect, it } from 'vitest';

import { applyKey } from './numberPadKeys';

const type = (keys: string[], opts?: Parameters<typeof applyKey>[2]) => keys.reduce((v, k) => applyKey(v, k, opts), '');

describe('number pad input', () => {
  it('builds a weight with one decimal point', () => {
    expect(type(['1', '8', '5', '.', '5'])).toBe('185.5');
    expect(type(['1', '.', '.', '5'])).toBe('1.5');
  });

  it('starts a bare decimal with a zero', () => {
    expect(type(['.', '5'])).toBe('0.5');
  });

  it('allows at most two decimal places', () => {
    expect(type(['2', '.', '5', '2', '5'])).toBe('2.52');
  });

  it('drops leading zeros', () => {
    expect(type(['0', '0', '8'])).toBe('8');
  });

  it('ignores the decimal point for whole-number fields like reps', () => {
    expect(type(['1', '.', '2'], { allowDecimal: false })).toBe('12');
  });

  it('stops at the maximum length', () => {
    expect(type(['1', '2', '3', '4'], { maxLength: 3 })).toBe('123');
  });

  it('deletes the last character, and does nothing when empty', () => {
    expect(applyKey('185', 'back')).toBe('18');
    expect(applyKey('', 'back')).toBe('');
  });
});
