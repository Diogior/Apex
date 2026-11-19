import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { endRebound, reboundDoc, type ReboundDoc, type ReboundInputs } from '@/domain';

// Your rebound protocol: the calculator's inputs and the day you started it. The plan itself is worked out again from
// the inputs (src/domain/rebound), so only a few numbers are kept. Synced as one document, apex_rebound_v4, newest copy
// wins (see data/reboundSync.ts). The web app's apex_rebound_v3 is read once, as a draft, and never as a running plan.

type ReboundState = {
  doc: ReboundDoc | null;
  dirty: boolean;
  set: (doc: ReboundDoc) => void;
  /** Take the account's copy: nothing is marked to push. */
  adopt: (doc: ReboundDoc | null) => void;
  markDirty: () => void;
  /** Clears the flag only if the document hasn't changed since it was pushed. */
  clearDirty: (pushed: ReboundDoc) => void;
  reset: () => void;
};

export const useReboundStore = create<ReboundState>()(
  persist(
    (set) => ({
      doc: null,
      dirty: false,
      set: (doc) => set({ doc, dirty: true }),
      adopt: (doc) => set({ doc }),
      markDirty: () => set({ dirty: true }),
      clearDirty: (pushed) => set((s) => (s.doc === pushed ? { dirty: false } : s)),
      reset: () => set({ doc: null, dirty: false }),
    }),
    { name: 'apex.rebound.v1', storage: createJSONStorage(() => kv), partialize: ({ doc, dirty }) => ({ doc, dirty }) },
  ),
);

// ── Actions (they read the clock, so they live here rather than in a component) ──

/** Start the protocol today from these inputs. Targets follow it from now on. */
export function startRebound(inputs: ReboundInputs) {
  useReboundStore.getState().set(reboundDoc(inputs, Date.now(), Date.now()));
}

/** Stop the protocol. Targets go back to your plan; the inputs are kept. */
export function stopRebound() {
  const doc = useReboundStore.getState().doc;
  if (doc?.startTs) useReboundStore.getState().set(endRebound(doc, Date.now()));
}
