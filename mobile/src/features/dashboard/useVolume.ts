import { useMemo } from 'react';

import { loggedVolume, weeklyVolumeStatus, type MuscleVolumeRow, type RecordLike } from '@/domain';
import { useRebound } from '@/features/rebound/useRebound';
import { useReboundGuide } from '@/features/rebound/useReboundGuide';
import { useReboundStore } from '@/state/rebound';
import { useSessionStore } from '@/state/session';
import { usePlan, useProgramStore } from '@/state/program';
import { useNow } from './useNow';

/**
 * Working sets per muscle logged in the last 7 days, against the program's own numbers: this
 * week's target and the phase's landmarks from trainingConfig.js (never the web engine's muscle
 * table). While a rebound guide is running, the target comes from its current week instead.
 */
export function useVolume(records: RecordLike[]): MuscleVolumeRow[] {
  const now = useNow();
  const { plan, weeks } = usePlan();
  const weekIndex = useProgramStore((s) => s.weekIndex);
  const rebound = useRebound();
  const startTs = useReboundStore((s) => s.doc?.startTs ?? null);
  const guideState = useReboundGuide(rebound?.protocol ?? null, startTs);

  const countIntensifiers = useSessionStore((s) => s.countIntensifiers);
  const logged = useMemo(() => loggedVolume(records, now, 7, { countIntensifiers }), [records, now, countIntensifiers]);

  return useMemo(() => {
    const phase = plan.settings.phase;
    if (rebound && guideState) {
      const guideWeek = guideState.guide.weeks[guideState.index];
      const targets = Object.fromEntries(guideWeek.volume.muscles.map((m) => [m.muscle, m.sets]));
      return weeklyVolumeStatus({ logged, targets, phase });
    }
    const week = weeks[Math.min(weekIndex, weeks.length - 1)];
    return weeklyVolumeStatus({ logged, targets: week?.targets ?? {}, phase });
  }, [logged, plan.settings.phase, weeks, weekIndex, rebound, guideState]);
}
