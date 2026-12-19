import { describe, expect, it } from 'vitest';

import type { WorkoutRecord } from '@/features/session/logic';
import { planRecords, planSlot } from './planRecords';

const RUN = { programId: 'the_ascent', programName: 'The Ascent' };
const r = (id: string, ts: number, x: Partial<WorkoutRecord> = {}): WorkoutRecord => ({ id, ref: 'x', ts, title: 'T', context: '', durationSec: 1, effort: null, exercises: [], ...x });

describe('plan records', () => {
  it('reads the plan tag, or an old record by its route id and program name', () => {
    expect(planSlot(r('a', 1, { plan: { programId: 'the_ascent', week: 2, day: 1 } }), RUN)).toEqual({ week: 2, day: 1 });
    expect(planSlot(r('b', 1, { plan: { programId: 'base_camp', week: 2, day: 1 } }), RUN)).toBeNull();
    expect(planSlot(r('c', 1, { ref: 'plan-3-0', context: 'The Ascent · Week 4 · Day 1' }), RUN)).toEqual({ week: 3, day: 0 });
    expect(planSlot(r('d', 1, { ref: 'plan-3-0', context: 'Base Camp · Week 4 · Day 1' }), RUN)).toBeNull();
    expect(planSlot(r('e', 1, { ref: 'od-x', context: 'The Ascent · x' }), RUN)).toBeNull();
  });

  it('groups by week, keeps the latest of a repeated day, and respects starts and restarts', () => {
    const tag = (week: number, day: number) => ({ plan: { programId: 'the_ascent', week, day } });
    const history = [
      r('old', 5, tag(0, 0)),
      r('w0d0', 20, tag(0, 0)),
      r('w0d0-again', 30, tag(0, 0)),
      r('w0d1', 25, tag(0, 1)),
      r('w1-before-restart', 40, tag(1, 0)),
      r('w1-after', 60, tag(1, 0)),
      r('beyond', 70, tag(9, 0)),
    ];
    const out = planRecords(history, { ...RUN, startedAt: 10, restart: { fromWeek: 1, ts: 50 } }, 3);
    expect(out.map((w) => w.map((x) => x.id))).toEqual([['w0d1', 'w0d0-again'], ['w1-after'], []]);
  });
});
