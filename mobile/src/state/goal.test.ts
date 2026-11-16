import { beforeEach, describe, expect, it, vi } from 'vitest';

import { changeGoal, newGoal, setGoalTarget } from '@/domain';
import { useGoalStore } from './goal';

// The phone's SQLite store isn't available under Node. Hoisted above the imports by vitest.
vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const g = () => useGoalStore.getState();

beforeEach(() => g().reset());

describe('goal store', () => {
  it('saves a goal and marks it to push', () => {
    g().set(newGoal('bulk', 175, 1000));
    expect(g().doc).toMatchObject({ v: 2, goal: 'bulk', startWeight: 175, targetWeight: null });
    expect(g().dirty).toBe(true);
  });

  it('adopts the account’s copy without marking it to push', () => {
    g().adopt(newGoal('cut', 190, 5));
    expect(g().doc?.goal).toBe('cut');
    expect(g().dirty).toBe(false);
  });

  it('only clears the push flag when the goal has not changed since it was sent', () => {
    g().set(newGoal('bulk', 175, 1000));
    const pushed = g().doc!;
    g().set(setGoalTarget(pushed, 185, 2000)); // changed while the push was in flight
    g().clearDirty(pushed);
    expect(g().dirty).toBe(true);
    g().clearDirty(g().doc!);
    expect(g().dirty).toBe(false);
  });

  it('keeps the journey when the goal changes', () => {
    g().set(newGoal('bulk', 175, 1000));
    g().set(changeGoal(g().doc!, 'maintain', 182, 'completed', 2000));
    expect(g().doc).toMatchObject({ goal: 'maintain', startWeight: 182 });
    expect(g().doc?.history).toHaveLength(1);
    expect(g().doc?.history[0]).toMatchObject({ goal: 'bulk', outcome: 'completed', endWeight: 182 });
  });

  it('forgets everything on reset, including whether the account was read', () => {
    g().set(newGoal('bulk', 175, 1));
    g().markPulled(true);
    g().reset();
    expect(g()).toMatchObject({ doc: null, dirty: false, pulled: false });
  });
});
