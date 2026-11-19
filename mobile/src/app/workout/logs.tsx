import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { fromKg, formatWeight } from '@/features/session/logic';
import { groupLogsByDay, loggedExercises, logStats, sortedLogs } from '@/features/history/logs';
import { useLegacyStore } from '@/state/legacy';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Card, Chip, Screen, SectionLabel, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

type Tab = 'date' | 'exercise';

/** Workout logs (step 7e): your finished workouts, from your own phone and the web app's older ones. */
export default function Logs() {
  const { c } = useTheme();
  const { title } = useLocalSearchParams<{ title?: string }>();
  const [tab, setTab] = useState<Tab>('date');
  const history = useSessionStore((s) => s.history);
  const legacy = useLegacyStore((s) => s.records);
  const unit = useSessionStore((s) => s.unit);

  const groups = useMemo(() => groupLogsByDay(sortedLogs(history, legacy, title)), [history, legacy, title]);
  const exercises = useMemo(() => loggedExercises(history), [history]);
  const w = (kg: number) => formatWeight(Math.round(fromKg(kg, unit)));

  return (
    <Screen title="Workout logs" subtitle={title ? `Filtered to ${title}` : undefined} right={<BackButton to="/workout" label="Back to Workout" />}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="By date" selected={tab === 'date'} onPress={() => setTab('date')} />
        <Chip label="By exercise" selected={tab === 'exercise'} onPress={() => setTab('exercise')} />
      </View>

      {tab === 'date' ? (
        groups.length === 0 ? (
          <EmptyState icon="history" title="No workouts yet" body="Finish a workout and it shows up here." />
        ) : (
          <View style={{ gap: space.lg }}>
            {groups.map((g) => (
              <View key={g.label} style={{ gap: space.sm }}>
                <SectionLabel>{g.label}</SectionLabel>
                <View style={{ gap: space.sm }}>
                  {g.records.map((r) => {
                    const stats = logStats(r);
                    return (
                      <Pressable
                        key={r.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${r.title}${r.legacy ? ', logged on the web' : ''}`}
                        onPress={() => router.push({ pathname: '/workout/logs/[id]', params: { id: r.id } })}>
                        <Card style={{ gap: 4 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                              {r.title}
                            </Text>
                            {r.legacy ? (
                              <View style={[styles.tag, { backgroundColor: c.surface2 }]}>
                                <Text variant="label" tone="secondary">
                                  Web
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text variant="caption" tone="secondary">
                            {`${stats.sets} sets · ${stats.volumeKg ? `${w(stats.volumeKg)} ${unit}` : '–'}${r.effort ? ` · Effort ${r.effort}/10` : ''}`}
                          </Text>
                        </Card>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )
      ) : exercises.length === 0 ? (
        <EmptyState icon="history" title="Nothing logged yet" body="Exercises you log show up here, with your notes and history." />
      ) : (
        <View style={{ gap: space.sm }}>
          {exercises.map((e) => (
            <Pressable key={e.exerciseId} accessibilityRole="button" onPress={() => router.push({ pathname: '/workout/library/[id]', params: { id: e.exerciseId } })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text variant="bodyStrong">{e.name}</Text>
                <Text variant="caption" tone="secondary">
                  {`${e.sessions} session${e.sessions === 1 ? '' : 's'}`}
                </Text>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = {
  tag: { paddingHorizontal: 8, height: 20, borderRadius: radius.chip, alignItems: 'center' as const, justifyContent: 'center' as const },
};
