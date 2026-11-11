import { router } from 'expo-router';
import { Alert } from 'react-native';

import type { WorkoutRef } from '@/features/workout/useWorkoutDay';
import { useSessionStore } from '@/state/session';
import { createSession } from './logic';

const open = () => router.push('/session');

/**
 * Start (or resume) the workout `id`. If a different workout is already in
 * progress, ask before replacing it.
 */
export function startWorkout(id: string, ref: WorkoutRef | null) {
  if (!ref) return;
  const { active, start, discard, history, unit } = useSessionStore.getState();
  const begin = () => {
    start(createSession(ref.day, { id, context: ref.context, source: ref.source, phase: ref.phase }, Date.now(), { history, unit }));
    open();
  };
  if (!active) return begin();
  if (active.id === id) return open();
  Alert.alert('Workout in progress', `You're partway through ${active.title}. Starting ${ref.day.title} discards it.`, [
    { text: 'Resume current', onPress: open },
    {
      text: 'Discard and start',
      style: 'destructive',
      onPress: () => {
        discard();
        begin();
      },
    },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
