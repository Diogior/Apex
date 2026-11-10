import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getOnDemand, type PrescribedExercise, type TrainingDay } from '@/domain';
import { ActionButton, SeriesBlock, SetsSheet } from '@/features/workout/DetailParts';
import { LEVEL_LABEL, effortLine } from '@/features/workout/format';
import { styleAccent } from '@/features/workout/HomeParts';
import { RidgeArt } from '@/features/workout/RidgeArt';
import { dayId, usePlan, useProgramStore } from '@/state/program';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, Chip, Icon, SectionLabel, StatTrio, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

const soon = (what: string) => Alert.alert(what, 'This arrives in a later build step.');

/** Workout detail for a program day (`plan-<week>-<day>`) or an On Demand session (`od-<id>`). */
export default function WorkoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { plan, weeks } = usePlan();
  const completed = useProgramStore((s) => s.completed);
  const toggleComplete = useProgramStore((s) => s.toggleComplete);
  const [open, setOpen] = useState<PrescribedExercise | null>(null);
  const [saved, setSaved] = useState(false);

  let day: TrainingDay | null = null;
  let context = '';
  let effort: string | null = null;
  let markKey: [number, number] | null = null;
  const m = /^plan-(\d+)-(\d+)$/.exec(id ?? '');
  if (m) {
    const [w, d] = [Number(m[1]), Number(m[2])];
    const week = weeks[w];
    const candidate = week?.days[d];
    if (candidate && !candidate.rest) {
      day = candidate;
      context = `${plan.name} · Week ${week.number} · Day ${candidate.dayNumber}`;
      effort = effortLine(week.rir, week.type);
      markKey = [w, d];
    }
  } else if (id?.startsWith('od-')) {
    day = getOnDemand(id.slice(3));
    if (day) context = `On Demand · ${LEVEL_LABEL[day.level ?? 'beginner']}`;
  }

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
            <ActionButton icon="calendar" label="Schedule" onPress={() => soon('Schedule')} />
            <ActionButton icon="history" label="History" onPress={() => soon('History')} />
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
        <Button label="Start Workout" icon="play" onPress={() => soon('Live logger')} />
      </View>

      <SetsSheet ex={open} onClose={() => setOpen(null)} />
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
