import { ScrollView, StyleSheet, View } from 'react-native';

import { summarizeSets } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Chip, Icon, Text } from '@/ui';
import type { FeedbackEntry } from '@/domain';
import { FeedbackRow } from './Feedback';
import { exerciseDone, type SessionExercise, type SessionSeries } from './logic';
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
  /** Recent feedback says this exercise isn't working (§8.4). */
  swapHint: 'joint' | 'tension' | null;
  onFeedback: (fb: FeedbackEntry) => void;
};

/** One exercise in the logger: header, action chips and the set table. */
export function ExerciseBlock({ ex, series, first, onAction, onTableLayout, swapHint, onFeedback, ...table }: Props) {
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
            {summarizeSets(ex.sets.filter((x) => !x.partner && !x.log.skipped))}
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
      {swapHint ? (
        <View style={[styles.pad, styles.hint, { backgroundColor: c.accentYellow + '1A' }]}>
          <Icon name="info" size={13} color={c.accentYellow} />
          <Text variant="caption" color={c.accentYellow} style={{ flex: 1 }}>
            {swapHint === 'joint' ? 'Joint pain the last two times. Worth swapping it.' : 'You felt it in the wrong place twice. Try a swap.'}
          </Text>
        </View>
      ) : null}
      {ex.note ? (
        <Text variant="caption" tone="secondary" numberOfLines={2} style={styles.pad}>
          “{ex.note}”
        </Text>
      ) : null}
      <View onLayout={(e) => onTableLayout(e.nativeEvent.layout.y)}>
        <SetTable ex={ex} {...table} />
      </View>
      {exerciseDone(ex) ? <FeedbackRow value={ex.feedback} onChange={onFeedback} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.lg },
  hint: { flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingVertical: space.sm, marginHorizontal: space.lg, borderRadius: radius.chip },
  thumb: { width: 64, height: 64, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
});
