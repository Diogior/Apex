import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_REMINDERS } from '@/domain';
import { useRemindersStore } from './reminders';

// What the phone's SQLite store would hand back on launch. Hoisted above the imports by vitest.
const stored = vi.hoisted(() => ({ value: null as string | null }));
vi.mock('@/data/kv', () => ({ kv: { getItem: () => stored.value, setItem: () => {}, removeItem: () => {} } }));

describe('reminder settings', () => {
  beforeEach(() => {
    stored.value = null;
    useRemindersStore.getState().reset();
  });

  it('starts from the defaults', () => {
    expect(useRemindersStore.getState().settings).toEqual(DEFAULT_REMINDERS);
    expect(DEFAULT_REMINDERS.checkInTime).toBe('18:00');
  });

  it('changes one setting at a time', () => {
    useRemindersStore.getState().set({ weighIn: false });
    useRemindersStore.getState().set({ fuelTime: '20:15' });
    expect(useRemindersStore.getState().settings).toMatchObject({ weighIn: false, fuelTime: '20:15', checkIn: true, weighInTime: DEFAULT_REMINDERS.weighInTime });
  });

  it('gives a copy saved before a setting existed that setting’s default', async () => {
    // An older save: no check-in time yet, and the weigh-in turned off.
    stored.value = JSON.stringify({ state: { settings: { weighIn: false, weighInTime: '06:45', checkIn: true, fuel: true, fuelTime: '19:30' } }, version: 0 });
    await useRemindersStore.persist.rehydrate();
    expect(useRemindersStore.getState().settings).toEqual({ ...DEFAULT_REMINDERS, weighIn: false, weighInTime: '06:45' });
  });
});
