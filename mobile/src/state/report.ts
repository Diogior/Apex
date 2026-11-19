import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { chatFailure, chatText } from '@/data/apiChat';
import { kv } from '@/data/kv';
import { REPORT_ASK, REPORT_CONFIG, weekKey, type WeeklyReport } from '@/domain';

// The weekly report: the last one written, kept on this phone only. A new one is a paid AI call, so only the latest is
// kept and the screen asks before spending one inside the first 7 days.

type ReportState = {
  report: WeeklyReport | null;
  /** The call is on its way. Not kept. */
  loading: boolean;
  /** Why the last try failed, in plain words. Not kept. */
  error: string | null;
  set: (report: WeeklyReport) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clear: () => void;
};

export const useReportStore = create<ReportState>()(
  persist(
    (set) => ({
      report: null,
      loading: false,
      error: null,
      set: (report) => set({ report, error: null }),
      setLoading: (loading) => set({ loading }),
      setError: (error) => set({ error }),
      clear: () => set({ report: null, error: null }),
    }),
    { name: 'apex.report.v1', storage: createJSONStorage(() => kv), partialize: ({ report }) => ({ report }) },
  ),
);

/**
 * Ask the coach for this week's report. `system` is the report prompt with your data in it. A failure keeps the
 * previous report and says why; it never invents one. Returns whether a new report was saved.
 */
export async function generateReport(system: string): Promise<boolean> {
  const s = useReportStore.getState();
  if (s.loading) return false;
  s.setLoading(true);
  s.setError(null);
  try {
    const text = await chatText({ model: REPORT_CONFIG.model, max_tokens: REPORT_CONFIG.maxTokens, system, messages: [{ role: 'user', content: REPORT_ASK }] }, 60000);
    if (!text?.trim()) {
      useReportStore.getState().setError(`I couldn’t write your report. ${chatFailure() || 'Try again in a moment.'}`);
      return false;
    }
    const now = Date.now();
    useReportStore.getState().set({ ts: now, text: text.trim(), weekKey: weekKey(now) });
    return true;
  } finally {
    useReportStore.getState().setLoading(false);
  }
}
