import { describe, expect, it } from 'vitest';

import { EXERCISE_LIST } from '@/domain';
import { availableKit, emptyLibraryFilter, filterExercises } from './library';

const benchPress = EXERCISE_LIST.find((e) => e.id === 'barbell_bench_press')!;

describe('availableKit', () => {
  it('resolves a preset name to its kit list', () => {
    expect(availableKit('dumbbells')).toEqual(expect.arrayContaining(['dumbbell', 'bench']));
  });

  it('passes an explicit kit list through', () => {
    expect(availableKit(['barbell', 'rack'])).toEqual(['barbell', 'rack']);
  });

  it('falls back to full_gym when nothing is set', () => {
    expect(availableKit(undefined)).toEqual(expect.arrayContaining(['barbell', 'dumbbell', 'machine']));
  });
});

describe('filterExercises', () => {
  it('excludes mobility drills', () => {
    const out = filterExercises(EXERCISE_LIST, emptyLibraryFilter, availableKit('full_gym'));
    expect(out.every((e) => e.kind !== 'mobility')).toBe(true);
  });

  it('matches the search text against the name', () => {
    const out = filterExercises(EXERCISE_LIST, { ...emptyLibraryFilter, query: 'bench press' }, availableKit('full_gym'));
    expect(out.map((e) => e.id)).toContain('barbell_bench_press');
    expect(out.every((e) => e.name.toLowerCase().includes('bench press'))).toBe(true);
  });

  it('filters by primary or secondary muscle', () => {
    const out = filterExercises(EXERCISE_LIST, { ...emptyLibraryFilter, muscle: 'triceps' }, availableKit('full_gym'));
    expect(out.map((e) => e.id)).toContain(benchPress.id);
    expect(out.every((e) => e.primary.includes('triceps' as never) || e.secondary.includes('triceps' as never))).toBe(true);
  });

  it('filters by equipment', () => {
    const out = filterExercises(EXERCISE_LIST, { ...emptyLibraryFilter, equipment: 'dumbbell' }, availableKit('full_gym'));
    expect(out.every((e) => e.equipment === 'dumbbell')).toBe(true);
  });

  it('only keeps exercises the gym setting makes available when "available only" is on', () => {
    const out = filterExercises(EXERCISE_LIST, { ...emptyLibraryFilter, availableOnly: true }, availableKit('dumbbells'));
    expect(out.some((e) => e.id === 'barbell_bench_press')).toBe(false);
    expect(out.some((e) => e.id === 'db_bench_press')).toBe(true);
  });

  it('the Custom filter keeps only your own exercises', () => {
    const mine = { ...EXERCISE_LIST[0], id: 'cx_mine', name: 'My move', custom: true };
    const out = filterExercises([...EXERCISE_LIST, mine], { ...emptyLibraryFilter, customOnly: true }, availableKit('full_gym'));
    expect(out.map((e) => e.id)).toEqual(['cx_mine']);
  });
});
