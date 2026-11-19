import { describe, expect, it } from 'vitest';

import { applyOrder, identityOrder, isIdentity, movePosition, remapKeyed, validOrder } from './order';
import { monthCells, nextDates, projectSchedule } from './schedule';

describe('day order', () => {
  it('knows a valid permutation', () => {
    expect(validOrder([1, 0, 2, 3, 4, 5, 6])).toBe(true);
    expect(validOrder([0, 0, 2, 3, 4, 5, 6])).toBe(false);
    expect(validOrder([0, 1, 2])).toBe(false);
    expect(validOrder(null)).toBe(false);
  });

  it('applies the order to a week', () => {
    const days = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    expect(applyOrder(days, [1, 0, 2, 3, 4, 5, 6])).toEqual(['b', 'a', 'c', 'd', 'e', 'f', 'g']);
    expect(applyOrder(days, null)).toBe(days);
    expect(applyOrder(['a', 'b'], [1, 0, 2, 3, 4, 5, 6])).toEqual(['a', 'b']);
  });

  it('is the identity until something moves', () => {
    expect(isIdentity(identityOrder())).toBe(true);
    expect(isIdentity(null)).toBe(true);
    expect(isIdentity([1, 0, 2, 3, 4, 5, 6])).toBe(false);
  });

  it('moves position-keyed ticks with their workouts', () => {
    const from = identityOrder();
    const to = [1, 0, 2, 3, 4, 5, 6]; // day 2 now first, day 1 second
    expect(movePosition(from, to)(0)).toBe(1);
    expect(movePosition(from, to)(1)).toBe(0);
    expect(remapKeyed({ '0-0': true, '3-1': true, '2-4': true }, from, to)).toEqual({ '0-1': true, '3-0': true, '2-4': true });
  });

  it('remaps from one custom order to another', () => {
    const from = [1, 0, 2, 3, 4, 5, 6];
    const to = identityOrder();
    // The workout at position 0 under `from` is original day 1, which sits at position 1 under the identity.
    expect(remapKeyed({ '0-0': true }, from, to)).toEqual({ '0-1': true });
  });
});

describe('schedule', () => {
  const weeks = [
    { days: [{ title: 'Upper', rest: false }, { title: 'Lower', rest: false }, { title: 'Rest day', rest: true }] },
    { days: [{ title: 'Upper', rest: false }, { title: 'Lower', rest: false }, { title: 'Rest day', rest: true }] },
  ];

  it('lays the days still to do out from today, from the selected day', () => {
    const out = projectSchedule({ today: '2026-11-18', weeks, weekIndex: 0, dayIndex: 1, completed: {}, scheduled: {} });
    expect(out.slice(0, 3).map((p) => [p.date, p.week, p.day])).toEqual([
      ['2026-11-18', 0, 1],
      ['2026-11-19', 0, 2],
      ['2026-11-20', 1, 0],
    ]);
  });

  it('leaves out done days', () => {
    const out = projectSchedule({ today: '2026-11-18', weeks, weekIndex: 0, dayIndex: 0, completed: { '0-0': true }, scheduled: {} });
    expect(out[0]).toMatchObject({ week: 0, day: 1, date: '2026-11-18' });
  });

  it('puts a pinned day on its date and does not repeat it in the sequence', () => {
    const out = projectSchedule({ today: '2026-11-18', weeks, weekIndex: 0, dayIndex: 0, completed: {}, scheduled: { '0-1': '2026-11-25' } });
    const lower = out.filter((p) => p.week === 0 && p.day === 1);
    expect(lower).toHaveLength(1);
    expect(lower[0]).toMatchObject({ date: '2026-11-25', pinned: true });
    expect(out[1]).toMatchObject({ week: 0, day: 2, date: '2026-11-19' });
  });

  it('ignores pins in the past and pins on done days', () => {
    const out = projectSchedule({ today: '2026-11-18', weeks, weekIndex: 0, dayIndex: 0, completed: { '0-1': true }, scheduled: { '0-1': '2026-11-25', '1-0': '2026-11-01' } });
    expect(out.some((p) => p.pinned)).toBe(false);
  });

  it('stops at the end of the program', () => {
    const out = projectSchedule({ today: '2026-11-18', weeks, weekIndex: 1, dayIndex: 2, completed: {}, scheduled: {} });
    expect(out).toHaveLength(1);
  });
});

describe('calendar helpers', () => {
  it('lays a month out Sunday first with padding', () => {
    const cells = monthCells(2026, 10); // November 2026 starts on a Sunday and has 30 days
    expect(cells[0]).toBe('2026-11-01');
    expect(cells.filter(Boolean)).toHaveLength(30);
    expect(cells.length % 7).toBe(0);
  });

  it('lists the next dates from today', () => {
    expect(nextDates('2026-11-18', 3)).toEqual(['2026-11-18', '2026-11-19', '2026-11-20']);
  });
});
