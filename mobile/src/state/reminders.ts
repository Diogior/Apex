import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { DEFAULT_REMINDERS, type ReminderSettings } from '@/domain';

// Which reminders are on and at what time. Kept on this phone only: notifications are scheduled per device.

type RemindersState = {
  settings: ReminderSettings;
  set: (patch: Partial<ReminderSettings>) => void;
  reset: () => void;
};

export const useRemindersStore = create<RemindersState>()(
  persist(
    (set) => ({
      settings: DEFAULT_REMINDERS,
      set: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      reset: () => set({ settings: DEFAULT_REMINDERS }),
    }),
    {
      name: 'apex.reminders.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ settings }) => ({ settings }),
      // A stored copy from before a setting existed still gets its default.
      merge: (stored, current) => ({ ...current, settings: { ...DEFAULT_REMINDERS, ...((stored as Partial<RemindersState> | undefined)?.settings ?? {}) } }),
    },
  ),
);
