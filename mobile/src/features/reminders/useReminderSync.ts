import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { buildReminders, realWeighIns, sumMacros } from '@/domain';
import { useDay } from '@/features/nutrition/useDay';
import { useCheckInStore, useLastCheckIn } from '@/state/checkins';
import { today } from '@/state/nutrition';
import { useRemindersStore } from '@/state/reminders';
import { useSessionStore } from '@/state/session';
import { useWeightEntries } from '@/state/weight';
import { applyReminders, permissionStatus, remindersSupported } from './scheduler';

/**
 * Keeps the scheduled reminders in step with your data: rebuilt when a setting changes, when you log something
 * that closes a reminder (weigh-in, food, check-in), and whenever the app comes back to the front.
 * Mount once, inside the tabs.
 */
export function useReminderSync() {
  const settings = useRemindersStore((s) => s.settings);
  const weights = useWeightEntries();
  const lastCheckIn = useLastCheckIn();
  const checkIns = useCheckInStore((s) => s.entries);
  const history = useSessionStore((s) => s.history);
  const todayKey = today();
  const day = useDay(todayKey);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTick((n) => n + 1));
    return () => sub.remove();
  }, []);

  const real = realWeighIns(weights);
  const weighedInToday = real.some((w) => w.date === todayKey);
  const proteinLeft = Math.max(0, Math.round(day.goal.p - sumMacros(day.entries).p));
  const firstSeenTs = Math.min(Infinity, ...real.map((w) => w.ts), ...history.map((r) => r.ts), ...Object.values(checkIns).map((c) => c.ts));

  useEffect(() => {
    if (!remindersSupported) return;
    const timer = setTimeout(async () => {
      try {
        const now = Date.now();
        const anyOn = settings.weighIn || settings.checkIn || settings.fuel;
        if (!anyOn) {
          await applyReminders([]);
          return;
        }
        // Without permission nothing can be scheduled; the Reminders screen asks for it.
        if ((await permissionStatus()) !== 'granted') return;
        await applyReminders(buildReminders({ now, settings, weighedInToday, lastCheckInTs: lastCheckIn, firstSeenTs: Number.isFinite(firstSeenTs) ? firstSeenTs : now, proteinLeft }));
      } catch (e) {
        console.warn('Could not update reminders.', e);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [settings, weighedInToday, lastCheckIn, firstSeenTs, proteinLeft, todayKey, tick]);
}
