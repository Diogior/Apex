import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PrescribedExercise } from '@/domain';
import { startWorkout } from '@/features/session/start';
import { nextDates } from '@/features/program/schedule';
import { ActionButton, SeriesBlock, SetsSheet } from '@/features/workout/DetailParts';
import { styleAccent } from '@/features/workout/HomeParts';
import { ScheduleSheet } from '@/features/workout/ProgramSheets';
import { RidgeArt } from '@/features/workout/RidgeArt';
import { useWorkoutDay } from '@/features/workout/useWorkoutDay';
import { today } from '@/state/nutrition';
import { dayId, usePlan, useProgramStore } from '@/state/program';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, Chip, Icon, SectionLabel, StatTrio, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

/** Workout detail for a program day (`plan-<week>-<day>`) or an On Demand session (`od-<id>`). */
export default function WorkoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { plan } = usePlan();
  const ref = useWorkoutDay(id);
  const completed = useProgramStore((s) => s.completed);
  const toggleComplete = useProgramStore((s) => s.toggleComplete);
  const inProgress = useSessionStore((s) => s.active?.id === id);
  const [open, setOpen] = useState<PrescribedExercise | null>(null);
  const [saved, setSaved] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const scheduled = useProgramStore((s) => s.scheduled);
  const schedule = useProgramStore((s) => s.schedule);
  const day = ref?.day ?? null;
  const context = ref?.context ?? '';
  const effort = ref?.effort ?? null;
  const markKey = ref?.markKey ?? null;

  const back = (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={[styles.back, { top: insets.top + space.sm }]}>
      <Icon name="back" size={18} color="#FFFFFF" />
    </Pressable>
  );

  if (!day) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 64 }}>
        {back}
        <EmptyState icon="workout" title="Workout not found" body="It may belong to a program you've switched away from." action={<Button label="Back to Workout" size="md" onPress={() => router.back()} />} />
      </View>
    );
  }

  const isDone = markKey ? !!completed[dayId(markKey[0], markKey[1])] : false;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View style={{ height: 320 + insets.top, justifyContent: 'flex-end' }}>
          <RidgeArt seed={day.key + day.title} height={320} accent={styleAccent(plan.style, c)} />
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm }}>
            <Text variant="caption" tone="secondary">
              {context}
            </Text>
            <Text variant="hero" style={{ fontSize: 40, lineHeight: 44 }}>
              {day.title}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {day.muscles.map((mu) => (
                <View key={mu} style={[styles.tag, { backgroundColor: c.surface2 }]}>
                  <Text variant="caption">{mu}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: space.lg, gap: space.xl }}>
          <View style={{ flexDirection: 'row' }}>
            <ActionButton icon="bookmark" label={saved ? 'Saved' : 'Save'} active={saved} onPress={() => setSaved((s) => !s)} />
            {id?.startsWith('cw-') && <ActionButton icon="notes" label="Edit" onPress={() => router.push({ pathname: '/workout/builder', params: { id: id.slice(3) } })} />}
            {markKey && <ActionButton icon="calendar" label={scheduled[dayId(markKey[0], markKey[1])] ? 'Scheduled' : 'Schedule'} active={!!scheduled[dayId(markKey[0], markKey[1])]} onPress={() => setScheduling(true)} />}
            <ActionButton icon="history" label="History" onPress={() => router.push({ pathname: '/workout/logs', params: { title: day.title } })} />
            {markKey && <ActionButton icon="check" label={isDone ? 'Done' : 'Mark off'} active={isDone} onPress={() => toggleComplete(markKey[0], markKey[1])} />}
          </View>

          <View>
            <SectionLabel>Workout overview</SectionLabel>
            <Card style={{ gap: space.lg }}>
              <StatTrio
                stats={[
                  { value: day.stats.exercises, label: 'Exercises' },
                  { value: day.stats.sets, label: 'Sets' },
                  { value: day.stats.minutes, label: 'Minutes' },
                ]}
              />
              {effort && (
                <View style={[styles.effort, { borderTopColor: c.border }]}>
                  <Icon name="info" size={15} color={c.textSecondary} />
                  <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
                    {effort}
                  </Text>
                </View>
              )}
            </Card>
          </View>

          {day.warmup ? (
            <View style={[styles.effort, { borderTopWidth: 0, paddingTop: 0 }]}>
              <Icon name="timer" size={15} color={c.textSecondary} />
              <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
                {`General warm-up: ${day.warmup.text}`}
              </Text>
            </View>
          ) : null}

          {day.series.map((s) => (
            <SeriesBlock key={s.label} series={s} onOpen={setOpen} />
          ))}

          {day.equipment.length > 0 && (
            <View>
              <SectionLabel>Equipment</SectionLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {day.equipment.map((e) => (
                  <Chip key={e} label={e} />
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {back}

      <View pointerEvents="box-none" style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <LinearGradient pointerEvents="none" colors={['transparent', c.bg]} style={StyleSheet.absoluteFill} />
        <Button label={inProgress ? 'Resume Workout' : 'Start Workout'} icon="play" onPress={() => startWorkout(id ?? '', ref)} />
      </View>

      <SetsSheet ex={open} onClose={() => setOpen(null)} />
      {markKey && (
        <ScheduleSheet
          visible={scheduling}
          onClose={() => setScheduling(false)}
          dates={nextDates(today())}
          current={scheduled[dayId(markKey[0], markKey[1])]}
          onPick={(date) => {
            schedule(markKey[0], markKey[1], date);
            setScheduling(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    position: 'absolute',
    left: space.lg,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: { paddingHorizontal: 10, height: 26, borderRadius: radius.pill, justifyContent: 'center' },
  effort: { flexDirection: 'row', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.xl },
});
