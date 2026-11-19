import { beforeEach, describe, expect, it, vi } from 'vitest';

import { reboundStatus } from '@/domain';
import { startRebound, stopRebound, useReboundStore } from './rebound';

vi.mock('@/data/kv', () => ({ kv: { getItem: () => null, setItem: () => {}, removeItem: () => {} } }));

const s = () => useReboundStore.getState();
const inputs = { stageLb: 168, stageKcal: 1750, prepWeeks: 16, mode: 'reverse' as const };

beforeEach(() => useReboundStore.setState({ doc: null, dirty: false }));

describe('rebound protocol', () => {
  it('starting saves the inputs with today as the start and marks it to sync', () => {
    startRebound(inputs);
    expect(s().doc?.inputs).toEqual(inputs);
    expect(s().doc?.startTs).toBeGreaterThan(0);
    expect(s().dirty).toBe(true);
    expect(reboundStatus(s().doc, 'male', Date.now())?.week).toBe(1);
  });

  it('stopping keeps the inputs, clears the start, and the targets let go', () => {
    startRebound(inputs);
    stopRebound();
    expect(s().doc?.startTs).toBeNull();
    expect(s().doc?.inputs).toEqual(inputs);
    expect(reboundStatus(s().doc, 'male', Date.now())).toBeNull();
  });

  it('stopping with nothing running does nothing', () => {
    stopRebound();
    expect(s().doc).toBeNull();
    expect(s().dirty).toBe(false);
  });

  it('only clears the sync flag if the document is the one that was pushed', () => {
    startRebound(inputs);
    const pushed = s().doc!;
    stopRebound();
    s().clearDirty(pushed);
    expect(s().dirty).toBe(true);
    s().clearDirty(s().doc!);
    expect(s().dirty).toBe(false);
  });
});
