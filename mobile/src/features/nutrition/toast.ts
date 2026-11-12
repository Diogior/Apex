import { create } from 'zustand';

// A short message at the bottom of the Nutrition tab: "Logged", a nudge, or an undo.
// Not persisted; the log screen sets it and the tab shows it.

type Toast = { id: number; text: string; /** Append the day's top nudge when shown. */ nudge?: boolean; undo?: () => void };

type ToastState = {
  toast: Toast | null;
  show: (t: Omit<Toast, 'id'>) => void;
  clear: () => void;
};

let seq = 0;

export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (t) => set({ toast: { ...t, id: ++seq } }),
  clear: () => set({ toast: null }),
}));
