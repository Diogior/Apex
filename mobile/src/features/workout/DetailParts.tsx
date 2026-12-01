import { Pressable, StyleSheet, View } from 'react-native';

import { formatReps, summarizeSets, type PrescribedExercise, type Series } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Button, Icon, Sheet, Text, haptics, type IconName } from '@/ui';
import { setLabel } from '@/features/session/logic';
import { describeTempo, formatRest } from './format';

export function ActionButton({ icon, label, active, onPress }: { icon: IconName; label: string; active?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.actionCircle, { backgroundColor: active ? c.accentGreen : c.surface2 }]}>
        <Icon name={icon} size={18} color={active ? '#0B0B0B' : c.textPrimary} />
      </View>
      <Text variant="caption" tone={active ? 'green' : 'secondary'}>
        {label}
      </Text>
    </Pressable>
  );
}

const KIND_LABEL = { straight: null, superset: 'Superset', triset: 'Triset' } as const;

function ExerciseRow({ ex, grouped, onPress }: { ex: PrescribedExercise; grouped: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const rest = ex.sets.filter((s) => s.type === 'WRK').at(-1)?.restSec ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ex.slot}, ${ex.name}, ${summarizeSets(ex.sets)}`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.exRow, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.thumb, { backgroundColor: c.surface2 }]}>
        <Icon name="play" size={14} color={c.textSecondary} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text variant="label" color={grouped ? c.accentPurple : c.textSecondary}>
            {ex.slot}
          </Text>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
            {ex.name}
          </Text>
        </View>
        <Text variant="caption">{summarizeSets(ex.sets)}</Text>
        <Text variant="caption" tone="secondary">
          Tempo {ex.tempo}
          {rest > 15 ? `  ·  Rest ${formatRest(rest)}` : '  ·  Straight into the next exercise'}
        </Text>
      </View>
      <Icon name="chevronRight" size={13} color={c.textMuted} />
    </Pressable>
  );
}

export function SeriesBlock({ series, onOpen }: { series: Series; onOpen: (ex: PrescribedExercise) => void }) {
  const { c } = useTheme();
  const kind = KIND_LABEL[series.kind];
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Text variant="label" tone="secondary">
          {series.label} series
        </Text>
        {kind && <Badge label={kind} tone="purple" />}
      </View>
      <View style={[styles.seriesCard, { backgroundColor: c.surface }, kind && { borderLeftWidth: 3, borderLeftColor: c.accentPurple }]}>
        {series.exercises.map((ex, i) => (
          <View key={ex.slot}>
            {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 72 }} />}
            <ExerciseRow ex={ex} grouped={!!kind} onPress={() => onOpen(ex)} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Set-by-set breakdown for one exercise. */
export function SetsSheet({ ex, onClose }: { ex: PrescribedExercise | null; onClose: () => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={!!ex} onClose={onClose} title={ex?.name}>
      {ex && (
        <View style={{ gap: space.lg, paddingTop: space.sm }}>
          <View style={[styles.table, { backgroundColor: c.bg }]}>
            <View style={styles.tr}>
              {['Set', 'Type', 'Reps', 'Effort', 'Rest'].map((h, i) => (
                <Text key={h} variant="label" tone="secondary" style={[styles.td, i === 0 && { flex: 0.6 }]}>
                  {h}
                </Text>
              ))}
            </View>
            {ex.sets.map((s, i) => (
              <View key={i} style={[styles.tr, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
                <Text variant="bodyStrong" style={[styles.td, { flex: 0.6 }]}>
                  {i + 1}
                </Text>
                <View style={[styles.td, { alignItems: 'flex-start' }]}>
                  <Badge label={setLabel(s)} tone={s.type === 'RPS' || s.type === 'DRP' ? 'purple' : 'neutral'} />
                </View>
                <Text variant="bodyStrong" style={styles.td}>
                  {formatReps(s.reps)}
                </Text>
                <Text variant="caption" tone="secondary" style={styles.td}>
                  {s.type === 'WRM' ? `${Math.round((s.loadPct ?? 0) * 100)}% load` : s.rir === undefined ? '–' : s.rir === 0 ? 'Failure' : `${s.rir} RIR`}
                </Text>
                <Text variant="caption" tone="secondary" style={styles.td}>
                  {formatRest(s.restSec)}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ gap: 4 }}>
            <Text variant="bodyStrong">Tempo {ex.tempo}</Text>
            <Text variant="caption" tone="secondary">
              {describeTempo(ex.tempo)}. RIR is reps in reserve: how many more clean reps you could have done.
            </Text>
          </View>
          <Button label="Close" variant="secondary" onPress={onClose} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  action: { alignItems: 'center', gap: 6, flex: 1 },
  actionCircle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  seriesCard: { borderRadius: radius.card, overflow: 'hidden' },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb: { width: 48, height: 48, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
  table: { borderRadius: radius.chip, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, minHeight: 40 },
  td: { flex: 1 },
});
