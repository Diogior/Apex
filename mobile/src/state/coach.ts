import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { chatFailure, chatText } from '@/data/apiChat';
import { kv } from '@/data/kv';
import { COACH_CONFIG, apiMessages, recapText, trimMessages, type CoachSummary } from '@/domain';

// The coach chat, kept on this phone only (the newest 100 messages, never synced). Photos you send are not kept:
// a message only remembers how many there were. The coach also posts on its own: a recap after each workout, and a
// weekly update the first time you open the chat in a new week.

export type CoachMessage = {
  id: string;
  role: 'user' | 'coach';
  text: string;
  ts: number;
  /** chat: a normal turn. recap / week: posted by the coach on its own. error: a failed reply, never sent back to the AI. */
  kind: 'chat' | 'recap' | 'week' | 'error';
  photos?: number;
};

type CoachState = {
  messages: CoachMessage[];
  /** Coach messages after this time are new to you. */
  seenTs: number;
  /** Monday (YYYY-MM-DD) of the week the last weekly update was posted. */
  weekKey: string | null;
  /** A reply is on its way. Not kept. */
  waiting: boolean;
  add: (m: CoachMessage) => void;
  setWaiting: (w: boolean) => void;
  markSeen: (ts: number) => void;
  setWeekKey: (key: string) => void;
  clear: () => void;
};

export const useCoachStore = create<CoachState>()(
  persist(
    (set) => ({
      messages: [],
      seenTs: 0,
      weekKey: null,
      waiting: false,
      add: (m) => set((s) => ({ messages: trimMessages([...s.messages, m]) })),
      setWaiting: (waiting) => set({ waiting }),
      markSeen: (ts) => set((s) => (ts > s.seenTs ? { seenTs: ts } : s)),
      setWeekKey: (weekKey) => set({ weekKey }),
      clear: () => set({ messages: [] }),
    }),
    { name: 'apex.coach.v1', storage: createJSONStorage(() => kv), partialize: ({ messages, seenTs, weekKey }) => ({ messages, seenTs, weekKey }) },
  ),
);

let n = 0;
const message = (m: Omit<CoachMessage, 'id' | 'ts'>, ts = Date.now()): CoachMessage => ({ ...m, id: `c${ts}_${n++}`, ts });

/** Coach messages you haven't seen yet. */
export function useUnreadCoach(): number {
  return useCoachStore((s) => s.messages.filter((m) => m.role === 'coach' && m.ts > s.seenTs).length);
}

/** Everything in the chat counts as seen. */
export function markCoachSeen() {
  useCoachStore.getState().markSeen(Date.now());
}

/** The coach's note after a workout (no AI call). */
export function postRecap(title: string, summary: CoachSummary, unit: 'kg' | 'lbs') {
  useCoachStore.getState().add(message({ role: 'coach', kind: 'recap', text: recapText(title, summary, unit) }));
}

/** The weekly update, once per week. */
export function postWeekly(text: string, key: string) {
  const s = useCoachStore.getState();
  s.setWeekKey(key);
  s.add(message({ role: 'coach', kind: 'week', text }));
}

/**
 * Send a message (and any photos, already as base64 JPEG) and add the coach's reply. A failed call adds an error
 * note that says why, instead of a made-up answer.
 */
export async function sendToCoach({ text, shown, photos, system }: { text: string; shown: string; photos: string[]; system: string }) {
  const s = useCoachStore.getState();
  if (s.waiting) return;
  const history = s.messages.filter((m) => m.kind !== 'error');
  s.add(message({ role: 'user', kind: 'chat', text: shown, photos: photos.length || undefined }));
  s.setWaiting(true);
  const content = photos.length ? [...photos.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text }] : text;
  try {
    const reply = await chatText({ model: COACH_CONFIG.model, max_tokens: COACH_CONFIG.maxTokens, system, messages: apiMessages(history, content) }, photos.length ? 90000 : 45000);
    const now = Date.now();
    if (reply) useCoachStore.getState().add(message({ role: 'coach', kind: 'chat', text: reply.trim() }, now));
    else useCoachStore.getState().add(message({ role: 'coach', kind: 'error', text: `I couldn’t answer that. ${chatFailure() || 'Try again in a moment.'}` }, now));
    useCoachStore.getState().markSeen(now);
  } finally {
    useCoachStore.getState().setWaiting(false);
  }
}
