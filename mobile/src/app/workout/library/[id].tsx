import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EQUIPMENT_LABELS, MUSCLE_LABELS, getExercise, type CatalogExercise } from '@/domain';
import { ExerciseFormSheet } from '@/features/builder/ExerciseForm';
import { TrendChart } from '@/features/library/Chart';
import { exerciseLog } from '@/features/library/exerciseLog';
import { formatWeight, fromKg } from '@/features/session/logic';
import { useCustomStore } from '@/state/custom';
import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Button, Card, Chip, Icon, SectionLabel, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

const dateLabel = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** One exercise's catalog page: muscles, equipment, cues, and your own history and estimated max (step 7e). */
export default function LibraryExercise() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const unit = useSessionStore((s) => s.unit);
  const history = useSessionStore((s) => s.history);
  // Your own exercises live in the shared registry; subscribing re-renders this page when one is edited or deleted.
  useCustomStore((s) => s.exercises);
  const [editing, setEditing] = useState<CatalogExercise | null>(null);
  const cat = id ? getExercise(id) : undefined;
  const w = (kg: number) => formatWeight(Math.round(fromKg(kg, unit)));

  const log = useMemo(() => (id ? exerciseLog(history, id, 10) : []), [history, id]);
  const chartPoints = useMemo(
    () =>
      [...log]
        .reverse()
        .filter((e) => e.bestE1rmKg > 0)
        .map((e) => ({ ts: e.ts, value: fromKg(e.bestE1rmKg, unit) })),
    [log, unit],
  );

  if (!cat) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <EmptyState icon="library" title="Exercise not found" body="It may have been renamed or removed." action={<Button label="Back" size="md" onPress={() => router.back()} />} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingBottom: 60 + insets.bottom }}>
        <View style={{ paddingHorizontal: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption" tone="secondary">
                {cat.isCompound ? 'Compound' : 'Isolation'}
              </Text>
              <Text variant="hero" style={{ fontSize: 28 }}>
                {cat.name}
              </Text>
            </View>
            <BackButton to="/workout/library" label="Back to library" />
          </View>
        </View>

        <View style={{ padding: space.lg, gap: space.xl }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {cat.primary.map((m) => (
              <View key={m} style={[styles.tag, { backgroundColor: c.primaryBtnBg }]}>
                <Text variant="caption" color={c.primaryBtnText}>
                  {MUSCLE_LABELS[m] ?? m}
                </Text>
              </View>
            ))}
            {cat.secondary.map((m) => (
              <View key={m} style={[styles.tag, { backgroundColor: c.surface2 }]}>
                <Text variant="caption" tone="secondary">
                  {MUSCLE_LABELS[m] ?? m}
                </Text>
              </View>
            ))}
            <View style={[styles.tag, { backgroundColor: c.surface2 }]}>
              <Text variant="caption" tone="secondary">
                {EQUIPMENT_LABELS[cat.equipment] ?? cat.equipment}
              </Text>
            </View>
          </View>

          <View style={[styles.clip, { backgroundColor: c.surface2 }]}>
            <Icon name="play" size={22} color={c.textMuted} />
            <Text variant="caption" tone="muted">
              Clip coming soon
            </Text>
          </View>

          {cat.cues.length > 0 && (
            <View style={{ gap: space.sm }}>
              <SectionLabel>Cues</SectionLabel>
              <Card style={{ gap: space.sm }}>
                {cat.cues.map((cue, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
                    <Text variant="body" tone="secondary">
                      •
                    </Text>
                    <Text variant="body" tone="secondary" style={{ flex: 1 }}>
                      {cue}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          )}

          {cat.substitutes.length > 0 && (
            <View style={{ gap: space.sm }}>
              <SectionLabel>Alternatives</SectionLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {cat.substitutes.map((subId) => {
                  const sub = getExercise(subId);
                  if (!sub) return null;
                  return <Chip key={subId} label={sub.name} onPress={() => router.push({ pathname: '/workout/library/[id]', params: { id: subId } })} />;
                })}
              </View>
            </View>
          )}

          {cat.custom && <Button label="Edit exercise" variant="secondary" size="md" icon="notes" onPress={() => setEditing(cat)} />}

          <View style={{ gap: space.sm }}>
            <SectionLabel>Your history</SectionLabel>
            {log.length === 0 ? (
              <Card>
                <Text variant="body" tone="secondary">
                  Log this exercise in a workout to see your history here.
                </Text>
              </Card>
            ) : (
              <>
                {chartPoints.length >= 2 ? (
                  <Card style={{ alignItems: 'center' }}>
                    <Text variant="caption" tone="secondary" style={{ alignSelf: 'flex-start' }}>
                      {`Estimated max (${unit})`}
                    </Text>
                    <TrendChart points={chartPoints} />
                  </Card>
                ) : null}
                <View style={{ gap: space.sm }}>
                  {log.map((e, i) => (
                    <Card key={i} style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text variant="bodyStrong">{dateLabel(e.ts)}</Text>
                        {e.bestE1rmKg > 0 ? (
                          <Text variant="caption" tone="secondary">
                            {`e1RM ${w(e.bestE1rmKg)} ${unit}`}
                          </Text>
                        ) : null}
                      </View>
                      <Text variant="caption" tone="secondary">
                        {e.sets
                          .filter((s) => s.type !== 'WRM')
                          .map((s) => `${s.reps}×${w(s.weightKg)}`)
                          .join('  ')}
                      </Text>
                      {e.note ? (
                        <Text variant="caption" tone="secondary">
                          {`Note: ${e.note}`}
                        </Text>
                      ) : null}
                    </Card>
                  ))}
                </View>
              </>
            )}
          </View>
        </View>
      </ScrollView>
      <ExerciseFormSheet target={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

const styles = {
  tag: { paddingHorizontal: 10, height: 26, borderRadius: radius.pill, justifyContent: 'center' as const },
  clip: { height: 140, borderRadius: radius.card, alignItems: 'center' as const, justifyContent: 'center' as const, gap: space.sm },
};
