import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';

export type Appearance = 'dark' | 'light' | 'system';

// Dark, light or follow the phone. Dark is the default.

type AppearanceState = {
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
};

export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set) => ({ appearance: 'dark', setAppearance: (appearance) => set({ appearance }) }),
    { name: 'apex.appearance.v1', storage: createJSONStorage(() => kv), partialize: ({ appearance }) => ({ appearance }) },
  ),
);
