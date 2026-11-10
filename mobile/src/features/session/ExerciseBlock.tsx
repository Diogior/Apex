import { ScrollView, StyleSheet, View } from 'react-native';

import { summarizeSets } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Chip, Icon, Text } from '@/ui';
import type { SessionExercise, SessionSeries } from './logic';
import { SetTable } from './SetTable';

export type ExerciseAction = 'tip' | 'history' | 'swap' | 'rearrange' | 'notes';

const ACTIONS: { id: ExerciseAction; label: string; icon: 'tip' | 'history' | 'swap' | 'rearrange' | 'notes' }[] = [
  { id: 'tip', label: 'Tip', icon: 'tip' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'swap', label: 'Swap', icon: 'swap' },
  { id: 'rearrange', label: 'Rearrange series', icon: 'rearrange' },
  { id: 'notes', label: 'Notes', icon: 'notes' },
];

const KIND_LABEL = { straight: null, superset: 'Superset', triset: 'Triset' } as const;

type Props = Omit<React.ComponentProps<typeof SetTable>, 'ex'> & {
  ex: SessionExercise;
  series: SessionSeries;
  /** First exercise of its series: shows the series header. */
  first: boolean;
  onAction: (a: ExerciseAction) => void;
  /** Where the set table starts inside this block, for scrolling to a row. */
  onTableLayout: (y: number) => void;
};

/** One exercise in the logger: header, action chips and the set table. */
export function ExerciseBlock({ ex, series, first, onAction, onTableLayout, ...table }: Props) {
  const { c } = useTheme();
  const kind = KIND_LABEL[series.kind];
  const grouped = !!kind;
  return (
    <View style={{ gap: space.md, paddingTop: first ? space.xl : space.lg }}>
      {first && (
        <View style={[styles.pad, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
          <Text variant="label" tone="secondary">
            {grouped ? series.exercises.map((e) => e.slot).join('/') : series.label} series
          </Text>
          {kind && <Badge label={kind} tone="purple" />}
        </View>
      )}
      <View style={[styles.pad, { flexDirection: 'row', gap: space.md, alignItems: 'center' }]}>
        <View style={[styles.thumb, { backgroundColor: c.surface2 }]}>
          <Icon name="play" size={16} color={c.textSecondary} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="heading" numberOfLines={2} style={{ fontSize: 17, lineHeight: 22 }}>
            {grouped && <Text variant="heading" color={c.accentPurple} style={{ fontSize: 14 }}>{`${ex.slot}  `}</Text>}
            {ex.name}
          </Text>
          <Text variant="caption" numberOfLines={2}>
            {summarizeSets(ex.sets)}
          </Text>
          <Text variant="caption" tone="secondary">
            Tempo {ex.tempo}
          </Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.pad, { gap: space.sm }]}>
        {ACTIONS.map((a) => (
          <Chip key={a.id} icon={a.icon} label={a.id === 'notes' && ex.note ? 'Notes •' : a.label} onPress={() => onAction(a.id)} />
        ))}
      </ScrollView>
      {ex.note ? (
        <Text variant="caption" tone="secondary" numberOfLines={2} style={styles.pad}>
          “{ex.note}”
        </Text>
      ) : null}
      <View onLayout={(e) => onTableLayout(e.nativeEvent.layout.y)}>
        <SetTable ex={ex} {...table} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.lg },
  thumb: { width: 64, height: 64, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
});
