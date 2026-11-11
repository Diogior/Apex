import { describe, expect, it } from 'vitest';

import { describeTempo, effortLine, formatRest } from './format';

describe('workout display helpers', () => {
  it('explains tempo in plain words, skipping zero phases', () => {
    expect(describeTempo('3/1/1/0')).toBe('3 s down, 1 s pause at the bottom, 1 s up');
    expect(describeTempo('2/1/X/0')).toBe('2 s down, 1 s pause at the bottom, explode up');
    expect(describeTempo('2/0/1/1')).toBe('2 s down, 1 s up, 1 s squeeze at the top');
  });

  it('formats rest times', () => {
    expect(formatRest(45)).toBe('45s');
    expect(formatRest(120)).toBe('2 min');
    expect(formatRest(150)).toBe('2:30');
  });

  it('describes the week’s effort', () => {
    expect(effortLine({ compound: 2, isolation: 1 }, 'build')).toBe('Big lifts 2 reps short of failure, isolation work 1 rep short of failure.');
    expect(effortLine({ compound: 1, isolation: 0 }, 'build')).toContain('isolation work to failure');
    expect(effortLine({ compound: 4, isolation: 3 }, 'deload')).toMatch(/^Deload week/);
    expect(effortLine({ compound: 1, isolation: 0 }, 'build', 'perSet')).toMatch(/last set .* to failure/);
  });
});
