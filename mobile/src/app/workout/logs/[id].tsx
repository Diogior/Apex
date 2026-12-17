import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getExercise } from '@/domain';
import { findLogRecord, logStats } from '@/features/history/logs';
import { effortLabel, findPRs, formatWeight, fromKg, rirText, setLabel, type WorkoutRecord } from '@/features/session/logic';
import { useLegacyStore } from '@/state/legacy';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { BackButton, Button, Card, Icon, SectionLabel, StatTrio, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

const dateLabel = (ts: number) => new Date(ts).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });

/** One finished workout: totals, personal records at the time, and every exercise's sets and notes. */
export default function LogDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const history = useSessionStore((s) => s.history);
  const legacy = useLegacyStore((s) => s.records);
  const unit = useSessionStore((s) => s.unit);
  const record = useMemo(() => findLogRecord(history, legacy, id ?? ''), [history, legacy, id]);
  const w = (kg: number) => formatWeight(Math.round(fromKg(kg, unit)));

  const prs = useMemo(() => {
    if (!record) return [];
    const prior = [...history, ...legacy].filter((r) => r.ts < record.ts) as unknown as WorkoutRecord[];
    return findPRs(record as unknown as WorkoutRecord, prior);
  }, [record, history, legacy]);

  if (!record) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 64 }}>
        <View style={{ position: 'absolute', left: space.lg, top: insets.top + space.sm }}>
          <BackButton to="/workout/logs" label="Back to logs" />
        </View>
        <EmptyState icon="history" title="Workout not found" body="It may have been removed." action={<Button label="Back to logs" size="md" onPress={() => router.back()} />} />
      </View>
    );
  }

  const stats = logStats(record);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.lg, gap: space.xl, paddingBottom: 60 + insets.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" tone="secondary">
              {`${dateLabel(record.ts)}${record.context ? ` · ${record.context}` : ''}${record.legacy ? ' · Web' : ''}`}
            </Text>
            <Text variant="hero" style={{ fontSize: 32 }}>
              {record.title}
            </Text>
            {record.effort ? (
              <Text variant="body" tone="secondary">
                {`Effort ${record.effort}/10 · ${effortLabel(record.effort)}`}
              </Text>
            ) : null}
          </View>
          <BackButton to="/workout/logs" label="Back to logs" />
        </View>

        <Card>
          <StatTrio
            stats={[
              { value: Math.round(record.durationSec / 60), label: 'Minutes' },
              { value: stats.sets, label: 'Working sets' },
              { value: stats.volumeKg ? w(stats.volumeKg) : '–', label: `Volume (${unit})` },
            ]}
          />
        </Card>

        {prs.length > 0 && (
          <View style={{ gap: space.sm }}>
            <SectionLabel>Personal records</SectionLabel>
            <Card style={{ gap: space.md }}>
              {prs.map((p, i) => (
                <View key={`${p.name}-${i}`} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                  <Icon name="trophy" size={18} color={c.accentYellow} />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{p.name}</Text>
                    <Text variant="caption" tone="secondary">
                      {`${w(p.weightKg)} ${unit} × ${p.reps} · e1RM ${w(p.e1rmKg)} ${unit} (was ${w(p.previousKg)})`}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}

        <View style={{ gap: space.md }}>
          <SectionLabel>Exercises</SectionLabel>
          {record.exercises.map((ex, i) => {
            const cat = getExercise(ex.exerciseId);
            const work = ex.sets.filter((s) => s.type !== 'WRM');
            const paired = ex.pairedWith ? record.exercises.find((e) => e.exerciseId === ex.pairedWith) : undefined;
            return (
              <Card key={`${ex.exerciseId}-${i}`} style={{ gap: space.sm }}>
                <View style={{ gap: 2 }}>
                  <Text variant="bodyStrong">{cat?.name ?? ex.name ?? ex.exerciseId}</Text>
                  {paired ? (
                    <Text variant="caption" tone="purple">
                      {`Superset with ${getExercise(paired.exerciseId)?.name ?? paired.name}`}
                    </Text>
                  ) : null}
                </View>
                <View style={{ gap: 4 }}>
                  {work.map((s, j) => (
                    <View key={j} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text variant="caption" tone="secondary">
                        {`Set ${j + 1}${['DS', 'RP', 'BO'].includes(setLabel(s)) ? ` · ${setLabel(s)}` : ''}`}
                      </Text>
                      <Text variant="caption">
                        {`${s.reps}${s.partialReps ? ` + ${s.partialReps} partials` : ''} × ${w(s.weightKg)} ${unit}${s.rirRated && s.rir !== undefined ? ` · ${rirText(s.rir)} RIR` : ''}`}
                      </Text>
                    </View>
                  ))}
                </View>
                {ex.note ? (
                  <Text variant="caption" tone="secondary">
                    {`Note: ${ex.note}`}
                  </Text>
                ) : null}
                {ex.feedback ? (
                  <Text variant="caption" tone="secondary">
                    {`Felt it: ${['elsewhere', 'mixed', 'target muscle'][ex.feedback.tension - 1]} · Pump: ${['low', 'medium', 'high'][ex.feedback.pump - 1]}${ex.feedback.jointPain ? ` · Joint pain: ${ex.feedback.jointPain === 2 ? 'a lot' : 'some'}` : ''}`}
                  </Text>
                ) : null}
              </Card>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
