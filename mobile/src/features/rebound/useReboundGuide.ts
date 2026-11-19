import { useMemo } from 'react';

import {
  guideWeekAt,
  liftBaselines,
  liftProgress,
  liftsSince,
  movingAverage,
  offseasonVolume,
  reboundGuide,
  trackWeight,
  type GenerateOptions,
  type ReboundGuide,
  type ReboundProtocol,
  type WeightTrack,
} from '@/domain';
import { useNow } from '@/features/dashboard/useNow';
import { useProfileStore } from '@/state/profile';
import { useProgramStore } from '@/state/program';
import { useSessionStore } from '@/state/session';
import { useWeightEntries } from '@/state/weight';

const DAY = 86400000;
const WEEK = 7 * DAY;

export type GuideState = {
  guide: ReboundGuide;
  /** The week to show first: the running week (kept to the guide's twelve), or week 1 before you start. */
  index: number;
  /** True once a running protocol is past the guide's twelve weeks. */
  over: boolean;
  /** Where your weight sits against the guide this week; null before you start or without a recent weigh-in. */
  tracking: WeightTrack | null;
  /** Your best since you started, as a percent of your starting best, by exercise. */
  progress: Record<string, number | null>;
};

/**
 * The week-by-week guide for a rebound plan. Sets come from your own program, weights from your own logged lifts, and the
 * weight band from the plan; weigh-ins and workouts since you started show how you are doing against it.
 */
export function useReboundGuide(protocol: ReboundProtocol | null, startTs: number | null): GuideState | null {
  const now = useNow();
  const sex = useProfileStore((s) => s.web?.sex);
  const unit = useSessionStore((s) => s.unit);
  const history = useSessionStore((s) => s.history);
  const weights = useWeightEntries();
  const programId = useProgramStore((s) => s.programId);
  const level = useProgramStore((s) => s.level);
  const goal = useProgramStore((s) => s.goal);
  const equipment = useProgramStore((s) => s.equipment);
  const sessionMinutes = useProgramStore((s) => s.sessionMinutes);
  const weakPoints = useProgramStore((s) => s.weakPoints);
  const targetLook = useProgramStore((s) => s.targetLook);
  const effortModel = useProgramStore((s) => s.effortModel);

  const volume = useMemo(() => {
    const opts: GenerateOptions = { programId, goal, weakPoints, targetLook, effortModel };
    if (level) opts.level = level;
    if (equipment) opts.equipment = equipment;
    if (sessionMinutes !== undefined) opts.sessionMinutes = sessionMinutes;
    return offseasonVolume(opts);
  }, [programId, level, goal, equipment, sessionMinutes, weakPoints, targetLook, effortModel]);

  // Your starting strength is read as of the day you start, or as of today before then (to the day, so it doesn't redraw each minute).
  const before = startTs ?? Math.floor(now / DAY) * DAY;
  const lifts = useMemo(() => liftBaselines(history, before), [history, before]);
  const mode = protocol?.mode;
  const guide = useMemo(() => (protocol && mode ? reboundGuide({ mode, protocol, sex: sex ? String(sex) : undefined, volume, lifts, unit }) : null), [protocol, mode, sex, volume, lifts, unit]);

  return useMemo(() => {
    if (!guide) return null;
    const weekIndex = startTs ? Math.max(0, Math.floor((now - startTs) / WEEK)) : 0;
    const { index, over } = guideWeekAt(weekIndex);
    let tracking: WeightTrack | null = null;
    let progress: GuideState['progress'] = {};
    if (startTs) {
      const last = movingAverage(weights).at(-1);
      if (last && now - last.ts < 4 * DAY) tracking = trackWeight(guide, { weekIndex, elapsedMs: now - startTs - weekIndex * WEEK, avgLb: last.avg });
      const since = liftsSince(history, lifts.map((l) => l.exerciseId), startTs);
      progress = Object.fromEntries(liftProgress(lifts, since).map((p) => [p.exerciseId, p.pct]));
    }
    return { guide, index, over, tracking, progress };
  }, [guide, startTs, now, weights, history, lifts]);
}
