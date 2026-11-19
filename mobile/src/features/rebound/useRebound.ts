import { useMemo } from 'react';

import { reboundStatus, type ReboundStatus } from '@/domain';
import { useNow } from '@/features/dashboard/useNow';
import { useProfileStore } from '@/state/profile';
import { useReboundStore } from '@/state/rebound';

const WEEK = 7 * 86400000;

/**
 * The rebound protocol you are running, with its week, phase and the targets it sets. Null when none is running.
 * It only changes when the week does, so screens that read it don't redraw every minute.
 */
export function useRebound(): ReboundStatus | null {
  const doc = useReboundStore((s) => s.doc);
  const sex = useProfileStore((s) => s.web?.sex);
  const now = useNow();
  const start = doc?.startTs ?? null;
  const week = start ? Math.max(0, Math.floor((now - start) / WEEK)) : -1;
  return useMemo(() => (start ? reboundStatus(doc, sex ? String(sex) : undefined, start + week * WEEK) : null), [doc, sex, start, week]);
}
